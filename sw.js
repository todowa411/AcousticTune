/* Oberfläche offline verfügbar halten. Testdateien laufen immer direkt (Safari braucht dafür Teilabrufe). */
const V='at-1.3.0',A=['./','index.html','app.css','js/core.js','js/worker.js','js/link.js','js/capture-worklet.js','js/app.js','manifest.webmanifest','icons/icon-192.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(A)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V&&x.startsWith('at-')).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.includes('/media/')||u.pathname.includes('/tv/'))return;
  e.respondWith(fetch(e.request).then(r=>{if(r.ok){const c=r.clone();caches.open(V).then(k=>k.put(e.request,c));}return r;}).catch(()=>caches.match(e.request,{ignoreSearch:true})));});
