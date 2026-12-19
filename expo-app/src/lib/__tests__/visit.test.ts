import { nextVisit, summarizeSince, VISIT_GAP_MS } from '../visit';
import type { Alert, Politician } from '../types';

const T0 = Date.parse('2027-03-10T12:00:00Z');
const people = [{ id: 'a', name: 'Ana' } as Politician];
const alert = (id: string, seenAt: string, extra: Partial<Alert> = {}): Alert => ({ id, ts: '2027-01-01', text: id, seenAt, ...extra });

describe('visita', () => {
  it('primeira visita não tem referência; visita rápida mantém a anterior; pausa longa vira a nova referência', () => {
    const first = nextVisit(null, T0);
    expect(first.previous).toBeNull();
    const soon = nextVisit(first, T0 + 60_000);
    expect(soon.previous).toBeNull();
    const later = nextVisit(soon, T0 + 60_000 + VISIT_GAP_MS + 1);
    expect(later.previous).toBe(soon.last);
    expect(nextVisit({ last: 'lixo', previous: 'lixo' }, T0).previous).toBeNull();
  });

  it('resume só alertas encontrados depois da visita, sem duplicar e agrupando por tipo e pessoa', () => {
    const alerts = [
      alert('antigo', '2027-03-01T00:00:00Z'),
      alert('n1', '2027-03-11T00:00:00Z', { kind: 'gasto', politicianId: 'a' }),
      alert('n1', '2027-03-11T00:00:00Z', { kind: 'gasto', politicianId: 'a' }),
      alert('n2', '2027-03-12T00:00:00Z', { politicianId: 'gone' }),
      { id: 'sem-data', ts: 'x', text: 'x' } as Alert,
    ];
    const s = summarizeSince(alerts, '2027-03-05T00:00:00Z', people)!;
    expect(s.total).toBe(2);
    expect(s.byKind).toEqual({ gasto: 1, votacao: 1 });
    expect(s.byPerson.map((x) => x.name).sort()).toEqual(['Ana', 'Pessoa removida da lista']);
    expect(s.items[0].id).toBe('n2');
  });

  it('sem visita anterior não há resumo', () => {
    expect(summarizeSince([], null)).toBeNull();
  });
});
