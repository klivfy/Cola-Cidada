import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compare, compareSenate, samePerson } from '../../scripts/lib/posse.mjs';

const row = (name, extra = {}) => ({
  NM_CANDIDATO: name, NM_URNA_CANDIDATO: name, SG_PARTIDO: 'ABC', DS_CARGO: 'SENADOR', DT_NASCIMENTO: '01/02/1970', NR_TITULO_ELEITORAL_CANDIDATO: name, ...extra,
});
const person = (name, extra = {}) => ({ exibir: name, partido: 'XYZ', nome: name, apelido: name, ...extra });

test('mesma pessoa: título, nome civil ou nascimento com nome em comum', () => {
  assert.ok(samePerson(person('Outro Nome', { titulo: 'T1' }), row('ANA LIMA', { NR_TITULO_ELEITORAL_CANDIDATO: 'T1' })));
  assert.ok(samePerson(person('José da Silva'), row('JOSE DA SILVA')));
  assert.ok(samePerson(person('Ana Lima Souza', { nasc: '01/02/1970' }), row('ANA LIMA DE SOUZA')));
  assert.ok(!samePerson(person('Carlos Prado', { nasc: '01/02/1970' }), row('ANA LIMA')), 'só o nascimento não basta');
});

test('cada pessoa cai em um grupo, e quem sai leva o destino quando foi eleito para outro cargo', () => {
  const current = [person('Ana Lima'), person('Beto Souza'), person('Caio Reis')];
  const elected = [row('ANA LIMA'), row('DORA NUNES')];
  const others = [row('BETO SOUZA', { DS_CARGO: 'GOVERNADOR' })];
  assert.deepEqual(compare(current, elected, others), [
    { s: 'continua', nome: 'Ana Lima', partido: 'ABC' },
    { s: 'sai', nome: 'Beto Souza', partido: 'XYZ', para: 'o governo do estado' },
    { s: 'sai', nome: 'Caio Reis', partido: 'XYZ' },
    { s: 'entra', nome: 'Dora Nunes', partido: 'ABC' },
  ]);
});

test('senado: cadeira com mandato até 2031 não foi a voto', () => {
  const current = [person('Ana Lima', { fim: '2031-01-31' }), person('Beto Souza', { fim: '2031-01-31' }), person('Caio Reis', { fim: '2027-01-31' })];
  const out = compareSenate(current, [row('DORA NUNES')], [row('BETO SOUZA', { DS_CARGO: 'GOVERNADOR' })]);
  assert.deepEqual(out.map((r) => [r.nome, r.s]), [['Ana Lima', 'segue'], ['Beto Souza', 'sai'], ['Caio Reis', 'sai'], ['Dora Nunes', 'entra']]);
});

test('posse.json fecha as contas de cada casa', () => {
  const data = JSON.parse(readFileSync(new URL('../../src/data/eleitos/posse.json', import.meta.url)));
  const states = Object.values(data.uf);
  const eleitos = (rows) => rows.filter((r) => r.s === 'entra' || r.s === 'continua').length;
  assert.equal(states.length, 27);
  for (const s of states) {
    assert.equal(eleitos(s.governador), 1);
    assert.equal(eleitos(s.senado), 2);
  }
  assert.equal(states.reduce((n, s) => n + eleitos(s.camara), 0), 513);
  assert.equal(states.reduce((n, s) => n + eleitos(s.assembleia), 0), 1059);
  assert.match(data.noCargoEm, /^2026-\d\d-\d\d$/);
  // só nome, partido e destino: nada de título, CPF ou data de nascimento no pacote publicado
  const keys = new Set(states.flatMap((s) => Object.values(s).flat()).flatMap((r) => Object.keys(r)));
  assert.deepEqual([...keys].sort(), ['nome', 'para', 'partido', 's']);
});
