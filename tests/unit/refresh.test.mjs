// Atualização de fichas acompanhadas (M13): preserva id e não inventa suplente.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  camaraKey,
  localToday,
  mandateForRefresh,
  mergeOfficial,
  officialMatch,
  samePerson,
  senadoKey,
  uniqueSamePerson,
} from '../../src/refresh.js';

test('camaraKey e senadoKey unificam number e string', () => {
  assert.equal(camaraKey(123), 123);
  assert.equal(camaraKey('123'), 123);
  assert.equal(camaraKey('123'), camaraKey(123));
  assert.equal(senadoKey('99'), 99);
  assert.equal(senadoKey(99), senadoKey('99'));
});

test('mergeOfficial atualiza partido e foto sem mudar o id local', () => {
  const local = {
    id: 'camara-123',
    source: 'camara',
    camaraId: 123,
    name: 'Antigo',
    party: 'XYZ',
    uf: 'SP',
    photo: '/old.jpg',
  };
  const fresh = {
    name: 'Novo Nome',
    party: 'PT',
    uf: 'RJ',
    photo: '/new.jpg',
    camaraId: 123,
    roleKey: 'dep-federal',
    mandate: ['2023-02-01', '2027-01-31'],
  };
  const next = mergeOfficial(local, fresh, { found: true });
  assert.equal(next.id, 'camara-123');
  assert.equal(next.name, 'Novo Nome');
  assert.equal(next.party, 'PT');
  assert.equal(next.uf, 'RJ');
  assert.equal(next.photo, '/new.jpg');
  assert.equal(next.rosterMissing, undefined);
  assert.ok(next.refreshedAt);
});

test('mergeOfficial marca rosterMissing quando a pessoa não está no roster atual', () => {
  const local = { id: 'camara-9', source: 'camara', camaraId: 9, name: 'Saiu', party: 'PL', uf: 'BA' };
  const next = mergeOfficial(local, null, { found: false });
  assert.equal(next.id, 'camara-9');
  assert.equal(next.name, 'Saiu');
  assert.equal(next.rosterMissing, true);
  assert.ok(next.refreshedAt);
});

test('mergeOfficial não apaga campos locais quando o oficial omite o valor', () => {
  const local = { id: 'senado-1', email: 'a@senado.leg.br', name: 'Ana', party: 'MDB' };
  const fresh = { name: 'Ana Silva', party: 'MDB', uf: 'RS' };
  const next = mergeOfficial(local, fresh, { found: true });
  assert.equal(next.email, 'a@senado.leg.br');
  assert.equal(next.name, 'Ana Silva');
});

test('mudança de partido fica registrada com a data e o histórico é limitado', () => {
  const today = localToday();
  const local = { id: 'camara-1', camaraId: 1, name: 'Ana', party: 'ABC', uf: 'SP' };
  const first = mergeOfficial(local, { name: 'Ana', party: 'XYZ', uf: 'SP' }, { found: true });
  assert.deepEqual(first.mudancas, [{ campo: 'Partido', de: 'ABC', para: 'XYZ', em: today }]);
  assert.equal(first.id, 'camara-1');
  // sem mudança, o histórico anterior é mantido
  assert.deepEqual(mergeOfficial(first, { name: 'Ana', party: 'XYZ', uf: 'SP' }, { found: true }).mudancas, first.mudancas);
  let p = first;
  for (const party of ['A', 'B', 'C', 'D', 'E', 'F']) p = mergeOfficial(p, { party }, { found: true });
  assert.equal(p.mudancas.length, 5);
  assert.equal(p.mudancas[0].para, 'F');
});

test('valor oficial ausente ou campo antes vazio não vira "mudança"', () => {
  const next = mergeOfficial({ id: 'x', name: 'Z' }, { name: 'Z', party: 'PT' }, { found: true });
  assert.equal(next.mudancas, undefined);
  assert.equal(mergeOfficial({ id: 'x', party: 'PT' }, { party: '' }, { found: true }).mudancas, undefined);
});

