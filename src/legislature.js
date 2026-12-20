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

function isoDay(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Mandato de quem está no exercício do cargo nesta data.
// O diretório de eleitos de 2026 usa o ciclo seguinte; a Câmara e o Senado ainda listam quem exerce o mandato atual.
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
