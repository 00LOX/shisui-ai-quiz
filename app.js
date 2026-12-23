const official = [26,8,15,26,14,11], quantities = [80,20,40]
const quota = [[22,5,12,21,10,10],[5,2,3,5,3,2],[10,3,6,11,6,4]]
let weights = official.slice(), mode = 'focus', kind = -1
const all = B.map((_,i)=>i)
// Preserve bank IDs for old records. Some stems differ only by blank markers or punctuation.
const stems = B.map(x=>x.q.replace(/[\s()（）?？。:：]/g,''))
const variants = new Map()
stems.forEach((stem,id)=>{
  if(!variants.has(stem))variants.set(stem,[])
  variants.get(stem).push(id)
})
const fresh = id => variants.get(stems[id]).every(i=>!records.history[i])
function distinct(ids){
  const used=new Set()
  return ids.filter(id=>{
    if(used.has(stems[id]))return false
    used.add(stems[id])
    return true
  })
}
const wrongIds = () => all.filter(id => records.history[id]?.correct === false)
const standard = () => weights.join() === official.join()
const main = $('content')

function shuffle(list) {
  for (let i=list.length-1; i>0; i--) {
    const j=Math.floor(Math.random()*(i+1))
    ;[list[i],list[j]]=[list[j],list[i]]
  }
  return list
}

function selectPage(page) {
  document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-current',b.dataset.page===page?'page':'false'))
  $('badge').textContent=wrongIds().length || ''
  scrollTo(0,0)
}
function showPage(page) {
  selectPage(page)
  if(page==='errors') return errorBook()
  if(page==='practice') return practice()
  dashboard()
}
document.querySelectorAll('[data-page]').forEach(el=>el.onclick=()=>showPage(el.dataset.page))

function dashboard() {
  const n=Object.keys(records.history).length, wrong=wrongIds().length
  const percent=n?Math.round((n-wrong)/n*100):0
  const last=records.exams[0]
  main.innerHTML=`
    <section class="hero">
      <span class="eyebrow"><span></span>${standard()?'课件标准组卷':'自定义章节权重'}</span>
      <h1>人工智能通识</h1>
      <div class="metrics"><span><b>140</b> 题</span><span><b>100</b> 分</span><span><b>60</b> 分钟</span></div>
      <button id="begin">开始考试 ${icon('arrow')}</button>
    </section>
    <div class="grid">
      <section class="box">
        <div class="row"><h2>试卷结构</h2><button id="setup" class="text">${icon('settings')}章节权重</button></div>
        ${types.map((t,i)=>`<div class="structure">
          <b class="line"><i class="chip c${i}">${icon(['single','multi','judge'][i])}</i>${t}题</b>
          <span>${quantities[i]} 题 × ${points[i]} 分</span><b>${quantities[i]*points[i]} 分</b>
        </div>`).join('')}
      </section>
      <section class="box">
        <div class="row"><h2>学习进度</h2><button class="text" id="toPractice">去刷题 ${icon('next')}</button></div>
        <div class="stats">
          <div class="ring" style="--value:${percent}%"><div><b>${n?percent+'%':'—'}</b><small>正确率</small></div></div>
          <div class="totals"><div class="row"><span>已练</span><b>${n} <small>题</small></b></div>
          <div class="row"><span>剩余新题</span><b>${distinct(all.filter(fresh)).length}</b></div>
          <div class="row"><span>错题</span><b class="red">${wrong}</b></div></div>
        </div>
      </section>
    </div>
    ${last?`<button id="latest" class="box row"><span>最近考试　<b>${grade(last.rows).score} 分</b></span><span class="line">查看复盘 ${icon('next')}</span></button>`:''}`
  $('begin').onclick=beginExam
  $('setup').onclick=setup
  $('toPractice').onclick=()=>showPage('practice')
  if(last) $('latest').onclick=()=>results(last)
}