test('troca de mandato fica registrada com a data e o id local não muda', () => {
  const local = {
    id: 'camara-1',
    camaraId: 1,
    name: 'Ana',
    party: 'PT',
    uf: 'SP',
    mandate: ['2023-02-01', '2027-01-31'],
  };
  const next = mergeOfficial(
    local,
    { name: 'Ana', party: 'PT', uf: 'SP', mandate: ['2027-02-01', '2031-01-31'] },
    { found: true, today: '2027-02-01' }
  );
  assert.equal(next.id, 'camara-1');
  assert.deepEqual(next.mandate, ['2027-02-01', '2031-01-31']);
  assert.deepEqual(next.mudancas[0], {
    campo: 'Mandato',
    de: '2023-02-01 a 2027-01-31',
    para: '2027-02-01 a 2031-01-31',
    em: '2027-02-01',
  });
});

test('mandato que ainda não começou não substitui o mandato em exercício', () => {
  const local = { roleKey: 'governador', mandate: ['2023-01-01', '2027-01-05'] };
  assert.deepEqual(mandateForRefresh(local, ['2027-01-06', '2031-01-05'], '2026-12-20'), ['2023-01-01', '2027-01-05']);
  assert.deepEqual(mandateForRefresh(local, ['2027-01-06', '2031-01-05'], '2027-01-06'), ['2027-01-06', '2031-01-05']);
  const elected = { roleKey: 'governador', mandate: ['2027-01-06', '2031-01-05'] };
  assert.deepEqual(mandateForRefresh(elected, ['2027-01-06', '2031-01-05'], '2026-12-20'), ['2027-01-06', '2031-01-05']);
});

test('cargo com outra pessoa não transfere o acompanhamento', () => {
  const local = {
    id: 'exe-gov-rn',
    roleKey: 'governador',
    state: 'RN',
    name: 'Gov. Fátima Bezerra',
    fullName: 'Maria de Fatima Bezerra',
  };
  const successor = {
    id: 'exe-gov-rn',
    roleKey: 'governador',
    state: 'RN',
    name: 'Gov. Cadu de Lula',
    fullName: 'Carlos Eduardo Xavier',
  };
  assert.equal(samePerson(local, successor), false);
  assert.equal(officialMatch(local, successor, [successor]), null);
  const kept = mergeOfficial(local, officialMatch(local, successor, [successor]), { found: false, today: '2026-12-20' });
  assert.equal(kept.id, 'exe-gov-rn');
  assert.equal(kept.fullName, 'Maria de Fatima Bezerra');
  assert.equal(kept.rosterMissing, true);
});

test('mesma pessoa reeleita com id novo continua no id local', () => {
  const local = {
    id: 'exe-gov-se',
    roleKey: 'governador',
    state: 'SE',
    name: 'Gov. Fábio Mitidieri',
    fullName: 'Fábio Cruz Mitidieri',
  };
  const elected = {
    id: 'exe-gov-se',
    roleKey: 'governador',
    state: 'SE',
    name: 'Gov. Fabio Mitidieri',
    fullName: 'Fabio Cruz Mitidieri',
    mandate: ['2027-01-06', '2031-01-05'],
  };
  assert.equal(officialMatch(local, elected, [elected]), elected);

  const antiga = {
    id: 'sp-2022',
    roleKey: 'dep-estadual',
    state: 'SP',
    fullName: 'Danilo Mascarenhas de Balas',
    name: 'Dep. Agente Federal Danilo Balas',
  };
  const nova = {
    id: 'sp-2026',
    roleKey: 'dep-estadual',
    state: 'SP',
    fullName: 'Danilo Mascarenhas de Balas',
    name: 'Dep. Danilo Balas',
  };
  const outra = { ...nova, id: 'sp-outra', fullName: 'Outra Pessoa', name: 'Dep. Outra' };
  assert.equal(uniqueSamePerson(antiga, [nova, outra]), nova);
  assert.equal(uniqueSamePerson(antiga, [outra]), null);
  const homonimos = [nova, { ...nova, id: 'sp-homonimo' }];
  assert.equal(uniqueSamePerson(antiga, homonimos), null);
});
