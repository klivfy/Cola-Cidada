// Requisitos que os empacotadores de loja conferem no manifesto.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const manifest = JSON.parse(readFileSync(new URL('../../manifest.webmanifest', import.meta.url), 'utf8'));

test('ícones PNG existem com o tamanho declarado, incluindo um maskable', () => {
  const png = manifest.icons.filter((i) => i.type === 'image/png');
  assert.ok(png.some((i) => i.purpose === 'maskable'));
  for (const size of ['192x192', '512x512']) assert.ok(png.some((i) => i.sizes === size && i.purpose === 'any'), size);
  for (const icon of png) {
    const file = readFileSync(new URL(`../..${icon.src}`, import.meta.url));
    assert.equal(`${file.readUInt32BE(16)}x${file.readUInt32BE(20)}`, icon.sizes, icon.src);
  }
});

test('identidade estável e sem categoria de app governamental', () => {
  assert.equal(manifest.id, '/');
  assert.equal(manifest.categories.includes('government'), false);
});
