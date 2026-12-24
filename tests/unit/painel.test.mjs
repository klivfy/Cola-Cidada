// Painel público: busca sem acento e órgãos com contas (sem rede).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { matches, placeOf, SECTION_GROUPS, SECTIONS } from '../../src/directory.js';
import { federalBodies, stateBodies } from '../../src/contas.js';
import { FEDERATION_UNITS } from '../../src/data/federation.js';

const entes = JSON.parse(readFileSync(new URL('../../src/data/entes.json', import.meta.url)));

test('busca ignora acentos e maiúsculas e procura em nome, partido, cidade e estado', () => {
  const p = { name: 'Pref. Álvaro Damião', party: 'UNIÃO', uf: 'MG', city: 'Belo Horizonte' };
  assert.ok(matches(p, 'alvaro'));
  assert.ok(matches(p, 'uniao'));
  assert.ok(matches(p, 'belo'));
  assert.ok(matches(p, 'minas'));
  assert.ok(matches(p, ''));
  assert.ok(!matches(p, 'recife'));
  assert.equal(placeOf({ roleKey: 'prefeito', city: 'Recife', uf: 'PE' }), 'Recife · PE');
});

test('a busca por vice encontra a mesma ficha, sem duplicar o titular', () => {
  const list = JSON.parse(readFileSync(new URL('../../src/data/executivo.json', import.meta.url))).presidente;
  for (const q of ['Alckmin', '  GERALDO JOSÉ ', 'da Silva']) {
    assert.deepEqual(list.filter((p) => matches(p, q)).map((p) => p.id), ['exe-presidente']);
  }
  assert.equal(matches({ name: 'Clécio Luís', vice: null }, 'Clecio'), true);
  assert.equal(matches({ name: 'Clécio Luís', vice: null }, 'undefined'), false);
});

test('painel cobre Presidência, Congresso, governos, assembleias, prefeituras, câmaras, tribunais superiores e contas', () => {
  assert.deepEqual(
    SECTION_GROUPS.map((g) => g.key),
    ['executivo', 'legislativo', 'judiciario', 'contas']
  );
  assert.deepEqual(SECTIONS.map((s) => s.key), [
    'presidencia',
    'governadores',
    'prefeitos',
    'senado',
    'camara',
    'assembleias',
    'vereadores',
    'stf',
    'stj',
    'tst',
    'tse',
    'stm',
    'cnj',
    'orgaos',
  ]);
  assert.ok(SECTIONS.every((s) => SECTION_GROUPS.some((g) => g.key === s.group)));
});

test('seção padrão (presidencia) pertence ao Executivo — filtro inicial do Painel', () => {
  const home = SECTIONS.find((s) => s.key === 'presidencia');
  assert.equal(home?.group, 'executivo');
});

test('fonte e vaga do Painel cobrem tribunais superiores e CNJ', () => {
  const painel = readFileSync(new URL('../../src/views/painel.js', import.meta.url), 'utf8');
  assert.match(painel, /\['stf', 'stj', 'tst', 'tse', 'stm', 'cnj'\]\.includes\(section\.key\)/);
  assert.match(painel, /personnelSpending\(b\.ente, b\.poder, b\.match, \{ complete: !!b\.heavy \}\)/);
});

test('contas: Presidência, Câmara, Senado, tribunais superiores e CNJ; em cada estado o governo, a assembleia, a prefeitura e a câmara da capital', () => {
  assert.deepEqual(federalBodies().map((b) => b.key), ['uniao', 'presidencia', 'camara', 'senado', 'stf', 'stj', 'tst', 'tse', 'stm', 'cnj']);
  for (const u of FEDERATION_UNITS) {
    const keys = stateBodies(u.uf, entes).map((b) => b.key.split('-')[0]);
    assert.deepEqual(keys, u.hasCouncil ? ['gov', 'al', 'pref', 'cm'] : ['gov', 'al'], u.uf);
  }
  // o filtro do órgão separa a Casa do Tribunal de Contas que vem no mesmo relatório do Legislativo
  const al = stateBodies('SP', entes).find((b) => b.key === 'al-SP');
  assert.ok(al.match.test('Assembleia Legislativa do Estado de São Paulo'));
  assert.ok(!al.match.test('Tribunal de Contas do Estado de São Paulo'));
  const cm = stateBodies('SP', entes).find((b) => b.key === 'cm-SP');
  assert.ok(cm.match.test('Câmara de Vereadores de São Paulo - SP'));
  assert.ok(!cm.match.test('Tribunal de Contas do Município de São Paulo'));
});
