import { money, type Contract } from './contas';
import type { SenatorVote } from './api';
import type { CamaraVoting, Politician, Proposition, SavedItem } from './types';
import { votingLabel } from './votes';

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
    title: votingLabel(v),
    url: null,
    source: 'Câmara dos Deputados',
  };
}

/** Mesmo id da ficha web. */
export function projectRecord(item: Proposition): SavedItem | null {
  if (!item.id) return null;
  return {
    id: `proposicao:${item.id}`,
    kind: 'projeto',
    title: `${item.type} ${item.number}/${item.year}: ${item.summary}`,
    url: item.url,
    source: 'Câmara dos Deputados',
  };
}

/** Mesmo id da ficha web: senado-voto:{senadoId}:{code}. */
export function senateVoteRecord(p: Politician, v: SenatorVote): SavedItem | null {
  if (!p.senadoId || v.code == null) return null;
  return {
    id: `senado-voto:${p.senadoId}:${v.code}`,
    kind: 'votacao',
    title: `${p.name} votou "${v.vote}" em ${v.matter}${v.summary ? `: ${v.summary}` : ''}`,
    url: null,
    source: 'Senado Federal',
  };
}
