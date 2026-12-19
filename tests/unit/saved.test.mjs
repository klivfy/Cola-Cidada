import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

const data = {};
globalThis.localStorage = {
  getItem: (k) => data[k] ?? null,
  setItem: (k, v) => { data[k] = String(v); },
  removeItem: (k) => { delete data[k]; },
};
globalThis.window = { dispatchEvent() {}, addEventListener() {} };
globalThis.CustomEvent = class { constructor(type, init) { this.type = type; this.detail = init?.detail; } };
globalThis.Event = class { constructor(type) { this.type = type; } };

const { store, SAVED_LIMIT, QUERIES_LIMIT } = await import('../../src/store.js');

beforeEach(() => store.purge());

test('guardar alterna, mantém só URL segura e a lista fica limitada', () => {
  const item = { id: 'contrato:1', kind: 'contrato', title: 'Contrato de teste', url: 'https://pncp.gov.br/app/contratos/1', source: 'PNCP' };
  assert.equal(store.toggleSaved(item), true);
  assert.equal(store.isSaved('contrato:1'), true);
  assert.equal(store.get().saved[0].url, item.url);
  assert.equal(store.toggleSaved(item), false);
  assert.equal(store.get().saved.length, 0);
  store.toggleSaved({ ...item, id: 'x', url: 'javascript:alert(1)' });
  assert.equal(store.get().saved[0].url, null, 'URL insegura não é guardada');
  for (let i = 0; i < SAVED_LIMIT + 5; i++) store.toggleSaved({ ...item, id: `c:${i}` });
  assert.equal(store.get().saved.length, SAVED_LIMIT);
  assert.equal(store.get().saved[0].id, `c:${SAVED_LIMIT + 4}`, 'os mais novos ficam');
});

test('consulta com o mesmo nome é atualizada; limite e nome vazio são respeitados', () => {
  assert.equal(store.saveQuery('  ', { kind: 'all' }), null);
  const id = store.saveQuery('Gastos de SP', { kind: 'gasto', text: 'passagem', person: '', from: '', to: '' });
  assert.ok(id);
  assert.equal(store.saveQuery('gastos de sp', { kind: 'votacao' }), id);
  assert.equal(store.get().queries.length, 1);
  assert.equal(store.get().queries[0].filters.kind, 'votacao');
  for (let i = 0; i < QUERIES_LIMIT; i++) store.saveQuery(`q${i}`, { kind: 'all' });
  assert.equal(store.get().queries.length, QUERIES_LIMIT);
  assert.equal(store.saveQuery('um a mais', { kind: 'all' }), null);
  store.removeQuery(id);
  assert.ok(!store.get().queries.some((q) => q.id === id));
});

test('guardados e consultas entram no backup, na prévia e saem no apagar', () => {
  store.toggleSaved({ id: 'alerta:1', kind: 'alerta', title: 'Voto', url: null, source: 'Votos' });
  store.saveQuery('Votos', { kind: 'votacao' });
  const json = store.exportJson();
  const preview = store.previewImport(json);
  assert.equal(preview.saved, 1);
  assert.equal(preview.queries, 1);
  store.purge();
  assert.equal(store.get().saved.length, 0);
  assert.equal(store.importJson(json), true);
  assert.equal(store.get().saved[0].id, 'alerta:1');
  assert.equal(store.get().queries[0].name, 'Votos');
});

test('backup antigo, sem guardados nem consultas, continua válido; itens inválidos são recusados', () => {
  const old = JSON.stringify({ schemaVersion: 1, politicians: [], alerts: [], prefs: {} });
  assert.equal(store.importJson(old), true);
  assert.deepEqual(store.get().saved, []);
  const bad = JSON.stringify({ schemaVersion: 1, politicians: [], saved: [{ id: 'a', kind: 'x', title: 'y', url: 'javascript:1' }] });
  assert.equal(store.previewImport(bad), null);
  const badQuery = JSON.stringify({ schemaVersion: 1, politicians: [], queries: [{ id: 'a', name: 'n', filters: { kind: 1 } }] });
  assert.equal(store.previewImport(badQuery), null);
});

test('backup não acrescenta chaves soltas e recusa marcas com tipo errado', () => {
  const ok = store.importJson(JSON.stringify({ schemaVersion: 1, politicians: [], onboardingDone: true, auditCount: 3, foo: { bar: 1 } }));
  assert.equal(ok, true);
  const saved = JSON.parse(localStorage.getItem('monitor-cidadao:v1'));
  assert.equal(saved.foo, undefined, 'chave desconhecida não fica guardada');
  assert.equal(saved.onboardingDone, true);
  assert.equal(saved.auditCount, 3);
  assert.equal(store.importJson(JSON.stringify({ politicians: [], onboardingDone: '<svg>' })), false);
  assert.equal(store.importJson(JSON.stringify({ politicians: [], auditCount: 'x' })), false);
  assert.equal(store.importJson(JSON.stringify({ politicians: [], auditCount: -1 })), false);
});

test('códigos da Câmara e do Senado num backup só aceitam dígitos', () => {
  const pol = (extra) => JSON.stringify({ politicians: [{ id: 'a', name: 'x', ...extra }] });
  assert.equal(store.importJson(pol({ camaraId: 204554 })), true);
  assert.equal(store.importJson(pol({ senadoId: '5012' })), true);
  assert.equal(store.importJson(pol({ senadoId: '../senador/1' })), false);
  assert.equal(store.importJson(pol({ camaraId: '1?x=<img>' })), false);
});
