import { camaraVoteRecord, contractRecord, projectRecord, senateVoteRecord } from '../saved';
import type { CamaraVoting, Politician, Proposition } from '../types';
import type { Contract } from '../contas';

const contract = (extra: Partial<Contract> = {}): Contract => ({
  id: 'PNCP-1',
  date: '2026-12-01',
  object: 'Reforma da escola',
  supplier: 'Construtora',
  value: 1500.5,
  kind: 'Contrato',
  emenda: false,
  compra: null,
  cnpj: '1',
  ano: 2026,
  sequencial: 1,
  url: 'https://pncp.gov.br/app/contratos/1/2026/1',
  ...extra,
});

describe('registros guardados', () => {
  it('contrato usa o mesmo id da web e omite registro sem id', () => {
    expect(contractRecord(contract())?.id).toBe('contrato:PNCP-1');
    expect(contractRecord(contract())?.title).toContain('Reforma da escola');
    expect(contractRecord(contract({ id: '' }))).toBeNull();
    expect(contractRecord(contract({ value: null }))?.title.startsWith('Valor não informado')).toBe(true);
  });

  it('votação da Câmara guarda a descrição e a fonte', () => {
    const v = { id: '2611-31', descricao: 'PL 1/2026' } as CamaraVoting;
    expect(camaraVoteRecord(v)).toMatchObject({ id: 'camara-voto:2611-31', kind: 'votacao', source: 'Câmara dos Deputados' });
    expect(camaraVoteRecord({ id: '', descricao: 'x' } as CamaraVoting)).toBeNull();
  });

  it('projeto e voto do senador usam os mesmos ids da ficha web', () => {
    const bill = { id: 55, type: 'PL', number: 1, year: 2026, summary: 'Saúde', url: 'https://www.camara.leg.br/proposicoesWeb/fichadetramitacao?idProposicao=55' } as Proposition;
    expect(projectRecord(bill)).toMatchObject({ id: 'proposicao:55', kind: 'projeto' });
    const senator = { id: 'senado-2', senadoId: 2, name: 'Bia' } as Politician;
    expect(senateVoteRecord(senator, { code: 99, matter: 'PL 1', summary: 'Texto', date: '2026-12-01', result: 'Aprovado', secret: false, vote: 'Sim' })?.id).toBe('senado-voto:2:99');
  });
});
