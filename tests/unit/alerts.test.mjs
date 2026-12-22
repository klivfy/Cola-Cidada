// Alertas sem rede: as consultas são trocadas por funções falsas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { collectAlerts, prefOn, unreadCount } from '../../src/alerts.js';

test('só alertas não lidos entram no indicador; registros antigos começam não lidos', () => {
  assert.equal(unreadCount([{ id: 'antigo' }, { id: 'lido', read: true }, { id: 'novo', read: false }]), 2);
});

const camara = async (pols) => [
  { id: 'v1', data: '2026-09-02', descricao: 'Aprovado o PL do saneamento.', byPol: Object.fromEntries(pols.filter((p) => p.camaraId).map((p) => [p.id, 'Sim'])) },
];
const senado = async (pols) => [
  { key: 7, date: '2026-09-01', matter: 'PEC 1/2026', round: '2º turno', summary: 'Dispõe sobre a saúde.', result: 'Aprovado', yes: 60, no: 10, secret: false, bySenator: Object.fromEntries(pols.filter((p) => p.senadoId).map((p) => [p.id, 'Não'])) },
];
const expenses = async () => [
  { value: 7200.5, type: 'Divulgação', supplier: 'Gráfica X', date: '2026-08-20', docNumber: '99', receiptUrl: 'https://exemplo/nota.pdf' },
  { value: 120, type: 'Combustível', supplier: 'Posto', date: '2026-08-21', docNumber: '100' },
  // Sem docNumber: o id ainda deve distinguir despesas do mesmo dia/valor pelo tipo/fornecedor.
  { value: 5500, type: 'Passagem', supplier: 'Cia Aérea', date: '2026-08-22' },
  { value: 5500, type: 'Hospedagem', supplier: 'Hotel Y', date: '2026-08-22' },
];
const bills = async () => [{ id: 55, type: 'PL', number: 10, year: 2026, summary: 'Cria o programa Y.', date: '2026-08-15', url: 'https://exemplo/pl' }];
const recent = (days) => new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);
const ceaps = async (id) => ({
  grandes: [
    { id: 1, data: recent(10), valor: 9100, tipo: 'Divulgação da atividade parlamentar', fornecedor: 'Gráfica Y' },
    { id: 2, data: recent(200), valor: 8000, tipo: 'Aluguel', fornecedor: 'Imobiliária Z' }, // fora da janela de 90 dias
    { id: 3, data: recent(5), valor: 4000, tipo: 'Combustível', fornecedor: 'Posto' }, // abaixo do limite
  ].map((e) => ({ ...e, id: `${id}-${e.id}` })),
});
const deps = { camara, senado, expenses, bills, ceaps, orcamentoUniao: async () => ({ atualizadoEm: '2026-12-19', orgaos: [] }), orcamentoEntes: async () => ({ geradoEm: '2026-12-20', competencia: '2026-10', entes: [] }) };
const DEP = { id: 'camara-1', camaraId: 1, name: 'Dep. A', party: 'PT', uf: 'SP' };
const SEN = { id: 'senado-2', senadoId: '2', name: 'Sen. B', party: 'PL', uf: 'RJ' };

test('sem acompanhar ninguém, só chegam as votações do Plenário (Câmara e Senado)', async () => {
  const { alerts, failures } = await collectAlerts({ politicians: [], prefs: {} }, deps);
  assert.deepEqual(failures, []);
  assert.deepEqual(alerts.map((a) => a.kind), ['plenario', 'plenario']);
  assert.match(alerts.find((a) => a.id === 'plen-senado:7').text, /PEC 1\/2026 \(2º turno\): Aprovado \(Sim 60, Não 10\)/);
});

test('acompanhando, chegam votos, gastos acima do limite e projetos, mais recentes primeiro', async () => {
  const { alerts } = await collectAlerts({ politicians: [DEP, SEN], prefs: {} }, deps);
  const kinds = alerts.map((a) => a.kind);
  assert.equal(kinds.filter((k) => k === 'votacao').length, 2);
  assert.equal(kinds.filter((k) => k === 'gasto').length, 4, 'R$ 120 fica de fora; entram CEAP do dep. (3) e CEAPS do senador (1)');
  assert.equal(kinds.filter((k) => k === 'proposicao').length, 1);
  const depGastos = alerts.filter((a) => a.kind === 'gasto' && a.politicianId === DEP.id);
  assert.equal(depGastos.find((a) => a.url)?.url, 'https://exemplo/nota.pdf');
  assert.equal(new Set(depGastos.map((a) => a.id)).size, depGastos.length, 'ids CEAP distintos mesmo sem docNumber');
  const sen = alerts.filter((a) => a.kind === 'gasto' && a.politicianId === SEN.id);
  assert.equal(sen.length, 1, 'só a despesa grande e recente');
  assert.match(sen[0].text, /Sen\. B \(PL\/RJ\) usou R\$\s9\.100,00 da cota parlamentar .* Gráfica Y/);
  assert.equal(sen[0].id, 'ceaps:2:2-1');
  assert.deepEqual([...alerts.map((a) => a.ts)], [...alerts.map((a) => a.ts)].sort().reverse());
});

