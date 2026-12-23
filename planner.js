// 以题库作为语料，按章将题干归入知识点。短语作为主题样本，
// 用 TF-IDF 余弦相似度降低常见词的影响，低置信度时只标注章节大类。
const topicFor = (() => {
  const subjects = [
    ['人工智能基础',
      '发展历程 发展历程 图灵 达特茅斯 麦卡锡 会议 深蓝 诞生 最早 首次 提出 鼻祖 AlphaGo 围棋',
      '计算机视觉 图像 图片 人脸 面部 视频 监控 识别 视觉 拍照',
      '语言与语音 语音 唤醒 自然语言 方言 NLP 语音助手 智能客服',
      '生成式工具 生成式 AIGC WPS Office 创作 作词 讯飞 Excel ChatExcel 网易天音',
      '大模型应用 GPT 文心 大语言模型 多模态 大模型 提示词',
      '机器人应用 机器人 自动驾驶 机械臂',
      '机器学习 机器学习 深度学习 监督学习 强化学习 过拟合 数据训练'],
    ['机器学习基础',
      '模型评估 TP FP FN TN 召回率 精确率 准确率 交叉验证 F1 评估 超参数',
      '学习任务与算法 分类 回归 聚类 监督学习 决策树 支持向量机 SVM PCA 主成分',
      '神经网络 神经网络 深度学习 神经元 感知机 激活函数 Sigmoid ReLU 传播 全连接 卷积 CNN 池化 RNN LSTM GRU TensorFlow PyTorch',
      '图像处理 图像 目标检测 分割 RGB 特征提取 灰度 视觉 二值化'],
    ['机器人基础',
      '感知与融合 传感器 感知 雷达 双目视觉 相机 触觉 电子皮肤 麦克风 语音 融合 成像 结构光 CMOS CCD 特征匹配',
      '定位与导航 SLAM 导航 AGV 路径规划 MoveIt',
      '驱动与控制 控制 PTP CP 伺服 转矩 驱动 减速器 柔顺',
      '机器人软件 ROS ROS2 通信 编程 实时系统 操作系统 节点',
      '机器人学习 监督学习 强化学习 模仿学习 迁移学习 元学习',
      '农业机器人 农业 光谱 果园 灌溉 植保 病虫害 温室'],
    ['行业应用',
      '畜禽养殖 畜禽 生猪 猪只 奶牛 智能耳标 智能项圈 兽医',
      '水产养殖 水产 水质 水下 鱼类 投喂 增氧',
      '食品加工与安全 食品 饮食 冷链 烹饪 调香 生鲜',
      '智慧农业 灌溉 种植 作物 农业',
      '工业生产 工业 化工 化学 工艺 制造 工厂 预测性维护 数字孪生 设备管理 生产线 柔性生产 轧制 协作机器人',
      '资源与环境 资源 环境质量 污染 森林 灾害 勘查 空天地网',
      '交通与城市 交通 停车 公交 信号控制 高速公路 自动驾驶 城市 城乡 政务 楼宇 路况',
      '金融与管理 银行 风控 摩根大通 融资 金融 信贷 财务 招聘 人才 技能',
      '智慧教育 学生 学情 教育 课程 导师 学伴 中学 虚拟实验室 物理实验 作文 课堂 黑板 测评',
      '医疗健康 医疗 药物 医院',
      '文化与旅游 旅游 文旅 旅行 行程 游客 景点 敦煌 古籍 文物 考古 博物院 艺术 毛笔 论语 四库全书 永乐大典 入住',
      '语言处理 自然语言 语义 客服 语言模型 SnowNLP NLP ChatGPT 词向量 Transformer RNN 序列标注 语音识别',
      '体育运动 体育 健身 运动 赛事 GoPose Vidpress 滑雪 篮球 奥林匹克 马拉松'],
    ['大模型基础',
      '模型与产品 DeepSeek Kimi 文心 豆包 通义千问 腾讯 元宝 混元 GPT',
      '训练与优化 训练 微调 预测练 注意力 Transformer 蒸馏 数据增强 优化 量化 剪枝',
      '模型部署 部署 推理阶段 开源 开发语言 格式 交互式',
      '提示词工程 提示词',
      '模型分类 多模态 数据模态 视觉大模型 判别式 生成式 分类 L0 L2'],
    ['人工智能伦理',
      '公平与偏见 偏见 公平 公正 歧视',
      '可解释性 解释 黑箱 LIME SHAP 透明 注意力',
      '隐私与数据保护 隐私 保护法规 GDPR PIPL 联邦学习 同态加密 知情同意 匿名 个人信息',
      '责任与治理 责任 归属 部署者 治理 风险分级 监管 算法审计']
  ]

  // 只在主题词表内分词，避免把“下列哪项”等相似题型误当成相似知识点。
  let topics
  function train() {
    const models = subjects.map(([fallback, ...examples]) => ({
      fallback,
      labels: examples.map(example => {
        const [label, ...terms] = example.split(' ')
        return {label, terms: terms.map(term => term.toLowerCase())}
      })
    }))
    const terms = new Set(models.flatMap(m => m.labels.flatMap(l => l.terms)))
    const docs = B.map(({q}) => {
      const text = q.toLowerCase()
      const words = new Set()
      for (const term of terms) {
        if (text.includes(term)) words.add(term)
      }
      return words
    })
    const df = new Map()
    for (const doc of docs) {
      for (const term of doc) df.set(term, (df.get(term) || 0) + 1)
    }
    function vector(words) {
      const weights = new Map()
      let norm = 0
      for (const word of words) {
        if (!df.has(word)) continue
        const value = Math.log((1 + docs.length) / (1 + df.get(word)))
        weights.set(word, value)
        norm += value * value
      }
      for (const [term, value] of weights) weights.set(term, value / Math.sqrt(norm || 1))
      return weights
    }
    for (const model of models) {
      for (const topic of model.labels) topic.weights = vector(topic.terms)
    }
    return docs.map((doc, id) => {
      const model = models[B[id].c - 1]
      const question = vector(doc)
      let label = model.fallback, best = 0.045
      for (const topic of model.labels) {
        let score = 0
        for (const [term, weight] of question) score += weight * (topic.weights.get(term) || 0)
        if (score > best) { best = score; label = topic.label }
      }
      return label
    })
  }
  return id => (topics || (topics = train()))[id]
})()

