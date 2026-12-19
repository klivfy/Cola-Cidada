import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextVisit, summarizeSince, touchVisit, getVisit, VISIT_GAP_MS } from '../../src/visit.js';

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

test('sem referência não há resumo; sem novidades o total é zero', () => {
  assert.equal(summarizeSince([{ id: '1', ts: '2026-12-12T00:00:00Z' }], null), null);
  assert.equal(summarizeSince([], '2026-12-10T10:00:00.000Z').total, 0);
});
