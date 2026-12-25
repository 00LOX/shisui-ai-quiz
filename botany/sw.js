// Cache only this application’s static files. Leave other paths and user records untouched.
const cachePrefix='shisui-botany-web-'+self.registration.scope+'-';
const cacheName=cachePrefix+'beb101cebbe336'
const scope=self.registration.scope
const address=path=>new URL(path,scope).href
const assets=['index.html','manifest.webmanifest','apple.png','icon-192.png','icon-512.png']
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const files=await Promise.all(assets.map(async path=>{
  const res=await fetch(address(path),{cache:'no-store',credentials:'same-origin',redirect:'error'})
  if(!res.ok||res.type!=='basic')throw Error('missing file')
  if(path==='index.html'&&!(await res.clone().text()).includes('<meta name="shisui-phone" content="botany">'))throw Error('not the quiz')
  if(path==='manifest.webmanifest'&&(await res.clone().json()).name!=='拾穗 · 植物学离线版')throw Error('manifest')
  if(path.endsWith('.png')&&!res.headers.get('content-type')?.startsWith('image/png'))throw Error('icon')
  // Only the static public shell is cached, not the proxy's response headers.
  return [address(path),new Response(await res.blob(),{headers:{'Content-Type':res.headers.get('content-type')}})]
 }))
 const cache=await caches.open(cacheName)
 await Promise.all(files.map(([url,res])=>cache.put(url,res)))
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 await self.clients.claim()
 const old=(await caches.keys()).filter(k=>k.startsWith(cachePrefix)&&k!==cacheName)
 await Promise.all(old.map(k=>caches.delete(k)))
})()))
self.addEventListener('fetch',e=>{
 const req=e.request
 if(req.method!=='GET')return
 const u=new URL(req.url)
 if(u.origin!==self.location.origin||!u.href.startsWith(scope))return
 const file=u.pathname.slice(new URL(scope).pathname.length)||'index.html'
 if(file==='offline-check'){
  e.respondWith((async()=>{
   const cache=await caches.open(cacheName)
   const hits=await Promise.all(assets.map(q=>cache.match(address(q))))
   return hits.every(x=>x?.ok)?new Response('botany-phone-ok'):new Response('missing',{status:503})
  })())
 }else if(assets.includes(file)){
  e.respondWith((async()=>{
   const cache=await caches.open(cacheName)
   return (await cache.match(address(file)))||fetch(req)
  })())
 }
})
