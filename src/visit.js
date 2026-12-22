// "O que mudou desde sua última visita": o marco temporal fica só neste aparelho, fora do backup.
const KEY = 'monitor-cidadao:visit';
/** Recarregar ou voltar em poucos minutos continua sendo a mesma visita. */
export const VISIT_GAP_MS = 30 * 60 * 1000;

const valid = (v) => typeof v === 'string' && !Number.isNaN(Date.parse(v));

/** Calcula o próximo marco: `previous` é o início da visita anterior (a data de referência do resumo). */
export function nextVisit(saved, now = Date.now(), gap = VISIT_GAP_MS) {
  const last = valid(saved?.last) ? saved.last : null;
  const previous = valid(saved?.previous) ? saved.previous : null;
  if (!last) return { last: new Date(now).toISOString(), previous: null };
  if (now - Date.parse(last) > gap) return { last: new Date(now).toISOString(), previous: last };
  return { last: new Date(now).toISOString(), previous };
}

let current = { last: null, previous: null };
/** Registra esta abertura do app. Chamar uma vez no carregamento. */
export function touchVisit(now = Date.now(), storage = globalThis.localStorage) {
  let saved = null;
  try {
    saved = JSON.parse(storage.getItem(KEY) || 'null');
  } catch {
    // marco ilegível: trata como primeira visita
  }
  current = nextVisit(saved, now);
  try {
    storage.setItem(KEY, JSON.stringify(current));
  } catch {
    // sem espaço: o resumo desta sessão ainda funciona, só não persiste
  }
  return current;
}

export const getVisit = () => current;

const KINDS = { votacao: 'votos', gasto: 'gastos', proposicao: 'projetos', plenario: 'votações do Plenário', orcamento: 'atualizações de orçamento' };

/**
 * Resume os alertas que o aparelho registrou depois de `previous`. Só conta eventos rastreáveis (com id) já
 * consultados neste aparelho; não faz consulta nova. `seenAt` é quando o alerta foi encontrado; `ts` é o da fonte.
 */
export function summarizeSince(alerts = [], previous, politicians = []) {
  if (!valid(previous)) return null;
  const since = Date.parse(previous);
  const seen = new Set();
  const items = [];
  for (const a of alerts) {
    if (!a?.id || seen.has(a.id)) continue;
    const at = Date.parse(a.seenAt || a.ts);
    if (Number.isNaN(at) || at <= since) continue;
    seen.add(a.id);
    items.push(a);
  }
  items.sort((x, y) => Date.parse(y.seenAt || y.ts) - Date.parse(x.seenAt || x.ts));
  const byKind = {};
  const byPerson = new Map();
  for (const a of items) {
    byKind[a.kind] = (byKind[a.kind] || 0) + 1;
    if (a.politicianId) byPerson.set(a.politicianId, (byPerson.get(a.politicianId) || 0) + 1);
  }
  const names = new Map(politicians.map((p) => [p.id, p.name]));
  return {
    since: previous,
    total: items.length,
    unread: items.filter((a) => a.read !== true).length,
    byKind,
    kindLabels: KINDS,
    byPerson: [...byPerson].map(([id, count]) => ({ id, name: names.get(id) || 'Pessoa removida da lista', count })).sort((a, b) => b.count - a.count),
    items: items.slice(0, 5),
  };
}
