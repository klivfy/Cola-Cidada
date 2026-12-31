import { store, QUERIES_LIMIT } from '../store.js';
import { safeUrl } from '../urls.js';
import { collectAlerts, prefOn, unreadCount, EXPENSE_THRESHOLD } from '../alerts.js';
import { clearLiveCache } from '../api.js';
import { esc, fmtDate, toast, $ } from '../ui.js';
import { APP_NAME } from '../brand.js';

export const SAVED_KINDS = { alerta: 'Alerta', contrato: 'Contrato', projeto: 'Projeto', votacao: 'Votação', pessoa: 'Pessoa' };
const KINDS = {
  plenario: { label: 'Plenário' },
  votacao: { label: 'Votos' },
  gasto: { label: 'Gastos', link: 'Ver nota fiscal' },
  proposicao: { label: 'Projetos', link: 'Ver tramitação' },
  orcamento: { label: 'Orçamento' },
};
// Alertas sem tipo de versões anteriores eram votos de quem a pessoa acompanha.
const kindOf = (a) => (Object.hasOwn(KINDS, a.kind) ? a.kind : 'votacao');
const EMPTY_FILTERS = { kind: 'all', text: '', person: '', from: '', to: '' };
let filters = { ...EMPTY_FILTERS };
const fold = (v) => String(v || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const dayOf = (ts) => (/^\d{4}-\d{2}-\d{2}/.test(String(ts)) ? String(ts).slice(0, 10) : '');
const hasFilters = () => Object.entries(filters).some(([k, v]) => v !== EMPTY_FILTERS[k]);
export const ALERT_RETENTION = 200;
const PAGE = 20; // cartões por vez: uma votação com várias pessoas conta como um
let limit = PAGE;

// Alertas da mesma votação (o do Plenário e o de cada pessoa) têm o código dela no meio do id.
export function votingKeyOf(a) {
  const id = String(a.id || '');
  const m = id.match(/^plen-(camara|senado):(.+)$/) || id.match(/^(camara|senado):(.+):[^:]+$/);
  return m ? `${m[1]}:${m[2]}` : '';
}

// Separa "quem votou o quê" do assunto da votação. O travessão é o formato dos alertas gravados antes.
export function splitVotingText(text) {
  const m = String(text).match(/^(.*? na Câmara|.*? no Senado|Câmara|Senado)(?: — |: |\. )([\s\S]*)$/);
  return m ? { who: m[1], matter: m[2] } : { who: '', matter: String(text) };
}

function groupByVoting(alerts) {
  const groups = new Map();
  alerts.forEach((a, i) => {
    const key = votingKeyOf(a) || `i${i}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(a);
  });
  return [...groups.values()];
}

function alertUnit(group, savedIds) {
  const items = (grouped) => group.map((a) => alertItem(a, savedIds.has(`alerta:${a.id}`), grouped)).join('');
  if (group.length === 1) return `<div data-unit>${items(false)}</div>`;
  const plenary = group.find((a) => a.kind === 'plenario');
  const { matter } = splitVotingText((plenary || group[0]).text);
  return `<section class="stack u-gap-8 settings-section" data-unit>
      <h3 class="sm u-fw-600">${esc(matter)}</h3>
      ${items(true)}
    </section>`;
}

function alertItem(a, saved = false, grouped = false) {
  const kind = kindOf(a);
  const { label, link } = KINDS[kind];
  const url = safeUrl(a.url);
  const action = a.read === true ? 'Marcar como não lido' : 'Marcar como lido';
  // No grupo, o assunto está no título: a linha diz só quem votou o quê.
  const shown = grouped ? splitVotingText(a.text).who || a.text : a.text;
  return `
    <article class="stack ${grouped ? 'u-gap-8' : 'settings-section'} alert-item" data-kind="${kind}" data-alert-id="${esc(a.id)}" data-person="${esc(a.politicianId || '')}" data-day="${esc(dayOf(a.ts))}" data-search="${esc(fold(a.text))}">
      <div class="row between sm">
        <b>${label}</b>
        <span class="muted">${fmtDate(a.ts) || 'Data não informada'}</span>
      </div>
      <p>${esc(kind === 'plenario' && grouped ? 'Resultado no Plenário' : shown)}</p>
      <div class="row">
        <button type="button" class="btn ghost sm" data-alert-read="${esc(a.id)}" aria-label="${action}: ${esc(a.text.slice(0, 80))}">${action}</button>
        <button type="button" class="btn ghost sm" data-alert-save="${esc(a.id)}" aria-pressed="${saved}" aria-label="Guardar para ler depois: ${esc(a.text.slice(0, 80))}">${saved ? 'Guardado' : 'Guardar'}</button>
        ${link && url ? `<a class="btn outlined sm" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${link}<span class="sr-only"> (abre em nova aba)</span><span class="mi u-fs-14" aria-hidden="true">open_in_new</span></a>` : ''}
      </div>
    </article>`;
}

function applyFilter(root) {
  const items = root.querySelectorAll('.alert-item');
  const text = fold(filters.text).trim();
  let shown = 0;
  for (const item of items) {
    const day = item.dataset.day;
    const visible = (filters.kind === 'all' || item.dataset.kind === filters.kind) &&
      (!filters.person || item.dataset.person === filters.person) &&
      (!text || item.dataset.search.includes(text)) &&
      (!filters.from || (day && day >= filters.from)) &&
      (!filters.to || (day && day <= filters.to));
    item.hidden = !visible;
    if (visible) shown++;
  }
  let units = 0;
  for (const unit of root.querySelectorAll('[data-unit]')) {
    const match = unit.querySelector('.alert-item:not([hidden])');
    unit.hidden = !match || ++units > limit;
  }
  $('#alerts-more', root).hidden = units <= limit;
  const active = Object.entries(filters).filter(([k, v]) => v !== EMPTY_FILTERS[k]).length;
  // Filtro recolhido não pode esconder resultado em silêncio: o resumo diz quantos estão ligados.
  $('#alert-tools-label', root).textContent = active ? `Buscar e filtrar (${active} ${active === 1 ? 'ligado' : 'ligados'})` : 'Buscar e filtrar';
  $('#alerts-empty-filter', root).hidden = !items.length || shown > 0;
  const count = shown === 1 ? '1 alerta' : `${shown} alertas`;
  $('#alerts-count', root).textContent = hasFilters() ? `${count} de ${items.length}` : count;
}

function fillFilters(root) {
  $('#alert-filters', root).value = filters.kind;
  $('#alert-text', root).value = filters.text;
  $('#alert-person', root).value = filters.person;
  $('#alert-from', root).value = filters.from;
  $('#alert-to', root).value = filters.to;
}

function personOptions(politicians) {
  return `<option value="">Todas as pessoas</option>${politicians.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}`;
}

function renderQueries(root, allQueries) {
  const queries = allQueries.filter((q) => !q.filters.scope); // as com escopo pertencem ao Painel e ao Comparador
  const select = $('#saved-queries', root);
  const previous = select.value;
  select.innerHTML = queries.map((q) => `<option value="${esc(q.id)}">${esc(q.name)}</option>`).join('');
  if (queries.some((q) => q.id === previous)) select.value = previous;
  $('#queries-saved-box', root).hidden = !queries.length;
}

function renderSaved(root, saved) {
  $('#saved-count', root).textContent = saved.length ? `${saved.length} ${saved.length === 1 ? 'registro' : 'registros'}` : '';
  $('#saved-empty', root).hidden = saved.length > 0;
  $('#saved-list', root).innerHTML = saved.map((r) => {
    const url = safeUrl(r.url);
    return `<li class="stack u-gap-8 settings-section" data-saved-id="${esc(r.id)}">
      <div class="row between sm"><b>${esc(SAVED_KINDS[r.kind] || 'Registro')}</b><span class="muted">Guardado em ${fmtDate(r.savedAt) || '—'}</span></div>
      <p>${esc(r.title)}</p>
      ${r.source ? `<p class="sm muted">Fonte: ${esc(r.source)}</p>` : ''}
      <div class="row">
        ${url ? `<a class="btn outlined sm" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Abrir fonte<span class="sr-only"> (abre em nova aba)</span><span class="mi u-fs-14" aria-hidden="true">open_in_new</span></a>` : ''}
        <button type="button" class="btn ghost sm" data-saved-remove="${esc(r.id)}" aria-label="Remover dos guardados: ${esc(r.title.slice(0, 80))}">Remover</button>
      </div>
    </li>`;
  }).join('');
}

// Não remontar o formulário, o filtro nem o botão da consulta a cada gravação.
const displayedAlerts = new WeakMap();
const displayedExtras = new WeakMap();
export function onStore(root, { prefs, alerts, saved = [], queries = [] }) {
  const stream = $('#alerts-stream', root);
  if (!stream) return;
  root.querySelectorAll('[data-pref]').forEach((input) => {
    input.checked = prefOn(prefs, input.dataset.pref);
  });
  const extras = displayedExtras.get(stream) || {};
  if (saved !== extras.saved) renderSaved(root, saved);
  if (queries !== extras.queries) renderQueries(root, queries);
  displayedExtras.set(stream, { saved, queries });
  if (alerts === displayedAlerts.get(stream) && saved === extras.saved) return;
  displayedAlerts.set(stream, alerts);
  const focused = document.activeElement;
  const item = focused.closest('.alert-item');
  const unread = unreadCount(alerts);
  $('#alerts-unread', root).textContent = `${unread} ${unread === 1 ? 'não lido' : 'não lidos'} no total`;
  $('#alerts-summary', root).hidden = !alerts.length;
  // Sem nada no histórico, os filtros não teriam o que filtrar: o vazio (com o caminho para o Painel) vem primeiro.
  $('#alert-tools', root).hidden = !alerts.length;
  $('#alerts-empty', root).hidden = alerts.length > 0;
  $('#alerts-empty', root).innerHTML = store.get().politicians.length
    ? 'Nenhum alerta ainda. Use <b>Verificar agora</b> para consultar votos, gastos e projetos de quem você acompanha.'
    : 'Nenhum alerta ainda. Para incluir votos, gastos e projetos, acompanhe parlamentares no <a href="#/painel">Painel Público</a>.';
  $('#mark-all-read', root).parentElement.hidden = !unread;
  const savedIds = new Set(saved.map((r) => r.id));
  stream.innerHTML = groupByVoting(alerts).map((group) => alertUnit(group, savedIds)).join('');
  applyFilter(root);
  if (item) {
    const next = [...stream.querySelectorAll('.alert-item')].find((el) => el.dataset.alertId === item.dataset.alertId && !el.hidden && !el.closest('[data-unit]').hidden);
    (next?.querySelector(focused.hasAttribute('data-alert-save') ? '[data-alert-save]' : focused.localName) || (alerts.length ? $('#alert-filters', root) : $('#check', root))).focus();
  } else if (!unread && focused.id === 'mark-all-read') {
    $('#check', root).focus();
  }
}

export function render(root) {
  const limiarNum = store.get().alertRules?.expenseMin ?? EXPENSE_THRESHOLD;
  const limiar = limiarNum.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
  const toggles = [
    ['plenario', 'Votações do Plenário', 'Votações nominais da Câmara e do Senado, mesmo sem acompanhar ninguém.'],
    ['rollcall', 'Votos de quem você acompanha', 'Como votaram os deputados e senadores que você acompanha.'],
    ['expenses', `Gastos da cota a partir de ${limiar}`, 'Despesas de quem você acompanha na Câmara (CEAP) e no Senado (CEAPS). O valor não indica irregularidade.'],
    ['bills', 'Projetos de lei e PECs', 'Propostas dos deputados federais que você acompanha.'],
    ['orcamento', 'Orçamento atualizado', 'Aviso quando há dados novos do orçamento da Câmara e do Senado (se você acompanha deputados ou senadores) e do estado do seu domicílio. Não avisa por execução alta ou baixa.'],
  ];

  root.innerHTML = `
    <div class="top">
      <div>
        <h1>Alertas</h1>
        <p>A consulta só acontece quando você pede.</p>
      </div>
      <div class="row page-actions">
        <button type="button" class="btn primary" id="check"><span class="mi" aria-hidden="true">sync</span>Verificar agora</button>
      </div>
    </div>
    <div class="grid g2 u-ai-start">
      <section class="stack" aria-label="Registros">
        <p class="sm muted">Fontes: Câmara dos Deputados e Senado Federal.</p>
        <p id="check-status" role="status" hidden></p>
        <details class="settings-section saved-views" id="alert-tools">
        <summary class="sm" id="alert-tools-label">Buscar e filtrar</summary>
        <form class="stack" id="alert-search" role="search" aria-label="Buscar no histórico de alertas">
          <div class="grid g2">
            <div>
              <label class="label" for="alert-text">Buscar no texto</label>
              <input class="input" type="search" id="alert-text" autocomplete="off">
            </div>
            <div>
              <label class="label" for="alert-filters">Tipo de alerta</label>
              <select class="input" id="alert-filters">
                <option value="all">Todos</option>
                ${Object.entries(KINDS).map(([key, { label }]) => `<option value="${key}">${label}</option>`).join('')}
              </select>
            </div>
            <div>
              <label class="label" for="alert-person">Pessoa</label>
              <select class="input" id="alert-person">${personOptions(store.get().politicians)}</select>
            </div>
            <div class="row u-ai-end">
              <div>
                <label class="label" for="alert-from">De</label>
                <input class="input" type="date" id="alert-from">
              </div>
              <div>
                <label class="label" for="alert-to">Até</label>
                <input class="input" type="date" id="alert-to">
              </div>
            </div>
          </div>
          <div class="row">
            <button type="button" class="btn ghost sm" id="alert-clear">Limpar filtros</button>
          </div>
          <p class="sm muted">O histórico guarda os ${ALERT_RETENTION} alertas mais recentes neste aparelho, lidos ou não. Os mais antigos saem quando chegam novos. Alertas lidos continuam na busca.</p>
          <div class="stack u-gap-8">
            <h2 class="h3" id="queries-title">Consultas salvas</h2>
            <div id="queries-saved-box" hidden>
              <div class="row">
                <label class="sr-only" for="saved-queries">Consulta salva</label>
                <select class="input u-maxw-320" id="saved-queries"></select>
                <button type="button" class="btn outlined sm" id="query-apply">Aplicar</button>
                <button type="button" class="btn ghost sm" id="query-delete">Excluir</button>
              </div>
            </div>
            <div class="row">
              <label class="sr-only" for="query-name">Nome da consulta</label>
              <input class="input u-maxw-320" type="text" id="query-name" maxlength="60" placeholder="Nome da consulta" autocomplete="off">
              <button type="button" class="btn outlined sm" id="query-save">Salvar filtros atuais</button>
            </div>
            <p class="sm muted" id="query-status" role="status"></p>
          </div>
        </form>
        </details>
        <div id="alerts-summary">
          <div class="row between">
            <p class="sm muted" role="status"><span id="alerts-count"></span> · <span id="alerts-unread"></span></p>
            <div><button type="button" class="btn outlined sm" id="mark-all-read">Marcar todos como lidos</button></div>
          </div>
        </div>
        <p id="alerts-empty"></p>
        <p id="alerts-empty-filter" class="muted" hidden>Nenhum alerta deste tipo ainda.</p>
        <div class="stack" id="alerts-stream"></div>
        <button type="button" class="btn outlined u-align-self-flex-start" id="alerts-more" hidden>Mostrar mais alertas</button>
      </section>

      <aside class="stack" aria-label="Guardados e preferências">
        <section class="stack" aria-labelledby="saved-title">
          <h2 class="h2" id="saved-title" tabindex="-1">Guardados para ler depois</h2>
          <p class="sm muted" id="saved-count" role="status"></p>
          <p id="saved-empty" class="muted">Nada guardado ainda. Use "Guardar" em um alerta ou contrato. Os registros ficam só neste aparelho e entram no backup.</p>
          <ul class="stack u-list-none u-p-0" id="saved-list"></ul>
        </section>
        <h2 class="h2" id="preferences-title">Preferências</h2>
        <div class="stack settings-section">
          ${toggles.map(([key, title, description]) => `
            <label class="preference-row">
              <span class="u-flex-1">
                <b class="sm u-d-block" id="pref-${key}">${title}</b>
                <span class="sm muted" id="detail-${key}">${description}</span>
              </span>
              <span class="switch">
                <input type="checkbox" role="switch" data-pref="${key}" aria-labelledby="pref-${key}" aria-describedby="detail-${key}">
                <i></i>
              </span>
            </label>`).join('')}
          <label class="label" for="expense-min">Avisar gasto da cota a partir de (R$)</label>
          <input class="input u-maxw-320" id="expense-min" type="number" min="0" step="100" value="${limiarNum}">
          <p class="xs muted">O valor alto não indica irregularidade. O resumo do Senado só traz despesas já classificadas como grandes na geração do arquivo.</p>
          <p id="preference-error" role="alert" class="u-c-error" hidden></p>
        </div>
        ${'Notification' in window ? `
          <div class="stack u-gap-8">
            <h3 class="h3">Notificações neste aparelho</h3>
            <p class="sm muted" id="notification-status" role="status"></p>
            <div><button type="button" class="btn outlined sm" id="btn-enable-notify">Ativar notificações</button></div>
          </div>` : ''}
      </aside>
    </div>`;

  fillFilters(root);
  const readFilters = () => {
    limit = PAGE;
    filters = {
      kind: $('#alert-filters', root).value,
      text: $('#alert-text', root).value,
      person: $('#alert-person', root).value,
      from: $('#alert-from', root).value,
      to: $('#alert-to', root).value,
    };
    applyFilter(root);
  };
  $('#alert-search', root).addEventListener('input', readFilters);
  $('#alert-search', root).addEventListener('change', readFilters);
  $('#alert-search', root).addEventListener('submit', (event) => event.preventDefault());
  $('#alert-clear', root).onclick = () => {
    filters = { ...EMPTY_FILTERS };
    limit = PAGE;
    fillFilters(root);
    applyFilter(root);
  };
  $('#alerts-more', root).onclick = () => {
    const before = [...root.querySelectorAll('[data-unit]:not([hidden])')].length;
    limit += PAGE;
    applyFilter(root);
    root.querySelectorAll('[data-unit]:not([hidden])')[before]?.querySelector('.alert-item:not([hidden]) button')?.focus();
  };
  limit = PAGE;
  $('#alert-tools', root).open = hasFilters();
  onStore(root, store.get());
  fillFilters(root);

  const queryStatus = $('#query-status', root);
  $('#query-save', root).onclick = () => {
    const nameInput = $('#query-name', root);
    if (!nameInput.value.trim()) {
      queryStatus.textContent = 'Dê um nome à consulta para salvar.';
      nameInput.focus();
      return;
    }
    readFilters();
    try {
      const id = store.saveQuery(nameInput.value, filters);
      queryStatus.textContent = id ? `Consulta "${nameInput.value.trim()}" salva.` : `Limite de ${QUERIES_LIMIT} consultas salvas. Exclua uma para criar outra.`;
      if (id) nameInput.value = '';
    } catch {
      queryStatus.textContent = 'Não foi possível salvar a consulta. Confira o espaço disponível.';
    }
  };
  $('#query-apply', root).onclick = () => {
    const q = store.get().queries.find((x) => x.id === $('#saved-queries', root).value && !x.filters.scope);
    if (!q) return;
    filters = { ...EMPTY_FILTERS, ...q.filters };
    limit = PAGE;
    fillFilters(root);
    applyFilter(root);
    $('#query-name', root).value = q.name; // salvar de novo com o mesmo nome edita a consulta
    queryStatus.textContent = `Consulta "${q.name}" aplicada.`;
  };
  $('#query-delete', root).onclick = () => {
    const id = $('#saved-queries', root).value;
    const q = store.get().queries.find((x) => x.id === id);
    if (!q) return;
    try {
      store.removeQuery(id);
      queryStatus.textContent = `Consulta "${q.name}" excluída.`;
      $('#query-name', root).focus();
    } catch {
      // O aviso global de armazenamento já explica a falha.
    }
  };
  $('#saved-list', root).onclick = (event) => {
    const button = event.target.closest('[data-saved-remove]');
    if (!button) return;
    try {
      store.removeSaved(button.dataset.savedRemove);
      $('#saved-title', root).focus?.();
    } catch {
      // O aviso global de armazenamento já explica a falha.
    }
  };

  const error = $('#preference-error', root);
  const expenseMin = $('#expense-min', root);
  if (expenseMin) {
    expenseMin.onchange = () => {
      try {
        store.setExpenseMin(expenseMin.value);
      } catch {
        expenseMin.value = String(store.get().alertRules?.expenseMin ?? EXPENSE_THRESHOLD);
      }
    };
  }
  root.querySelectorAll('[data-pref]').forEach((input) => {
    input.onchange = () => {
      const key = input.dataset.pref;
      error.hidden = true;
      try {
        store.setPref(key, input.checked);
      } catch {
        input.checked = prefOn(store.get().prefs, key);
        error.textContent = 'Não foi possível salvar a preferência. Confira o espaço disponível e tente novamente.';
        error.hidden = false;
      }
    };
  });

  const notify = $('#btn-enable-notify', root);
  if (notify) {
    const status = $('#notification-status', root);
    const showPermission = (permission) => {
      status.textContent = permission === 'granted'
        ? 'Você receberá um aviso para o primeiro alerta novo de cada consulta.'
        : permission === 'denied'
          ? 'Notificações bloqueadas. Para ativar, altere a permissão nas configurações do navegador.'
          : 'Receba um aviso para o primeiro alerta novo de cada consulta.';
      if (permission !== 'default' && document.activeElement === notify) {
        status.tabIndex = -1;
        status.focus();
      }
      notify.parentElement.hidden = permission !== 'default';
    };
    showPermission(Notification.permission);
    notify.onclick = async () => {
      if (notify.hasAttribute('aria-busy')) return;
      notify.setAttribute('aria-busy', 'true');
      try {
        const permission = await Notification.requestPermission();
        if (notify.isConnected) showPermission(permission);
      } catch {
        status.textContent = 'Não foi possível ativar as notificações. Tente novamente.';
      } finally {
        notify.removeAttribute('aria-busy');
      }
    };
  }

  $('#mark-all-read', root).onclick = () => {
    try {
      store.markAllAlertsRead();
    } catch {
      // O aviso global de armazenamento já explica a falha.
    }
  };
  $('#alerts-stream', root).onclick = (event) => {
    const saveButton = event.target.closest('[data-alert-save]');
    if (saveButton) {
      const alert = store.get().alerts.find((a) => a.id === saveButton.dataset.alertSave);
      if (!alert) return;
      try {
        store.toggleSaved({ id: `alerta:${alert.id}`, kind: 'alerta', title: alert.text, url: alert.url, source: KINDS[kindOf(alert)].label });
      } catch {
        // O aviso global de armazenamento já explica a falha.
      }
      return;
    }
    const button = event.target.closest('[data-alert-read]');
    if (!button) return;
    const id = button.dataset.alertRead;
    const read = store.get().alerts.find((a) => a.id === id)?.read === true;
    try {
      store.markAlertRead(id, !read);
    } catch {
      // O aviso global de armazenamento já explica a falha.
    }
  };

  const check = $('#check', root);
  const status = $('#check-status', root);
  check.onclick = async () => {
    if (check.hasAttribute('aria-busy')) return;
    check.setAttribute('aria-busy', 'true');
    check.setAttribute('aria-disabled', 'true');
    status.hidden = false;
    status.textContent = 'Consultando o Congresso…';
    const snapshot = store.get();
    try {
      clearLiveCache();
      const { alerts: fresh, failures } = await collectAlerts({ ...snapshot, domicilio: store.domicileUf() });
      if (!check.isConnected || location.hash !== '#/alertas') return;
      const { politicians, prefs, alerts } = store.get();
      if (prefs !== snapshot.prefs || politicians !== snapshot.politicians) {
        status.textContent = 'A lista ou as preferências mudaram. Verifique novamente.';
        return;
      }
      let count;
      try {
        count = store.addAlerts(fresh);
      } catch {
        status.textContent = 'Não foi possível salvar os alertas. Confira o espaço disponível e tente novamente.';
        return;
      }
      const found = count === 1 ? '1 alerta novo.' : `${count} alertas novos.`;
      status.textContent = failures.length
        ? `${count ? `${found} ` : ''}Não foi possível consultar: ${failures.join(', ')}. Tente novamente.`
        : count ? found : 'Nenhum alerta novo.';
      if (count && 'Notification' in window && Notification.permission === 'granted') {
        const novos = fresh.filter((a) => !alerts.some((old) => old.id === a.id));
        try {
          if (novos.length === 1) new Notification(APP_NAME, { body: novos[0].text, icon: '/icon.svg' });
          else if (novos.length > 1) new Notification(APP_NAME, { body: `${novos.length} alertas novos. Abra Alertas para ler todos.`, icon: '/icon.svg' });
        } catch {
          toast('Alertas salvos, mas o aparelho não pôde exibir a notificação.', 'info');
        }
      }
    } catch {
      status.textContent = 'Não foi possível consultar as fontes. Tente novamente.';
    } finally {
      check.removeAttribute('aria-busy');
      check.removeAttribute('aria-disabled');
    }
  };
}
