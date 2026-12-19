import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = { addEventListener() {}, dispatchEvent() {} };
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { cityMatches, personOfRegion } = await import('../../src/views/regiao.js');

const capital = { ibge: 3550308, nome: 'São Paulo', uf: 'SP', kind: 'capital' };
const polo = { ibge: 3509502, nome: 'Campinas', uf: 'SP', kind: 'polo' };

test('município casa por nome sem acento; "Capital" só vale para a capital', () => {
  assert.equal(cityMatches({ city: 'SAO PAULO' }, capital), true);
  assert.equal(cityMatches({ city: 'Capital' }, capital), true);
  assert.equal(cityMatches({ city: 'Capital' }, polo), false);
  assert.equal(cityMatches({ city: 'Campinas' }, polo), true);
  assert.equal(cityMatches({ city: 'Campinas' }, null), false);
});

test('seção de estado filtra só por UF; seção de município exige a cidade escolhida', () => {
  const estado = { scope: 'uf' };
  const municipio = { scope: 'city' };
  assert.equal(personOfRegion({ uf: 'SP' }, estado, 'SP', null), true);
  assert.equal(personOfRegion({ state: 'sp' }, estado, 'SP', null), true);
  assert.equal(personOfRegion({ uf: 'RJ' }, estado, 'SP', null), false);
  assert.equal(personOfRegion({ uf: 'SP', city: 'Campinas' }, municipio, 'SP', null), false);
  assert.equal(personOfRegion({ uf: 'SP', city: 'Campinas' }, municipio, 'SP', polo), true);
  assert.equal(personOfRegion({ uf: 'SP', city: 'Campinas' }, municipio, 'SP', capital), false);
});
