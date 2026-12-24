const CACHE_NAME = 'monitor-cidadao-v92';
// Fotos/bandeiras em cache separado: não competem com o shell nem com JSON no limite de runtime.
const PHOTOS_CACHE = 'monitor-cidadao-fotos-v69';
// Orçamento do cache extra, por tipo. Um tipo cheio não expulsa o outro; o app shell fica.
const RUNTIME_LIMITS = { json: 40, codigo: 60, outro: 20 };
const MAX_PHOTO_ENTRIES = 400;
// JSON público mais velho que isto não é servido do cache: a tela pede de novo, ou diz que não carregou.
const DATA_MAX_AGE_MS = 45 * 24 * 60 * 60 * 1000;
const CACHED_AT = 'x-monitor-cached-at';
// Shell mínimo para a rota padrão (Painel). Demais views/JSON pesados entram sob demanda.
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
  '/src/api.js',
  '/src/legislature.js',
  '/src/judiciario.js',
  '/src/data/federation.js',
  '/src/data/simbolos.js',
  '/src/simbolos.js',
  '/src/creditos.js',
  '/src/glossary.js',
  '/src/refresh.js',
  '/src/visit.js',
  '/src/provenance.js',
  '/src/saved-views.js',
  '/src/data/executivo.json',
  '/src/data/stf.json',
  '/src/data/entes.json',
  '/src/directory.js',
  '/src/contas.js',
  '/src/orcamento.js',
  '/src/justica-numeros.js',
  '/src/alerts.js',
  '/src/votes.js',
  '/src/views/painel.js',
];

// A hospedagem responde 200 com o index.html para qualquer caminho que não existe (modo SPA). Essa página não pode
// entrar no cache no lugar de uma foto, de um JSON ou de um módulo: ficaria servida offline como se fosse o arquivo.
const isHtml = (res) => (res.headers.get('content-type') || '').includes('text/html');
const cacheable = (request, res) => res.ok && (!isHtml(res) || request.mode === 'navigate' || new URL(request.url).pathname === '/');
const isImage = (res) => res.ok && (res.headers.get('content-type') || '').startsWith('image/');

const isMediaAsset = (pathname) => /^\/(fotos|partidos|bandeiras)\//.test(pathname);
// Shell versionado pelo CACHE_NAME: na visita seguinte sai do cache, sem nova ida à rede.
// JSON em /src/data/ continua stale-while-revalidate, para a atualização de dados aparecer sem esperar o SW.
const isShellAsset = (pathname) =>
  pathname === '/' ||
  pathname === '/manifest.webmanifest' ||
  pathname === '/icon.svg' ||
  pathname === '/apple-touch-icon.png' ||
  pathname.startsWith('/fonts/') ||
  (pathname.startsWith('/src/') && !pathname.startsWith('/src/data/'));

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
      const keep = new Set([CACHE_NAME, PHOTOS_CACHE]);
      return Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k)));
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);

  // Congresso: só rede (o app já tem cache em memória com TTL de 5 min).
  // Evita cache SW eterno que incha e serve voto velho após "Atualizar".
  if (url.hostname.includes('camara.leg.br') || url.hostname.includes('senado.leg.br')) {
    e.respondWith(fetch(e.request));
    return;
  }

  // A hospedagem pode redirecionar /index.html. Use a página raiz também para esse acesso offline.
  const isIndexNavigation = e.request.mode === 'navigate' && url.origin === self.location.origin && url.pathname === '/index.html';
  const cacheKey = isIndexNavigation ? '/' : e.request;

  // Só o próprio site entra no cache: dados de outras origens (Tesouro, PNCP, Commons) vêm sempre da rede, para nunca
  // aparecerem offline como se fossem consulta recente. Pedidos que não são GET também passam direto.
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) {
    e.respondWith(fetch(e.request));
    return;
  }

  // Fotos e bandeiras: cache próprio, para não expulsar o shell/JSON do runtime.
  if (isMediaAsset(url.pathname)) {
    e.respondWith(
      caches.open(PHOTOS_CACHE).then(async (cache) => {
        const cached = await cache.match(e.request);
        const network = fetch(e.request)
          .then(async (networkRes) => {
            if (isImage(networkRes)) {
              await cache.put(e.request, networkRes.clone());
              await trimPhotoCache(cache);
            }
            return networkRes;
          })
          .catch(() => cached);
        return cached || network;
      })
    );
    return;
  }

  if (isShellAsset(url.pathname) || isIndexNavigation) {
    e.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(cacheKey);
        if (cached) return cached;
        const networkRes = await fetch(e.request);
        if (cacheable(e.request, networkRes)) {
          await cache.put(cacheKey === '/' ? '/' : e.request, networkRes.clone());
          await trimRuntime(cache);
        }
        return networkRes;
      })
    );
    return;
  }

  // JSON e demais arquivos do site: Stale-While-Revalidate, com validade para o JSON.
  e.respondWith(
    caches.match(cacheKey).then((cached) => {
      const usable = cached && dataStillFresh(cached, url.pathname) ? cached : null;
      const fetchPromise = fetch(e.request)
        .then(async (networkRes) => {
          if (cacheable(e.request, networkRes)) {
            const stored = await stampCacheTime(networkRes.clone());
            const cache = await caches.open(CACHE_NAME);
            await cache.put(e.request, stored);
            await trimRuntime(cache);
          }
          return networkRes;
        })
        .catch(() => usable);
      return usable || fetchPromise;
    })
  );
});

function runtimeKind(pathname) {
  if (pathname.startsWith('/src/data/') || pathname.endsWith('.json')) return 'json';
  if (pathname.endsWith('.js') || pathname.endsWith('.css')) return 'codigo';
  return 'outro';
}

function dataStillFresh(cached, pathname) {
  if (runtimeKind(pathname) !== 'json') return true;
  const at = Number(cached.headers?.get?.(CACHED_AT));
  if (!at) return true;
  return Date.now() - at < DATA_MAX_AGE_MS;
}

async function stampCacheTime(res) {
  if (!res?.headers || typeof Response !== 'function') return res;
  const headers = new Headers(res.headers);
  headers.set(CACHED_AT, String(Date.now()));
  const body = await res.blob();
  return new Response(body, { status: res.status, statusText: res.statusText, headers });
}

/** Mantém o cache limitado por tipo: o app shell fica; o extra mais antigo de cada tipo sai quando passa do limite. */
async function trimRuntime(cache) {
  const shell = new Set(APP_SHELL);
  const pathOf = (url) => new URL(url, self.location.origin).pathname;
  const extras = (await cache.keys()).filter((r) => !shell.has(pathOf(r.url)));
  for (const [kind, limit] of Object.entries(RUNTIME_LIMITS)) {
    const group = extras.filter((r) => runtimeKind(pathOf(r.url)) === kind);
    const excess = group.length - limit;
    if (excess > 0) await Promise.all(group.slice(0, excess).map((r) => cache.delete(r)));
  }
}

async function trimPhotoCache(cache) {
  const keys = await cache.keys();
  const excess = keys.length - MAX_PHOTO_ENTRIES;
  if (excess > 0) await Promise.all(keys.slice(0, excess).map((r) => cache.delete(r)));
}
