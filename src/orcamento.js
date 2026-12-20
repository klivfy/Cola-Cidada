// Orçamento dos órgãos federais (Câmara, Senado, tribunais superiores, CNJ, Presidência): quanto cada um tem autorizado
// para gastar no ano e quanto já empenhou, liquidou e pagou. Lê src/data/orcamento-uniao.json, gerado no CI por
// scripts/build-orcamento-uniao.mjs a partir dos dados abertos do SIOP (Secretaria de Orçamento Federal).
// Só cálculo e rótulos: o HTML fica na tela (src/views/painel.js); o app nativo repete a lógica em expo-app/src/lib/orcamento.ts.

const DIA = 86_400_000;

/** Fração (0 a 1) de `parte` sobre `todo`; nulo quando falta um dos dois ou o todo não é positivo. */
export function fracao(parte, todo) {
  return typeof parte === 'number' && typeof todo === 'number' && todo > 0 ? parte / todo : null;
}

/**
 * Quanto do ano `ano` já tinha passado na data da base (`AAAA-MM-DD`), contando o próprio dia. Base de um ano seguinte
 * (exercício encerrado) dá 1. Serve para ler a execução: 80% pago em novembro é o esperado, não um sinal de nada.
 */
export function fracaoDoAno(ano, data) {
  if (!Number.isInteger(ano) || typeof data !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return null;
  const [y, m, d] = data.split('-').map(Number);
  if (y > ano) return 1;
  if (y < ano) return 0;
  const inicio = Date.UTC(ano, 0, 1);
  const dias = (Date.UTC(ano + 1, 0, 1) - inicio) / DIA;
  return Math.min(1, ((Date.UTC(ano, m - 1, d) - inicio) / DIA + 1) / dias);
}

export const dataBr = (iso) => (typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10).split('-').reverse().join('/') : '');

/** Período dos valores: acumulado no ano até a data da base, ou o exercício já encerrado. */
export function competencia(dados) {
  if (!dados?.ano || !dados?.atualizadoEm) return 'período não informado';
  const y = Number(dados.atualizadoEm.slice(0, 4));
  return y > dados.ano
    ? `exercício de ${dados.ano}, com a base do SIOP de ${dataBr(dados.atualizadoEm)}`
    : `acumulado em ${dados.ano} até ${dataBr(dados.atualizadoEm)}`;
}

export function orcamentoDe(dados, chave) {
  return dados?.orgaos?.find((o) => o.chave === chave) || null;
}

/** Percentuais prontos para a tela. Valor ausente na fonte continua nulo (a tela escreve "não informado pela fonte"). */
export function resumoOrcamento(orgao, dados) {
  const v = orgao?.valores || {};
  return {
    pagoSobreAutorizado: fracao(v.pago, v.dotacaoAtualizada),
    empenhadoSobreAutorizado: fracao(v.empenhado, v.dotacaoAtualizada),
    liquidadoSobreAutorizado: fracao(v.liquidado, v.dotacaoAtualizada),
    fracaoDoAno: fracaoDoAno(dados?.ano, dados?.atualizadoEm),
    competencia: competencia(dados),
  };
}

export const pctTexto = (f) => (f == null ? 'não informado' : `${Math.round(f * 100).toLocaleString('pt-BR')}%`);

// ---- Orçamento por Poder de estados, capitais e cidades-polo (src/data/orcamento-entes.json) ----
// Gerado por scripts/build-orcamento-entes.mjs a partir da matriz orçamentária do Siconfi, conferida com o RREO.

export const PODERES_ORC = [
  { key: 'E', nome: 'Executivo' },
  { key: 'L', nome: 'Legislativo', nota: 'inclui o tribunal de contas' },
  { key: 'J', nome: 'Judiciário' },
  { key: 'M', nome: 'Ministério Público' },
  { key: 'D', nome: 'Defensoria Pública' },
];

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** Entes da UF na ordem estado, capital, polos. */
export function entesOrcamentoDaUf(dados, uf) {
  const ordem = { estado: 0, capital: 1, polo: 2 };
  return (dados?.entes || []).filter((e) => e.uf === uf).sort((a, b) => ordem[a.tipo] - ordem[b.tipo] || a.nome.localeCompare(b.nome, 'pt-BR'));
}

/** "acumulado em 2026 até outubro". A matriz é mensal: o saldo de outubro é o acumulado de janeiro a outubro. */
export function competenciaEntes(dados) {
  if (!dados?.ano || !Number.isInteger(dados?.mes)) return 'período não informado';
  return `acumulado em ${dados.ano} até ${MESES[dados.mes - 1]}`;
}

/** Fração do ano até o fim do mês de referência (para ler a execução: 80% pago em outubro é o esperado). */
export function fracaoDoAnoEntes(dados) {
  if (!dados?.ano || !Number.isInteger(dados?.mes)) return null;
  const fim = new Date(Date.UTC(dados.ano, dados.mes, 0)).toISOString().slice(0, 10);
  return fracaoDoAno(dados.ano, fim);
}

/** Valores de um Poder prontos para a tela; sem dotação confirmada, os percentuais sobre ela ficam nulos. */
export function resumoPoder(p) {
  return {
    pagoSobreAutorizado: fracao(p?.pago, p?.dotacaoAtualizada),
    empenhadoSobreAutorizado: fracao(p?.empenhado, p?.dotacaoAtualizada),
    liquidadoSobreAutorizado: fracao(p?.liquidado, p?.dotacaoAtualizada),
  };
}
