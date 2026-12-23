// Procedência dos números (M11): fonte, período, momento da consulta, tamanho da amostra e limitações
// ficam ao lado do valor, para que soma parcial não seja lida como total e valor ausente não vire zero.

const isDay = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}/.test(s);

/**
 * Valor líquido de um reembolso da CEAP. A Câmara publica (na API e no arquivo anual, visto em 23/12/2026) a maioria
 * dos líquidos com o sinal trocado: documento de R$ 2.500,00, sem glosa, e líquido de -R$ 2.500,00. Nesses casos o
 * sinal é desfeito e marcado em `signFixed`, para a tela avisar. Documento e líquido negativos são estorno: ficam.
 */
export function ceapNet(documento, liquido) {
  const flipped = documento > 0 && liquido < 0;
  return { value: flipped ? -liquido : liquido, signFixed: flipped };
}

/**
 * Resume uma amostra de reembolsos da cota parlamentar (CEAP) sem esconder lacunas:
 * valores ausentes ou inválidos não entram na soma e são contados à parte.
 */
export function summarizeExpenses(expenses = [], { requested } = {}) {
  let total = 0;
  let missing = 0;
  let signFixed = 0;
  const categories = {};
  const days = [];
  for (const x of expenses) {
    const v = typeof x?.value === 'number' && Number.isFinite(x.value) ? x.value : null;
    if (x?.signFixed) signFixed++;
    if (v == null) missing++;
    else {
      total += v;
      const type = x.type || 'Tipo não informado';
      categories[type] = (categories[type] || 0) + v;
    }
    if (isDay(x?.date)) days.push(x.date.slice(0, 10));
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
    // Se a consulta trouxe o máximo pedido, há registros mais antigos fora da soma.
    partial: requested != null ? count >= requested : true,
    categories: Object.entries(categories).sort((a, b) => b[1] - a[1]),
  };
}

const fmtDay = (d) => (d ? new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : '');
export const fmtQueried = (iso) =>
  iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'horário indisponível';

/** Período legível de um resumo, ou aviso explícito quando as datas faltam. */
export function periodLabel({ from, to }) {
  if (!from && !to) return 'período não informado pela fonte';
  if (from === to) return `em ${fmtDay(from)}`;
  return `de ${fmtDay(from)} a ${fmtDay(to)}`;
}

/**
 * Frase da amostra de votações do Comparador.
 * Atingir o limite pedido significa que há votações mais antigas fora da conta.
 */
export function voteSampleText({ count, requested, dates = [], consultedAt, incomplete = false }) {
  const days = dates.filter((d) => isDay(d)).map((d) => d.slice(0, 10)).sort();
  const noun = count === 1 ? 'votação nominal' : 'votações nominais';
  const capped = requested != null && count >= requested;
  const head = capped
    ? `Amostra das ${count} ${noun} mais recentes`
    : `${count} ${noun} no período consultado`;
  const parts = [`${head}, ${periodLabel({ from: days[0] || null, to: days[days.length - 1] || null })}`];
  parts.push(`consultado em ${fmtQueried(consultedAt)}`);
  if (incomplete) parts.push('algumas votações não carregaram');
  if (capped) parts.push('não é o total da legislatura');
  return `${parts.join('; ')}.`;
}

const signFixedText = (n) =>
  n === 1
    ? 'a Câmara publicou 1 deles com sinal negativo, lido aqui como gasto'
    : `a Câmara publicou ${n} deles com sinal negativo, lidos aqui como gasto`;

/** Frase de amostra: "Soma parcial dos 80 reembolsos mais recentes, de 01/02/2027 a 10/03/2027". */
export function expenseSampleText(s) {
  const n = s.count;
  const noun = n === 1 ? 'reembolso' : 'reembolsos';
  const head = s.partial ? `Soma parcial dos ${n} ${noun} mais recentes` : `Soma de todos os ${n} ${noun} da legislatura atual`;
  const parts = [`${head}, ${periodLabel(s)}`];
  if (s.missing) parts.push(`${s.missing} sem valor informado (fora da soma)`);
  if (s.undated) parts.push(`${s.undated} sem data`);
  if (s.signFixed) parts.push(signFixedText(s.signFixed));
  return `${parts.join('; ')}.`;
}