function makePlan(rows, history = {}, minutes = 20) {
  const pending = rows.filter(r => r.answer !== B[r.id].a)
  if (!pending.length) return {summary: '本次没有错题或未答题。', topics: [], days: []}

  const skipped = pending.filter(r => r.answer === '').length
  const repeated = id => history[id]?.wrong > 1
  const isMiss = r => r.answer !== '' // null 表示旧版错题没有记录所选项
  const groups = new Map()
  for (const row of pending) {
    const label = isMiss(row) ? topicFor(row.id) : '未答题'
    if (!groups.has(label)) groups.set(label, {label, rows: [], loss: 0, repeats: 0})
    const group = groups.get(label)
    group.rows.push(row)
    if (isMiss(row)) {
      group.loss += points[B[row.id].t]
      if (repeated(row.id)) group.repeats++
    }
  }
  const ranked = [...groups.values()].sort((a, b) => b.loss - a.loss || b.repeats - a.repeats)
  const topics = ranked.map(({label, rows}) => {
    rows.sort((a, b) => repeated(b.id) - repeated(a.id) || points[B[b.id].t] - points[B[a.id].t])
    return {label, ids: rows.map(r => r.id)}
  })
  const top = ranked[0]
  const repeats = ranked.reduce((sum, g) => sum + g.repeats, 0)
  const multi = pending.filter(({id, answer}) => B[id].t === 1 && answer)
  const missing = multi.filter(({id, answer}) => [...B[id].a].some(l => !answer.includes(l))).length
  const extra = multi.filter(({id, answer}) => [...answer].some(l => !B[id].a.includes(l))).length
  let summary = top.loss
    ? '先复习「' + top.label + '」，错 ' + top.rows.length + ' 题，共 ' + top.loss + ' 分。'
    : '先完成未答题，再根据结果安排复习。'
  if (repeats) summary += '有 ' + repeats + ' 题反复出错。'
  if (multi.length) summary += '多选题中 ' + [
    missing && missing + ' 题漏选', extra && extra + ' 题选入了干扰项'
  ].filter(Boolean).join('，') + '，建议逐项判断。'
  if (skipped && top.loss) summary += '另有 ' + skipped + ' 题未答，单独补练。'

  // 错题首次精练后隔天复测，三天后再测。未答题只安排补练。
  const queue = ranked.flatMap(group => group.rows)
  const due = new Map()
  const days = []
  const budget = Math.max(120, Math.round(Number(minutes) * 60) || 1200)
  let next = 0
  for (let day = 1; next < queue.length || due.size; day++) {
    const ids = []
    let seconds = 0
    const reviews = due.get(day) || []
    due.delete(day)
    // 每题回测不超过首练用时的一半，两批到期题合计不超过预算。
    for (const row of reviews) {
      ids.push(row.id)
      seconds += [30, 60, 20][B[row.id].t]
    }
    const reviewCount = ids.length, first = queue[next]
    while (next < queue.length) {
      const row = queue[next]
      if (isMiss(row) !== isMiss(first)) break
      const cost = [75, 120, 45][B[row.id].t]
      if (seconds + cost > budget) break
      ids.push(row.id)
      seconds += cost
      next++
      if (!isMiss(row)) continue
      for (const date of [day + 1, day + 3]) {
        if (!due.has(date)) due.set(date, [])
        due.get(date).push(row)
      }
    }
    if (!ids.length) continue
    const reviewOnly = ids.length === reviewCount
    const labels = new Set(ids.slice(reviewCount).map(topicFor))
    const title = reviewOnly ? '错题回测' : !isMiss(first) ? '补做未答题'
      : topicFor(first.id) + (labels.size > 1 ? '等 ' + labels.size + ' 个主题' : '')
    const task = reviewOnly ? '闭卷重做，答完再看解析'
      : !isMiss(first) ? '限时作答，标记拿不准的选项'
      : ['对比易混选项，解释差别', '逐项判断，核对漏选和错选', '找出关键词，改写错误说法'][B[first.id].t]
    const detail = '约 ' + Math.ceil(seconds / 60) + ' 分钟 · ' +
      (reviewCount && !reviewOnly ? '先回测 ' + reviewCount + ' 题，再' : '') + task
    days.push({day, title, detail, ids})
  }
  return {summary, topics, days}
}

