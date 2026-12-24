export type RoleKey =
  | 'presidente'
  | 'ministro-stf'
  | 'ministro-stj'
  | 'ministro-tst'
  | 'ministro-tse'
  | 'ministro-stm'
  | 'conselheiro-cnj'
  | 'governador'
  | 'prefeito'
  | 'senador'
  | 'dep-federal'
  | 'dep-estadual'
  | 'vereador';

/** Ficha eleitoral do TSE (só de quem foi eleito; sucessores e magistrados não têm). */
export interface TseRecord {
  year: number;
  sq: string;
  ballotNumber: string;
  coalition: string | null;
  declaredAssets: number | null;
  status: string;
}

/**
 * Agente público no formato do PWA: o mesmo objeto aparece no Painel e, se a pessoa quiser, é guardado ao
 * acompanhar. Os campos opcionais existem só para alguns cargos (Executivo, tribunais, assembleias, câmaras).
 */
export interface Politician {
  id: string; // 'camara-160561' | 'senado-5012' | 'exe-gov-sp' | 'stf-…' | 'stj-…' | 'sp-…' | 'cm-sp-…'
  source: 'camara' | 'senado' | 'executivo' | 'stf' | 'stj' | 'tst' | 'tse' | 'stm' | 'cnj' | string;
  camaraId?: number;
  senadoId?: number;
  name: string;
  fullName?: string;
  party: string;
  uf: string;
  city?: string;
  photo?: string;
  roleKey: RoleKey;
  /** [início, fim] do mandato em AAAA-MM-DD */
  mandate?: [string, string] | null;
  house?: string;
  situacao?: string;
  pageUrl?: string;
  tse?: TseRecord;
  // Executivo: ocupante atual (titulares.json do PWA)
  vice?: { name: string; party?: string };
  condicao?: string;
  desde?: string;
  nota?: string;
  eleitoPeloTse?: { name: string; party: string; year: number };
  // Tribunais superiores
  cargo?: string | null;
  posse?: string;
  indicadoPor?: string;
  aposentadoriaCompulsoria?: number;
  /** origem da vaga (ex.: OAB, TRF, carreira, STF/STJ no TSE) */
  origem?: string;
  /** onde nasceu (magistrados sem partido: o app mostra o estado no lugar dele) */
  naturalidade?: { cidade: string; uf: string };
  /** autoria e licença da foto, quando a licença pede crédito (fotos do Wikimedia Commons) */
  fotoCredito?: { autor: string; licenca: string; url: string };
}

export type AlertKind = 'plenario' | 'votacao' | 'gasto' | 'proposicao' | 'orcamento';

export interface Alert {
  id: string;
  /** AAAA-MM-DD…; alertas do PWA antigo, sem tipo, contam como 'votacao' */
  ts: string | number;
  kind?: AlertKind;
  politicianId?: string;
  text: string;
  url?: string;
  /** quando este aparelho encontrou o alerta (ISO); base do resumo "desde sua última visita" */
  seenAt?: string;
}

export interface Prefs {
  plenario: boolean;
  rollcall: boolean;
  expenses: boolean;
  bills: boolean;
  /** aviso de dados novos de orçamento (ausente conta como ligado) */
  orcamento?: boolean;
  /** avisar no aparelho quando houver alerta novo (opt-in: ausente conta como desligado) */
  notify?: boolean;
}

/** Registro guardado para ler depois; mesmo formato do backup da web. */
export interface SavedItem {
  id: string;
  kind: string;
  title: string;
  url?: string | null;
  source?: string | null;
  savedAt?: string;
}

/** Consulta salva; `filters.scope` vazio é a Central de Alertas. */
export interface SavedQuery {
  id: string;
  name: string;
  filters: Record<string, string>;
}

export interface AppState {
  politicians: Politician[];
  alerts: Alert[];
  saved: SavedItem[];
  queries: SavedQuery[];
  prefs: Prefs;
  domicile: { state: string; city: string };
}

export interface DeputyResult {
  camaraId: number;
  name: string;
  party: string;
  uf: string;
  photo?: string;
}

export interface SenatorResult {
  senadoId: number;
  name: string;
  fullName?: string;
  party: string;
  uf: string;
  photo?: string;
  email?: string;
  mandate: [string, string];
}

export interface DeputyProfile {
  civilName: string;
  electoralName: string;
  electoralCondition: string;
  status: string;
  birthDate?: string;
  birthCity: string;
  schooling: string;
  cabinet: { room?: string; building?: string; floor?: string; phone?: string; email?: string } | null;
}

export interface Proposition {
  id: number;
  type: string;
  number: number;
  year: number;
  summary: string;
  date?: string;
  url: string;
}

/** Voto de um parlamentar numa votação (dado público, de todos os que votaram). */
export interface CastVote {
  id?: number;
  name: string;
  party: string;
  uf: string;
  vote: string;
}

export interface VotingMatter {
  code: string;
  summary: string;
}

export interface CamaraVoting {
  id: string;
  /** projeto votado; ausente quando a Câmara não informa */
  matter?: VotingMatter | null;
  descricao: string;
  data: string;
  siglaOrgao: string;
  approved: boolean;
  /** votação secreta: o placar vem do texto oficial e ninguém tem voto individual publicado */
  secret?: boolean;
  tally: { Sim: number; Não: number; Outros: number };
  /** voto de todos os deputados que votaram */
  votes: CastVote[];
  /** voto de cada político acompanhado (id do app); null = sem registro na lista oficial */
  byPol: Record<string, string | null>;
  category: Category;
}

export interface SenateVoting {
  key: string;
  matter: string;
  summary: string;
  date: string;
  result: string;
  secret: boolean;
  /** "1º turno", "2º turno"… quando a descrição da votação diz; vazio nas demais */
  round: string;
  yes: number;
  no: number;
  /** voto de todos os senadores presentes */
  votes: CastVote[];
  tally: { Sim: number; Não: number; Outros: number };
  /** voto de cada senador acompanhado (id do app); null = sem registro na lista oficial */
  bySenator: Record<string, string | null>;
  category: Category;
}

export type Category = 'economia' | 'tecnologia' | 'meio-ambiente' | 'social-saude' | 'seguranca' | 'geral';
