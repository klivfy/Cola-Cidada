import { clearApiCache, recentNominalVotings } from '../api';

const fetchMock = jest.fn();
beforeEach(() => {
  fetchMock.mockReset();
  (globalThis as any).fetch = fetchMock;
  clearApiCache();
});
const reply = (dados: unknown[]) => ({ ok: true, status: 200, json: async () => ({ dados }) });
const nominal = (id: string) => ({ id, descricao: 'Mantido o texto. Sim: 10; Não: 5; Total: 15.', aprovacao: 1 });

describe('recentNominalVotings', () => {
  it('consulta sempre com data final, a partir de hoje, em períodos de até 30 dias', async () => {
    fetchMock.mockResolvedValue(reply([]));
    await recentNominalVotings(5);
    const periods = fetchMock.mock.calls.map(([url]) => new URL(url).searchParams);
    expect(periods).toHaveLength(6);
    expect(periods[0].get('dataFim')).toBe(new Date().toISOString().slice(0, 10));
    for (const p of periods) {
      expect(Date.parse(p.get('dataFim')!) - Date.parse(p.get('dataInicio')!)).toBe(29 * 86400000);
    }
  });

  it('não troca o período que falhou por um mais antigo', async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.includes(`dataFim=${new Date().toISOString().slice(0, 10)}`) ? { ok: false, status: 404, json: async () => ({}) } : reply([nominal('antiga')])
    );
    await expect(recentNominalVotings(5)).resolves.toEqual([]);
  });
});
