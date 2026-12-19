// Tribunais superiores cobertos no Painel e nas Contas. Espelho de src/judiciario.js do PWA.

export const COURT_SOURCES = ['stf', 'stj', 'tst', 'tse', 'stm', 'cnj'] as const;
export type CourtSource = (typeof COURT_SOURCES)[number];

export interface CourtSection {
  key: CourtSource;
  label: string;
  hint: string;
  house: string;
  roleKey: `ministro-${Exclude<CourtSource, 'cnj'>}` | 'conselheiro-cnj';
  dataFile: string;
  portal: string;
  portalLabel: string;
  transparency: string;
  transparencyLabel: string;
  match: RegExp;
  vitalicio: boolean;
  tabLabel: string;
  indicatedNote: string;
}

export const COURT_SECTIONS: CourtSection[] = [
  {
    key: 'stf',
    label: 'STF',
    hint: 'Ministros do Supremo Tribunal Federal',
    house: 'Supremo Tribunal Federal',
    roleKey: 'ministro-stf',
    dataFile: 'stf.json',
    portal: 'https://portal.stf.jus.br/',
    portalLabel: 'Portal do STF',
    transparency: 'https://portal.stf.jus.br/transparencia/',
    transparencyLabel: 'Transparência do STF',
    match: /^Supremo Tribunal Federal/i,
    vitalicio: true,
    tabLabel: 'No Supremo',
    indicatedNote: 'Ministros do STF não são eleitos: são indicados pelo Presidente e aprovados pelo Senado.',
  },
  {
    key: 'stj',
    label: 'STJ',
    hint: 'Ministros do Superior Tribunal de Justiça',
    house: 'Superior Tribunal de Justiça',
    roleKey: 'ministro-stj',
    dataFile: 'stj.json',
    portal: 'https://www.stj.jus.br/',
    portalLabel: 'Portal do STJ',
    transparency: 'https://www.stj.jus.br/sites/portalp/Transparencia',
    transparencyLabel: 'Transparência do STJ',
    match: /^Superior Tribunal de Justiça/i,
    vitalicio: true,
    tabLabel: 'No STJ',
    indicatedNote: 'Ministros do STJ não são eleitos: são indicados pelo Presidente e aprovados pelo Senado.',
  },
  {
    key: 'tst',
    label: 'TST',
    hint: 'Ministros do Tribunal Superior do Trabalho',
    house: 'Tribunal Superior do Trabalho',
    roleKey: 'ministro-tst',
    dataFile: 'tst.json',
    portal: 'https://www.tst.jus.br/',
    portalLabel: 'Portal do TST',
    transparency: 'https://www.tst.jus.br/transparencia',
    transparencyLabel: 'Transparência do TST',
    match: /^Tribunal Superior do Trabalho/i,
    vitalicio: true,
    tabLabel: 'No TST',
    indicatedNote: 'Ministros do TST não são eleitos: são indicados pelo Presidente e aprovados pelo Senado.',
  },
  {
    key: 'tse',
    label: 'TSE',
    hint: 'Ministros titulares e substitutos do Tribunal Superior Eleitoral',
    house: 'Tribunal Superior Eleitoral',
    roleKey: 'ministro-tse',
    dataFile: 'tse.json',
    portal: 'https://www.tse.jus.br/',
    portalLabel: 'Portal do TSE',
    transparency: 'https://www.tse.jus.br/transparencia',
    transparencyLabel: 'Transparência do TSE',
    match: /^Tribunal Superior Eleitoral/i,
    vitalicio: false,
    tabLabel: 'No TSE',
    indicatedNote: 'No TSE o mandato é de biênio (até dois). Parte dos ministros também integra o STF ou o STJ.',
  },
  {
    key: 'stm',
    label: 'STM',
    hint: 'Ministros do Superior Tribunal Militar',
    house: 'Superior Tribunal Militar',
    roleKey: 'ministro-stm',
    dataFile: 'stm.json',
    portal: 'https://www.stm.jus.br/',
    portalLabel: 'Portal do STM',
    transparency: 'https://www.stm.jus.br/transparencia',
    transparencyLabel: 'Transparência do STM',
    match: /^Superior Tribunal Militar/i,
    vitalicio: true,
    tabLabel: 'No STM',
    indicatedNote: 'Ministros do STM não são eleitos: são indicados pelo Presidente e aprovados pelo Senado.',
  },
  {
    key: 'cnj',
    label: 'CNJ',
    hint: 'Conselheiros do Conselho Nacional de Justiça',
    house: 'Conselho Nacional de Justiça',
    roleKey: 'conselheiro-cnj',
    dataFile: 'cnj.json',
    portal: 'https://www.cnj.jus.br/',
    portalLabel: 'Portal do CNJ',
    transparency: 'https://www.cnj.jus.br/transparencia-cnj/',
    transparencyLabel: 'Transparência do CNJ',
    match: /^Conselho Nacional de Justiça/i,
    vitalicio: false,
    tabLabel: 'No CNJ',
    indicatedNote: 'Conselheiros do CNJ têm mandato de biênio (até duas vezes). Parte também integra outro tribunal.',
  },
];

