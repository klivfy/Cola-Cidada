// Atualiza fichas de quem a pessoa acompanha com dados oficiais atuais.
// Preserva o id local e a escolha de acompanhamento; não troca silenciosamente por suplente.
import { store } from './store.js';
import {
  allDeputies,
  allSenators,
  loadCourt,
  loadExecutive,
  loadPoloMayors,
  allStateDeputies,
  allCapitalCouncilors,
  poloCouncilors,
} from './api.js';
import { COURT_SOURCES } from './judiciario.js';
import { defaultMandate } from './ui.js';
import { officeMandate } from './legislature.js';

const OFFICIAL_KEYS = [
  'name',
  'fullName',
  'party',
  'uf',
  'state',
  'photo',
  'email',
  'mandate',
  'naturalidade',
  'fotoCredito',
  'situacao',
  'role',
  'roleKey',
  'house',
  'vice',
  'tse',
  'pageUrl',
  'city',
  'cargo',
  'posse',
  'indicadoPor',
  'aposentadoriaCompulsoria',
  'origem',
  'nota',
];

/** Chave estável para ids numéricos da Câmara (number ou string no backup). */
export function camaraKey(id) {
  if (id == null || id === '') return id;
  const n = Number(id);
  return Number.isFinite(n) ? n : id;
}

/** Chave estável para ids do Senado. */
export function senadoKey(id) {
  if (id == null || id === '') return id;
  const n = Number(id);
  return Number.isFinite(n) ? n : id;
}

const TRACKED = { name: 'Nome', party: 'Partido', uf: 'UF', situacao: 'Situação' };
const MAX_CHANGES = 5;

