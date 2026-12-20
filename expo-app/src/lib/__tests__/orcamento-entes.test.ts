import { competenciaEntes, entesOrcamentoDaUf, fracaoDoAnoEntes, ORCAMENTO_ENTES, resumoPoder } from '../orcamento-entes';

describe('orçamento por Poder de estados e cidades', () => {
  it('cobre 105 entes e explica os que ficaram sem valores', () => {
    expect(ORCAMENTO_ENTES.entes).toHaveLength(105);
    expect(ORCAMENTO_ENTES.entes.filter((e) => e.poderes).length).toBeGreaterThanOrEqual(84);
    for (const e of ORCAMENTO_ENTES.entes) if (!e.poderes) expect(e.aviso).toBeTruthy();
  });

  it('lista estado, capital e polos de uma UF', () => {
    expect(entesOrcamentoDaUf('SP').map((e) => e.tipo)).toEqual(['estado', 'capital', 'polo', 'polo']);
  });

  it('município não tem Judiciário e estágios seguem a ordem', () => {
    for (const e of ORCAMENTO_ENTES.entes) {
      if (!e.poderes) continue;
      if (e.tipo !== 'estado') expect(e.poderes.J).toBeUndefined();
      for (const p of Object.values(e.poderes)) {
        expect(p.pago).toBeLessThanOrEqual(p.liquidado * 1.001);
        expect(p.liquidado).toBeLessThanOrEqual(p.empenhado * 1.001);
        if (e.dotacao === false) expect(p.dotacaoAtualizada).toBeNull();
      }
    }
  });

  it('competência e percentuais', () => {
    expect(competenciaEntes()).toBe('acumulado em 2026 até outubro');
    expect(fracaoDoAnoEntes()).toBeCloseTo(304 / 365, 2);
    expect(resumoPoder({ pago: 50, empenhado: 60, liquidado: 55, dotacaoAtualizada: null }).pagoSobreAutorizado).toBeNull();
    expect(resumoPoder({ pago: 50, empenhado: 60, liquidado: 55, dotacaoAtualizada: 100 }).pagoSobreAutorizado).toBe(0.5);
  });
});
