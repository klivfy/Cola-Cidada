import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verifyPublic } from '../../scripts/verify-public.mjs';
import { contentSecurityPolicy } from '../../scripts/csp-from-headers.mjs';

const COMMIT = 'a'.repeat(40);
const csp = contentSecurityPolicy();

function fakeSite({ commit = COMMIT, cspHeader = csp, swCache = 'no-cache, no-store, must-revalidate', body = '<script type="module" src="/src/main.js"></script>' } = {}) {
  const routes = {
    '/version.json': () => new Response(JSON.stringify({ commit }), { headers: { 'content-type': 'application/json' } }),
    '/': () => new Response(body, { headers: {
      'content-security-policy': cspHeader,
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'strict-origin-when-cross-origin',
      'strict-transport-security': 'max-age=31536000; includeSubDomains',
      'x-frame-options': 'DENY',
      'cross-origin-opener-policy': 'same-origin',
      'permissions-policy': 'camera=(), microphone=(), geolocation=()',
    } }),
    '/sw.js': () => new Response('//sw', { headers: { 'cache-control': swCache, 'service-worker-allowed': '/' } }),
    '/manifest.webmanifest': () => new Response('{}', { headers: { 'content-type': 'application/manifest+json' } }),
  };
  return async (url) => routes[new URL(url).pathname]();
}

test('publicação correta passa na verificação', async () => {
  assert.deepEqual(await verifyPublic({ baseUrl: 'https://x.test', expectedCommit: COMMIT, fetchImpl: fakeSite() }), []);
});

test('verificação aponta commit diferente, CSP divergente e cache do service worker', async () => {
  const failures = await verifyPublic({
    baseUrl: 'https://x.test',
    expectedCommit: COMMIT,
    fetchImpl: fakeSite({ commit: 'b'.repeat(40), cspHeader: "default-src *", swCache: 'max-age=3600' }),
  });
  assert.equal(failures.length, 3);
  assert.match(failures.join('\n'), /commit publicado bbbbbbb difere do esperado aaaaaaa/);
  assert.match(failures.join('\n'), /Content-Security-Policy/);
  assert.match(failures.join('\n'), /sw\.js pode ficar em cache/);
});

test('falha de rede vira falha de verificação, não sucesso', async () => {
  const failures = await verifyPublic({ baseUrl: 'https://x.test', fetchImpl: async () => { throw new Error('ECONNRESET'); } });
  assert.equal(failures.length, 4);
});
