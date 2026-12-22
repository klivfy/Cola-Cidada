// Estado da aplicação — persistido apenas no navegador (localStorage).
import { safeUrl } from './urls.js';
const KEY = 'monitor-cidadao:v1';
const BACKUP_VERSION = 1;

const defaults = () => ({
  theme: 'system', // 'system' | 'light' | 'dark'
  politicians: [], // {id, source:'camara'|'manual', camaraId?, name, party, uf, role, photo?, mandateEnd}
  prefs: { plenario: true, rollcall: true, expenses: true, bills: true, orcamento: true },
  alerts: [], // {id, ts, politicianId, text}
  saved: [], // registros guardados para ler depois: {id, kind, title, url, source, savedAt}
  queries: [], // consultas salvas da Central de Alertas: {id, name, filters:{kind, text, person, from, to}}
  notes: [], // anotações locais: {id, text, updatedAt}
  proposicoes: [], // projetos acompanhados: {id, title, house, url, savedAt}
  listas: [], // listas temáticas: {id, name, personIds}
  alertRules: { expenseMin: 5000 },
  // Vazio até o cidadão escolher — nunca inventar SP por omissão.
  domicile: { state: '', city: '' },
  onboardingDone: false,
  auditCount: 0,
});

export const SAVED_LIMIT = 200;
export const QUERIES_LIMIT = 20;
const listeners = new Set();
const isRecord = (value) => value && typeof value === 'object' && !Array.isArray(value);

function normalize(value, legacy = false) {
  if (!isRecord(value)) throw new Error('Formato de backup inválido');
  if (value.politicians != null && (!Array.isArray(value.politicians) || value.politicians.length > 5000)) throw new Error('Lista de políticos inválida');
  if (value.alerts != null && (!Array.isArray(value.alerts) || value.alerts.length > 5000)) throw new Error('Lista de alertas inválida');
  const politicians = value.politicians ?? [];
  const alerts = value.alerts ?? [];
  for (const p of politicians) {
    if (!isRecord(p) || typeof p.id !== 'string' || typeof p.name !== 'string') throw new Error('Político inválido');
    // Os códigos da Câmara e do Senado entram no caminho das consultas às APIs: só dígitos.
    for (const key of ['camaraId', 'senadoId']) {
      if (p[key] != null && !/^\d{1,12}$/.test(String(p[key]))) {
        if (legacy) delete p[key];
        else throw new Error('Código parlamentar inválido');
      }
    }
    for (const key of ['photo', 'url', 'pageUrl', 'tseUrl', 'receiptUrl']) {
      if (p[key] != null && !safeUrl(p[key])) {
        if (legacy) delete p[key];
        else throw new Error('URL inválida');
      }
    }
  }
  if (alerts.some((a) => !isRecord(a) || typeof a.id !== 'string' || typeof a.text !== 'string' ||
      (a.read != null && typeof a.read !== 'boolean') || (a.url != null && !safeUrl(a.url)))) throw new Error('Alerta inválido');
  const saved = value.saved ?? [];
  if (!Array.isArray(saved) || saved.length > SAVED_LIMIT || saved.some((r) => !isRecord(r) || typeof r.id !== 'string' ||
      typeof r.title !== 'string' || typeof r.kind !== 'string' || (r.url != null && !safeUrl(r.url)) ||
      (r.source != null && typeof r.source !== 'string') || (r.savedAt != null && typeof r.savedAt !== 'string'))) throw new Error('Registro guardado inválido');
  const queries = value.queries ?? [];
  if (!Array.isArray(queries) || queries.length > QUERIES_LIMIT || queries.some((q) => !isRecord(q) || typeof q.id !== 'string' ||
      typeof q.name !== 'string' || !isRecord(q.filters) || Object.values(q.filters).some((v) => typeof v !== 'string'))) throw new Error('Consulta salva inválida');
  const notes = value.notes ?? [];
  if (!Array.isArray(notes) || notes.length > 500 || notes.some((n) => !isRecord(n) || typeof n.id !== 'string' || typeof n.text !== 'string' || n.text.length > 4000)) throw new Error('Anotação inválida');
  const proposicoes = value.proposicoes ?? [];
  if (!Array.isArray(proposicoes) || proposicoes.length > 200 || proposicoes.some((p) => !isRecord(p) || typeof p.id !== 'string' || typeof p.title !== 'string' || (p.url != null && !safeUrl(p.url)))) throw new Error('Projeto acompanhado inválido');
  const listas = value.listas ?? [];
  if (!Array.isArray(listas) || listas.length > 40 || listas.some((l) => !isRecord(l) || typeof l.id !== 'string' || typeof l.name !== 'string' || !Array.isArray(l.personIds) || l.personIds.some((id) => typeof id !== 'string'))) throw new Error('Lista inválida');
  const alertRules = { expenseMin: 5000, ...(isRecord(value.alertRules) ? value.alertRules : {}) };
  if (!Number.isFinite(alertRules.expenseMin) || alertRules.expenseMin < 0 || alertRules.expenseMin > 1_000_000) throw new Error('Regra de alerta inválida');
  if (value.prefs != null && (!isRecord(value.prefs) || Object.values(value.prefs).some((v) => typeof v !== 'boolean'))) throw new Error('Preferências inválidas');
  if (value.domicile != null && (!isRecord(value.domicile) || typeof value.domicile.state !== 'string' || typeof value.domicile.city !== 'string')) throw new Error('Domicílio inválido');
  if (value.theme != null && !['system', 'light', 'dark'].includes(value.theme)) throw new Error('Tema inválido');
  // Contadores e marcas com tipo errado: no aparelho (legado) voltam ao padrão; num backup importado, o arquivo é recusado.
  const flags = {};
  if (value.onboardingDone != null) {
    if (typeof value.onboardingDone === 'boolean') flags.onboardingDone = value.onboardingDone;
    else if (!legacy) throw new Error('Formato de backup inválido');
  }
  if (value.auditCount != null) {
    if (Number.isSafeInteger(value.auditCount) && value.auditCount >= 0) flags.auditCount = value.auditCount;
    else if (!legacy) throw new Error('Formato de backup inválido');
  }
  // Só as chaves que o app conhece ficam guardadas: um backup não acrescenta campos soltos ao armazenamento.
  const base = defaults();
  const known = Object.fromEntries(['theme', 'domicile', 'schemaVersion'].filter((k) => value[k] != null).map((k) => [k, value[k]]));
  return { ...base, ...known, ...flags, politicians, alerts, saved, queries, notes, proposicoes, listas, alertRules: { expenseMin: alertRules.expenseMin }, prefs: { ...base.prefs, ...value.prefs } };
}

