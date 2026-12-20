import { federalBodies, stateBodies } from '../contas';
import { competencia, fracao, fracaoDoAno, ORCAMENTO, orcamentoDe, pctTexto, resumoOrcamento } from '../orcamento';

describe('orçamento dos órgãos federais (SIOP)', () => {
  it('todo órgão federal da aba Contas tem orçamento no resumo; os estaduais não têm o botão', () => {
    const comBotao = federalBodies().filter((b) => b.orcamento);
    expect(comBotao.map((b) => b.key)).toEqual(['presidencia', 'camara', 'senado', 'stf', 'stj', 'tst', 'tse', 'stm', 'cnj']);
    for (const b of comBotao) expect(orcamentoDe(b.orcamento)).not.toBeNull();
    expect(stateBodies('SP').some((b) => b.orcamento)).toBe(false);
  });

  it('o resumo traz fonte, competência e valores coerentes (pago ≤ liquidado ≤ empenhado)', () => {
    expect(ORCAMENTO.fonte.url).toMatch(/^https:\/\//);
    expect(ORCAMENTO.atualizadoEm).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    for (const o of ORCAMENTO.orgaos) {
      const v = o.valores;
      expect(v.dotacaoAtualizada).toBeGreaterThan(0);
      if (v.pago != null && v.liquidado != null) expect(v.pago).toBeLessThanOrEqual(v.liquidado);
      if (v.liquidado != null && v.empenhado != null) expect(v.liquidado).toBeLessThanOrEqual(v.empenhado);
    }
  });

  it('TSE e TST mostram a unidade do tribunal e o ramo inteiro à parte', () => {
    expect(orcamentoDe('tse')?.uo?.codigo).toBe('14101');
    expect(orcamentoDe('tse')?.totalOrgao?.nome).toBe('Justiça Eleitoral');
    expect(orcamentoDe('tst')?.uo?.codigo).toBe('15101');
    expect(orcamentoDe('stf')?.uo).toBeNull();
  });

  it('percentuais e fração do ano', () => {
    expect(fracao(5, 10)).toBe(0.5);
    expect(fracao(5, 0)).toBeNull();
    expect(Math.round((fracaoDoAno(2026, '2026-12-19') as number) * 1000)).toBe(967);
    expect(fracaoDoAno(2026, '2027-01-03')).toBe(1);
    expect(competencia({ ano: 2026, atualizadoEm: '2026-12-19' })).toBe('acumulado em 2026 até 19/12/2026');
    expect(competencia({ ano: 2026, atualizadoEm: '2027-01-03' })).toBe('exercício de 2026, com a base do SIOP de 03/01/2027');
    expect(pctTexto(null)).toBe('não informado');
    const r = resumoOrcamento(orcamentoDe('stf')!);
    expect(r.pagoSobreAutorizado).toBeGreaterThan(0);
  });
});
