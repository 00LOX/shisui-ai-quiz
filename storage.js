// Keep question IDs tied to the original bank order. Change the bank tag if IDs change.
const records = (() => {
  const key = 'shisui-ai-quiz'
  const format = {app: key, version: 1, bank: 'original-' + B.length}
  const limit = 20
  let state = {history: {}, exams: []}
  let warned = false

  function check(ok) {
    if (!ok) throw new Error('备份中的答题记录有误，请重新导出。')
  }

  function checkAnswer(id, answer) {
    check(Number.isInteger(id) && id >= 0 && id < B.length)
    check(typeof answer === 'string' && answer.length && answer.length <= B[id].o.length)
    check(B[id].t === 1 || answer.length === 1)
    const valid = letters.slice(0, B[id].o.length)
    check([...answer].every((c, i) => valid.includes(c) && (!i || c > answer[i-1])))
  }

  function parse(text) {
    let data
    try { data = JSON.parse(text) }
    catch { throw new Error('无法读取备份，请选择导出的 JSON 文件。') }
    if (data?.app !== key || data.version !== format.version || data.bank !== format.bank) {
      throw new Error('此文件与当前题库不匹配，请选择拾穗导出的备份。')
    }
    const timestamp = at => Number.isSafeInteger(at) && at >= 0 && at <= 8640000000000000
    const history = {}
    check(data.history && typeof data.history === 'object' && !Array.isArray(data.history))
    for (const [k, value] of Object.entries(data.history)) {
      const id = Number(k)
      check(String(id) === k && Number.isInteger(id) && id >= 0 && id < B.length && value)
      const {wrong, tries, last, at, correct} = value
      check(timestamp(at) && Number.isSafeInteger(tries) && tries >= 1 && tries < 1e9)
      check(Number.isInteger(wrong) && typeof correct === 'boolean')
      check(correct ? wrong >= 0 && wrong < tries : wrong > 0 && wrong <= tries)
      if (last === null) check(at === 0 && tries === 1) // The old site only recorded right/wrong.
      else {
        checkAnswer(id, last)
        check((last === B[id].a) === correct)
      }
      history[k] = {wrong, tries, last, at, correct}
    }

    check(Array.isArray(data.exams) && data.exams.length <= limit)
    const exams = data.exams.map(exam => {
      check(exam && timestamp(exam.at) && Array.isArray(exam.rows) && exam.rows.length === 140)
      const seen = new Set()
      const rows = exam.rows.map((row, i) => {
        check(row && row.index === i+1 && !seen.has(row.id))
        const {id, index, answer} = row
        check(Number.isInteger(id) && id >= 0 && id < B.length)
        if (answer !== '') checkAnswer(id, answer)
        seen.add(id)
        return {id, index, answer}
      })
      return {at: exam.at, rows}
    })
    return {history, exams}
  }

  // A backup is a snapshot, not a delta. Re-importing it must not add attempts.
  function merge(incoming) {
    const history = {...state.history}
    for (const [id, item] of Object.entries(incoming.history)) {
      if (!history[id] || item.at > history[id].at) history[id] = item
    }
    const all = new Map([...incoming.exams, ...state.exams].map(e => [e.at, e]))
    const exams = [...all.values()].sort((a, b) => b.at - a.at).slice(0, limit)
    return {history, exams}
  }

  function encode(snapshot) {
    return JSON.stringify({...format, ...snapshot})
  }

  function save(snapshot, importing = false) {
    try {
      localStorage.setItem(key, encode(snapshot))
      warned = false
    } catch {
      if (importing) throw new Error('存储空间不足或不可用，导入未完成。')
      if (!warned) notify('保存失败，请在关闭页面前导出学习记录。')
      warned = true
    }
    state = snapshot
  }

  try {
    const saved = localStorage.getItem(key)
    if (saved) state = merge(parse(saved))
    else {
      const old = JSON.parse(localStorage.getItem('aiRecords') || '{}')
      B.forEach((_, id) => {
        if (old[id] !== 0 && old[id] !== 1) return
        state.history[id] = {wrong: 1 - old[id], tries: 1, last: null, at: 0, correct: !!old[id]}
      })
    }
  } catch {
    window.addEventListener('DOMContentLoaded', () => notify('无法读取学习记录，请检查浏览器存储设置。'))
  }

  window.addEventListener('storage', e => {
    if (e.key !== key || !e.newValue) return
    try { state = merge(parse(e.newValue)) }
    catch { notify('无法同步另一页面的学习记录，请刷新后重试。') }
  })

  return {
    get history() { return state.history },
    get exams() { return state.exams },
    answer(id, answer) {
      checkAnswer(id, answer)
      const old = state.history[id]
      const correct = answer === B[id].a
      const item = {
        wrong: (old?.wrong || 0) + Number(!correct),
        tries: (old?.tries || 0) + 1,
        last: answer, at: Date.now(), correct
      }
      save({...state, history: {...state.history, [id]: item}})
    },
    finish(rows) {
      const exam = {at: Date.now(), rows: rows.map(({id, index, answer}) => ({id, index, answer}))}
      save(merge({history: {}, exams: [exam]}))
      return exam
    },
    exportFile() {
      const link = document.createElement('a')
      const blob = new Blob([encode(state)], {type: 'application/json'})
      link.href = URL.createObjectURL(blob)
      link.download = '拾穗-学习记录-' + new Date().toISOString().slice(0, 10) + '.json'
      document.body.append(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(link.href), 60000)
    },
    async preview(file) {
      if (!file || file.size > 2 * 1024 * 1024) throw new Error('请选择 2 MB 以内的拾穗备份。')
      let text
      try { text = await file.text() }
      catch { throw new Error('读取文件失败，请下载到设备后重试。') }
      const backup = parse(text)
      return {
        count: Object.keys(backup.history).length,
        exams: backup.exams.length,
        apply: () => save(merge(backup), true)
      }
    }
  }
})()
