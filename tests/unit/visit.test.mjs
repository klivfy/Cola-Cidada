import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextVisit, summarizeSince, touchVisit, getVisit, VISIT_GAP_MS, feedVoteEvents } from '../../src/visit.js';

const T0 = Date.parse('2026-12-10T10:00:00Z');
const memory = () => {
  const data = {};
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => { data[k] = String(v); }, data };
};

test('primeira visita não tem referência; visitas seguidas mantêm a referência da anterior', () => {
  const first = nextVisit(null, T0);
  assert.equal(first.previous, null);
  const reload = nextVisit(first, T0 + 5 * 60_000);
  assert.equal(reload.previous, null, 'recarregar logo depois não vira "última visita"');
  const later = nextVisit(reload, T0 + 5 * 60_000 + VISIT_GAP_MS + 1);
  assert.equal(later.previous, reload.last);
  const again = nextVisit(later, Date.parse(later.last) + 60_000);
  assert.equal(again.previous, later.previous, 'dentro da mesma visita a referência não muda');
});

test('touchVisit persiste o marco e sobrevive a armazenamento corrompido ou cheio', () => {
  const store = memory();
  touchVisit(T0, store);
  const v2 = touchVisit(T0 + 2 * VISIT_GAP_MS, store);
  assert.equal(v2.previous, new Date(T0).toISOString());
  assert.equal(getVisit().previous, v2.previous);
  const broken = memory();
  broken.data['monitor-cidadao:visit'] = '{não é json';
  assert.equal(touchVisit(T0, broken).previous, null);
  const full = { getItem: () => null, setItem: () => { throw new Error('quota'); } };
  assert.equal(touchVisit(T0, full).previous, null);
});

test('resumo conta só alertas rastreáveis depois da última visita, sem duplicar', () => {
  const previous = '2026-12-10T10:00:00.000Z';
  const politicians = [{ id: 'a', name: 'Ana' }, { id: 'b', name: 'Beto' }];
  const alerts = [
    { id: '1', ts: '2026-12-09T00:00:00Z', seenAt: '2026-12-11T09:00:00Z', kind: 'votacao', politicianId: 'a', text: 'Ana votou SIM', read: false },
    { id: '2', ts: '2026-12-12T00:00:00Z', kind: 'gasto', politicianId: 'a', text: 'Gasto de Ana', read: true },
    { id: '3', ts: '2026-12-01T00:00:00Z', seenAt: '2026-12-02T00:00:00Z', kind: 'votacao', politicianId: 'b', text: 'antigo' },
    { id: '1', ts: '2026-12-13T00:00:00Z', kind: 'votacao', politicianId: 'a', text: 'duplicado' },
    { ts: '2026-12-13T00:00:00Z', kind: 'gasto', text: 'sem id não é rastreável' },
    { id: '4', ts: '2026-12-14T00:00:00Z', kind: 'proposicao', politicianId: 'gone', text: 'Projeto' },
  ];
  const sum = summarizeSince(alerts, previous, politicians);
  assert.equal(sum.total, 3);
  assert.equal(sum.unread, 2);
  assert.deepEqual(sum.byKind, { proposicao: 1, gasto: 1, votacao: 1 });
  assert.equal(sum.byPerson[0].name, 'Ana');
  assert.equal(sum.byPerson[0].count, 2);
  assert.ok(sum.byPerson.some((p) => p.name === 'Pessoa removida da lista'));
  assert.equal(sum.items[0].id, '4');
});

test('votação do feed entra no resumo e não duplica o alerta do mesmo voto', () => {
  const previous = '2026-12-10T10:00:00.000Z';
  const politicians = [{ id: 'camara-1', camaraId: 1, name: 'Ana', party: 'ABC', uf: 'SP' }];
  const feed = feedVoteEvents({
    camara: [{ id: '99', data: '2026-12-11', descricao: 'Votação nominal', byPol: { 'camara-1': 'Sim' } }],
    politicians,
    seenAt: '2026-12-12T09:00:00.000Z',
  });
  assert.equal(feed[0].id, 'camara:99:camara-1');
  const onlyFeed = summarizeSince([], previous, politicians, feed);
  assert.equal(onlyFeed.total, 1);
  assert.equal(onlyFeed.byKind.votacao, 1);
  const withAlert = summarizeSince(
    [{ id: 'camara:99:camara-1', ts: '2026-12-11T00:00:00Z', seenAt: '2026-12-12T08:00:00Z', kind: 'votacao', politicianId: 'camara-1', text: 'Ana votou SIM', read: false }],
    previous,
    politicians,
    feed
  );
  assert.equal(withAlert.total, 1);
  const senate = feedVoteEvents({
    senado: [{ key: '7788', matter: 'PL 1/2026', date: '2026-12-11', bySenator: { 'senado-2': 'Não' } }],
    politicians: [{ id: 'senado-2', senadoId: 2, name: 'Bia', party: 'XYZ', uf: 'RJ' }],
    seenAt: '2026-12-12T09:00:00.000Z',
  });
  assert.equal(senate[0].id, 'senado:7788:senado-2');
  const semVoto = feedVoteEvents({
    camara: [{ id: '100', data: '2026-12-11', byPol: { 'camara-1': null } }],
    politicians,
    seenAt: '2026-12-12T09:00:00.000Z',
  });
  assert.equal(semVoto.length, 0);
});

test('sem referência não há resumo; sem novidades o total é zero', () => {
  assert.equal(summarizeSince([{ id: '1', ts: '2026-12-12T00:00:00Z' }], null), null);
  assert.equal(summarizeSince([], '2026-12-10T10:00:00.000Z').total, 0);
});
