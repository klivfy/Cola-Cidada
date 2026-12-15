import { store } from '../store.js';
import { safeUrl } from '../urls.js';
import { collectAlerts, prefOn, unreadCount, EXPENSE_THRESHOLD } from '../alerts.js';
import { clearLiveCache } from '../api.js';
import { esc, fmtDate, toast, $ } from '../ui.js';
import { APP_NAME } from '../brand.js';

const KINDS = {
  plenario: { label: 'Plenário' },
  votacao: { label: 'Votos' },
  gasto: { label: 'Gastos', link: 'Ver nota fiscal' },
  proposicao: { label: 'Projetos', link: 'Ver tramitação' },
};
// Alertas sem tipo de versões anteriores eram votos de quem a pessoa acompanha.
const kindOf = (a) => (Object.hasOwn(KINDS, a.kind) ? a.kind : 'votacao');
let activeFilter = 'all';

function alertItem(a) {
  const kind = kindOf(a);
  const { label, link } = KINDS[kind];
  const url = safeUrl(a.url);
  const action = a.read === true ? 'Marcar como não lido' : 'Marcar como lido';
  return `
    <article class="stack settings-section alert-item" data-kind="${kind}" data-alert-id="${esc(a.id)}">
      <div class="row between sm">
        <b>${label}</b>
        <span class="muted">${fmtDate(a.ts) || 'Data não informada'}</span>
      </div>
      <p>${esc(a.text)}</p>
      <div class="row">
        <button type="button" class="btn ghost sm" data-alert-read="${esc(a.id)}" aria-label="${action}: ${esc(a.text.slice(0, 80))}">${action}</button>
        ${link && url ? `<a class="btn outlined sm" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${link}<span class="sr-only"> (abre em nova aba)</span><span class="mi u-fs-14" aria-hidden="true">open_in_new</span></a>` : ''}
      </div>
    </article>`;
}

function applyFilter(root) {
  const items = root.querySelectorAll('.alert-item');
  let shown = 0;
  for (const item of items) {
    item.hidden = activeFilter !== 'all' && item.dataset.kind !== activeFilter;
    if (!item.hidden) shown++;
  }
  $('#alerts-empty-filter', root).hidden = !items.length || shown > 0;
  const count = shown === 1 ? '1 alerta' : `${shown} alertas`;
  $('#alerts-count', root).textContent = activeFilter === 'all' ? count : `${count} de ${items.length}`;
}

// Não remontar o formulário, o filtro nem o botão da consulta a cada gravação.
const displayedAlerts = new WeakMap();
export function onStore(root, { prefs, alerts }) {
  const stream = $('#alerts-stream', root);
  if (!stream) return;
  root.querySelectorAll('[data-pref]').forEach((input) => {
    input.checked = prefOn(prefs, input.dataset.pref);
  });
  if (alerts === displayedAlerts.get(stream)) return;
  displayedAlerts.set(stream, alerts);
  const focused = document.activeElement;
  const item = focused.closest('.alert-item');
  const unread = unreadCount(alerts);
  $('#alerts-unread', root).textContent = `${unread} ${unread === 1 ? 'não lido' : 'não lidos'} no total`;
  $('#alerts-summary', root).hidden = !alerts.length;
  $('#alerts-empty', root).hidden = alerts.length > 0;
  $('#mark-all-read', root).parentElement.hidden = !unread;
  stream.innerHTML = alerts.map(alertItem).join('');
  applyFilter(root);
  if (item) {
    const next = [...stream.children].find((el) => el.dataset.alertId === item.dataset.alertId && !el.hidden);
    (next?.querySelector(focused.localName) || $('#alert-filters', root)).focus();
  } else if (!unread && focused.id === 'mark-all-read') {
    $('#check', root).focus();
  }
}

export function render(root) {
  const limiar = EXPENSE_THRESHOLD.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
  const toggles = [
    ['plenario', 'Votações do Plenário', 'Votações nominais da Câmara e do Senado, mesmo sem acompanhar ninguém.'],
    ['rollcall', 'Votos de quem você acompanha', 'Como votaram os deputados e senadores que você acompanha.'],
    ['expenses', `Gastos da cota a partir de ${limiar}`, 'Despesas de quem você acompanha na Câmara (CEAP) e no Senado (CEAPS). O valor não indica irregularidade.'],
    ['bills', 'Projetos de lei e PECs', 'Propostas dos deputados federais que você acompanha.'],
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
        <div>
          <label class="label" for="alert-filters">Tipo de alerta</label>
          <select class="input u-maxw-320" id="alert-filters">
            <option value="all">Todos</option>
            ${Object.entries(KINDS).map(([key, { label }]) => `<option value="${key}">${label}</option>`).join('')}
          </select>
        </div>
        <div id="alerts-summary">
          <div class="row between">
            <p class="sm muted" role="status"><span id="alerts-count"></span> · <span id="alerts-unread"></span></p>
            <div><button type="button" class="btn outlined sm" id="mark-all-read">Marcar todos como lidos</button></div>
          </div>
        </div>
        <p id="alerts-empty">Nenhum alerta ainda. Para incluir votos, gastos e projetos, acompanhe parlamentares no <a href="#/painel">Painel Público</a>.</p>
        <p id="alerts-empty-filter" class="muted" hidden>Nenhum alerta deste tipo ainda.</p>
        <div class="stack" id="alerts-stream"></div>
      </section>

      <aside class="stack" aria-labelledby="preferences-title">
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
          <p id="preference-error" role="alert" class="u-c-error" hidden></p>
        </div>
        ${'Notification' in window ? `
          <div class="stack u-gap-8">
            <h3 class="h3">Notificações no dispositivo</h3>
            <p class="sm muted" id="notification-status" role="status"></p>
            <div><button type="button" class="btn outlined sm" id="btn-enable-notify">Ativar notificações</button></div>
          </div>` : ''}
      </aside>
    </div>`;

  const filter = $('#alert-filters', root);
  filter.value = activeFilter;
  filter.onchange = () => {
    activeFilter = filter.value;
    applyFilter(root);
  };
  onStore(root, store.get());

  const error = $('#preference-error', root);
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
      const { alerts: fresh, failures } = await collectAlerts(snapshot);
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
        const first = fresh.find((a) => !alerts.some((old) => old.id === a.id));
        try {
          if (first) new Notification(APP_NAME, { body: first.text, icon: '/icon.svg' });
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