function setup() {
  dialog('章节权重',`<p>课件第 10 页规定第 1、4 章共占 52 分。自定义后按相对权重抽题，本次打开有效。</p>
    ${weights.map((n,i)=>`<label class="row weight">第 ${i+1} 章<input type="number" min="0" max="100" value="${n}"></label>`).join('')}
    <div class="row buttons"><button id="restore">恢复默认</button><button id="apply" class="primary">保存设置</button></div>`)
  $('restore').onclick=()=>{weights=official.slice();$('dlg').close();dashboard()}
  $('apply').onclick=()=>{
    const values=Array.from($('dlg').querySelectorAll('input'),el=>el.valueAsNumber)
    if(!values.some(Boolean)||values.some(n=>!Number.isFinite(n)||n<0||n>100))return alert('请填写 0–100，至少一章大于 0')
    weights=values
    $('dlg').close()
    dashboard()
  }
}

function drawPaper() {
  const paper=[], used=new Set()
  for(const t of [0,1,2]){
    const groups=weights.map((_,c)=>shuffle(all.filter(id=>B[id].t===t && +B[id].c===c+1))
      .sort((a,b)=>Number(fresh(b))-Number(fresh(a))))
    const section=[]
    if(standard()){
      groups.forEach((g,i)=>{
        const selected=distinct(g.filter(id=>!used.has(stems[id]))).slice(0,quota[t][i])
        for(const id of selected)used.add(stems[id])
        section.push(...selected)
      })
    } else {
      while(section.length<quantities[t]){
        for(const g of groups)while(g.length && used.has(stems[g[0]]))g.shift()
        const hasNew=groups.some((g,i)=>weights[i] && g.length && fresh(g[0]))
        const available=weights.map((v,i)=>groups[i].length && (!hasNew||fresh(groups[i][0]))?v:0)
        const sum=available.reduce((a,b)=>a+b,0)
        if(!sum) break
        let r=Math.random()*sum
        const j=available.findIndex(v=>(r-=v)<0)
        const id=groups[j].shift()
        used.add(stems[id])
        section.push(id)
      }
    }
    if(section.length!==quantities[t])throw new Error(types[t]+'题数量不足，请增加参与组卷的章节。')
    paper.push(...shuffle(section))
  }
  return paper
}
function beginExam(){
  let ids
  try{ids=drawPaper()}catch(e){return alert(e.message)}
  const reused=ids.filter(id=>!fresh(id)).length
  if(!reused)return launch(ids,'模拟考试',null,true)
  dialog('新题不足',`<p>按当前组卷比例，140 题中有 ${140-reused} 道新题，还需补入 ${reused} 道做过的题。</p>
    <div class="line buttons"><button id="onlyNew">只练新题</button><button id="allow" class="primary">补入旧题开考</button></div>`)
  $('allow').onclick=()=>{$('dlg').close();launch(ids,'模拟考试',null,true)}
  $('onlyNew').onclick=()=>{$('dlg').close();mode='all';kind=-1;showPage('practice')}
}

function practice(){
  const pool=all.filter(id=>(kind===-1 || B[id].t===kind) &&
    (mode==='all'||(mode==='focus'?[1,4].includes(+B[id].c):B[id].c===mode)))
  const unseen=distinct(shuffle(pool.filter(fresh))), total=distinct(pool).length
  const choices=[['focus','重点刷题 · 第 1＋4 章'],['all','全部题库'],...official.map((_,i)=>[String(i+1),'第 '+(i+1)+' 章'])]
  main.innerHTML=`<section class="box practice">
    <div class="row"><h2>新题练习</h2><span class="tag">已答题自动去重</span></div>
    <div class="filters">
      <select id="mode" aria-label="练习范围">${choices.map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select>
      <select id="kind" aria-label="题型"><option value="-1">全部题型</option>${types.map((t,i)=>`<option value="${i}">${t}题</option>`).join('')}</select>
    </div>
    <p>剩余新题 <strong>${unseen.length}</strong> / ${total} 题</p>
    <div class="track"><div style="width:${100*(total-unseen.length)/total}%"></div></div>
    <div class="row buttons">
      <span>${unseen.length?'每组最多 20 题，错题可单独重练。':'本组新题已练完，试试其他章节或复习错题。'}</span>
      <button id="train" class="primary">${unseen.length?'开始练习 · '+Math.min(unseen.length,20)+' 题':'查看错题本'} ${icon('arrow')}</button>
    </div></section>`
  $('mode').value=mode
  $('kind').value=kind
  $('mode').onchange=()=>{mode=$('mode').value;practice()}
  $('kind').onchange=()=>{kind=+$('kind').value;practice()}
  $('train').onclick=()=>{
    const list=shuffle(unseen.filter(fresh))
    if(!list.length)return showPage('errors')
    let ids=list.slice(0,20)
    if(mode==='focus'){
      const a=list.filter(id=>B[id].c==='1'), b=list.filter(id=>B[id].c==='4')
      ids=[]
      while(ids.length<20 && (a.length||b.length)){
        if(a.length)ids.push(a.pop())
        if(b.length&&ids.length<20)ids.push(b.pop())
      }
    }
    launch(ids,'新题练习',()=>showPage('practice'))
  }
}

