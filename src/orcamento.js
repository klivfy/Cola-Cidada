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