/** Dia local em AAAA-MM-DD, o mesmo critério da legislatura. */
export function localToday(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function mandateLabel(mandate) {
  return Array.isArray(mandate) && mandate[0] && mandate[1] ? `${mandate[0]} a ${mandate[1]}` : '';
}

/** Mudanças de campos que a pessoa precisa saber, com a data em que a atualização as viu. */
function trackChanges(local, next, today) {
  const seen = [];
  const mandateFrom = mandateLabel(local.mandate);
  const mandateTo = mandateLabel(next.mandate);
  if (mandateFrom && mandateTo && mandateFrom !== mandateTo) {
    seen.push({ campo: 'Mandato', de: mandateFrom, para: mandateTo, em: today });
  }
  for (const [key, label] of Object.entries(TRACKED)) {
    const from = local[key];
    const to = next[key];
    if (from == null || from === '' || to == null || to === '' || from === to) continue;
    seen.push({ campo: label, de: String(from), para: String(to), em: today });
  }
  if (!seen.length) return local.mudancas;
  return [...seen, ...(local.mudancas || [])].slice(0, MAX_CHANGES);
}

/** Nome comparável: sem acento, sem título e sem diferença de caixa. */
export function foldName(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/^(dep\.?|deputad[oa]|gov\.?|governador(?:a)?|sen\.?|senador(?:a)?|prefeit[oa]|presidente)\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function officeUf(p) {
  return String(p?.uf || p?.state || '')
    .toUpperCase()
    .trim();
}

function personNames(p) {
  return [...new Set([foldName(p?.fullName), foldName(p?.name)].filter(Boolean))];
}

/** Mesma pessoa se o nome civil ou o nome de urna coincidem. Sem nome, não afirma identidade. */
export function samePerson(a, b) {
  const left = personNames(a);
  const right = new Set(personNames(b));
  return left.some((name) => right.has(name));
}

function sameOffice(local, row) {
  const ufA = officeUf(local);
  const ufB = officeUf(row);
  if (ufA && ufB && ufA !== ufB && ufA !== 'BR' && ufB !== 'BR') return false;
  if (local?.roleKey && row?.roleKey && local.roleKey !== row.roleKey) return false;
  return true;
}

/** Um único registro com o mesmo nome e o mesmo cargo. Homônimo ou lista vazia não casa. */
export function uniqueSamePerson(local, rows) {
  const hits = (rows || []).filter((row) => samePerson(local, row) && sameOffice(local, row));
  return hits.length === 1 ? hits[0] : null;
}

/**
 * Registro oficial da pessoa acompanhada.
 * Se o id aponta para outra pessoa, só aceita a mesma pessoa em outro registro.
 */
export function officialMatch(local, seat, roster) {
  if (seat && samePerson(local, seat)) return seat;
  return uniqueSamePerson(local, roster);
}

/**
 * Mandato que a ficha pode receber hoje.
 * Data de início ainda no futuro não substitui o mandato em exercício.
 */
export function mandateForRefresh(local, official, today) {
  if (!Array.isArray(official) || !official[0] || !official[1]) {
    return Array.isArray(local?.mandate) ? local.mandate : official;
  }
  if (String(official[0]) > String(today)) {
    if (Array.isArray(local?.mandate) && local.mandate[0] && local.mandate[1]) return local.mandate;
    return officeMandate(local?.roleKey, new Date(`${today}T12:00:00`)) || official;
  }
  return official;
}

function withRefreshMandate(local, fresh, today) {
  if (!fresh) return fresh;
  const mandate = mandateForRefresh(local, fresh.mandate, today);
  return mandate ? { ...fresh, mandate } : fresh;
}

/** Junta o registro local com o oficial. Nunca altera `id`. */
export function mergeOfficial(local, fresh, { found = true, today = localToday() } = {}) {
  const next = { ...local };
  if (found && fresh) {
    for (const key of OFFICIAL_KEYS) {
      if (fresh[key] != null && fresh[key] !== '') next[key] = fresh[key];
    }
    if (fresh.camaraId != null) next.camaraId = fresh.camaraId;
    if (fresh.senadoId != null) next.senadoId = fresh.senadoId;
    delete next.rosterMissing;
    const mudancas = trackChanges(local, next, today);
    if (mudancas) next.mudancas = mudancas;
  } else {
    next.rosterMissing = true;
  }
  next.refreshedAt = today;
  return next;
}

function samePolitician(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

function ufOf(p) {
  return String(p.uf || p.state || '')
    .toUpperCase()
    .trim();
}

export async function refreshFollowed() {
  const list = store.get().politicians;
  if (!list.length) return false;

  const needCamara = list.some((p) => p.source === 'camara' || p.camaraId);
  const needSenado = list.some((p) => p.source === 'senado' || p.senadoId);
  const courtKeys = COURT_SOURCES.filter((key) => list.some((p) => p.source === key));
  const needExec = list.some((p) => p.source === 'executivo' || String(p.id || '').startsWith('exe-'));
  const assembleiaUfs = [
    ...new Set(
      list
        .filter((p) => p.roleKey === 'dep-estadual' || String(p.source || '').startsWith('al-'))
        .map(ufOf)
        .filter(Boolean)
    ),
  ];
  const councilUfs = [
    ...new Set(
      list
        .filter((p) => p.roleKey === 'vereador' || String(p.source || '').startsWith('cm-'))
        .map(ufOf)
        .filter(Boolean)
    ),
  ];

  const [deputies, senators, courts, executive, polos, assembleias, councils] = await Promise.all([
    needCamara ? allDeputies().catch(() => null) : Promise.resolve(null),
    needSenado ? allSenators().catch(() => null) : Promise.resolve(null),
    Promise.all(
      courtKeys.map(async (key) => {
        try {
          return { key, data: await loadCourt(key) };
        } catch {
          return { key, data: null };
        }
      })
    ),
    needExec ? loadExecutive().catch(() => null) : Promise.resolve(null),
    needExec ? loadPoloMayors().catch(() => []) : Promise.resolve([]),
    Promise.all(
      assembleiaUfs.map(async (uf) => {
        try {
          return { uf, rows: await allStateDeputies(uf) };
        } catch {
          return { uf, rows: null };
        }
      })
    ),
    Promise.all(
      councilUfs.map(async (uf) => {
        try {
          const [capital, polosCity] = await Promise.all([allCapitalCouncilors(uf), poloCouncilors(uf)]);
          return { uf, rows: [...capital, ...polosCity] };
        } catch {
          return { uf, rows: null };
        }
      })
    ),
  ]);

  const byCamara = new Map((deputies || []).map((d) => [camaraKey(d.camaraId), d]));
  const bySenado = new Map((senators || []).map((s) => [senadoKey(s.senadoId), s]));
  const byCourt = new Map();
  const courtLoaded = new Set();
  for (const pack of courts) {
    if (pack.data === null) continue;
    courtLoaded.add(pack.key);
    for (const m of pack.data.ministros || []) byCourt.set(m.id, m);
  }
  const execPeople = executive
    ? [...(executive.presidente || []), ...(executive.governadores || []), ...(executive.prefeitos || []), ...(polos || [])]
    : [];
  const byExec = new Map(execPeople.map((e) => [e.id, e]));
  const byRegional = new Map();
  for (const pack of [...assembleias, ...councils]) {
    if (!pack?.rows) continue;
    for (const row of pack.rows) byRegional.set(row.id, row);
  }

  const today = localToday();
  let changed = false;
  const nextList = list.map((p) => {
    let lookedUp = false;
    let fresh = null;

    if (p.camaraId || p.source === 'camara') {
      lookedUp = deputies !== null;
      const d = byCamara.get(camaraKey(p.camaraId));
      if (d) {
        fresh = {
          name: d.name,
          party: d.party,
          uf: d.uf,
          photo: d.photo,
          camaraId: d.camaraId,
          roleKey: 'dep-federal',
          // O mandato é o da legislatura da lista: uma lista anterior à posse não vira mandato novo.
          mandate: d.mandate || officeMandate('dep-federal'),
        };
      }
    } else if (p.senadoId || p.source === 'senado') {
      lookedUp = senators !== null;
      const s = bySenado.get(senadoKey(p.senadoId));
      if (s) {
        fresh = {
          name: s.name,
          fullName: s.fullName,
          party: s.party,
          uf: s.uf,
          photo: s.photo,
          email: s.email,
          senadoId: s.senadoId,
          roleKey: 'senador',
          mandate: s.mandate || defaultMandate('senador'),
        };
      }
    } else if (COURT_SOURCES.includes(p.source)) {
      lookedUp = courtLoaded.has(p.source);
      fresh = byCourt.get(p.id) || null;
    } else if (p.source === 'executivo' || String(p.id || '').startsWith('exe-')) {
      lookedUp = executive !== null;
      // O id do executivo pode ser o do cargo. Outra pessoa no mesmo id não herda o acompanhamento.
      const person = officialMatch(p, byExec.get(p.id), execPeople);
      if (person) fresh = { ...person, uf: person.state };
    } else if (
      p.roleKey === 'dep-estadual' ||
      p.roleKey === 'vereador' ||
      String(p.source || '').startsWith('al-') ||
      String(p.source || '').startsWith('cm-')
    ) {
      const uf = ufOf(p);
      const pack = [...assembleias, ...councils].find((x) => x.uf === uf);
      lookedUp = pack ? pack.rows !== null : false;
      // O id do TSE muda a cada eleição. Sem o id antigo, só a mesma pessoa, se for única na lista.
      const row = byRegional.get(p.id) || (pack?.rows ? uniqueSamePerson(p, pack.rows) : null);
      if (row) {
        const roleKey = p.roleKey || (String(p.source || '').startsWith('cm-') ? 'vereador' : 'dep-estadual');
        fresh = {
          ...row,
          uf: row.state || row.uf || p.uf,
          roleKey,
          mandate: row.mandate || defaultMandate(roleKey, row.state || row.uf || p.uf),
        };
      }
    }

    if (!lookedUp) return p;
    const ready = withRefreshMandate(p, fresh, today);
    const next = mergeOfficial(p, ready, { found: Boolean(ready), today });
    if (samePolitician(next, p)) return p;
    changed = true;
    return next;
  });

  // Importação ou limpeza durante a consulta: a lista em memória já não é a que lemos.
  if (store.get().politicians !== list) return false;
  if (changed) store.set({ politicians: nextList });
  return changed;
}
