import type { Alert, AlertKind, SavedQuery } from './types';

export const QUERIES_LIMIT = 20;

export const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export const scopeOf = (q: SavedQuery) => q.filters.scope || '';

export function queriesFor(queries: SavedQuery[], scope: string): SavedQuery[] {
  return queries.filter((q) => scopeOf(q) === scope);
}

/** Mesmo nome (sem diferenciar caixa) na mesma tela atualiza a consulta; senão cria, até o limite. */
export function upsertQuery(queries: SavedQuery[], name: string, filters: Record<string, string>): { queries: SavedQuery[]; id: string | null } {
  const label = name.trim().slice(0, 60);
  if (!label) return { queries, id: null };
  const clean = Object.fromEntries(Object.entries(filters).map(([k, v]) => [k, String(v ?? '')]));
  const scope = clean.scope || '';
  const existing = queries.find((q) => q.name.toLowerCase() === label.toLowerCase() && scopeOf(q) === scope);
  if (existing) {
    return { queries: queries.map((q) => (q.id === existing.id ? { ...q, name: label, filters: clean } : q)), id: existing.id };
  }
  if (queries.length >= QUERIES_LIMIT) return { queries, id: null };
  const id = `q-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  return { queries: [...queries, { id, name: label, filters: clean }], id };
}

const dayOf = (ts: string | number) => (typeof ts === 'number' ? new Date(ts).toISOString() : String(ts)).slice(0, 10);

const kindOf = (a: Alert): AlertKind => (a.kind === 'plenario' || a.kind === 'gasto' || a.kind === 'proposicao' ? a.kind : 'votacao');

/** Filtros da Central de Alertas, no mesmo formato da consulta salva na web. */
export function alertMatches(alert: Alert, filters: { kind: string; text: string; person: string; from: string; to: string }): boolean {
  const text = fold(filters.text).trim();
  const day = dayOf(alert.ts);
  return (
    (filters.kind === 'all' || !filters.kind || kindOf(alert) === filters.kind) &&
    (!filters.person || alert.politicianId === filters.person) &&
    (!text || fold(alert.text).includes(text)) &&
    (!filters.from || (day.length === 10 && day >= filters.from)) &&
    (!filters.to || (day.length === 10 && day <= filters.to))
  );
}

/** Tema salvo na web (`all`) e no Expo (`geral`) são a mesma escolha. */
export const themeOf = (category: string) => (category === 'geral' || !category ? 'all' : category);
export const categoryOf = (theme: string | undefined) => (!theme || theme === 'all' ? 'geral' : theme);
