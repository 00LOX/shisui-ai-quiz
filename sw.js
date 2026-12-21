const name='shisui-'+self.registration.scope+'-focus14-v3', files=['index.html','180.png','192.png','512.png','manifest.webmanifest']
self.oninstall=e=>e.waitUntil(caches.open(name).then(c=>c.addAll(files.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting()))
self.onactivate=e=>e.waitUntil(self.clients.claim())
self.onfetch=e=>{
 const u=new URL(e.request.url),base=self.registration.scope
 if(e.request.method!='GET'||!u.href.startsWith(base))return
 const item=u.href.split('?')[0].slice(base.length)||'index.html'
 if(files.includes(item))e.respondWith(caches.open(name).then(c=>c.match(item)).then(r=>r||fetch(e.request)))
}