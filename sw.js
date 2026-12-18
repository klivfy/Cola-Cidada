const CACHE_NAME = 'monitor-cidadao-v50';
const APP_SHELL = [
  '/',
  '/manifest.webmanifest',
  '/icon.svg',
  '/fonts/material-symbols.woff2',
  '/fonts/public-sans-latin.woff2',
  '/fonts/public-sans-latin-ext.woff2',
  '/fonts/archivo-latin.woff2',
  '/fonts/archivo-latin-ext.woff2',
  '/src/styles.css',
  '/src/utilities.css',
  '/src/dynamic.js',
  '/src/brand.js',
  '/src/main.js',
  '/src/store.js',
  '/src/urls.js',
  '/src/ui.js',
  '/src/motion.js',
  '/src/plenary.js',
  '/src/views/plenaryPanel.js',
  '/src/api.js',
  '/src/legislature.js',
  '/src/votes.js',
  '/src/share.js',
  '/src/dossier.js',
  '/src/glossary.js',
  '/src/analysis.js',
  '/src/data/federation.js',
  '/src/data/simbolos.js',
  '/src/simbolos.js',
  '/src/creditos.js',
  '/src/refresh.js',
  '/src/data/executivo.json',
  '/src/data/stf.json',
  '/src/data/entes.json',
  '/src/data/cidades.json',
  '/src/data/prefeitos-cidades.json',
  '/src/data/ceaps.json',
  '/src/data/poderes.json',
  '/src/data/cnpjs.json',
  '/src/directory.js',
  '/src/contas.js',
  '/src/alerts.js',
  '/src/views/painel.js',
  '/src/views/poderes.js',
  '/src/poderes.js',
  '/src/views/alertas.js',
  '/src/views/comparador.js',
  '/src/views/inicio.js',
  '/src/views/perfil.js',
  '/src/views/politicos.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(APP_SHELL);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);

  // APIs do Congresso (Câmara e Senado): Network-First com fallback para Cache
  if (url.hostname.includes('camara.leg.br') || url.hostname.includes('senado.leg.br')) {
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          if (res.ok) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(e.request, clone));
          }
          return res;
        })
        .catch(() => caches.match(e.request))
    );
    return;
  }

  // A hospedagem pode redirecionar /index.html. Use a página raiz também para esse acesso offline.
  const isIndexNavigation = e.request.mode === 'navigate' && url.origin === self.location.origin && url.pathname === '/index.html';
  const cacheKey = isIndexNavigation ? '/' : e.request;

  // App Shell estático: Stale-While-Revalidate
  e.respondWith(
    caches.match(cacheKey).then((cached) => {
      const fetchPromise = fetch(e.request).then((networkRes) => {
        if (networkRes.ok) {
          const clone = networkRes.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(e.request, clone));
        }
        return networkRes;
      }).catch(() => cached);

      return cached || fetchPromise;
    })
  );
});
