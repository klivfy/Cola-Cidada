// Orçamento por Poder de estados, capitais e cidades-polo (matriz orçamentária do Siconfi, conferida com o RREO).
// Instantâneo gerado por scripts/build-orcamento-entes.mjs do PWA. Mesma lógica de src/orcamento.js.
import data from '@/data/orcamento-entes.json';

import { fracao, fracaoDoAno } from '@/lib/orcamento';

export type PoderOrc = 'E' | 'L' | 'J' | 'M' | 'D';

export interface ValoresPoder {
  dotacaoInicial: number | null;
  dotacaoAtualizada: number | null;
  empenhado: number;
  liquidado: number;
  pago: number;
  orgaos: string[];
  grupos?: Record<GrupoOrc, number>;
  serie?: { ano: number; pago: number }[];
}
export type GrupoOrc = 'pessoal' | 'custeio' | 'investimento' | 'outros';
export interface EnteOrcamento {
  chave: string;
  tipo: 'estado' | 'capital' | 'polo';
  nome: string;
  uf: string;
  ibge: number;
  poderes: Partial<Record<PoderOrc, ValoresPoder>> | null;
  dotacao?: boolean;
  aviso?: string;
}
export interface OrcamentoEntes {
  geradoEm: string;
  ano: number;
  mes: number;
  competencia: string;
  fonte: { nome: string; url: string; cobertura: string; limitacoes: string[] };
  entes: EnteOrcamento[];
}

export const ORCAMENTO_ENTES = data as unknown as OrcamentoEntes;

export const PODERES_ORC: { key: PoderOrc; nome: string; nota?: string }[] = [
  { key: 'E', nome: 'Executivo' },
  { key: 'L', nome: 'Legislativo', nota: 'inclui o tribunal de contas' },
  { key: 'J', nome: 'Judiciário' },
  { key: 'M', nome: 'Ministério Público' },
  { key: 'D', nome: 'Defensoria Pública' },
];

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

export function entesOrcamentoDaUf(uf: string, dados: OrcamentoEntes = ORCAMENTO_ENTES): EnteOrcamento[] {
  const ordem = { estado: 0, capital: 1, polo: 2 };
  return dados.entes.filter((e) => e.uf === uf).sort((a, b) => ordem[a.tipo] - ordem[b.tipo] || a.nome.localeCompare(b.nome, 'pt-BR'));
}

export function competenciaEntes(dados: Pick<OrcamentoEntes, 'ano' | 'mes'> = ORCAMENTO_ENTES): string {
  return dados?.ano && Number.isInteger(dados?.mes) ? `acumulado em ${dados.ano} até ${MESES[dados.mes - 1]}` : 'período não informado';
}

export function fracaoDoAnoEntes(dados: Pick<OrcamentoEntes, 'ano' | 'mes'> = ORCAMENTO_ENTES): number | null {
  if (!dados?.ano || !Number.isInteger(dados?.mes)) return null;
  return fracaoDoAno(dados.ano, new Date(Date.UTC(dados.ano, dados.mes, 0)).toISOString().slice(0, 10));
}

export function resumoPoder(p: Pick<ValoresPoder, 'pago' | 'empenhado' | 'liquidado' | 'dotacaoAtualizada'> | undefined) {
  return {
    pagoSobreAutorizado: fracao(p?.pago, p?.dotacaoAtualizada),
    empenhadoSobreAutorizado: fracao(p?.empenhado, p?.dotacaoAtualizada),
    liquidadoSobreAutorizado: fracao(p?.liquidado, p?.dotacaoAtualizada),
  };
}

export const GRUPOS_ORC: { key: GrupoOrc; nome: string }[] = [
  { key: 'pessoal', nome: 'Pessoal e encargos' },
  { key: 'custeio', nome: 'Outras despesas correntes' },
  { key: 'investimento', nome: 'Investimentos' },
  { key: 'outros', nome: 'Outros (juros, amortização, inversões)' },
];

/** Parcela de cada grupo no pago do Poder; nulo quando o Poder não tem grupos ou nada foi pago. */
export function composicaoPago(p: ValoresPoder | undefined) {
  if (!p?.grupos || !(p.pago > 0)) return null;
  return GRUPOS_ORC.map((g) => ({ ...g, valor: p.grupos![g.key] ?? 0, fracao: fracao(p.grupos![g.key] ?? 0, p.pago) }));
}

/** Anos e Poderes da série de um ente (linhas = anos). Sem série, nulo. */
export function serieDoEnte(e: EnteOrcamento) {
  const poderes = PODERES_ORC.filter((w) => e.poderes?.[w.key]?.serie?.length);
  if (!poderes.length) return null;
  const anos = [...new Set(poderes.flatMap((w) => e.poderes![w.key]!.serie!.map((x) => x.ano)))].sort((a, b) => a - b);
  return { poderes, linhas: anos.map((ano) => ({ ano, valores: poderes.map((w) => e.poderes![w.key]!.serie!.find((x) => x.ano === ano)?.pago ?? null) })) };
}

/** Estados em ordem por métrica relativa: `exec` = pago sobre o autorizado, `pessoal` = parcela de pessoal no pago. */
export function rankEstadosOrc(tipo: 'exec' | 'pessoal', poder: PoderOrc, dados: OrcamentoEntes = ORCAMENTO_ENTES) {
  return dados.entes
    .filter((e) => e.tipo === 'estado')
    .map((e) => {
      const p = e.poderes?.[poder];
      const valor = !p ? null : tipo === 'exec' ? fracao(p.pago, p.dotacaoAtualizada) : fracao(p.grupos?.pessoal, p.pago);
      return { ente: e, p: p || null, valor };
    })
    .sort((a, b) => (b.valor ?? -1) - (a.valor ?? -1) || a.ente.nome.localeCompare(b.ente.nome, 'pt-BR'));
}
