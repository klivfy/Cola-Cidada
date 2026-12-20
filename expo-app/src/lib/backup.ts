import type { Alert, AppState, Politician, SavedItem, SavedQuery } from './types';
import { defaultPrefs } from './state';

// Mesmo formato do backup da web (schemaVersion 1): os mesmos dados pessoais vão e voltam entre os dois apps.
export const BACKUP_VERSION = 1;
const MAX_CHARS = 5_000_000;

const record = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const httpUrl = (v: unknown) => {
  if (typeof v !== 'string') return false;
  try {
    return ['https:', 'http:'].includes(new URL(v).protocol);
  } catch {
    return false;
  }
};

export function exportBackup(state: AppState): string {
  return JSON.stringify({ schemaVersion: BACKUP_VERSION, theme: 'system', ...state }, null, 2);
}

/** Valida e normaliza um backup; lança Error com motivo em português. Nada é gravado aqui. */
export function parseBackup(json: string): AppState {
  if (typeof json !== 'string' || json.length > MAX_CHARS) throw new Error('Backup muito grande');
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    throw new Error('O texto não é um backup válido');
  }
  if (!record(value)) throw new Error('Formato de backup inválido');
  if (value.schemaVersion != null && value.schemaVersion !== BACKUP_VERSION) throw new Error('Versão de backup incompatível');
  if (!Array.isArray(value.politicians) || value.politicians.length > 5000) throw new Error('Lista de políticos inválida');
  const alerts = value.alerts ?? [];
  if (!Array.isArray(alerts) || alerts.length > 5000) throw new Error('Lista de alertas inválida');
  for (const p of value.politicians) {
    if (!record(p) || typeof p.id !== 'string' || typeof p.name !== 'string') throw new Error('Político inválido');
    for (const key of ['photo', 'url', 'pageUrl', 'tseUrl', 'receiptUrl']) {
      if (p[key] != null && !httpUrl(p[key])) throw new Error('URL inválida');
    }
  }
  for (const a of alerts) {
    if (!record(a) || typeof a.id !== 'string' || typeof a.text !== 'string' || (a.url != null && !httpUrl(a.url))) throw new Error('Alerta inválido');
  }
  const saved = value.saved ?? [];
  if (!Array.isArray(saved) || saved.length > 200 || saved.some((r) => !record(r) || typeof r.id !== 'string' || typeof r.title !== 'string' ||
      typeof r.kind !== 'string' || (r.url != null && !httpUrl(r.url)))) throw new Error('Registro guardado inválido');
  const queries = value.queries ?? [];
  if (!Array.isArray(queries) || queries.length > 20 || queries.some((q) => !record(q) || typeof q.id !== 'string' || typeof q.name !== 'string' || !record(q.filters))) throw new Error('Consulta salva inválida');
  if (value.prefs != null && (!record(value.prefs) || Object.values(value.prefs).some((v) => typeof v !== 'boolean'))) throw new Error('Preferências inválidas');
  const d = value.domicile;
  if (d != null && (!record(d) || typeof d.state !== 'string' || typeof d.city !== 'string')) throw new Error('Domicílio inválido');
  return {
    politicians: value.politicians as unknown as Politician[],
    alerts: alerts as unknown as Alert[],
    saved: saved as unknown as SavedItem[],
    queries: queries as SavedQuery[],
    prefs: { ...defaultPrefs(), ...((value.prefs as object | undefined) ?? {}) },
    domicile: d ? { state: String(d.state), city: String(d.city) } : { state: 'SP', city: 'São Paulo' },
  };
}

export const BACKUP_PARTS = ['politicians', 'alerts', 'saved', 'queries', 'prefs', 'domicile'] as const;
export type BackupPart = (typeof BACKUP_PARTS)[number];

export const BACKUP_PART_LABELS: Record<BackupPart, string> = {
  politicians: 'Acompanhados',
  alerts: 'Alertas',
  saved: 'Guardados',
  queries: 'Consultas salvas',
  prefs: 'Preferências',
  domicile: 'Domicílio',
};

const domicileLabel = (d: AppState['domicile']) => (d.state ? `${d.city || '—'} - ${d.state}` : 'não definido');

/** Diferença entre o que está no aparelho e o que a cópia traria, por categoria. */
export function backupDiff(current: AppState, incoming: AppState): { part: BackupPart; text: string }[] {
  const count = (part: BackupPart, now: number, next: number) =>
    now === next ? `${BACKUP_PART_LABELS[part]}: ${now}, igual à cópia.` : `${BACKUP_PART_LABELS[part]}: ${now} agora, ${next} na cópia.`;
  const prefsSame = (Object.keys(incoming.prefs) as (keyof AppState['prefs'])[]).every((k) => current.prefs[k] === incoming.prefs[k]);
  const placeSame = current.domicile.state === incoming.domicile.state && current.domicile.city === incoming.domicile.city;
  return [
    { part: 'politicians', text: count('politicians', current.politicians.length, incoming.politicians.length) },
    { part: 'alerts', text: count('alerts', current.alerts.length, incoming.alerts.length) },
    { part: 'saved', text: count('saved', current.saved.length, incoming.saved.length) },
    { part: 'queries', text: count('queries', current.queries.length, incoming.queries.length) },
    { part: 'prefs', text: prefsSame ? 'Preferências: iguais às da cópia.' : 'Preferências: a cópia traz escolhas diferentes.' },
    { part: 'domicile', text: placeSame ? `Domicílio: ${domicileLabel(current.domicile)}, igual ao da cópia.` : `Domicílio: ${domicileLabel(current.domicile)} agora, ${domicileLabel(incoming.domicile)} na cópia.` },
  ];
}

/** Substitui só as categorias marcadas. As outras permanecem como estão neste aparelho. */
export function applyBackupParts(current: AppState, incoming: AppState, parts: BackupPart[]): AppState {
  const take = new Set(parts);
  return {
    politicians: take.has('politicians') ? incoming.politicians : current.politicians,
    alerts: take.has('alerts') ? incoming.alerts : current.alerts,
    saved: take.has('saved') ? incoming.saved : current.saved,
    queries: take.has('queries') ? incoming.queries : current.queries,
    prefs: take.has('prefs') ? incoming.prefs : current.prefs,
    domicile: take.has('domicile') ? incoming.domicile : current.domicile,
  };
}

export function previewBackup(json: string): { politicians: number; alerts: number; saved: number; queries: number; domicile: string } | null {
  try {
    const s = parseBackup(json);
    return {
      politicians: s.politicians.length,
      alerts: s.alerts.length,
      saved: s.saved.length,
      queries: s.queries.length,
      domicile: s.domicile.state ? `${s.domicile.city || '—'} - ${s.domicile.state}` : 'não definido',
    };
  } catch {
    return null;
  }
}
