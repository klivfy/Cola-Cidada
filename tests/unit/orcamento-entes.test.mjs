import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { entesOrcamentoDaUf, competenciaEntes, fracaoDoAnoEntes, resumoPoder } from '../../src/orcamento.js';
import { reduzirMsc, porPoder, conferir, montarEnte, competenciasCandidatas, totaisRreo } from '../../scripts/build-orcamento-entes.mjs';

const dados = JSON.parse(readFileSync(new URL('../../src/data/orcamento-entes.json', import.meta.url), 'utf8'));

const item = (conta, po, valor, natureza = 'C') => ({ conta_contabil: conta, poder_orgao: po, valor, natureza_conta: natureza, tipo_valor: 'ending_balance' });

test('reduzirMsc soma por estágio e órgão', () => {
  const r = reduzirMsc([item('622130100', '10111', 100), item('622130200', '10111', 50), item('622130400', '20211', 7)]);
  assert.equal(r['emp|10111'], 150);
  assert.equal(r['emp|20211'], 7);
});

test('porPoder agrupa pelo primeiro dígito do órgão', () => {
  const g = porPoder({ 'emp|10111': 5, 'emp|10112': 3, 'emp|20211': 2, 'pag|10111': 4 });
  assert.equal(g.poderes.E.empenhado, 8);
  assert.equal(g.poderes.L.empenhado, 2);
  assert.equal(g.poderes.E.pago, 4);
});

test('conferir aceita 1% e separa a dotação', () => {
  const total = { dotacaoAtualizada: 120, empenhado: 100, liquidado: 90, pago: 80 };
  const rreo = { dotacaoAtualizada: 100, empenhado: 100, liquidado: 90, pago: 80 };
  const c = conferir(total, rreo);
  assert.equal(c.ok, true);
  assert.equal(c.dotacaoOk, false);
  assert.equal(conferir({ ...total, pago: 70 }, rreo).ok, false);
  assert.equal(conferir(total, null), null);
});

test('montarEnte: sem matriz ou sem RREO não mostra valores e explica', () => {
  const ente = { chave: 'X', tipo: 'capital', nome: 'X', uf: 'AA', ibge: 1 };
  const comp = { ano: 2026, mes: 10 };
  assert.equal(montarEnte(ente, comp, { msc: null }).poderes, null);
  const semRreo = montarEnte(ente, comp, { msc: { 'emp|10111': 1, 'atu|10111': 2 }, rreo: null });
  assert.equal(semRreo.poderes, null);
  assert.match(semRreo.aviso, /RREO/);
});

test('montarEnte esconde a dotação que não confere, mas mantém a execução', () => {
  const ente = { chave: 'X', tipo: 'estado', nome: 'X', uf: 'AA', ibge: 1 };
  const msc = { 'ini|10111': 10, 'atu|10111': 130, 'emp|10111': 100, 'liq|10111': 90, 'pag|10111': 80 };
  const rreo = { dotacaoAtualizada: 100, empenhado: 100, liquidado: 90, pago: 80 };
  const r = montarEnte(ente, { ano: 2026, mes: 10 }, { msc, rreo });
  assert.equal(r.dotacao, false);
  assert.equal(r.poderes.E.dotacaoAtualizada, null);
  assert.equal(r.poderes.E.pago, 80);
});

test('competenciasCandidatas usa só bimestres fechados', () => {
  assert.deepEqual(competenciasCandidatas(new Date('2026-12-20T00:00:00Z'), 3).map((c) => `${c.ano}-${String(c.mes).padStart(2, '0')}`), ['2026-10', '2026-08', '2026-06']);
});

test('totaisRreo lê TotalDespesas', () => {
  const t = totaisRreo([{ cod_conta: 'TotalDespesas', coluna: 'DOTAÇÃO ATUALIZADA (c)', valor: 5 }, { cod_conta: 'TotalDespesas', coluna: 'DESPESAS PAGAS ATÉ O BIMESTRE', valor: 3 }]);
  assert.equal(t.dotacaoAtualizada, 5);
  assert.equal(t.pago, 3);
});

test('arquivo gerado: cobertura, avisos e ordem dos estágios', () => {
  assert.equal(dados.entes.length, 105);
  assert.ok(dados.entes.filter((e) => e.poderes).length >= 84);
  for (const e of dados.entes) {
    if (!e.poderes) { assert.ok(e.aviso, e.nome); continue; }
    for (const [k, p] of Object.entries(e.poderes)) {
      assert.ok(p.pago <= p.liquidado * 1.001 && p.liquidado <= p.empenhado * 1.001, `${e.nome}/${k}`);
      if (e.dotacao === false) assert.equal(p.dotacaoAtualizada, null);
    }
    if (e.tipo !== 'estado') assert.equal(e.poderes.J, undefined, `${e.nome}: município sem Judiciário`);
  }
});

