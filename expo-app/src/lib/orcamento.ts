// Orçamento dos órgãos federais (Câmara, Senado, tribunais superiores, CNJ, Presidência): quanto cada um tem autorizado
// para gastar no ano e quanto já empenhou, liquidou e pagou. Instantâneo do SIOP (Secretaria de Orçamento Federal) gerado
// por scripts/build-orcamento-uniao.mjs do PWA. Mesma lógica de src/orcamento.js do PWA.
import data from '@/data/orcamento-uniao.json';

const DIA = 86_400_000;

export interface Valores {
  dotacaoInicial: number | null;
  dotacaoAtualizada: number | null;
  empenhado: number | null;
  liquidado: number | null;
  pago: number | null;
}
export interface Unidade {
  codigo: string;
  nome: string;
  valores: Valores;
}
export interface OrgaoOrcamento {
  chave: string;
  poder: 'E' | 'L' | 'J';
  orgao: string;
  nome: string;
  uo: { codigo: string; nome: string } | null;
  nota?: string;
  valores: Valores;
  totalOrgao?: { nome: string; unidades: number; valores: Valores };
  unidades: Unidade[];
}
export interface OrcamentoUniao {
  geradoEm: string;
  ano: number;
  atualizadoEm: string;
  fonte: { nome: string; url: string; consulta: string; cobertura: string; limitacoes: string[] };
  orgaos: OrgaoOrcamento[];
}

export const ORCAMENTO = data as unknown as OrcamentoUniao;

export function fracao(parte: number | null | undefined, todo: number | null | undefined): number | null {
  return typeof parte === 'number' && typeof todo === 'number' && todo > 0 ? parte / todo : null;
}

/** Quanto do ano já tinha passado na data da base, contando o próprio dia; base de um ano seguinte dá 1. */
export function fracaoDoAno(ano: number | undefined, data: string | undefined): number | null {
  if (!Number.isInteger(ano) || typeof data !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(data)) return null;
  const a = ano as number;
  const [y, m, d] = data.split('-').map(Number);
  if (y > a) return 1;
  if (y < a) return 0;
  const inicio = Date.UTC(a, 0, 1);
  const dias = (Date.UTC(a + 1, 0, 1) - inicio) / DIA;
  return Math.min(1, ((Date.UTC(a, m - 1, d) - inicio) / DIA + 1) / dias);
}

export const dataBr = (iso: string | undefined) => (typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10).split('-').reverse().join('/') : '');

export function competencia(dados: Pick<OrcamentoUniao, 'ano' | 'atualizadoEm'> | null | undefined): string {
  if (!dados?.ano || !dados?.atualizadoEm) return 'período não informado';
  const y = Number(dados.atualizadoEm.slice(0, 4));
  return y > dados.ano
    ? `exercício de ${dados.ano}, com a base do SIOP de ${dataBr(dados.atualizadoEm)}`
    : `acumulado em ${dados.ano} até ${dataBr(dados.atualizadoEm)}`;
}

export function orcamentoDe(chave: string | undefined, dados: OrcamentoUniao = ORCAMENTO): OrgaoOrcamento | null {
  return (chave && dados.orgaos.find((o) => o.chave === chave)) || null;
}

export function resumoOrcamento(orgao: OrgaoOrcamento, dados: OrcamentoUniao = ORCAMENTO) {
  const v = orgao.valores;
  return {
    pagoSobreAutorizado: fracao(v.pago, v.dotacaoAtualizada),
    empenhadoSobreAutorizado: fracao(v.empenhado, v.dotacaoAtualizada),
    liquidadoSobreAutorizado: fracao(v.liquidado, v.dotacaoAtualizada),
    fracaoDoAno: fracaoDoAno(dados.ano, dados.atualizadoEm),
    competencia: competencia(dados),
  };
}

export const pctTexto = (f: number | null) => (f == null ? 'não informado' : `${Math.round(f * 100).toLocaleString('pt-BR')}%`);