test('preferências desligadas não geram alertas; ausente conta como ligada', async () => {
  const prefs = { plenario: false, rollcall: false, expenses: false, bills: false };
  const { alerts } = await collectAlerts({ politicians: [DEP, SEN], prefs }, deps);
  assert.deepEqual(alerts, []);
  assert.equal(prefOn({}, 'plenario'), true);
});

test('uma fonte fora do ar vira aviso, e o resto continua', async () => {
  const { alerts, failures } = await collectAlerts({ politicians: [DEP], prefs: {} }, { ...deps, senado: async () => { throw new Error('fora'); } });
  assert.deepEqual(failures, ['Senado']);
  assert.ok(alerts.some((a) => a.id === 'plen-camara:v1'));
});

// Orçamento: avisa uma vez por competência, só para o órgão de quem a pessoa acompanha e para o estado do domicílio.
const orcUniao = async () => ({ atualizadoEm: '2026-12-19', ano: 2026, orgaos: [{ chave: 'camara', valores: {} }, { chave: 'senado', valores: {} }] });
const orcEntes = async () => ({ geradoEm: '2026-12-20', ano: 2026, mes: 10, competencia: '2026-10', entes: [{ chave: 'SP', nome: 'São Paulo', poderes: { E: {} } }, { chave: 'AP', nome: 'Amapá', poderes: null }] });
const depsOrc = { ...deps, orcamentoUniao: orcUniao, orcamentoEntes: orcEntes };

test('orçamento: sem acompanhar ninguém nem domicílio, nada chega', async () => {
  const { alerts } = await collectAlerts({ politicians: [], prefs: { plenario: false } }, depsOrc);
  assert.deepEqual(alerts, []);
});

test('orçamento: deputado leva à Câmara, senador ao Senado, com id por competência', async () => {
  const { alerts } = await collectAlerts({ politicians: [DEP, SEN], prefs: { plenario: false, rollcall: false, expenses: false, bills: false } }, depsOrc);
  assert.deepEqual(alerts.map((a) => a.id).sort(), ['orc:camara:2026-12-19', 'orc:senado:2026-12-19']);
  assert.ok(alerts.every((a) => a.kind === 'orcamento'));
  assert.match(alerts[0].text, /Dados novos do orçamento/);
  assert.doesNotMatch(alerts.map((a) => a.text).join(' '), /gastou demais|alta|baixa|rombo/i);
});

test('orçamento: domicílio avisa o estado com valores; estado sem valores não avisa', async () => {
  const off = { plenario: false };
  const sp = await collectAlerts({ politicians: [], prefs: off, domicilio: 'SP' }, depsOrc);
  assert.deepEqual(sp.alerts.map((a) => a.id), ['orc-uf:SP:2026-10']);
  assert.match(sp.alerts[0].text, /acumulado em 2026 até outubro/);
  assert.deepEqual((await collectAlerts({ politicians: [], prefs: off, domicilio: 'AP' }, depsOrc)).alerts, []);
});

test('orçamento: preferência desligada e falha de fonte', async () => {
  const off = { plenario: false, rollcall: false, expenses: false, bills: false, orcamento: false };
  assert.deepEqual((await collectAlerts({ politicians: [DEP], prefs: off, domicilio: 'SP' }, depsOrc)).alerts, []);
  const r = await collectAlerts({ politicians: [DEP], prefs: { plenario: false, rollcall: false, expenses: false, bills: false }, domicilio: 'SP' }, { ...depsOrc, orcamentoUniao: async () => { throw new Error('x'); } });
  assert.deepEqual(r.failures, ['orçamento da União']);
  assert.deepEqual(r.alerts.map((a) => a.id), ['orc-uf:SP:2026-10']);
  assert.equal(prefOn({}, 'orcamento'), true);
});
