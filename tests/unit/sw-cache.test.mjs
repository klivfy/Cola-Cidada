// Ciclo de vida do cache offline (M27): só o próprio site entra, com limite, e a versão antiga é descartada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Tipo de conteúdo como a hospedagem devolve; com spa, todo caminho responde o index.html (modo single-page-application).
const typeOf = (url, spa) => {
  if (spa) return 'text/html; charset=utf-8';
  const path = new URL(url).pathname;
  if (/\.(jpe?g|png|webp)$/.test(path)) return 'image/jpeg';
  if (path.endsWith('.json')) return 'application/json';
  if (path.endsWith('.js')) return 'text/javascript';
  return 'text/html; charset=utf-8';
};

function loadSw({ spa = false, failFetch = false } = {}) {
  const listeners = {};
  const stores = new Map();
  const cacheOf = (name) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const m = stores.get(name);
    return {
      addAll: async (urls) => urls.forEach((u) => m.set(new URL(u, 'https://x.test').href, 'shell')),
      put: async (req, res) => { m.set(typeof req === 'string' ? req : req.url, res); },
      match: async (req) => {
        const k = typeof req === 'string' ? req : req.url;
        return m.has(k) ? m.get(k) : undefined;
      },
      keys: async () => [...m.keys()].map((url) => ({ url })),
      delete: async (r) => m.delete(r.url),
    };
  };
  const fetchCalls = [];
  const sandbox = {
    URL,
    Set,
    Promise,
    Date,
    Headers,
    Response,
    Blob,
    self: { location: { origin: 'https://x.test' }, addEventListener: (t, fn) => { listeners[t] = fn; }, skipWaiting() {}, clients: { claim() {} } },
    caches: {
      open: async (n) => cacheOf(n),
      match: async (r) => { for (const m of stores.values()) { const k = typeof r === 'string' ? r : r.url; if (m.has(k)) return m.get(k); } },
      keys: async () => [...stores.keys()],
      delete: async (n) => stores.delete(n),
    },
    fetch: async (r) => {
      fetchCalls.push(r.url);
      if (failFetch) throw new Error('offline');
      const type = typeOf(r.url, spa);
      return new Response('{}', { status: 200, headers: { 'content-type': type } });
    },
  };
  vm.runInNewContext(readFileSync(new URL('../../sw.js', import.meta.url), 'utf8'), sandbox);
  const request = (url, method = 'GET') => ({ url, method, mode: 'cors' });
  const fire = async (req) => {
    let p;
    listeners.fetch({ request: req, respondWith: (x) => { p = x; } });
    const res = await p;
    await new Promise((r) => setTimeout(r, 20));
    return res;
  };
  return { stores, fire, request, fetchCalls, listeners };
}

function cacheName() {
  const m = readFileSync(new URL('../../sw.js', import.meta.url), 'utf8').match(/CACHE_NAME = '([^']+)'/);
  return m[1];
}

function photosCacheName() {
  const m = readFileSync(new URL('../../sw.js', import.meta.url), 'utf8').match(/PHOTOS_CACHE = '([^']+)'/);
  return m[1];
}

test('outras origens e pedidos que não são GET não entram no cache', async () => {
  const sw = loadSw();
  await sw.fire(sw.request('https://apidatalake.tesouro.gov.br/x'));
  await sw.fire(sw.request('https://pncp.gov.br/y'));
  await sw.fire(sw.request('https://x.test/api', 'POST'));
  assert.equal(sw.stores.size, 0);
  assert.equal(sw.fetchCalls.length, 3);
});

test('arquivos do próprio site entram, mas o cache extra respeita o limite e mantém o shell', async () => {
  const sw = loadSw();
  await sw.listeners.install({ waitUntil: (p) => p });
  await new Promise((r) => setTimeout(r, 10));
  const shell = sw.stores.get(cacheName());
  const shellSize = shell.size;
  assert.ok(shellSize > 20, 'app shell instalado');
  for (let i = 0; i < 150; i += 1) await sw.fire(sw.request(`https://x.test/src/data/extra-${i}.json`));
  assert.equal(shell.size, shellSize + 40);
  assert.ok(!shell.has('https://x.test/src/data/extra-0.json'), 'o JSON mais antigo saiu');
  assert.ok(shell.has('https://x.test/src/data/extra-149.json'), 'o JSON mais novo ficou');
  for (let i = 0; i < 70; i += 1) await sw.fire(sw.request(`https://x.test/src/views/extra-${i}.js`));
  const code = [...shell.keys()].filter((url) => url.includes('/src/views/extra-'));
  const json = [...shell.keys()].filter((url) => url.includes('/src/data/extra-'));
  assert.equal(code.length, 60, 'o código extra respeita o próprio limite');
  assert.equal(json.length, 40, 'o JSON não foi expulso pelo código');
});

