import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ORGAOS, consultaOrgaos, consultaAtualizacao, dataDe, gerar, linhas, montar } from '../../scripts/build-orcamento-uniao.mjs';
import { validateDataset, DATASETS } from '../../scripts/validate-data.mjs';
import { competencia, fracao, fracaoDoAno, orcamentoDe, resumoOrcamento, pctTexto } from '../../src/orcamento.js';
import { federalBodies } from '../../src/contas.js';

// Linhas reais do SIOP (exercício de 2026, base de 19/12/2026): STF e três unidades da Justiça Eleitoral.
const STF = { orgao: '10000', uo: '10101', nomeUo: 'Supremo Tribunal Federal', dotacaoInicial: '1098903433', dotacaoAtualizada: '1129903433', empenhado: '1079422580', liquidado: '1004109922', pago: '1003642632' };
const TSE = { orgao: '14000', uo: '14101', nomeUo: 'Tribunal Superior Eleitoral', dotacaoInicial: '4171276766', dotacaoAtualizada: '2927046659', empenhado: '2638208489', liquidado: '2314276701', pago: '2214061718' };
const TRE_AC = { orgao: '14000', uo: '14102', nomeUo: 'Tribunal Regional Eleitoral do Acre', dotacaoInicial: '77136469', dotacaoAtualizada: '89112100', empenhado: '83896331', liquidado: '80607024', pago: '79673369' };
const FUNDO = { orgao: '14000', uo: '14901', nomeUo: 'Fundo Partidário', dotacaoInicial: '1434849975', dotacaoAtualizada: '1434849975', empenhado: '1434849975', liquidado: '1307934316', pago: '1307934316' };
const DOIS = ORGAOS.filter((o) => ['stf', 'tse'].includes(o.chave));
const base = () => montar({ ano: 2026, atualizadoEm: '2026-12-19', geradoEm: '2026-12-20', linhas: [STF, TSE, TRE_AC, FUNDO], orgaos: DOIS });
const atual = JSON.parse(readFileSync(new URL('../../src/data/orcamento-uniao.json', import.meta.url), 'utf8'));

test('orçamento: a consulta pede os dez órgãos e a data da base do exercício', () => {
  const q = consultaOrgaos(2026);
  for (const o of ['01000', '02000', '03000', '10000', '11000', '13000', '14000', '15000', '17000', '20000']) assert.ok(q.includes(`"${o}"`), o);
  assert.ok(q.includes('<http://orcamento.dados.gov.br/2026/>'));
  for (const p of ['valorDotacaoInicial', 'valorLeiMaisCredito', 'valorEmpenhado', 'valorLiquidado', 'valorPago']) assert.ok(q.includes(`loa:${p}`), p);
  assert.ok(consultaAtualizacao(2026).includes('<http://orcamento.dados.gov.br/id/2026/Exercicio/2026> loa:dataUltimaAtualizacao'));
  assert.equal(dataDe('2026-12-19T01:53:43.766-03:00'), '2026-12-19');
  assert.equal(dataDe(undefined), null);
  assert.deepEqual(linhas({ results: { bindings: [{ data: { type: 'literal', value: 'x' } }] } }), [{ data: 'x' }]);
});

test('orçamento: órgão de uma UO só mostra o órgão; o TSE mostra a UO dele e o ramo inteiro como contexto', () => {
  const out = base();
  const stf = orcamentoDe(out, 'stf');
  assert.equal(stf.uo, null);
  assert.deepEqual(stf.valores, { dotacaoInicial: 1098903433, dotacaoAtualizada: 1129903433, empenhado: 1079422580, liquidado: 1004109922, pago: 1003642632 });
  assert.deepEqual(stf.unidades, []);
  const tse = orcamentoDe(out, 'tse');
  assert.deepEqual(tse.uo, { codigo: '14101', nome: 'Tribunal Superior Eleitoral' });
  assert.equal(tse.valores.pago, 2214061718);
  assert.equal(tse.totalOrgao.nome, 'Justiça Eleitoral');
  assert.equal(tse.totalOrgao.unidades, 3);
  assert.equal(tse.totalOrgao.valores.pago, 2214061718 + 79673369 + 1307934316);
  assert.equal(out.fonte.url.startsWith('https://'), true);
  assert.deepEqual(validateDataset('orcamento', out, null, { today: '2026-12-20' }).filter((i) => !i.includes('órgãos (mínimo')), []);
});

test('orçamento: órgão ausente ou sem dotação reprova a geração em vez de publicar vazio', () => {
  assert.throws(() => montar({ ano: 2026, atualizadoEm: '2026-12-19', geradoEm: '2026-12-20', linhas: [STF], orgaos: DOIS }), /Tribunal Superior Eleitoral \(14000\) não veio/);
  assert.throws(() => montar({ ano: 2026, atualizadoEm: '2026-12-19', geradoEm: '2026-12-20', linhas: [STF, TRE_AC], orgaos: DOIS }), /unidade 14101 não veio/);
  assert.throws(() => montar({ ano: 2026, atualizadoEm: '2026-12-19', geradoEm: '2026-12-20', linhas: [{ ...STF, dotacaoAtualizada: '0' }, TSE], orgaos: DOIS }), /sem dotação/);
  // valor que a fonte não traz fica nulo, nunca zero
  const out = montar({ ano: 2026, atualizadoEm: '2026-12-19', geradoEm: '2026-12-20', linhas: [{ ...STF, pago: undefined }, TSE], orgaos: DOIS });
  assert.equal(orcamentoDe(out, 'stf').valores.pago, null);
});

