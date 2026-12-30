// Diretório público: todos os cargos que o app acompanha, abertos para consulta sem o usuário escolher nada.
// Cada item já nasce no formato guardado ao acompanhar (store.politicians), então abrir a ficha e seguir usam o mesmo objeto.
import {
  allDeputies,
  allSenators,
  allStateDeputies,
  allCapitalCouncilors,
  loadExecutive,
  loadPoloMayors,
  poloCouncilors,
  loadCourt,
  FEDERATION_UNITS,
} from './api.js';
import { COURT_SECTIONS } from './judiciario.js';
import { defaultMandate } from './ui.js';
import { officeMandate, officeStatusLabel } from './legislature.js';

export const SECTION_GROUPS = [
  { key: 'executivo', label: 'Executivo' },
  { key: 'legislativo', label: 'Legislativo' },
  { key: 'judiciario', label: 'Judiciário' },
  { key: 'contas', label: 'Contas' },
];

export const SECTIONS = [
  { key: 'presidencia', label: 'Presidência', group: 'executivo', icon: 'account_balance', hint: 'Presidente e vice-presidente da República em exercício' },
  { key: 'governadores', label: 'Governadores', group: 'executivo', icon: 'flag', hint: 'Governadores em exercício nos 26 estados e no DF', filter: 'uf' },
  { key: 'prefeitos', label: 'Prefeitos', group: 'executivo', icon: 'location_city', hint: 'Prefeitos das 26 capitais e das duas maiores cidades de cada estado (por PIB)', filter: 'uf' },
  { key: 'senado', label: 'Senado', group: 'legislativo', icon: 'groups', hint: 'Senadores em exercício', filter: 'uf' },
  { key: 'camara', label: 'Câmara', group: 'legislativo', icon: 'how_to_vote', hint: 'Deputados federais em exercício', filter: 'uf' },
  { key: 'assembleias', label: 'Assembleias', group: 'legislativo', icon: 'apartment', hint: 'Deputados estaduais e distritais em exercício', filter: 'uf', requiresUf: true },
  { key: 'vereadores', label: 'Vereadores', group: 'legislativo', icon: 'diversity_3', hint: 'Vereadores das capitais e das duas maiores cidades de cada estado (por PIB)', filter: 'uf', requiresUf: true },
  ...COURT_SECTIONS.map((c) => ({
    key: c.key,
    label: c.label,
    group: 'judiciario',
    icon: 'gavel',
    hint: c.hint,
  })),
  { key: 'orgaos', label: 'Contas', group: 'contas', icon: 'receipt_long', hint: 'Transparência e contas de cada órgão' },
];

const ufName = (uf) => FEDERATION_UNITS.find((u) => u.uf === uf)?.name || uf;

function fromExecutive(e) {
  return { ...e, uf: e.state, mandate: e.mandate };
}

function fromCourt(m, courtKey) {
  const court = COURT_SECTIONS.find((c) => c.key === courtKey);
  // TSE traz mandato de biênio; tribunais vitalícios ficam sem fim de mandato
  const mandate = Array.isArray(m.mandate) ? m.mandate : null;
  return { ...m, uf: 'BR', mandate, roleKey: m.roleKey || court?.roleKey };
}

export async function loadSection(key, uf = '') {
  switch (key) {
    case 'presidencia': {
      const { presidente } = await loadExecutive();
      return presidente.map(fromExecutive);
    }
    case 'stf':
    case 'stj':
    case 'tst':
    case 'tse':
    case 'stm':
    case 'cnj': {
      const { ministros } = await loadCourt(key);
      return ministros.map((m) => fromCourt(m, key));
    }
    case 'senado': {
      const list = await allSenators();
      return list.map((s) => ({
        id: `senado-${s.senadoId}`,
        source: 'senado',
        senadoId: s.senadoId,
        name: s.name,
        fullName: s.fullName,
        party: s.party,
        uf: s.uf,
        photo: s.photo,
        email: s.email,
        roleKey: 'senador',
        mandate: s.mandate || defaultMandate('senador'),
      }));
    }
    case 'camara': {
      const list = await allDeputies();
      return list.map((d) => ({
        id: `camara-${d.camaraId}`,
        source: 'camara',
        camaraId: d.camaraId,
        name: d.name,
        party: d.party,
        uf: d.uf,
        photo: d.photo,
        roleKey: 'dep-federal',
        mandate: d.mandate || officeMandate('dep-federal'),
      }));
    }
    case 'governadores': {
      const { governadores } = await loadExecutive();
      return governadores.map(fromExecutive);
    }
    case 'prefeitos': {
      const [{ prefeitos }, polos] = await Promise.all([loadExecutive(), loadPoloMayors()]);
      return [...prefeitos, ...polos].map(fromExecutive);
    }
    case 'assembleias': {
      const list = await allStateDeputies(uf);
      return list.map((d) => ({
        ...d,
        source: d.source || `al-${uf.toLowerCase()}`,
        uf: d.state || uf,
        roleKey: 'dep-estadual',
        mandate: d.mandate || officeMandate('dep-estadual') || defaultMandate('dep-estadual', d.state || uf),
        situacao: d.situacao || officeStatusLabel(d),
      }));
    }
    case 'vereadores': {
      const [capital, polos] = await Promise.all([allCapitalCouncilors(uf), poloCouncilors(uf)]);
      return [...capital, ...polos].map((c) => ({
        ...c,
        source: c.source || `cm-${uf.toLowerCase()}`,
        uf: c.state || uf,
        city: c.city || 'Capital',
        roleKey: 'vereador',
        mandate: defaultMandate('vereador'),
      }));
    }
    default:
      return [];
  }
}

// Texto curto que descreve onde a pessoa atua, para a linha de apoio do cartão.
export function placeOf(p) {
  if (p.roleKey === 'presidente') return 'Brasil';
  if (String(p.roleKey || '').startsWith('ministro-') || p.roleKey === 'conselheiro-cnj') {
    return p.cargo || p.house || 'Judiciário';
  }
  if (p.roleKey === 'prefeito' || p.roleKey === 'vereador') return `${p.city || ''} · ${p.uf}`.replace(/^ · /, '');
  return ufName(p.uf);
}

const fold = (s) => String(s || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export function matchesVice(p, query) {
  const q = fold(query).trim();
  return !!q && [p.vice?.name, p.vice?.fullName].some((v) => fold(v).includes(q));
}

export function matches(p, query) {
  const q = fold(query).trim();
  if (!q) return true;
  return [p.name, p.fullName, p.party, p.uf, p.city, ufName(p.uf), p.house, p.origem].some((v) => fold(v).includes(q)) || matchesVice(p, query);
}
