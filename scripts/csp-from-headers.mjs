// Lê a CSP canônica de `_headers` (Cloudflare Workers Static Assets).
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

/** @returns {string} */
export function contentSecurityPolicy(headersPath = join(root, '_headers')) {
  const text = readFileSync(headersPath, 'utf8');
  const match = text.match(/^ {2}Content-Security-Policy:\s*(.+)$/m);
  if (!match) throw new Error(`Content-Security-Policy ausente em ${headersPath}`);
  return match[1].trim();
}