function parseBackup(jsonString) {
  if (typeof jsonString !== 'string' || jsonString.length > 5_000_000) throw new Error('Backup muito grande');
  const parsed = JSON.parse(jsonString);
  if (parsed?.schemaVersion != null && parsed.schemaVersion !== BACKUP_VERSION) throw new Error('Versão de backup incompatível');
  if (!isRecord(parsed) || !Array.isArray(parsed.politicians) ||
      (Object.hasOwn(parsed, 'alerts') && parsed.alerts == null) ||
      (Object.hasOwn(parsed, 'prefs') && parsed.prefs == null)) throw new Error('Formato de backup inválido');
  return normalize(parsed);
}

function load() {
  try {
    return normalize(JSON.parse(localStorage.getItem(KEY) || '{}'), true);
  } catch {
    return defaults();
  }
}

let state = load();

function persist(next) {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch (error) {
    window.dispatchEvent(new Event('monitor-cidadao:storage-error'));
    // Compat: listeners antigos do evento com o nome anterior da marca.
    window.dispatchEvent(new Event('cola:storage-error'));
    throw error;
  }
  state = next;
  listeners.forEach((fn) => fn(state));
}

/** UF do domicílio só se o cidadão definiu (2 letras). Sem default inventado. */
export function domicileUf() {
  const d = state.domicile || {};
  const uf = String(d.state || d.uf || '')
    .toUpperCase()
    .trim();
  return /^[A-Z]{2}$/.test(uf) ? uf : '';
}

