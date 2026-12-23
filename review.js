function grade(rows){
  const correct=rows.filter(r=>r.answer===B[r.id].a)
  const skipped=rows.filter(r=>r.answer==='').length
  const counts=types.map((_,i)=>correct.filter(r=>B[r.id].t===i).length)
  return {score:counts.reduce((n,c,i)=>n+c*points[i],0), counts, correct:correct.length,
    wrong:rows.length-correct.length-skipped,skipped}
}
const stamp=at=>new Date(at).toLocaleString('zh-CN',{year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})

$('historyBtn').onclick=()=>{
  dialog('考试记录',records.exams.length?`<p>最近 20 次模拟考试</p>`+records.exams.map(({rows,at},i)=>{
    const g=grade(rows)
    return `<button class="row past" data-exam="${i}"><div>${stamp(at)}<br><small>错 ${g.wrong} 题 · 未答 ${g.skipped} 题</small></div>
      <b class="line">${g.score} 分 ${icon('next')}</b></button>`
  }).join(''):'<p>交卷后可以在这里查看成绩和错题。</p>')
  $('dlg').querySelectorAll('[data-exam]').forEach(b=>b.onclick=()=>{
    $('dlg').close()
    results(records.exams[b.dataset.exam])
  })
}
$('dataBtn').onclick=()=>{
  dialog('导入导出',`<p>导出答题记录、错题和最近 20 次考试。将 JSON 文件通过隔空投送或云盘传到另一台设备，再打开本页导入。</p>
    <div class="line buttons">
      <button id="export" class="primary">${icon('save')}导出记录</button>
      <button id="import">${icon('upload')}导入记录</button>
      <input id="file" type="file" accept=".json,application/json" hidden>
    </div><p id="message" role="status"></p>`)
  $('export').onclick=()=>records.exportFile()
  $('import').onclick=()=>$('file').click()
  $('file').onchange=async e=>{
    const file=e.target.files[0]
    if(!file)return
    const message=$('message')
    e.target.value=''
    try{
      const backup=await records.preview(file)
      message.innerHTML=`备份包含 ${backup.count} 道题的记录和 ${backup.exams} 次考试。同一道题保留较新的记录，其他题不受影响。
        <br><button id="merge" class="primary">确认合并</button>`
      message.querySelector('button').onclick=()=>{
        try{
          backup.apply()
          $('dlg').close()
          showPage('exam')
          notify('已合并学习记录')
        } catch(e){message.textContent=e.message}
      }
    }catch(e){message.textContent=e.message}
  }
}

function results(exam){
  selectPage('exam')
  const {rows,at}=exam, g=grade(rows)
  main.innerHTML=`<section class="score box">
    <div><small>模拟考试 · ${stamp(at)}</small><h1>${g.score} <small>/ 100 分</small></h1>
    <div>答对 ${g.correct}　答错 ${g.wrong}　未答 ${g.skipped}</div></div>
    <div class="breakdown">${types.map((t,i)=>`<div class="row">
      <span>${t}题</span><span>${g.counts[i]} / ${quantities[i]}</span><b>${g.counts[i]*points[i]} 分</b></div>`).join('')}</div>
    <button id="again">再考一卷 ${icon('arrow')}</button>
  </section>`
  $('again').onclick=()=>showPage('exam')
  review(rows,'本卷复盘',true)
}
function errorBook(){
  const rows=wrongIds().sort((a,b)=>records.history[b].at-records.history[a].at)
    .map((id,i)=>({id,index:i+1,answer:records.history[id].last}))
  review(rows,'错题本')
}

function errorCard({id,index,answer}){
  const x=B[id], text=answer===null && x.t===1?'正确选项：'+[...x.a].map(l=>x.o[letters.indexOf(l)]).join('、'):hint(x,answer)
  return `<article class="box mistake">
    <div class="row"><div class="line"><span class="tag">第 ${index} 题</span><small>第 ${x.c} 章 · ${types[x.t]} · ${topicFor(id)}</small></div>
      <button class="text shot" data-save="${id}" aria-label="保存第 ${index} 题图片">${icon('image')}存图</button></div>
    <h3>${esc(x.q)}</h3>
    ${x.o.map((o,i)=>{
      const l=letters[i], good=x.a.includes(l), bad=answer?.includes(l)
      return `<div class="choice ${good?'green':bad?'red':''}"><b>${l}</b><span>${esc(o)}</span>${good||bad?icon(good?'check':'close'):''}</div>`
    }).join('')}
    <div class="solution"><b class="red">我的答案　${answerText(x,answer)}</b>　 <b class="green">正确答案　${answerText(x,x.a)}</b>
    <div>${esc(x.e||text)}</div></div></article>`
}
async function saveReview(button,rows){
  const html=button.innerHTML
  button.textContent='生成中…'
  button.disabled=true
  try{await saveCards(rows)}
  catch{notify('图片生成失败，请尝试按知识点分组保存或单题存图。')}
  finally{button.innerHTML=html;button.disabled=false}
}

