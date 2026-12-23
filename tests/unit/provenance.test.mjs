import test from 'node:test';
import assert from 'node:assert/strict';
import { ceapNet, summarizeExpenses, expenseSampleText, periodLabel, voteSampleText } from '../../src/provenance.js';

test('soma da amostra CEAP não converte valor ausente em zero e conta à parte', () => {
  const s = summarizeExpenses(
    [
      { value: 100.5, type: 'Combustível', date: '2027-03-10' },
      { value: null, type: 'Passagem', date: '2027-02-01' },
      { value: 50, type: 'Combustível', date: '2027-02-15T00:00:00' },
      { value: Number.NaN, type: 'Telefonia' },
    ],
    { requested: 80 }
  );
  assert.equal(s.total, 150.5);
  assert.equal(s.count, 4);
  assert.equal(s.counted, 2);
  assert.equal(s.missing, 2);
  assert.equal(s.from, '2027-02-01');
  assert.equal(s.to, '2027-03-10');
  assert.equal(s.undated, 1);
  assert.equal(s.partial, false);
  assert.deepEqual(s.categories, [['Combustível', 150.5]]);
  const text = expenseSampleText(s);
  assert.match(text, /^Soma de todos os 4 reembolsos da legislatura atual, de 01\/02\/2027 a 10\/03\/2027/);
  assert.match(text, /2 sem valor informado \(fora da soma\)/);
  assert.match(text, /1 sem data/);
});

test('amostra que atinge o limite pedido é identificada como soma parcial', () => {
  const rows = Array.from({ length: 3 }, (_, i) => ({ value: 10, type: 'X', date: `2027-01-0${i + 1}` }));
  const s = summarizeExpenses(rows, { requested: 3 });
  assert.equal(s.partial, true);
  assert.match(expenseSampleText(s), /^Soma parcial dos 3 reembolsos mais recentes, de 01\/01\/2027 a 03\/01\/2027\.$/);
});

test('amostra de votações que atinge o limite não se apresenta como total da legislatura', () => {
  const text = voteSampleText({
    count: 14,
    requested: 14,
    dates: ['2026-09-01', '2026-08-20'],
    consultedAt: '2026-12-20T16:00:00.000Z',
  });
  assert.match(text, /^Amostra das 14 votações nominais mais recentes, de 20\/08\/2026 a 01\/09\/2026/);
  assert.match(text, /não é o total da legislatura/);
  assert.match(text, /consultado em /);
});

test('lista de votações abaixo do limite declara o período e a consulta', () => {
  const text = voteSampleText({
    count: 1,
    requested: 14,
    dates: ['2026-09-01'],
    consultedAt: '2026-12-20T16:00:00.000Z',
    incomplete: true,
  });
  assert.match(text, /^1 votação nominal no período consultado, em 01\/09\/2026/);
  assert.match(text, /algumas votações não carregaram/);
  assert.doesNotMatch(text, /não é o total da legislatura/);
});

test('período sem datas é declarado, não omitido', () => {
  assert.equal(periodLabel({ from: null, to: null }), 'período não informado pela fonte');
  assert.equal(periodLabel({ from: '2027-01-05', to: '2027-01-05' }), 'em 05/01/2027');
});

test('CEAP: líquido com sinal trocado volta a ser gasto e é avisado; estorno continua negativo', () => {
  assert.deepEqual(ceapNet(2500, -2500), { value: 2500, signFixed: true });
  assert.deepEqual(ceapNet(100, -80), { value: 80, signFixed: true }, 'com glosa');
  assert.deepEqual(ceapNet(-3044.05, -3044.05), { value: -3044.05, signFixed: false });
  assert.deepEqual(ceapNet(906, 906), { value: 906, signFixed: false });
  assert.equal(ceapNet(10, undefined).value, undefined);
  const s = summarizeExpenses([
    { ...ceapNet(2500, -2500), type: 'Aluguel', date: '2026-01-02' },
    { ...ceapNet(906, 906), type: 'Passagem', date: '2026-01-03' },
  ]);
  assert.equal(s.total, 3406);
  assert.equal(s.categories[0][0], 'Aluguel');
  assert.match(expenseSampleText(s), /a Câmara publicou 1 deles com sinal negativo, lido aqui como gasto/);
});