let session=null
const inFull=()=>document.fullscreenElement||document.webkitFullscreenElement
const requestFull=document.documentElement.requestFullscreen||document.documentElement.webkitRequestFullscreen
function fullButton(){
  const on=inFull()
  $('full').hidden=!requestFull || (!document.fullscreenEnabled && !document.webkitFullscreenEnabled)
  $('full').innerHTML=icon(on?'shrink':'full')
  $('full').title=on?'退出全屏':'进入全屏'
  $('full').setAttribute('aria-label',$('full').title)
}
async function full(on){
  try {
    if(on && !inFull())await requestFull?.call(document.documentElement)
    if(!on && inFull())await (document.exitFullscreen||document.webkitExitFullscreen).call(document)
  } catch {} // Unsupported Safari versions still get the viewport-filling desk.
  fullButton()
}
$('full').onclick=()=>full(!inFull())
for(const name of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(name,fullButton)

function launch(ids,label,back,exam=false){
  if(!ids.length)return
  session={label, back, exam, end:exam?Date.now()+3600000:0, pos:0, sel:'',
    rows:ids.map((id,i)=>({id,index:i+1,answer:''}))}
  $('home').hidden=true
  $('session').hidden=false
  document.body.classList.add('active')
  $('hand').textContent=exam?'交卷':'结束练习'
  $('clock').textContent=label
  tick()
  renderQuestion()
  full(true)
}
function tick(){
  if(!session?.exam)return
  const seconds=Math.ceil((session.end-Date.now())/1000)
  if(seconds<=0)return finish()
  $('clock').innerHTML=icon('clock')+[Math.floor(seconds/60),seconds%60].map(n=>String(n).padStart(2,'0')).join(':')
}
setInterval(tick,500)
document.addEventListener('visibilitychange',tick)
$('hand').onclick=()=>{
  if(!session.exam)return finish()
  const left=session.rows.filter(r=>!r.answer).length
  dialog('确认交卷？',`<p>${left?'还有 '+left+' 题未确认，未答题计 0 分。':'已完成全部题目。'}</p>
    <div class="row buttons"><button id="resume">继续答题</button><button id="finish" class="primary">确认交卷</button></div>`)
  $('resume').onclick=()=>$('dlg').close()
  $('finish').onclick=finish
}
function finish(){
  if(!session)return
  const {exam,back,rows}=session
  session=null
  $('dlg').close()
  $('session').hidden=true
  document.body.classList.remove('active')
  $('home').hidden=false
  full(false)
  if(exam)return results(records.finish(rows))
  const answered=rows.filter(r=>r.answer)
  back()
  if(answered.length){
    const wrong=answered.filter(r=>r.answer!==B[r.id].a)
    dialog('本轮练习',`<p>已答 ${answered.length} 题，答对 ${answered.length-wrong.length} 题，答错 ${wrong.length} 题。</p>
      <div class="row buttons"><button id="return">返回</button>${wrong.length?'<button class="primary" id="reviewBatch">查看本轮错题</button>':''}</div>`)
    $('return').onclick=()=>$('dlg').close()
    if(wrong.length)$('reviewBatch').onclick=()=>{$('dlg').close();review(wrong,'本轮错题')}
  }
}
function answerText(x,answer){
  if(answer===null)return '无选项记录'
  if(!answer)return '未答'
  return x.t===2?x.o[letters.indexOf(answer)]:answer
}

function renderQuestion(){
  const {rows,pos,exam,sel}=session
  const {id,answer}=rows[pos], x=B[id]
  $('counter').innerHTML=`<b>${pos+1}</b> / ${rows.length}`
  $('progress').style.width=100*(pos+Number(!!answer))/rows.length+'%'
  $('meta').innerHTML=`<span class="tag">${types[x.t]}题</span>第 ${x.c} 章${exam?' · '+points[x.t]+' 分':''}`
  $('title').textContent=x.q
  $('options').classList.toggle('many',x.o.length>4)
  $('options').innerHTML=x.o.map((v,i)=>{
    const l=letters[i], picked=sel.includes(l), good=answer && x.a.includes(l)
    const state=answer?(good?'good':picked?'bad':''):(picked?'on':'')
    return `<button class="opt ${state}" aria-pressed="${picked}" data-choice="${i}" ${answer?'disabled':''}>
      <b>${l}</b><span>${esc(v)}</span>${good||picked?icon(state==='bad'?'close':'check'):''}</button>`
  }).join('')
  $('go').disabled=!sel
  $('go').innerHTML=answer?(pos+1===rows.length?'查看结果':'下一题')+icon('arrow'):'确认答案'
  $('analysis').hidden=!answer
  if(answer){
    const correct=answer===x.a
    $('feedback').innerHTML=`<b class="${correct?'green':'red'}">${correct?'答对了':'答错了'}</b>
      <span>答案 ${answerText(x,x.a)}</span><button class="text" id="detail">解析</button>`
    const text=esc(x.e||hint(x,answer))
    $('analysis').innerHTML=`<b>解析</b>　${text}`
    $('detail').onclick=()=>dialog('答案解析',`<p>${text}</p>`)
  }else{
    $('feedback').textContent=x.t===1?'可选多项，全部选对才得分':'请选择一项'
  }
  fitQuestion()
  $('question').scrollTop=0
}

// Keep the action row stationary. If only the explanation overflows, open it on demand.
function fitQuestion(){
  if(!session)return
  const q=$('question'), a=$('analysis')
  const done=!!session.rows[session.pos].answer
  q.classList.remove('compact','dense')
  const overflow=()=>q.scrollHeight>q.clientHeight+1
  a.hidden=true
  for(const size of ['compact','dense'])if(overflow())q.classList.add(size)
  if(done){
    a.hidden=false
    if(overflow())a.hidden=true
    $('detail').hidden=!a.hidden
  }
}
new ResizeObserver(fitQuestion).observe($('question'))
function pick(i){
  if(!session)return
  const row=session.rows[session.pos], x=B[row.id], l=letters[i]
  if(row.answer||i<0||i>=x.o.length)return
  const sel=session.sel
  session.sel=x.t!==1?l:sel.includes(l)?sel.replace(l,''):[...sel,l].sort().join('')
  renderQuestion()
}
$('options').onclick=e=>{
  const el=e.target.closest('button')
  if(el)pick(+el.dataset.choice)
}
function submitQ(){
  if(!session||!session.sel)return
  if(session.exam&&Date.now()>=session.end)return finish()
  const row=session.rows[session.pos]
  if(row.answer){
    if(++session.pos===session.rows.length)return finish()
    session.sel=''
  }else{
    row.answer=session.sel
    records.answer(row.id,row.answer)
  }
  renderQuestion()
}
$('go').onclick=submitQ
document.onkeydown=e=>{
  if(!session||$('dlg').open||e.repeat||e.metaKey||e.ctrlKey||e.altKey)return
  if(e.code==='Space'){e.preventDefault();submitQ()}
  else if(/^[1-9]$/.test(e.key))pick(+e.key-1)
  else if(/^[a-h]$/i.test(e.key))pick(letters.indexOf(e.key.toUpperCase()))
}
