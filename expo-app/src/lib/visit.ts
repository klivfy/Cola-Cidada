import type { Alert, AlertKind, CamaraVoting, Politician, SenateVoting } from './types';
import { votingLabel } from './votes';

// "O que mudou desde sua última visita": o marco fica só neste aparelho, fora do estado salvo e do backup.
export const VISIT_KEY = 'monitor-cidadao:visit';
/** Votos que o Comparador já mostrou e que ainda podem não ter virado alerta. Fora do backup. */
export const FEED_KEY = 'monitor-cidadao:feed-votes';
const FEED_CAP = 40;
/** Reabrir o app em poucos minutos continua sendo a mesma visita. */
export const VISIT_GAP_MS = 30 * 60 * 1000;

export interface Visit {
  last: string | null;
  previous: string | null;
}

const valid = (v: unknown): v is string => typeof v === 'string' && !Number.isNaN(Date.parse(v));

/** `previous` é o início da visita anterior: a data de referência do resumo. */
export function nextVisit(saved: Partial<Visit> | null | undefined, now = Date.now(), gap = VISIT_GAP_MS): Visit {
  const last = valid(saved?.last) ? saved!.last! : null;
  const previous = valid(saved?.previous) ? saved!.previous! : null;
  const stamp = new Date(now).toISOString();
  if (!last) return { last: stamp, previous: null };
  if (now - Date.parse(last) > gap) return { last: stamp, previous: last };
  return { last: stamp, previous };
}

export const KIND_LABELS: Record<AlertKind, string> = {
  votacao: 'votos',
  gasto: 'gastos',
  proposicao: 'projetos',
  plenario: 'votações do Plenário',
  orcamento: 'atualizações de orçamento',
};

export interface SinceSummary {
  since: string;
  total: number;
  byKind: Partial<Record<AlertKind, number>>;
  byPerson: { id: string; name: string; count: number }[];
  items: Alert[];
}

/**
 * Resume os alertas que o aparelho registrou depois de `previous`. Só conta eventos com id já consultados aqui;
 * não faz consulta nova. `seenAt` é quando o alerta foi encontrado; `ts` é o da fonte.
 */
export function summarizeSince(
  alerts: Alert[],
  previous: string | null,
  politicians: Politician[] = [],
  feedEvents: Alert[] = []
): SinceSummary | null {
  if (!valid(previous)) return null;
  const since = Date.parse(previous);
  const seen = new Set<string>();
  const items: { a: Alert; at: number }[] = [];
  for (const a of [...alerts, ...feedEvents]) {
    if (!a?.id || seen.has(a.id)) continue;
    const at = Date.parse(String(a.seenAt ?? (typeof a.ts === 'number' ? new Date(a.ts).toISOString() : a.ts)));
    if (Number.isNaN(at) || at <= since) continue;
    seen.add(a.id);
    items.push({ a, at });
  }
  items.sort((x, y) => y.at - x.at);
  const byKind: SinceSummary['byKind'] = {};
  const people = new Map<string, number>();
  for (const { a } of items) {
    const k = a.kind ?? 'votacao';
    byKind[k] = (byKind[k] ?? 0) + 1;
    if (a.politicianId) people.set(a.politicianId, (people.get(a.politicianId) ?? 0) + 1);
  }
  const names = new Map(politicians.map((p) => [p.id, p.name]));
  return {
    since: previous,
    total: items.length,
    byKind,
    byPerson: [...people]
      .map(([id, count]) => ({ id, name: names.get(id) ?? 'Pessoa removida da lista', count }))
      .sort((a, b) => b.count - a.count),
    items: items.slice(0, 5).map((x) => x.a),
  };
}

const short = (s: string | undefined, n = 110) => (s && s.length > n ? `${s.slice(0, n - 1)}…` : (s ?? ''));

/**
 * Votos que o Comparador acabou de mostrar e que ainda não viraram alerta.
 * O id é o mesmo do alerta, para o mesmo voto não contar duas vezes. Voto sem registro não entra.
 */
export function feedVoteEvents({
  camara = [],
  senado = [],
  politicians = [],
  seenAt = new Date().toISOString(),
}: {
  camara?: CamaraVoting[];
  senado?: SenateVoting[];
  politicians?: Politician[];
  seenAt?: string;
} = {}): Alert[] {
  const deputies = politicians.filter((p) => p.camaraId);
  const senators = politicians.filter((p) => p.senadoId);
  const out: Alert[] = [];
  for (const v of camara) {
    if (!v?.id) continue;
    const ts = v.data || seenAt;
    for (const d of deputies) {
      const vote = v.byPol?.[d.id];
      if (!vote) continue;
      out.push({
        id: `camara:${v.id}:${d.id}`,
        ts,
        seenAt,
        kind: 'votacao',
        politicianId: d.id,
        text: `${d.name} (${d.party}/${d.uf}) votou ${String(vote).toUpperCase()} na Câmara — ${short(votingLabel(v))}`,
      });
    }
  }
  for (const v of senado) {
    const key = v?.key;
    if (!key) continue;
    const ts = v.date || seenAt;
    for (const s of senators) {
      const vote = v.bySenator?.[s.id];
      if (!vote) continue;
      out.push({
        id: `senado:${key}:${s.id}`,
        ts,
        seenAt,
        kind: 'votacao',
        politicianId: s.id,
        text: `${s.name} (${s.party}/${s.uf}) votou ${String(vote).toUpperCase()} no Senado — ${short(v.matter || v.summary || 'Votação nominal')}`,
      });
    }
  }
  return out;
}

/** Junta votos recém-mostrados aos já guardados. O mesmo id fica com a primeira data em que o aparelho viu o voto. */
export function mergeFeedEvents(existing: Alert[] = [], incoming: Alert[] = [], cap = FEED_CAP): Alert[] {
  const byId = new Map<string, Alert>();
  for (const a of existing) if (a?.id) byId.set(a.id, a);
  let changed = false;
  for (const a of incoming) {
    if (!a?.id || byId.has(a.id)) continue;
    byId.set(a.id, a);
    changed = true;
  }
  if (!changed && byId.size <= cap) return existing;
  return [...byId.values()]
    .sort((x, y) => Date.parse(String(y.seenAt ?? y.ts)) - Date.parse(String(x.seenAt ?? x.ts)))
    .slice(0, cap);
}

export function parseFeedEvents(raw: string | null): Alert[] {
  if (!raw) return [];
  try {
    const data = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data.filter((a): a is Alert => !!a && typeof a.id === 'string' && a.id.length > 0);
  } catch {
    return [];
  }
}
