const PREFIX='bignumcalc-'+encodeURIComponent(new URL(self.registration.scope).pathname)+'-',VERSION=PREFIX+"a507557f26e",FILES=["./","./assets/index-B2Koqkwc.css","./assets/index-Dj-KWAmk.js","./index.html","./manifest.webmanifest","./orbit.svg"];
self.addEventListener('install',event=>event.waitUntil(caches.open(VERSION).then(cache=>cache.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith(PREFIX)&&key!==VERSION).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',event=>{const url=new URL(event.request.url),scope=new URL(self.registration.scope);
if(event.request.method!=='GET'||url.origin!==scope.origin||!url.pathname.startsWith(scope.pathname))return;
const known=FILES.some(file=>new URL(file,scope).href===url.href);
if(event.request.mode==='navigate'&&(url.pathname===scope.pathname||url.pathname===new URL('./index.html',scope).pathname)){event.respondWith(caches.open(VERSION).then(cache=>cache.match(new URL('./index.html',scope).href).then(hit=>hit||fetch(event.request))));return}
if(known)event.respondWith(caches.open(VERSION).then(cache=>cache.match(event.request).then(hit=>hit||fetch(event.request))))});