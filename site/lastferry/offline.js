
        const prefix = 'merchant-app-';
        const version = prefix + "2042c1dc246ae3";
        const root = self.registration.scope;
        const shell = new URL('index.html', root).href;
        const files = ["LICENCEK.txt","assets/geometry-C1hwLgNl.js","assets/index-C-q4_Cb3.css","assets/index-fFgDk80e.js","assets/react-B-2Mlnb-.css","assets/react-BF7HCxtu.js","assets/renderer-B6oryvDh.js","assets/rolldown-runtime-BLXQ4ufn.js","assets/vollkorn-latin-600-normal-Bg0efxoh.woff2","assets/vollkorn-latin-600-normal-DxYBVd_6.woff","assets/vollkorn-latin-700-normal-Cm9hHOWn.woff","assets/vollkorn-latin-700-normal-k7v8UDQY.woff2","assets/vollkorn-latin-ext-600-normal-D4xdxtUa.woff","assets/vollkorn-latin-ext-600-normal-DfoPGkY8.woff2","assets/vollkorn-latin-ext-700-normal-DomnLNjg.woff2","assets/vollkorn-latin-ext-700-normal-yCiZwGkC.woff","foliage.webp","ground.webp","hang/revfalvi-hangulat.wav","icons.webp","index.html","malomfalva-menu.webp","map.webp","pergamen.webp"].map(path => new URL(path, root).href);
        const assets = new Set(files);
        self.addEventListener('install', event => {
          event.waitUntil(caches.open(version).then(cache => cache.addAll(files)).then(() => self.skipWaiting()));
        });
        self.addEventListener('activate', event => {
          event.waitUntil(caches.keys().then(keys => Promise.all(keys
            .filter(key => key.startsWith(prefix) && key !== version).map(key => caches.delete(key))))
            .then(() => self.clients.claim()));
        });
        self.addEventListener('fetch', event => {
          const request = event.request;
          if (request.method !== 'GET' || !request.url.startsWith(root)) return;
          if (request.mode === 'navigate') {
            event.respondWith(fetch(request).catch(() => caches.open(version).then(cache => cache.match(shell))));
          } else if (assets.has(request.url)) {
            event.respondWith(caches.open(version).then(cache => cache.match(request, { ignoreVary: true })).then(hit => hit || fetch(request)));
          }
        });
      