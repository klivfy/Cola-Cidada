// Verifica a publicação real: commit servido, cabeçalhos (CSP de `_headers`), service worker e manifesto.
// Uso: node scripts/verify-public.mjs [URL] [COMMIT_ESPERADO]
//   URL padrão: https://monitor-cidadao.com.br · COMMIT_ESPERADO padrão: GITHUB_SHA (se definido).
import { fileURLToPath } from 'node:url';
import { contentSecurityPolicy } from './csp-from-headers.mjs';

const DEFAULT_URL = 'https://monitor-cidadao.com.br';

/**
 * @param {{ baseUrl?: string, expectedCommit?: string, fetchImpl?: typeof fetch, csp?: string, retries?: number, delayMs?: number }} options
 * @returns {Promise<string[]>} lista de falhas (vazia = publicação confere)
 */
export async function verifyPublic({
  baseUrl = DEFAULT_URL,
  expectedCommit = '',
  fetchImpl = fetch,
  csp = contentSecurityPolicy(),
  retries = 1,
  delayMs = 0,
} = {}) {
  const base = baseUrl.replace(/\/$/, '');
  const failures = [];
  const get = async (path) => {
    let last;
    for (let attempt = 0; attempt < retries; attempt += 1) {
      try {
        const response = await fetchImpl(`${base}${path}`, { redirect: 'follow', headers: { 'Cache-Control': 'no-cache' } });
        if (response.status < 500) return response;
        last = new Error(`HTTP ${response.status}`);
      } catch (error) {
        last = error;
      }
      if (delayMs) await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
    throw last;
  };

  // 1. Revisão publicada
  try {
    const response = await get('/version.json');
    const info = response.ok ? await response.json() : null;
    if (!info?.commit) failures.push('/version.json ausente ou sem commit');
    else if (expectedCommit && info.commit !== expectedCommit.toLowerCase()) {
      failures.push(`commit publicado ${info.commit.slice(0, 7)} difere do esperado ${expectedCommit.slice(0, 7)}`);
    }
  } catch (error) {
    failures.push(`/version.json inacessível: ${error.message}`);
  }

  // 2. Cabeçalhos na raiz
  try {
    const response = await get('/');
    if (!response.ok) failures.push(`/ respondeu HTTP ${response.status}`);
    const h = response.headers;
    if (h.get('content-security-policy') !== csp) failures.push('Content-Security-Policy diferente de _headers');
    if ((h.get('x-content-type-options') || '').toLowerCase() !== 'nosniff') failures.push('X-Content-Type-Options não é nosniff');
    if (h.get('referrer-policy') !== 'strict-origin-when-cross-origin') failures.push('Referrer-Policy inesperada');
    if (!/max-age=31536000/.test(h.get('strict-transport-security') || '')) failures.push('Strict-Transport-Security ausente ou curto');
    if ((h.get('x-frame-options') || '').toUpperCase() !== 'DENY') failures.push('X-Frame-Options não é DENY');
    if ((h.get('cross-origin-opener-policy') || '') !== 'same-origin') failures.push('Cross-Origin-Opener-Policy não é same-origin');
    if (!/camera=\(\)/.test(h.get('permissions-policy') || '')) failures.push('Permissions-Policy sem camera=()');
    if (!/<div id="app"|<script[^>]+src="\/?src\/main\.js"/.test(await response.text())) failures.push('/ não entrega o shell do app');
  } catch (error) {
    failures.push(`/ inacessível: ${error.message}`);
  }

  // 3. Service worker e manifesto
  try {
    const sw = await get('/sw.js');
    if (!sw.ok) failures.push(`/sw.js respondeu HTTP ${sw.status}`);
    if (!/no-cache|no-store/.test(sw.headers.get('cache-control') || '')) failures.push('/sw.js pode ficar em cache (Cache-Control sem no-cache)');
    if (sw.headers.get('service-worker-allowed') !== '/') failures.push('/sw.js sem Service-Worker-Allowed: /');
  } catch (error) {
    failures.push(`/sw.js inacessível: ${error.message}`);
  }
  try {
    const manifest = await get('/manifest.webmanifest');
    if (!manifest.ok) failures.push(`/manifest.webmanifest respondeu HTTP ${manifest.status}`);
    if (!/application\/manifest\+json/.test(manifest.headers.get('content-type') || '')) failures.push('/manifest.webmanifest com Content-Type incorreto');
  } catch (error) {
    failures.push(`/manifest.webmanifest inacessível: ${error.message}`);
  }
  return failures;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const baseUrl = process.argv[2] || DEFAULT_URL;
  const expectedCommit = process.argv[3] || process.env.GITHUB_SHA || '';
  // O Worker pode levar alguns segundos para propagar após o deploy.
  let failures = [];
  for (let attempt = 1; attempt <= 6; attempt += 1) {
    failures = await verifyPublic({ baseUrl, expectedCommit, retries: 3, delayMs: 5_000 });
    if (!failures.length) break;
    if (attempt < 6) await new Promise((resolve) => setTimeout(resolve, 10_000));
  }
  if (failures.length) {
    console.error(`Verificação de ${baseUrl} falhou:\n- ${failures.join('\n- ')}`);
    process.exit(1);
  }
  console.log(`Publicação verificada em ${baseUrl}${expectedCommit ? ` (commit ${expectedCommit.slice(0, 7)})` : ''}.`);
}