test('helpers de tela', () => {
  assert.deepEqual(entesOrcamentoDaUf(dados, 'SP').map((e) => e.tipo), ['estado', 'capital', 'polo', 'polo']);
  assert.equal(competenciaEntes(dados), 'acumulado em 2026 até outubro');
  assert.ok(Math.abs(fracaoDoAnoEntes(dados) - 304 / 365) < 0.01);
  assert.equal(resumoPoder({ pago: 50, dotacaoAtualizada: null }).pagoSobreAutorizado, null);
  assert.equal(resumoPoder({ pago: 50, dotacaoAtualizada: 100 }).pagoSobreAutorizado, 0.5);
});

import { montarSerie, ANOS_DA_SERIE } from '../../scripts/build-orcamento-entes.mjs';
import { composicaoPago, serieDoEnte, rankEstadosOrc } from '../../src/orcamento.js';

test('reduzirMsc separa o pago por grupo de despesa e porPoder monta a composição', () => {
  const it = (nat, v) => ({ conta_contabil: '622130400', poder_orgao: '10111', valor: v, natureza_conta: 'C', natureza_despesa: nat });
  const r = reduzirMsc([it('31901100', 60), it('33903900', 30), it('44905200', 8), it('46909200', 1), it('', 1)]);
  assert.equal(r['pag|10111'], 100);
  const g = porPoder(r).poderes.E.grupos;
  assert.deepEqual(g, { pessoal: 60, custeio: 30, investimento: 8, outros: 2 });
});

test('montarSerie só aceita ano que bate com o pago do RREO', () => {
  const msc = (v) => ({ 'pag|10111': v, 'pag|20211': 10 });
  const rreo = (v) => ({ dotacaoAtualizada: null, empenhado: null, liquidado: null, pago: v });
  const s = montarSerie({ 2023: { msc: msc(90), rreo: rreo(100) }, 2024: { msc: msc(90), rreo: rreo(300) }, 2025: { msc: null, rreo: null }, 2022: { msc: msc(190), rreo: rreo(200) } });
  assert.deepEqual(s.E, [{ ano: 2022, pago: 190 }, { ano: 2023, pago: 90 }]);
  assert.equal(ANOS_DA_SERIE, 5);
});

test('helpers de composição, série e comparação entre estados', () => {
  const comp = composicaoPago({ pago: 100, grupos: { pessoal: 70, custeio: 20, investimento: 5, outros: 5 } });
  assert.equal(comp[0].fracao, 0.7);
  assert.equal(composicaoPago({ pago: 0, grupos: {} }), null);
  const e = { nome: 'X', poderes: { E: { serie: [{ ano: 2023, pago: 1 }] }, L: { serie: [{ ano: 2022, pago: 2 }, { ano: 2023, pago: 3 }] } } };
  const s = serieDoEnte(e, 2026);
  assert.deepEqual(s.linhas.map((l) => l.ano), [2022, 2023]);
  assert.deepEqual(s.linhas[0].valores, [null, 2]);
  assert.equal(serieDoEnte({ poderes: { E: {} } }, 2026), null);
  const dados = { entes: [
    { tipo: 'estado', nome: 'A', poderes: { E: { pago: 50, dotacaoAtualizada: 100, grupos: { pessoal: 25 } } } },
    { tipo: 'estado', nome: 'B', poderes: { E: { pago: 80, dotacaoAtualizada: null, grupos: { pessoal: 60 } } } },
    { tipo: 'estado', nome: 'C', poderes: null, aviso: 'x' },
    { tipo: 'capital', nome: 'D', poderes: { E: { pago: 1, dotacaoAtualizada: 1 } } },
  ] };
  assert.deepEqual(rankEstadosOrc(dados, 'exec', 'E').map((r) => [r.ente.nome, r.valor]), [['A', 0.5], ['B', null], ['C', null]]);
  assert.deepEqual(rankEstadosOrc(dados, 'pessoal', 'E').map((r) => r.ente.nome), ['B', 'A', 'C']);
});

test('arquivo gerado: grupos somam o pago e a série é só dos estados, em anos fechados', () => {
  for (const e of dados.entes) {
    if (!e.poderes) continue;
    for (const [k, p] of Object.entries(e.poderes)) {
      const soma = Object.values(p.grupos).reduce((t, x) => t + x, 0);
      assert.ok(Math.abs(soma - p.pago) <= Math.max(1, p.pago * 0.001), `${e.nome}/${k}: grupos ${soma} x pago ${p.pago}`);
      if (e.tipo !== 'estado') assert.equal(p.serie, undefined, `${e.nome}: série só dos estados`);
      for (const pt of p.serie || []) assert.ok(pt.ano < dados.ano && pt.ano >= dados.ano - ANOS_DA_SERIE, `${e.nome}/${k}: ano ${pt.ano}`);
    }
  }
  const estados = dados.entes.filter((e) => e.tipo === 'estado' && e.poderes);
  assert.equal(estados.length, 27);
  assert.ok(estados.every((e) => e.poderes.E.serie?.length >= 2), 'todo estado tem ao menos 2 anos de série do Executivo');
});
