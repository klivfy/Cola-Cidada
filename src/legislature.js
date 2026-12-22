// Legislaturas da Câmara começam em 1º de fevereiro e duram quatro anos.
// O cálculo centralizado evita deixar o número da legislatura preso às telas.
const FIRST_LEGISLATURE = 57;
const FIRST_YEAR = 2023;

export function currentLegislature(date = new Date()) {
  const year = date.getFullYear();
  const beforeStart = date.getMonth() === 0;
  return FIRST_LEGISLATURE + Math.max(0, Math.floor((year - FIRST_YEAR - (beforeStart ? 1 : 0)) / 4));
}

export function currentLegislatureLabel(date = new Date()) {
  return `${currentLegislature(date)}ª Legislatura`;
}

export function isoDay(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Mandato de quem está no exercício do cargo nesta data.
// Até a posse, o diretório público lista quem exerce o cargo; os eleitos de 2026 ficam em arquivos à parte.
const OFFICE_CYCLES = {
  presidente: { starts: '2027-01-06', current: ['2023-01-01', '2027-01-05'], next: ['2027-01-06', '2031-01-05'] },
  governador: { starts: '2027-01-06', current: ['2023-01-01', '2027-01-05'], next: ['2027-01-06', '2031-01-05'] },
  'dep-federal': { starts: '2027-02-01', current: ['2023-02-01', '2027-01-31'], next: ['2027-02-01', '2031-01-31'] },
  'dep-estadual': { starts: '2027-02-01', current: ['2023-02-01', '2027-01-31'], next: ['2027-02-01', '2031-01-31'] },
};

export function officeMandate(role, date = new Date()) {
  const cycle = OFFICE_CYCLES[role];
  if (!cycle) return null;
  return isoDay(date) < cycle.starts ? cycle.current : cycle.next;
}

/** True enquanto a posse do ciclo seguinte ainda não começou. */
export function beforeInauguration(role, date = new Date()) {
  const cycle = OFFICE_CYCLES[role];
  return Boolean(cycle && isoDay(date) < cycle.starts);
}

export function inaugurationDay(role) {
  return OFFICE_CYCLES[role]?.starts || null;
}

/** Texto curto para listas: em exercício, ou eleito com posse ainda futura. */
export function officeStatusLabel(person, date = new Date()) {
  const start = person?.mandate?.[0] || person?.possePrevista;
  if (start && String(start) > isoDay(date)) {
    const [y, m, d] = String(start).split('-');
    return `Eleito(a) · posse prevista em ${d}/${m}/${y}`;
  }
  if (person?.situacao) return person.situacao;
  if (person?.condicao === 'interino') return 'No exercício do cargo, em caráter interino';
  return 'Em exercício';
}
