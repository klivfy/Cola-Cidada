import { feedVoteEvents, mergeFeedEvents, nextVisit, parseFeedEvents, summarizeSince, VISIT_GAP_MS } from '../visit';
import type { Alert, CamaraVoting, Politician, SenateVoting } from '../types';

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

  it('votação mostrada no Comparador entra no resumo e não duplica o alerta do mesmo voto', () => {
    const ana = { id: 'camara-1', camaraId: 1, name: 'Ana', party: 'ABC', uf: 'SP' } as Politician;
    const camara = [{ id: '99', data: '2027-03-11', descricao: 'Votação nominal', byPol: { 'camara-1': 'Sim' } }] as unknown as CamaraVoting[];
    const feed = feedVoteEvents({ camara, politicians: [ana], seenAt: '2027-03-12T09:00:00Z' });
    expect(feed[0].id).toBe('camara:99:camara-1');
    const onlyFeed = summarizeSince([], '2027-03-05T00:00:00Z', [ana], feed)!;
    expect(onlyFeed.total).toBe(1);
    expect(onlyFeed.byKind.votacao).toBe(1);
    const withAlert = summarizeSince(
      [alert('camara:99:camara-1', '2027-03-12T08:00:00Z', { kind: 'votacao', politicianId: 'camara-1' })],
      '2027-03-05T00:00:00Z',
      [ana],
      feed
    )!;
    expect(withAlert.total).toBe(1);
    const senado = feedVoteEvents({
      senado: [{ key: '7788', matter: 'PL 1/2026', date: '2027-03-11', bySenator: { 'senado-2': 'Não' } }] as unknown as SenateVoting[],
      politicians: [{ id: 'senado-2', senadoId: 2, name: 'Bia', party: 'XYZ', uf: 'RJ' } as Politician],
      seenAt: '2027-03-12T09:00:00Z',
    });
    expect(senado[0].id).toBe('senado:7788:senado-2');
    expect(feedVoteEvents({ camara: [{ id: '100', data: '2027-03-11', byPol: { 'camara-1': null } }] as unknown as CamaraVoting[], politicians: [ana] })).toHaveLength(0);
  });

  it('guarda o voto uma vez e descarta registro ilegível', () => {
    const first = feedVoteEvents({
      camara: [{ id: '99', data: '2027-03-11', byPol: { 'camara-1': 'Sim' } }] as unknown as CamaraVoting[],
      politicians: [{ id: 'camara-1', camaraId: 1, name: 'Ana', party: 'ABC', uf: 'SP' } as Politician],
      seenAt: '2027-03-12T09:00:00Z',
    });
    const again = feedVoteEvents({
      camara: [{ id: '99', data: '2027-03-11', byPol: { 'camara-1': 'Sim' } }] as unknown as CamaraVoting[],
      politicians: [{ id: 'camara-1', camaraId: 1, name: 'Ana', party: 'ABC', uf: 'SP' } as Politician],
      seenAt: '2027-03-13T09:00:00Z',
    });
    const kept = mergeFeedEvents(first, again);
    expect(kept).toBe(first);
    expect(kept[0].seenAt).toBe('2027-03-12T09:00:00Z');
    expect(parseFeedEvents('{não é json')).toEqual([]);
    expect(parseFeedEvents(JSON.stringify([{ text: 'sem id' }, first[0]]))).toEqual([first[0]]);
  });
});