/** @deprecated use courtByKey('cnj') */
export const CNJ_BODY = {
  key: 'cnj',
  name: 'Conselho Nacional de Justiça',
  match: /^Conselho Nacional de Justiça/i,
  portal: 'https://www.cnj.jus.br/transparencia-cnj/',
  portalLabel: 'Transparência do CNJ',
};

export const courtByKey = (key?: string) => COURT_SECTIONS.find((c) => c.key === key);

export const isCourtSource = (source?: string): source is CourtSource =>
  !!source && (COURT_SOURCES as readonly string[]).includes(source);

export function isMagistrate(p?: { roleKey?: string; source?: string } | null) {
  if (!p) return false;
  if (typeof p.roleKey === 'string' && (p.roleKey.startsWith('ministro-') || p.roleKey === 'conselheiro-cnj')) return true;
  return isCourtSource(p.source);
}

export function isVitalicioMagistrate(p?: { roleKey?: string; source?: string } | null) {
  if (!isMagistrate(p)) return false;
  const court = courtByKey(p?.source) || COURT_SECTIONS.find((c) => c.roleKey === p?.roleKey);
  return court ? court.vitalicio : p?.roleKey === 'ministro-stf';
}

export const magistrateRoles = () =>
  Object.fromEntries(
    COURT_SECTIONS.map((c) => {
      let label: string;
      if (c.key === 'cnj') label = 'Conselheiro(a) do CNJ';
      else if (c.key === 'tse') label = 'Ministro(a) do TSE';
      else label = `Ministro(a) do ${c.label}`;
      return [c.roleKey, { label, term: c.vitalicio ? 0 : 2 }];
    })
  ) as Record<string, { label: string; term: number }>;

// Painel: todos os tribunais e conselhos viram uma única aba "Judiciário"; o órgão se escolhe dentro dela.
// As chaves antigas (stf, stj, ...) continuam valendo em consultas salvas e links.
export const JUDICIARIO_TAB = 'judiciario';
export const JUDICIARIO_HINT = 'Tribunais superiores e conselhos do Judiciário federal: escolha o órgão dentro da aba';

/** Aba do Painel que contém a seção `key`: qualquer órgão do Judiciário cai em "judiciario". */
export const tabOf = (key: string): string => (isCourtSource(key) ? JUDICIARIO_TAB : key);

/** Seções do Painel com os órgãos do Judiciário agrupados numa aba só, na posição do primeiro. */
export function tabSections<T extends { key: string }>(sections: T[]): { key: string; label: string; hint?: string }[] {
  const out: { key: string; label: string; hint?: string }[] = [];
  for (const s of sections) {
    if (!isCourtSource(s.key)) out.push(s as any);
    else if (!out.some((o) => o.key === JUDICIARIO_TAB)) out.push({ key: JUDICIARIO_TAB, label: 'Judiciário', hint: JUDICIARIO_HINT });
  }
  return out;
}
