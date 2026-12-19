import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const load = (f) => JSON.parse(readFileSync(new URL(`../../src/data/${f}`, import.meta.url)));

test('deputados.json cobre a Câmara em exercício', () => {
  const data = load('deputados.json');
  assert.match(data.geradoEm, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(data.deputados.length >= 500);
  assert.equal(new Set(data.deputados.map((d) => d.camaraId)).size, data.deputados.length);
  for (const d of data.deputados) {
    assert.ok(d.camaraId && d.name && d.uf);
  }
});

test('senadores.json cobre o Senado em exercício', () => {
  const data = load('senadores.json');
  assert.match(data.geradoEm, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(data.senadores.length >= 70);
  assert.equal(new Set(data.senadores.map((s) => String(s.senadoId))).size, data.senadores.length);
  for (const s of data.senadores) {
    assert.ok(s.senadoId && s.name && s.uf);
    assert.equal(s.mandate.length, 2);
  }
});
