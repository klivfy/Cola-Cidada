import type { Politician, RoleKey } from './types';

export const ROLES: Record<RoleKey, { label: string; term: number }> = {
  presidente: { label: 'Presidente', term: 4 },
  'ministro-stf': { label: 'Ministro(a) do STF', term: 0 },
  governador: { label: 'Governador(a)', term: 4 },
  prefeito: { label: 'Prefeito(a)', term: 4 },
  senador: { label: 'Senador(a)', term: 8 },
  'dep-federal': { label: 'Deputado(a) Federal', term: 4 },
  'dep-estadual': { label: 'Deputado(a) Estadual', term: 4 },
  vereador: { label: 'Vereador(a)', term: 4 },
};

/**
 * Mandatos eleitos em 2026: posse em 6/jan/2027 (Presidente e Governadores, EC 111) ou 1/fev/2027
 * (Legislativo). Senadores eleitos em 2026 vão até 31/jan/2035 (a API sobrescreve; a classe de 2022
 * segue até 2031). Vereadores/prefeitos eleitos em 2024: 1/jan/2025 a 31/dez/2028.
 */
export function defaultMandate(role: RoleKey, uf?: string): [string, string] | undefined {
  const dates: Partial<Record<RoleKey, [string, string]>> = {
    presidente: ['2027-01-06', '2031-01-05'],
    governador: ['2027-01-06', '2031-01-05'],
    prefeito: ['2025-01-01', '2028-12-31'],
    'dep-federal': ['2027-02-01', '2031-01-31'],
    'dep-estadual': ['2027-02-01', '2031-01-31'],
    senador: ['2027-02-01', '2035-01-31'],
    vereador: ['2025-01-01', '2028-12-31'],
  };
  void uf;
  return dates[role];
}

const DAY_MS = 86_400_000;

/** AAAA-MM-DD → dd/mm/aaaa, sem depender de Intl (que varia entre os motores JS). */
export function formatDate(iso?: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '');
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '';
}

export interface MandateProgress {
  /** 0 a 100 */
  pct: number;
  label: string;
  end?: string;
  ended?: boolean;
  /** sem mandato com fim (ministros do STF): a barra não se aplica */
  open?: boolean;
}

export function mandateProgress(p: Pick<Politician, 'mandate' | 'roleKey' | 'uf'>, now: Date = new Date()): MandateProgress {
  const [start, end] = p.mandate ?? defaultMandate(p.roleKey, p.uf) ?? [];
  // ministros do STF não têm mandato: o cargo é vitalício, até a aposentadoria compulsória aos 75 anos
  if (!start || !end) return { pct: 0, label: p.roleKey === 'ministro-stf' ? 'Cargo vitalício (até os 75 anos)' : '—', open: true };
  const s = new Date(start).getTime();
  const e = new Date(end).getTime();
  const pct = Math.max(0, Math.min(100, ((now.getTime() - s) / (e - s)) * 100));
  const left = Math.ceil((e - now.getTime()) / DAY_MS);
  return {
    pct: Math.round(pct),
    label: left > 0 ? `${left} dias restantes` : 'Mandato encerrado',
    end: formatDate(end),
    ended: left <= 0,
  };
}