export const store = {
  get: () => state,
  subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  set(patch) { persist({ ...state, ...patch }); },
  setOnboardingDone(val = true) {
    this.set({ onboardingDone: Boolean(val) });
  },
  incrementAuditCount() {
    this.set({ auditCount: (state.auditCount || 0) + 1 });
  },
  domicileUf,
  setDomicile(stateUf, city) {
    this.set({ domicile: { state: String(stateUf || '').toUpperCase(), city: String(city || '').trim() } });
  },
  addPolitician(p) {
    if (state.politicians.some((x) => x.id === p.id)) return false;
    this.set({ politicians: [...state.politicians, p] });
    return true;
  },
  removePolitician(id) {
    this.set({ politicians: state.politicians.filter((p) => p.id !== id) });
  },
  replacePolitician(id, p) {
    this.set({ politicians: state.politicians.map((x) => (x.id === id ? p : x)) });
  },
  setPref(k, v) { this.set({ prefs: { ...state.prefs, [k]: v } }); },
  addAlerts(list) {
    const known = new Set(state.alerts.map((a) => a.id));
    const seenAt = new Date().toISOString();
    const fresh = list.filter((a) => !known.has(a.id)).map((a) => ({ ...a, read: false, seenAt }));
    if (fresh.length) this.set({ alerts: [...fresh, ...state.alerts].slice(0, 200) });
    return fresh.length;
  },
  markAlertRead(id, read = true) {
    if (!state.alerts.some((a) => a.id === id && (a.read === true) !== read)) return;
    this.set({ alerts: state.alerts.map((a) => a.id === id ? { ...a, read } : a) });
  },
  markAllAlertsRead() {
    if (!state.alerts.some((a) => a.read !== true)) return;
    this.set({ alerts: state.alerts.map((a) => ({ ...a, read: true })) });
  },
  isSaved: (id) => state.saved.some((r) => r.id === id),
  // Guarda ou remove um registro; devolve true quando ficou guardado.
  toggleSaved(item) {
    if (state.saved.some((r) => r.id === item.id)) {
      this.set({ saved: state.saved.filter((r) => r.id !== item.id) });
      return false;
    }
    const url = (item.url && safeUrl(item.url)) || null;
    const record = { id: String(item.id), kind: String(item.kind), title: String(item.title).slice(0, 300), url, source: item.source ? String(item.source) : null, savedAt: new Date().toISOString() };
    this.set({ saved: [record, ...state.saved].slice(0, SAVED_LIMIT) });
    return true;
  },
  removeSaved(id) { this.set({ saved: state.saved.filter((r) => r.id !== id) }); },
  // Consulta salva com o mesmo nome (sem diferenciar caixa) na mesma tela é atualizada, não duplicada.
  saveQuery(name, filters) {
    const label = String(name || '').trim().slice(0, 60);
    if (!label) return null;
    const clean = Object.fromEntries(Object.entries(filters).map(([k, v]) => [k, String(v ?? '')]));
    const existing = state.queries.find((q) => q.name.toLowerCase() === label.toLowerCase() && (q.filters.scope || '') === (clean.scope || ''));
    if (existing) {
      this.set({ queries: state.queries.map((q) => (q === existing ? { ...q, filters: clean } : q)) });
      return existing.id;
    }
    if (state.queries.length >= QUERIES_LIMIT) return null;
    const id = `q-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    this.set({ queries: [...state.queries, { id, name: label, filters: clean }] });
    return id;
  },
  removeQuery(id) { this.set({ queries: state.queries.filter((q) => q.id !== id) }); },
  setNote(id, text) {
    const clean = String(text || '').trim().slice(0, 4000);
    const rest = state.notes.filter((n) => n.id !== id);
    this.set({ notes: clean ? [{ id: String(id), text: clean, updatedAt: new Date().toISOString() }, ...rest].slice(0, 500) : rest });
  },
  noteOf: (id) => state.notes.find((n) => n.id === id)?.text || '',
  toggleProposicao(item) {
    if (state.proposicoes.some((p) => p.id === item.id)) {
      this.set({ proposicoes: state.proposicoes.filter((p) => p.id !== item.id) });
      return false;
    }
    const url = (item.url && safeUrl(item.url)) || null;
    this.set({ proposicoes: [{ id: String(item.id), title: String(item.title).slice(0, 300), house: String(item.house || ''), url, savedAt: new Date().toISOString() }, ...state.proposicoes].slice(0, 200) });
    return true;
  },
  saveLista(name, personIds) {
    const label = String(name || '').trim().slice(0, 60);
    if (!label) return null;
    const id = `lista-${Date.now().toString(36)}`;
    this.set({ listas: [...state.listas, { id, name: label, personIds: [...new Set(personIds.map(String))] }].slice(0, 40) });
    return id;
  },
  removeLista(id) { this.set({ listas: state.listas.filter((l) => l.id !== id) }); },
  setExpenseMin(value) {
    const n = Number(value);
    if (!Number.isFinite(n) || n < 0) return;
    this.set({ alertRules: { expenseMin: Math.round(n) } });
  },
  exportJson: () => JSON.stringify({ schemaVersion: BACKUP_VERSION, ...state }, null, 2),
  previewImport(jsonString) {
    try {
      const next = parseBackup(jsonString);
      return {
        version: next.schemaVersion || 'anterior',
        politicians: next.politicians.length,
        alerts: next.alerts.length,
        saved: next.saved.length,
        queries: next.queries.length,
        domicile: next.domicile?.state
          ? `${next.domicile.city || '—'} - ${next.domicile.state}`
          : 'não definido',
        theme: next.theme,
      };
    } catch {
      return null;
    }
  },
  importJson(jsonString) {
    try {
      persist(parseBackup(jsonString));
      return true;
    } catch {
      return false;
    }
  },
  purge() {
    localStorage.removeItem(KEY);
    try {
      localStorage.removeItem('monitor-cidadao:visit'); // marco de "última visita" também é dado pessoal
      localStorage.removeItem('monitor-cidadao:ads-consent'); // escolha sobre anúncios volta a "não perguntado"
    } catch {
      // sem acesso ao armazenamento: o estado principal já foi removido acima
    }
    state = defaults();
    listeners.forEach((fn) => fn(state));
    window.dispatchEvent(new CustomEvent('monitor-cidadao:ads-consent', { detail: null }));
  },
};
