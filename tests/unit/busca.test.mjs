// Busca geral: o domicílio ordena, mas não limita, a busca de deputados estaduais (sem rede).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { matcher, searchAll } from '../../src/busca.js';

test('com domicílio salvo, a busca consulta as 27 UFs e mostra a do domicílio primeiro', async (t) => {
  const asked = new Set();
  t.mock.method(globalThis, 'fetch', async (url) => {
    const path = String(url);
    const uf = path.match(/states\/([a-z]{2})\.json/)?.[1];
    if (uf) {
      asked.add(uf);
      return new Response(JSON.stringify([{ id: `${uf}-1`, name: 'Zulmira Teste', state: uf.toUpperCase() }]));
    }
    if (path.startsWith('/src/data/')) return new Response(readFileSync(new URL(`../..${path}`, import.meta.url)));
    return new Response('{"dados":[]}');
  });
  const { rows, failed } = await searchAll('zulmira', { uf: 'SP' });
  assert.equal(asked.size, 27);
  assert.equal(rows.length, 27);
  assert.equal(rows[0].id, 'sp-1');
  // a ficha abre direto do resultado: a pessoa já leva UF e cargo
  assert.equal(rows[0].person.uf, 'SP');
  assert.equal(rows[0].person.roleKey, 'dep-estadual');
  assert.deepEqual(failed, []);
});

test('cada palavra pode estar em um campo diferente', () => {
  const tabata = { name: 'Tabata Amaral', party: 'PSB', uf: 'SP' };
  const gaspar = { name: 'Alfredo Gaspar', party: 'UNIÃO', uf: 'AL' };
  assert.equal(matcher('deputado sp')(tabata, 'Deputado federal'), true);
  assert.equal(matcher('Deputada de SP')(tabata, 'Deputado federal'), true);
  assert.equal(matcher('deputado sp')(gaspar, 'Deputado federal'), false, 'sigla não casa com o meio do nome');
  assert.equal(matcher('tabata psb')(tabata, 'Deputado federal'), true);
  assert.equal(matcher('tabata pt')(tabata, 'Deputado federal'), false);
});

test('termo só com pontuação não traz todo mundo', () => {
  assert.equal(matcher('--')({ name: 'Ana' }, 'Senador'), false);
});