function studyPrompt(rows, plan, minutes = 20) {
  const pending = rows.filter(r => r.answer !== B[r.id].a)
  const lines = [
    '请做我的《人工智能通识》复习教练。我每天有 ' + minutes + ' 分钟。' + plan.summary,
    '请按知识点整理下面的错题，引用题号，区分漏选、多选、概念混淆和未答。分析我选项中的误区，给出记忆线索和易混点对照。没有作答记录时不要猜测错因。如题库答案有疑点请单列。',
    '按失分、错误模式和遗忘规律制定每天能完成的计划，列出用时、重做题号和过关标准。先出 3 道针对薄弱点的变式题，等我回答后再讲解。',
    '单选与判断每题 0.5 分，多选每题 2 分，全部选对才得分。'
  ]
  for (const {id, index, answer} of pending) {
    const x = B[id]
    const options = x.t === 2 ? '' : x.o.map((v, i) => letters[i] + '.' + v.trim()).join(' ')
    const show = a => x.t === 2 ? x.o[letters.indexOf(a)] : a
    const choice = answer === null ? '答错，选项未知' : answer ? show(answer) : '未答'
    lines.push('#' + index + ' 第' + x.c + '章' + types[x.t] + ' ' + x.q + ' ' + options +
      '｜我的作答 ' + choice + '｜题库答案 ' + show(x.a))
  }
  return lines.join('\n')
}
