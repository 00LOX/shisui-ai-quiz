const prefix='shisui-'+self.registration.scope+'-'
const name=prefix+'review-v1'
const files=['index.html','180.png','192.png','512.png','manifest.webmanifest','style.css',
  'bank.js','ui.js','storage.js','planner.js','cards.js','app.js','review.js','field.webp']
self.oninstall=e=>e.waitUntil(caches.open(name)
  .then(c=>c.addAll(files.map(f=>new Request(f,{cache:'reload'}))))
  .then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil((async()=>{
  await self.clients.claim()
  const keys=await caches.keys()
  await Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==name).map(k=>caches.delete(k)))
})())
self.onfetch=e=>{
  const u=new URL(e.request.url),base=self.registration.scope
  if(e.request.method!=='GET'||!u.href.startsWith(base))return
  const item=u.href.split('?')[0].slice(base.length)||'index.html'
  if(files.includes(item))e.respondWith(caches.open(name).then(c=>c.match(item)).then(r=>r||fetch(e.request)))
}
