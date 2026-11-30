const V='scanner-v11', F=['./','index.html','app.js','manifest.json','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('scanner-')&&n!==V).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
// guarda os arquivos do OCR baixados do jsDelivr para os próximos usos
self.addEventListener('fetch',e=>e.respondWith(caches.match(e.request).then(r=>r||fetch(e.request).then(res=>{
  if(e.request.url.startsWith('https://cdn.jsdelivr.net/npm/')&&res.ok){const c=res.clone();e.waitUntil(caches.open('ocr-v1').then(k=>k.put(e.request,c)))}
  return res}))));
