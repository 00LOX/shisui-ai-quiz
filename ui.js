const $ = id => document.getElementById(id)
const letters = 'ABCDEFGHIJ', types = ['单选','多选','判断'], points = [.5,2,.5]
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const paths = {
  history:'M3 11a9 9 0 1 1 2 7 M3 5v6h6 M12 7v5l3 2',
  sync:'M3 7h17l-4-4M21 17H4l4 4',
  moon:'M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  paper:'M8 5H4v16h16V5h-4 M8 3h8v4H8zM8 12h8m-8 4h5',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  mark:'M5 4q0-1 1-1h12q1 0 1 1v17l-7-5-7 5z M12 7v3m0 3v.1',
  arrow:'M4 12h16m-6-6 6 6-6 6', next:'M9 5l7 7-7 7', back:'M20 12H4m6-6-6 6 6 6',
  settings:'M3 7h5m4 0h9M3 17h10m4 0h4M12 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0 M17 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
  full:'M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6',
  shrink:'M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7v5l4 2',
  check:'M4 12l5 5L20 6', close:'M6 6l12 12M6 18 18 6',
  single:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  multi:'M9 3h12v12h-3M3 8h13v13H3z M6 14l2.5 2.5L13 12',
  judge:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M8 12l3 3 5-6',
  save:'M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5',
  upload:'M4 15v5h16v-5M12 15V3m-5 5 5-5 5 5',
  image:'M3 4h18v16H3z M3 17l6-6 4 4 3-3 5 5M16 8h.1',
  spark:'M10 4Q11 13 19 13Q11 14 10 22Q9 14 1 13Q9 12 10 4ZM19 2v6m-3-3h6',
  copy:'M8 8h12v13H8zM4 16V3h12',
  chart:'M4 19v-5m7 5V5m7 14V9'
}
function icon(name) {
  return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`
}
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon))
let toastTimer
function notify(message) {
  $('toast').textContent=message
  $('toast').hidden=false
  clearTimeout(toastTimer)
  toastTimer=setTimeout(()=>$('toast').hidden=true,3700)
}
function dialog(title,body) {
  const dlg=$('dlg')
  dlg.innerHTML=`<div class="row"><h2>${title}</h2><button class="plain" aria-label="关闭" id="close">${icon('close')}</button></div>${body}`
  $('close').onclick=()=>dlg.close()
  dlg.showModal()
  dlg.scrollTop=0
}
function theme(){
  const dark=document.documentElement.classList.contains('night')
  $('theme').innerHTML=icon(dark?'sun':'moon')
  $('theme').title=dark?'日间模式':'夜间模式'
  $('theme').setAttribute('aria-label',$('theme').title)
  document.querySelector('meta[name=theme-color]').content=dark?'#0e1919':'#f6f7f3'
}
$('theme').onclick=()=>{
  const dark=document.documentElement.classList.toggle('night')
  try{localStorage.studyTheme=dark?'dark':'light'}catch{}
  theme()
}
theme()