test('orçamento: em janeiro, sem lei orçamentária do ano novo, usa o ano anterior', async () => {
  const pedidos = [];
  const sparql = async (q) => {
    pedidos.push(q);
    if (q.includes('dataUltimaAtualizacao')) return q.includes('/2027/') ? { results: { bindings: [] } } : { results: { bindings: [{ data: { value: '2027-01-03T02:00:00-03:00' } }] } };
    const rows = q.includes('/2026/') ? [STF, TSE] : [];
    return { results: { bindings: rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, { value: v }]))) } };
  };
  const out = await gerar({ sparql, hoje: new Date('2027-01-05T12:00:00Z'), orgaos: DOIS });
  assert.equal(out.ano, 2026);
  assert.equal(out.atualizadoEm, '2027-01-03');
  assert.equal(competencia(out), 'exercício de 2026, com a base do SIOP de 03/01/2027');
  assert.ok(pedidos[0].includes('/2027/'));
});

test('orçamento: o validador cobra estágios em ordem, data da base e recuo no mesmo ano', () => {
  const ok = base();
  const opts = { today: '2026-12-20' };
  const so = (issues) => issues.filter((i) => !i.includes('órgãos (mínimo'));
  const mexe = (fn) => {
    const c = structuredClone(ok);
    fn(c);
    return so(validateDataset('orcamento', c, null, opts));
  };
  assert.ok(mexe((c) => { c.orgaos[0].valores.pago = c.orgaos[0].valores.liquidado * 2; }).some((i) => i.includes('pago maior que liquidado')));
  assert.ok(mexe((c) => { c.orgaos[0].valores.empenhado = c.orgaos[0].valores.dotacaoAtualizada * 2; }).some((i) => i.includes('empenhado maior que a dotação')));
  assert.ok(mexe((c) => { c.orgaos[0].valores.dotacaoAtualizada = 0; }).some((i) => i.includes('sem dotação')));
  assert.ok(mexe((c) => { c.atualizadoEm = '2026-12-31'; }).some((i) => i.includes('posterior à geração')));
  assert.ok(mexe((c) => { c.orgaos[1].chave = 'stf'; }).some((i) => i.includes('chave repetida')));
  // a execução acumulada não cai no mesmo ano; na virada do ano, recomeça do zero sem reprovar
  const depois = structuredClone(ok);
  depois.orgaos[0].valores.pago = Math.round(ok.orgaos[0].valores.pago * 0.5);
  assert.ok(so(validateDataset('orcamento', depois, ok, opts)).some((i) => i.includes('pago caiu')));
  const anoNovo = structuredClone(depois);
  anoNovo.ano = 2027;
  anoNovo.atualizadoEm = '2027-01-10';
  anoNovo.geradoEm = '2027-01-11';
  assert.deepEqual(so(validateDataset('orcamento', anoNovo, ok, { today: '2027-01-11' })), []);
  const sumiu = structuredClone(ok);
  sumiu.orgaos.pop();
  assert.ok(so(validateDataset('orcamento', sumiu, ok, opts)).some((i) => i.includes('sumiu do resumo')));
});

test('orçamento: o arquivo publicado passa na validação e cobre todo órgão federal com botão de orçamento', () => {
  assert.equal(DATASETS.orcamento.path, 'src/data/orcamento-uniao.json');
  assert.deepEqual(validateDataset('orcamento', atual, null), []);
  for (const b of federalBodies().filter((x) => x.orcamento)) assert.ok(orcamentoDe(atual, b.orcamento), b.key);
  assert.deepEqual(federalBodies().filter((x) => x.orcamento).map((b) => b.key), ['presidencia', 'camara', 'senado', 'stf', 'stj', 'tst', 'tse', 'stm', 'cnj']);
});

test('orçamento: percentuais e fração do ano para a tela', () => {
  assert.equal(fracao(5, 10), 0.5);
  assert.equal(fracao(5, 0), null);
  assert.equal(fracao(null, 10), null);
  assert.equal(Math.round(fracaoDoAno(2026, '2026-12-19') * 1000), 967); // 353 de 365 dias
  assert.equal(fracaoDoAno(2026, '2027-01-03'), 1);
  assert.equal(fracaoDoAno(2026, 'x'), null);
  assert.equal(Math.round(fracaoDoAno(2028, '2028-12-31') * 1000), 1000); // ano bissexto
  const r = resumoOrcamento(orcamentoDe(base(), 'stf'), base());
  assert.equal(pctTexto(r.pagoSobreAutorizado), '89%');
  assert.equal(r.competencia, 'acumulado em 2026 até 19/12/2026');
  assert.equal(pctTexto(null), 'não informado');
});
