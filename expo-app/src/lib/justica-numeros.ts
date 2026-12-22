// Indicadores do Justiça em Números (CNJ) de cada tribunal. Instantâneo gerado por scripts/build-justica-numeros.mjs do PWA.
// Mesma lógica de src/justica-numeros.js.
import data from '@/data/justica-numeros.json';

import { fracao } from '@/lib/orcamento';

export interface Tribunal {
  sigla: string;
  ramo: string;
  anoBase: number;
  despesaTotal: number;
  pessoalEncargos: number | null;
  pessoalAtivo: number | null;
  pessoalInativo: number | null;
  despesaPorHabitante: number | null;
  despesaSobrePib: number | null;
  magistrados: number | null;
  servidores: number | null;
  magistradosPor100mil: number | null;
  casosNovos: number | null;
  casosNovosPorMagistrado: number | null;
  casosNovosPorServidor: number | null;
  serie: { ano: number; despesaTotal: number }[];
}
export interface JusticaNumeros {
  geradoEm: string;
  anoBase: number;
  arquivo: { url: string | null; csv: string };
  fonte: { nome: string; url: string; cobertura: string; limitacoes: string[] };
  tribunais: Tribunal[];
}

export const JUSTICA_NUMEROS = data as unknown as JusticaNumeros;

export const SIGLA_FEDERAL: Record<string, string> = { stj: 'STJ', tst: 'TST', tse: 'TSE', stm: 'STM' };
export const siglaTJ = (uf: string) => (uf === 'DF' ? 'TJDFT' : `TJ${uf}`);

export function tribunalPorSigla(sigla: string, dados: JusticaNumeros = JUSTICA_NUMEROS): Tribunal | null {
  return dados.tribunais.find((t) => t.sigla === sigla) || null;
}

export interface Indicador {
  id: string;
  rotulo: string;
  valor: number;
  tipo: 'brl' | 'brl2' | 'pct' | 'num';
  casas?: number;
}

export function indicadores(t: Tribunal | null): Indicador[] {
  if (!t) return [];
  const linhas: (Omit<Indicador, 'valor'> & { valor: number | null })[] = [
    { id: 'despesaTotal', rotulo: 'Despesa total', valor: t.despesaTotal, tipo: 'brl' },
    { id: 'pessoal', rotulo: 'Pessoal e encargos na despesa total', valor: fracao(t.pessoalEncargos, t.despesaTotal), tipo: 'pct' },
    { id: 'porHabitante', rotulo: 'Despesa por habitante', valor: t.despesaPorHabitante, tipo: 'brl2' },
    { id: 'magistrados', rotulo: 'Magistrados por 100 mil habitantes', valor: t.magistradosPor100mil, tipo: 'num', casas: 1 },
    { id: 'casosPorMag', rotulo: 'Casos novos por magistrado', valor: t.casosNovosPorMagistrado, tipo: 'num', casas: 0 },
  ];
  return linhas.filter((l): l is Indicador => typeof l.valor === 'number' && Number.isFinite(l.valor));
}

export const rotuloBase = (t: Tribunal | null, dados: JusticaNumeros = JUSTICA_NUMEROS) =>
  `ano-base ${t?.anoBase ?? dados.anoBase}, relatório do CNJ publicado em ${(t?.anoBase ?? dados.anoBase) + 1}`;

const reais2 = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const compacto = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 });

/** Texto de um indicador pronto para a tela. */
export function formatarIndicador(i: Indicador): string {
  switch (i.tipo) {
    case 'brl':
      return compacto.format(i.valor);
    case 'brl2':
      return reais2.format(i.valor);
    case 'pct':
      return `${Math.round(i.valor * 100).toLocaleString('pt-BR')}%`;
    default:
      return i.valor.toLocaleString('pt-BR', { maximumFractionDigits: i.casas ?? 0, minimumFractionDigits: 0 });
  }
}
