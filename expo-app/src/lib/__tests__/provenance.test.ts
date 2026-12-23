import { ceapNet, expenseSampleText, summarizeExpenses } from '../provenance';

describe('procedência da cota parlamentar', () => {
  it('líquido com sinal trocado volta a ser gasto e é avisado; estorno continua negativo', () => {
    expect(ceapNet(2500, -2500)).toEqual({ value: 2500, signFixed: true });
    expect(ceapNet(-100, -100)).toEqual({ value: -100, signFixed: false });
    const s = summarizeExpenses([ceapNet(2500, -2500), ceapNet(2500, -2500)]);
    expect(s.total).toBe(5000);
    expect(expenseSampleText(s)).toContain('a Câmara publicou 2 deles com sinal negativo, lidos aqui como gasto');
  });

  it('não converte valor ausente em zero e marca a amostra cheia como parcial', () => {
    const s = summarizeExpenses(
      [
        { value: 100.5, date: '2027-03-10' },
        { value: null, date: '2027-02-01' },
        { value: Number.NaN },
      ],
      3,
    );
    expect(s.total).toBe(100.5);
    expect(s.missing).toBe(2);
    expect(s.undated).toBe(1);
    expect(s.partial).toBe(true);
    expect(expenseSampleText(s)).toMatch(/^Soma parcial dos 3 reembolsos mais recentes, de 01\/02\/2027 a 10\/03\/2027/);
    expect(expenseSampleText(s)).toMatch(/2 sem valor informado \(fora da soma\)/);
  });

  it('abaixo do limite, a soma é de todos os reembolsos devolvidos', () => {
    const s = summarizeExpenses([{ value: 10, date: '2027-01-05' }], 80);
    expect(s.partial).toBe(false);
    expect(expenseSampleText(s)).toBe('Soma de todos os 1 reembolso da legislatura atual, em 05/01/2027.');
  });
});
