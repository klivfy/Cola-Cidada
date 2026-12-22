import type { Alert, AlertKind, Politician } from './types';

// "O que mudou desde sua última visita": o marco fica só neste aparelho, fora do estado salvo e do backup.
export const VISIT_KEY = 'monitor-cidadao:visit';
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
export function summarizeSince(alerts: Alert[], previous: string | null, politicians: Politician[] = []): SinceSummary | null {
  if (!valid(previous)) return null;
  const since = Date.parse(previous);
  const seen = new Set<string>();
  const items: { a: Alert; at: number }[] = [];
  for (const a of alerts) {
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
