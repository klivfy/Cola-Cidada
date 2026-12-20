// Contratos da prefeitura no PNCP (src/contas.js), sem rede: o fetch é trocado por uma função falsa.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { recentContracts, stateBodies, toContract, clearAccountsCache } from '../../src/contas.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../../src/data/${f}`, import.meta.url), 'utf8'));
const entes = read('entes.json');
const { cidades } = read('cidades.json');
const cnpjs = read('cnpjs.json');

const raw = (n, date, extra = {}) => ({
  numeroControlePNCP: `46523171000104-2-${String(n).padStart(6, '0')}/2026`,
  dataPublicacaoPncp: `${date}T10:00:00`,
  objetoContrato: ` Obra ${n} `,
  nomeRazaoSocialFornecedor: `EMPRESA ${n}`,
  valorGlobal: n * 1000,
  tipoContrato: { nome: 'Contrato' },
  orgaoEntidade: { cnpj: '46523171000104' },
  anoContrato: 2026,
  sequencialContrato: n,
  emendaParlamentar: null,
  ...extra,
});

let real;
let urls;
beforeEach(() => { real = globalThis.fetch; urls = []; clearAccountsCache(); });
afterEach(() => { globalThis.fetch = real; });
const respond = (pages, termos = {}) => async (url) => {
  urls.push(url);
  if (String(url).includes('/termos')) {
    const body = termos[url];
    if (body === 204 || body == null) return { ok: true, status: 204, json: async () => [] };
    return { ok: true, status: 200, json: async () => body };
  }
  const page = Number(new URL(url).searchParams.get('pagina'));
  return { ok: true, status: 200, json: async () => ({ data: pages[page - 1] ?? [], totalRegistros: pages.flat().length, totalPaginas: pages.length }) };
};

test('contrato do PNCP vira o resumo da tela, com link e marca de emenda', () => {
  const c = toContract(raw(7, '2026-10-01', { emendaParlamentar: { numero: 1 } }));
  assert.deepEqual(c, { id: '46523171000104-2-000007/2026', date: '2026-10-01', object: 'Obra 7', supplier: 'EMPRESA 7', value: 7000, kind: 'Contrato', emenda: true, compra: null, cnpj: '46523171000104', ano: 2026, sequencial: 7, url: 'https://pncp.gov.br/app/contratos/46523171000104/2026/7' });
  assert.equal(toContract(raw(1, '2026-10-01', { valorGlobal: null })).value, null);
});

test('normaliza o tamanho de página aceito pelo PNCP', async () => {
  globalThis.fetch = respond([[raw(1, '2026-10-01')]]);
  await recentContracts('44444444000144', { size: 1, now: new Date('2026-10-15T12:00:00Z') });
  assert.equal(new URL(urls[0]).searchParams.get('tamanhoPagina'), '10');
});

test('lê da última página para trás e separa os maiores contratos dos mais recentes', async () => {
  globalThis.fetch = respond([[raw(1, '2026-09-20'), raw(9, '2026-09-21')], [raw(3, '2026-09-30'), raw(4, '2026-10-02'), raw(5, '2026-10-01')]]);
  const r = await recentContracts('46523171000104', { keep: 2, size: 50, now: new Date('2026-10-15T12:00:00Z') });
  assert.match(r.consultedAt, /^\d{4}-\d{2}-\d{2}T/);
  assert.equal(r.total, 5);
  assert.equal(r.partial, false);
  assert.equal(r.sum, (1 + 9 + 3 + 4 + 5) * 1000);
  assert.deepEqual(r.biggest.map((c) => c.value), [9000, 5000]);
  assert.deepEqual(r.items.map((c) => c.date), ['2026-10-02', '2026-10-01']);
  assert.deepEqual(urls.filter((u) => u.includes('/contratos?')).map((u) => new URL(u).searchParams.get('pagina')).sort(), ['1', '2']);
  const q = new URL(urls[0]).searchParams;
  assert.equal(q.get('dataInicial'), '20260915');
  assert.equal(q.get('dataFinal'), '20261015');
  assert.equal(q.get('cnpjOrgao'), '46523171000104');
});

test('com mais de 500 contratos lê só as 10 últimas páginas e avisa que é parcial; sem contratos devolve vazio', async () => {
  const pages = Array.from({ length: 12 }, (_, i) => [raw(i + 1, `2026-10-${String(i + 1).padStart(2, '0')}`)]);
  globalThis.fetch = respond(pages);
  const r = await recentContracts('11111111000111', { now: new Date('2026-10-15T12:00:00Z') });
  assert.equal(r.total, 12);
  assert.equal(r.partial, true);
  assert.equal(urls.filter((u) => u.includes('/contratos?')).length, 11, 'a primeira página e as 10 últimas (a primeira não é lida de novo se estiver entre elas)');
  globalThis.fetch = respond([]);
  const none = await recentContracts('22222222000122', { now: new Date('2026-10-15T12:00:00Z') });
  assert.deepEqual({ ...none, consultedAt: undefined }, { days: 30, consultedAt: undefined, total: 0, sampled: 0, sampleFrom: null, sampleTo: null, duplicates: 0, withoutValue: 0, byKind: [], partial: false, sum: 0, biggest: [], items: [] });
});

