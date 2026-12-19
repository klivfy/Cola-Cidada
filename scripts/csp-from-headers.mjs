// Lê a CSP canônica de `_headers` (Cloudflare Workers Static Assets).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function headerBlocks(text) {
  const blocks = [];
  let current = null;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      current = { path: line.trim(), headers: [] };
      blocks.push(current);
      continue;
    }
    if (current) current.headers.push(line.trim());
  }
  return blocks;
}

/** CSP do app (bloco `/*`). @returns {string} */
export function contentSecurityPolicy(headersPath = join(root, '_headers')) {
  const text = readFileSync(headersPath, 'utf8');
  const star = headerBlocks(text).find((b) => b.path === '/*');
  const line = star?.headers.find((h) => h.startsWith('Content-Security-Policy:'));
  if (!line) throw new Error(`Content-Security-Policy ausente em ${headersPath}`);
  return line.slice('Content-Security-Policy:'.length).trim();
}

/** CSP da página do anúncio. @returns {string} */
export function adsContentSecurityPolicy(headersPath = join(root, '_headers')) {
  const text = readFileSync(headersPath, 'utf8');
  const block = headerBlocks(text).find((b) => b.path === '/anuncio.html');
  const line = block?.headers.find((h) => h.startsWith('Content-Security-Policy:'));
  if (!line) throw new Error(`CSP de /anuncio.html ausente em ${headersPath}`);
  return line.slice('Content-Security-Policy:'.length).trim();
}
