import { formatarIndicador, indicadores, JUSTICA_NUMEROS, rotuloBase, SIGLA_FEDERAL, siglaTJ, tribunalPorSigla } from '../justica-numeros';

describe('Justiça em Números', () => {
  it('tem os 27 tribunais de justiça e os superiores com cartão de orçamento', () => {
    expect(JUSTICA_NUMEROS.tribunais.filter((t) => t.ramo === 'Justiça Estadual')).toHaveLength(27);
    for (const sigla of Object.values(SIGLA_FEDERAL)) expect(tribunalPorSigla(sigla)).not.toBeNull();
    expect(siglaTJ('DF')).toBe('TJDFT');
    expect(siglaTJ('SP')).toBe('TJSP');
  });

  it('a série termina no ano-base e o valor bate com a despesa total', () => {
    for (const t of JUSTICA_NUMEROS.tribunais) expect(t.serie[t.serie.length - 1].despesaTotal).toBe(t.despesaTotal);
  });

  it('omite o que a fonte não informou e explica o ano-base', () => {
    const ids = indicadores(tribunalPorSigla('STJ')).map((l) => l.id);
    expect(ids).toContain('despesaTotal');
    expect(ids).not.toContain('porHabitante');
    expect(indicadores(null)).toHaveLength(0);
    expect(rotuloBase(tribunalPorSigla('STJ'))).toMatch(/ano-base 2025, relatório do CNJ publicado em 2026/);
  });

  it('formata indicadores', () => {
    expect(formatarIndicador({ id: 'x', rotulo: 'x', valor: 0.5, tipo: 'pct' })).toBe('50%');
    expect(formatarIndicador({ id: 'x', rotulo: 'x', valor: 6.2476, tipo: 'num', casas: 1 })).toBe('6,2');
  });
});