test('registro repetido entre páginas conta uma vez e a amostra informa tamanho, período e tipos', async () => {
  const empenho = (n, date, value) => raw(n, date, { valorGlobal: value, tipoContrato: { nome: 'Empenho' } });
  globalThis.fetch = respond([
    [raw(1, '2026-09-20'), raw(2, '2026-09-21')],
    [raw(2, '2026-09-21'), empenho(3, '2026-09-30', 500), empenho(4, '2026-10-02', null)],
  ]);
  const r = await recentContracts('66666666000166', { now: new Date('2026-10-15T12:00:00Z') });
  assert.equal(r.total, 5, 'o universo informado pelo PNCP');
  assert.equal(r.sampled, 4, 'o repetido não entra duas vezes');
  assert.equal(r.duplicates, 1);
  assert.equal(r.partial, true);
  assert.equal(r.sum, 1000 + 2000 + 500);
  assert.equal(r.withoutValue, 1);
  assert.equal(r.sampleFrom, '2026-09-20');
  assert.equal(r.sampleTo, '2026-10-02');
  assert.deepEqual(r.byKind, [
    { kind: 'Contrato', count: 2, sum: 3000 },
    { kind: 'Empenho', count: 2, sum: 500 },
  ]);
});

test('aditivo fica ligado ao contrato original e não entra de novo na soma', async () => {
  const contrato = raw(1, '2026-10-01', { tipoContrato: { nome: 'Contrato (termo inicial)' }, numeroControlePncpCompra: '46523171000104-1-000010/2026' });
  const termosUrl = 'https://pncp.gov.br/api/pncp/v1/orgaos/46523171000104/contratos/2026/1/termos';
  globalThis.fetch = respond([[contrato]], {
    [termosUrl]: [{ sequencialTermoContrato: 2, numeroTermoContrato: '2/2026', objetoTermoContrato: 'Acréscimo de prazo', valorAcrescido: 1500 }],
  });
  const r = await recentContracts('77777777000177', { now: new Date('2026-10-15T12:00:00Z') });
  assert.equal(r.sum, 1000);
  assert.equal(r.items[0].compra, '46523171000104-1-000010/2026');
  assert.equal(r.items[0].aditivosConsultados, true);
  assert.deepEqual(r.items[0].aditivos, [{ sequencial: 2, numero: '2/2026', objeto: 'Acréscimo de prazo', valorAcrescido: 1500, contrato: contrato.numeroControlePNCP }]);
});

test('falha ao consultar termos não vira ausência de aditivo', async () => {
  globalThis.fetch = async (url) => {
    if (String(url).includes('/termos')) return { ok: false, status: 503 };
    return { ok: true, status: 200, json: async () => ({ data: [raw(1, '2026-10-01')], totalRegistros: 1, totalPaginas: 1 }) };
  };
  const r = await recentContracts('88888888000188', { now: new Date('2026-10-15T12:00:00Z') });
  assert.equal(r.items[0].aditivosConsultados, false);
  assert.equal(r.items[0].aditivos, null);
});

test('falha do PNCP tenta de novo uma vez e depois avisa', async () => {
  let calls = 0;
  globalThis.fetch = async () => { calls++; return { ok: false, status: 503 }; };
  await assert.rejects(recentContracts('33333333000133'), /PNCP respondeu 503/);
  assert.equal(calls, 2);
});

test('atualizar contratos busca dados novos em vez de reutilizar o resultado anterior', async () => {
  let version = 1;
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ data: [raw(version, '2026-10-01')], totalRegistros: 1, totalPaginas: 1 }) });
  const options = { now: new Date('2026-10-15T12:00:00Z') };
  const first = await recentContracts('55555555000155', options);
  version = 2;
  assert.equal((await recentContracts('55555555000155', options)).items[0].value, first.items[0].value);
  clearAccountsCache();
  assert.equal((await recentContracts('55555555000155', options)).items[0].value, 2000);
});

test('cnpjs.json cobre as 78 prefeituras e as prefeituras das contas levam o CNPJ (câmaras e governos, não)', () => {
  assert.equal(Object.keys(cnpjs).length, 78);
  for (const c of cidades) assert.match(cnpjs[c.ibge], /^\d{14}$/, c.nome);
  const sp = stateBodies('SP', entes, cidades, cnpjs);
  assert.deepEqual(sp.filter((b) => b.cnpj).map((b) => b.key), ['pref-SP', 'pref-3534401', 'pref-3518800']);
  assert.equal(sp.find((b) => b.key === 'pref-SP').cnpj, cnpjs[3550308]);
  assert.ok(sp.filter((b) => /^(gov|al|cm)/.test(b.key)).every((b) => !b.cnpj));
  assert.ok(stateBodies('SP', entes, cidades).every((b) => !b.cnpj), 'sem o catálogo de CNPJs, nenhum órgão mostra contratos');
});
