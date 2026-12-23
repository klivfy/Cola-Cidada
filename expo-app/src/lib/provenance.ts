// Procedência dos totais da cota parlamentar (M11): a soma é da amostra consultada,
// valor ausente fica fora da soma e o texto diz quando ela não é o total da legislatura.

export const EXPENSE_SAMPLE = 80;

/**
 * Valor líquido de um reembolso da CEAP. A Câmara publica a maioria dos líquidos com o sinal trocado (documento
 * positivo, sem glosa, e líquido negativo): o sinal é desfeito e marcado. Os dois negativos são estorno: ficam.
 */
export function ceapNet(documento: number, liquido: number) {
  const flipped = documento > 0 && liquido < 0;
  return { value: flipped ? -liquido : liquido, signFixed: flipped };
}

export interface ExpenseLike {
  value?: number | null;
  signFixed?: boolean;
  type?: string;
  date?: string;
}

export interface ExpenseSummary {
  total: number;
  count: number;
  counted: number;
  missing: number;
  signFixed: number;
  from: string | null;
  to: string | null;
  undated: number;
  partial: boolean;
}

const isDay = (s: unknown) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}/.test(s);

export function summarizeExpenses(expenses: ExpenseLike[] = [], requested?: number): ExpenseSummary {
  let total = 0;
  let missing = 0;
  let signFixed = 0;
  const days: string[] = [];
  for (const x of expenses) {
    const v = typeof x?.value === 'number' && Number.isFinite(x.value) ? x.value : null;
    if (x?.signFixed) signFixed++;
    if (v == null) missing++;
    else total += v;
    if (isDay(x?.date)) days.push(String(x.date).slice(0, 10));
  }
  days.sort();
  const count = expenses.length;
  return {
    total,
    count,
    counted: count - missing,
    missing,
    signFixed,
    from: days[0] || null,
    to: days[days.length - 1] || null,
    undated: count - days.length,
    partial: requested != null ? count >= requested : true,
  };
}

const fmtDay = (d: string | null) =>
  d ? new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : '';

export function fmtQueried(iso?: string | null) {
  return iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'horário indisponível';
}

function periodLabel(from: string | null, to: string | null) {
  if (!from && !to) return 'período não informado pela fonte';
  if (from === to) return `em ${fmtDay(from)}`;
  return `de ${fmtDay(from)} a ${fmtDay(to)}`;
}

export function expenseSampleText(s: ExpenseSummary) {
  const n = s.count;
  const noun = n === 1 ? 'reembolso' : 'reembolsos';
  const head = s.partial ? `Soma parcial dos ${n} ${noun} mais recentes` : `Soma de todos os ${n} ${noun} da legislatura atual`;
  const parts = [`${head}, ${periodLabel(s.from, s.to)}`];
  if (s.missing) parts.push(`${s.missing} sem valor informado (fora da soma)`);
  if (s.undated) parts.push(`${s.undated} sem data`);
  if (s.signFixed) {
    parts.push(
      s.signFixed === 1
        ? 'a Câmara publicou 1 deles com sinal negativo, lido aqui como gasto'
        : `a Câmara publicou ${s.signFixed} deles com sinal negativo, lidos aqui como gasto`
    );
  }
  return `${parts.join('; ')}.`;
}