function review(rows,title,exam=false){
  if(!exam){
    selectPage('errors')
    main.innerHTML=''
  }
  const wrong=rows.filter(r=>r.answer!=='' && r.answer!==B[r.id].a)
  const skipped=rows.filter(r=>r.answer==='')
  if(!wrong.length&&!skipped.length){
    main.insertAdjacentHTML('beforeend',`<div class="box empty"><h2>${exam?'满分，全部答对！':'当前没有错题'}</h2>
      <button class="primary" id="newPractice">练习新题 ${icon('arrow')}</button></div>`)
    $('newPractice').onclick=()=>showPage('practice')
    return
  }
  main.insertAdjacentHTML('beforeend',`<section class="review">
    <div class="row"><h2>${title}</h2>
      <button id="plan" class="primary">${icon('spark')}智能复习计划</button>
    </div>
    <div id="planPanel" hidden></div>
    <div class="row filters">
      <div class="line">
        <select id="filter" aria-label="复盘范围"></select>
        <select id="topic" aria-label="知识点"></select>
        <select id="typeFilter" aria-label="题型"><option value="-1">全部题型</option>${types.map((t,i)=>`<option value="${i}">${t}题</option>`).join('')}</select>
      </div>
      <div class="line">
        <button id="screens">${icon('image')}一键存图</button>
        <button id="retry"></button>
      </div>
    </div>
    <div id="mistakes"></div>
  </section>`)
  let minutes=20
  function displayPlan(){
    const plan=makePlan(rows,records.history,minutes)
    $('planPanel').innerHTML=`<section class="box plan">
      <div class="row"><h3 class="line">${icon('spark')}复习建议</h3>
        <select id="minutes" aria-label="每日复习时间">${[10,20,30,45,60].map(n=>`<option value="${n}">每天 ${n} 分钟</option>`).join('')}</select>
      </div>
      <p>${esc(plan.summary)}</p>
      <div class="topics">${plan.topics.slice(0,5).map(t=>`<span class="tag">${t.label} · ${t.ids.length} 题</span>`).join('')}</div>
      <div class="days">${plan.days.map((d,i)=>`<div class="day"><b>第 ${d.day} 天</b>
        <div>${d.title}<small>${d.detail}</small></div><button data-day="${i}">练 ${d.ids.length} 题 ${icon('next')}</button></div>`).join('')}</div>
      <button class="text" id="ask">${icon('copy')}用 ChatGPT 深入分析</button>
    </section>`
    $('minutes').value=minutes
    $('minutes').onchange=e=>{minutes=+e.target.value;displayPlan()}
    $('ask').onclick=()=>promptDialog(studyPrompt(rows,plan,minutes))
    $('planPanel').querySelectorAll('[data-day]').forEach(btn=>btn.onclick=()=>{
      const day=plan.days[btn.dataset.day]
      launch(day.ids,'第 '+day.day+' 天',()=>{btn.textContent='再练 '+day.ids.length+' 题';$('badge').textContent=wrongIds().length||''})
    })
  }
  $('plan').onclick=()=>{
    if(!$('planPanel').innerHTML)displayPlan()
    $('planPanel').hidden=!$('planPanel').hidden
    $('plan').innerHTML=icon('spark')+($('planPanel').hidden?'智能复习计划':'收起计划')
  }

  const scopes={wrong,skipped}
  for(const [key,label] of [['wrong','错题'],['skipped','未答']]){
    if(scopes[key].length)$('filter').add(new Option(label+' '+scopes[key].length,key))
  }
  function setTopics(){
    const group=scopes[$('filter').value]
    const names=[...new Set(group.map(r=>topicFor(r.id)))]
    $('topic').innerHTML='<option value="">全部知识点</option>'
    names.forEach(t=>$('topic').add(new Option(t,t)))
    $('typeFilter').value=-1
    list()
  }
  function list(){
    const t=$('topic').value,k=+$('typeFilter').value
    const group=scopes[$('filter').value].filter(({id})=>(!t||topicFor(id)===t)&&(k<0||B[id].t===k))
    $('screens').disabled=$('retry').disabled=!group.length
    $('screens').onclick=()=>saveReview($('screens'),group)
    $('retry').textContent=($('filter').value==='wrong'?'重练':'补做')+' '+group.length+' 题'
    $('retry').onclick=()=>launch(group.map(r=>r.id),'复习练习',()=>{
      if(!exam && title==='错题本')errorBook()
      else $('badge').textContent=wrongIds().length||''
    })
    const root=$('mistakes')
    root.innerHTML=group.length?'':'<p>没有符合筛选条件的题目。</p>'
    let shown=0
    function more(){
      root.querySelector('#more')?.remove()
      root.insertAdjacentHTML('beforeend',group.slice(shown,shown+15).map(errorCard).join(''))
      shown+=15
      if(shown<group.length){
        root.insertAdjacentHTML('beforeend','<button id="more">加载更多</button>')
        $('more').onclick=more
      }
    }
    more()
    root.onclick=e=>{
      const btn=e.target.closest('[data-save]')
      if(btn)saveReview(btn,[group.find(r=>r.id===+btn.dataset.save)])
    }
  }
  $('filter').onchange=setTopics
  $('topic').onchange=$('typeFilter').onchange=list
  setTopics()
}

function promptDialog(text){
  dialog('用 ChatGPT 深入分析',`<p>已整理题目、你的作答和复习目标。复制后粘贴到 ChatGPT 发送，即可分析错因并生成变式题。</p>
    <textarea id="promptText" readonly aria-label="分析材料"></textarea>
    <div class="line buttons"><button id="copy" class="primary">复制材料</button>
    <a href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">打开 ChatGPT ↗</a></div>`)
  $('promptText').value=text
  $('copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(text);$('copy').textContent='已复制'}
    catch{$('promptText').select();$('copy').textContent=document.execCommand('copy')?'已复制':'请手动复制'}
  }
}

showPage('exam')
if('serviceWorker' in navigator && location.protocol!=='file:'){
  navigator.serviceWorker.register('./sw.js').then(()=>navigator.storage?.persist?.()).catch(()=>{})
}