test('JSON guardado registra a data e, vencido, não volta do cache quando a rede falha', async () => {
  const sw = loadSw();
  await sw.listeners.install({ waitUntil: (p) => p });
  await new Promise((r) => setTimeout(r, 10));
  await sw.fire(sw.request('https://x.test/src/data/velho.json'));
  const shell = sw.stores.get(cacheName());
  const cached = shell.get('https://x.test/src/data/velho.json');
  assert.ok(cached?.headers?.get('x-monitor-cached-at'), 'o JSON guardado registra quando entrou');

  const expired = loadSw({ failFetch: true });
  const old = new Response('{"geradoEm":"2026-01-01"}', {
    status: 200,
    headers: { 'content-type': 'application/json', 'x-monitor-cached-at': String(Date.now() - 46 * 24 * 60 * 60 * 1000) },
  });
  expired.stores.set(cacheName(), new Map([['https://x.test/src/data/velho.json', old]]));
  assert.equal(await expired.fire(expired.request('https://x.test/src/data/velho.json')), null);

  const fresh = loadSw({ failFetch: true });
  const recent = new Response('{"geradoEm":"2026-12-20"}', {
    status: 200,
    headers: { 'content-type': 'application/json', 'x-monitor-cached-at': String(Date.now()) },
  });
  fresh.stores.set(cacheName(), new Map([['https://x.test/src/data/novo.json', recent]]));
  await fresh.fire(fresh.request('https://x.test/src/data/novo.json'));
});

test('fotos e bandeiras usam cache próprio e não expulsam o shell', async () => {
  const sw = loadSw();
  await sw.listeners.install({ waitUntil: (p) => p });
  await new Promise((r) => setTimeout(r, 10));
  const shell = sw.stores.get(cacheName());
  const shellSize = shell.size;
  for (let i = 0; i < 450; i += 1) await sw.fire(sw.request(`https://x.test/fotos/tse/extra-${i}.jpg`));
  assert.equal(shell.size, shellSize, 'shell intacto após carregar fotos');
  const photos = sw.stores.get(photosCacheName());
  assert.ok(photos, 'cache de fotos aberto');
  assert.equal(photos.size, 400);
  assert.ok(!photos.has('https://x.test/fotos/tse/extra-0.jpg'), 'foto antiga saiu do cache de mídia');
  assert.ok(photos.has('https://x.test/fotos/tse/extra-449.jpg'), 'foto nova ficou');
});

test('shell em cache não volta à rede; JSON continua revalidando', async () => {
  const sw = loadSw();
  await sw.listeners.install({ waitUntil: (p) => p });
  await new Promise((r) => setTimeout(r, 10));
  const before = sw.fetchCalls.length;
  await sw.fire(sw.request('https://x.test/src/main.js'));
  assert.equal(sw.fetchCalls.length, before, 'JS do shell não revalida');
  await sw.fire(sw.request('https://x.test/src/data/executivo.json'));
  assert.equal(sw.fetchCalls.length, before + 1, 'JSON continua indo à rede');
});

test('ao ativar, versões antigas do cache são apagadas', async () => {
  const sw = loadSw();
  sw.stores.set('monitor-cidadao-v1', new Map());
  let done;
  sw.listeners.activate({ waitUntil: (p) => { done = p; } });
  await done;
  assert.ok(![...sw.stores.keys()].includes('monitor-cidadao-v1'));
});

test('o index.html da hospedagem (caminho inexistente) não entra no cache como foto, JSON ou módulo', async () => {
  const sw = loadSw({ spa: true });
  await sw.listeners.install({ waitUntil: (p) => p });
  await new Promise((r) => setTimeout(r, 10));
  const shell = sw.stores.get(cacheName());
  const shellSize = shell.size;
  await sw.fire(sw.request('https://x.test/fotos/tse/2024/nao-existe.jpg'));
  await sw.fire(sw.request('https://x.test/src/data/cidades/zz.json'));
  await sw.fire(sw.request('https://x.test/src/nao-existe.js'));
  assert.equal(shell.size, shellSize, 'nada novo no cache do app');
  assert.equal(sw.stores.get(photosCacheName())?.size ?? 0, 0, 'nada no cache de fotos');
  // A navegação para a raiz continua guardada: é o próprio app.
  await sw.fire({ url: 'https://x.test/index.html', method: 'GET', mode: 'navigate' });
  assert.ok(shell.has('/') || shell.has('https://x.test/'), 'página raiz segue no cache');
});
