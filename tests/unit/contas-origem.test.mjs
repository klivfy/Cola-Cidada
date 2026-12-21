// Origem da receita, destino da despesa paga e dívida do ente (src/contas.js), sem rede.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { budgetSummary, debtSummary, clearAccountsCache, UNIAO } from '../../src/contas.js';

const SP = { kind: 'estado', ibge: 35 };

let real;
beforeEach(() => {
  real = globalThis.fetch;
  clearAccountsCache();
});
afterEach(() => {
  globalThis.fetch = real;
});

const ok = (items) => async () => ({ ok: true, status: 200, json: async () => ({ items }) });

test('balanço lê origem da receita e destino do pago, e omite linha que o relatório não traz', async () => {
  globalThis.fetch = ok([
    { instituicao: 'Governo do Estado de São Paulo', cod_conta: 'TotalReceitas', coluna: 'Até o Bimestre (c)', valor: 100 },
    { instituicao: 'Governo do Estado de São Paulo', cod_conta: 'TotalDespesas', coluna: 'DESPESAS PAGAS ATÉ O BIMESTRE (j)', valor: 80 },
    { instituicao: 'Governo do Estado de São Paulo', cod_conta: 'ReceitaTributaria', coluna: 'Até o Bimestre (c)', valor: 60 },
    { instituicao: 'Governo do Estado de São Paulo', cod_conta: 'TransferenciasCorrentes', coluna: 'Até o Bimestre (c)', valor: 25 },
    { instituicao: 'Governo do Estado de São Paulo', cod_conta: 'TransferenciasCorrentesDaUniaoEDeSuasEntidades', coluna: 'Até o Bimestre (c)', valor: 10 },
    { instituicao: 'Governo do Estado de São Paulo', cod_conta: 'PessoalEEncargosSociais', coluna: 'DESPESAS PAGAS ATÉ O BIMESTRE (j)', valor: 40 },
    { instituicao: 'Governo do Estado de São Paulo', cod_conta: 'TransferenciasAMunicipios', coluna: 'DESPESAS PAGAS ATÉ O BIMESTRE (j)', valor: 15 },
    { instituicao: 'Governo do Estado de São Paulo', cod_conta: 'AmortizacaoDaDivida', coluna: 'DESPESAS PAGAS ATÉ O BIMESTRE (j)', valor: 5 },
  ]);
  const r = await budgetSummary(SP);
  assert.equal(r.revenue, 100);
  assert.deepEqual(r.origem.map((x) => x.label), [
    'Impostos, taxas e contribuições de melhoria',
    'Transferências correntes recebidas',
    'Das quais, transferências da União',
  ]);
  assert.equal(r.origem.find((x) => x.label.startsWith('Das quais')).valor, 10);
  assert.deepEqual(r.destino.map((x) => x.label), [
    'Pessoal e encargos sociais',
    'Das quais, transferências a municípios',
    'Amortização da dívida',
  ]);
  assert.equal(r.destino.some((x) => x.label.includes('refinanciamento')), false);
});

const debtItems = (period, liquida) => {
  const items = [
    { instituicao: 'Governo Federal', cod_conta: 'DividaConsolidada', coluna: 'SALDO DO EXERCÍCIO ANTERIOR', valor: 10 },
    { instituicao: 'Governo Federal', cod_conta: 'DividaConsolidadaLiquida', coluna: 'SALDO DO EXERCÍCIO ANTERIOR', valor: liquida < 0 ? -1 : 8 },
  ];
  for (let p = 1; p <= period; p++) {
    items.push(
      { instituicao: 'Governo Federal', cod_conta: 'DividaConsolidada', coluna: `Até o ${p}º Quadrimestre`, valor: 10 + p },
      { instituicao: 'Governo Federal', cod_conta: 'DividaConsolidadaLiquida', coluna: `Até o ${p}º Quadrimestre`, valor: p === period ? liquida : 8 },
      { instituicao: 'Governo Federal', cod_conta: 'PercentualDaDCLSobreARCL', conta: '% da DCL sobre a RCL (III/RCL)', coluna: `Até o ${p}º Quadrimestre`, valor: 545 },
      { instituicao: 'Governo Federal', cod_conta: 'DividaMobiliaria', coluna: `Até o ${p}º Quadrimestre`, valor: 11 },
      { instituicao: 'Governo Federal', cod_conta: 'DividaContratual', coluna: `Até o ${p}º Quadrimestre`, valor: 1 },
    );
  }
  return items;
};

test('dívida compara o fim do ano anterior com os quadrimestres e não inventa limite ausente', async () => {
  const urls = [];
  globalThis.fetch = async (url) => {
    urls.push(String(url));
    const period = Number(new URL(url).searchParams.get('nr_periodo'));
    return { ok: true, status: 200, json: async () => ({ items: debtItems(period, 9) }) };
  };
  const r = await debtSummary(UNIAO);
  assert.equal(r.consolidada, 10 + r.period);
  assert.equal(r.liquidaAnterior, 8);
  assert.equal(r.pctRcl, 545);
  assert.match(r.pctLabel, /RCL/);
  assert.equal(r.limite, null);
  assert.equal(r.serie[0].consolidada, 10);
  assert.equal(r.serie.at(-1).consolidada, r.consolidada);
  assert.equal(r.serie.length, r.period + 1);
  assert.deepEqual(r.composicao.map((x) => x.label), ['Dívida mobiliária', 'Dívida contratual']);
  assert.ok(urls[0].includes('RGF-Anexo%2002'));
  assert.ok(urls[0].includes('co_poder=E'));
  assert.ok(!urls[0].includes('+'));
});

test('dívida líquida negativa permanece o número oficial', async () => {
  globalThis.fetch = async (url) => {
    const period = Number(new URL(url).searchParams.get('nr_periodo'));
    return { ok: true, status: 200, json: async () => ({ items: debtItems(period, -2) }) };
  };
  const r = await debtSummary({ kind: 'municipio', ibge: 3550308 });
  assert.equal(r.liquida, -2);
});
