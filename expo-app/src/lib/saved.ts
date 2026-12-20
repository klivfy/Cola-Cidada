import { money, type Contract } from './contas';
import type { CamaraVoting, SavedItem } from './types';

/** Mesmo id e formato da web, para o registro atravessar o backup. */
export function contractRecord(c: Contract): SavedItem | null {
  if (!c.id) return null;
  const value = c.value == null ? 'Valor não informado' : money(c.value);
  return {
    id: `contrato:${c.id}`,
    kind: 'contrato',
    title: `${value} · ${c.supplier || 'fornecedor não informado'}: ${c.object.slice(0, 200)}`,
    url: c.url,
    source: 'PNCP',
  };
}

/** Votação nominal da Câmara mostrada no Comparador. */
export function camaraVoteRecord(v: CamaraVoting): SavedItem | null {
  if (!v.id) return null;
  return {
    id: `camara-voto:${v.id}`,
    kind: 'votacao',
    title: v.descricao || 'Votação nominal no Plenário',
    url: null,
    source: 'Câmara dos Deputados',
  };
}
