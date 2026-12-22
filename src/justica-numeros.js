// Indicadores do Justiça em Números (CNJ) de cada tribunal, para ler ao lado da execução orçamentária. Lê
// src/data/justica-numeros.json, gerado no CI por scripts/build-justica-numeros.mjs. Só cálculo e rótulos: o HTML fica nas telas.
// O app nativo repete a lógica em expo-app/src/lib/justica-numeros.ts.
import { fracao } from './orcamento.js';

/** Tribunais superiores que têm cartão de orçamento na aba Contas (chave do órgão em src/contas.js → sigla do CNJ). */
export const SIGLA_FEDERAL = { stj: 'STJ', tst: 'TST', tse: 'TSE', stm: 'STM' };

/** Tribunal de Justiça de cada estado: TJ + UF, exceto o Distrito Federal (TJDFT). */
export const siglaTJ = (uf) => (uf === 'DF' ? 'TJDFT' : `TJ${uf}`);

export function tribunalPorSigla(dados, sigla) {
  return dados?.tribunais?.find((t) => t.sigla === sigla) || null;
}

/**
 * Linhas para a tela. `tipo`: brl (reais), pct (fração), num (número com casas). Indicador ausente na fonte some da lista
 * em vez de virar zero.
 */
export function indicadores(t) {
  if (!t) return [];
  const linhas = [
    { id: 'despesaTotal', rotulo: 'Despesa total', valor: t.despesaTotal, tipo: 'brl' },
    { id: 'pessoal', rotulo: 'Pessoal e encargos na despesa total', valor: fracao(t.pessoalEncargos, t.despesaTotal), tipo: 'pct' },
    { id: 'porHabitante', rotulo: 'Despesa por habitante', valor: t.despesaPorHabitante, tipo: 'brl2' },
    { id: 'magistrados', rotulo: 'Magistrados por 100 mil habitantes', valor: t.magistradosPor100mil, tipo: 'num', casas: 1 },
    { id: 'casosPorMag', rotulo: 'Casos novos por magistrado', valor: t.casosNovosPorMagistrado, tipo: 'num', casas: 0 },
  ];
  return linhas.filter((l) => typeof l.valor === 'number' && Number.isFinite(l.valor));
}

export const rotuloBase = (dados, t) => `ano-base ${t?.anoBase ?? dados?.anoBase}, relatório do CNJ publicado em ${(t?.anoBase ?? dados?.anoBase) + 1}`;
