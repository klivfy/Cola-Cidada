// Tribunais superiores e órgãos do Judiciário federal que o Painel e as Contas cobrem.
// STF continua em stf.json; os demais em {sigla}.json (CNJ: conselheiros, mandato de biênio).

export const COURT_SOURCES = ['stf', 'stj', 'tst', 'tse', 'stm', 'cnj'];

/** Composições com lista de pessoas no Painel (ministros ou conselheiros do CNJ). */
export const COURT_SECTIONS = [
  {
    key: 'stf',
    label: 'STF',
    hint: 'Ministros do Supremo Tribunal Federal',
    house: 'Supremo Tribunal Federal',
    roleKey: 'ministro-stf',
    dataPath: '/src/data/stf.json',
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
    dataPath: '/src/data/stj.json',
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
    dataPath: '/src/data/tst.json',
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
    dataPath: '/src/data/tse.json',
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
    dataPath: '/src/data/stm.json',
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
    dataPath: '/src/data/cnj.json',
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

/** @deprecated use courtByKey('cnj') — mantido para Contas que ainda importam CNJ_BODY. */
export const CNJ_BODY = {
  key: 'cnj',
  name: 'Conselho Nacional de Justiça',
  match: /^Conselho Nacional de Justiça/i,
  portal: 'https://www.cnj.jus.br/transparencia-cnj/',
  portalLabel: 'Transparência do CNJ',
};

export const courtByKey = (key) => COURT_SECTIONS.find((c) => c.key === key);

export const isCourtSource = (source) => COURT_SOURCES.includes(source);

/** Magistrado / conselheiro do Judiciário federal no Painel: sem vínculo partidário ativo. */
export function isMagistrate(p) {
  if (!p) return false;
  if (typeof p.roleKey === 'string' && (p.roleKey.startsWith('ministro-') || p.roleKey === 'conselheiro-cnj')) return true;
  return isCourtSource(p.source);
}

export function isVitalicioMagistrate(p) {
  if (!isMagistrate(p)) return false;
  const court = courtByKey(p.source) || COURT_SECTIONS.find((c) => c.roleKey === p.roleKey);
  return court ? court.vitalicio : p.roleKey === 'ministro-stf';
}

export const magistrateRoleKeys = () => COURT_SECTIONS.map((c) => c.roleKey);

export const magistrateRoles = () =>
  Object.fromEntries(
    COURT_SECTIONS.map((c) => {
      let label;
      if (c.key === 'cnj') label = 'Conselheiro(a) do CNJ';
      else if (c.key === 'tse') label = 'Ministro(a) do TSE';
      else label = `Ministro(a) do ${c.label}`;
      return [c.roleKey, { label, term: c.vitalicio ? 0 : 2 }];
    })
  );
