import { store } from '../store.js';
import { clip, loadComparison, loadSenateComparison, voteDisplay, votingLabel } from '../votes.js';
import { announce, avatar, esc, fmtDate, partyChip, ROLES, $, skeleton } from '../ui.js';
import { bindPoliticianActions } from './politicos.js';
import { openAnalysisModal } from '../analysis.js';
import { upcomingAgenda, clearLiveCache, isLiveAborted } from '../api.js';
import { safeUrl } from '../urls.js';
import { getVisit, summarizeSince, feedVoteEvents } from '../visit.js';

// Refresh de roster não remonta o Resumo no meio do carregamento de votações.
export function onStore() {}

function sinceHtml(state, feedEvents = []) {
  const { previous } = getVisit();
  const sum = summarizeSince(state.alerts, previous, state.politicians, feedEvents);
  if (!sum) return '';
  const when = new Date(sum.since).toLocaleString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const note = '<p class="xs muted">Conta os alertas já verificados neste aparelho e as votações que o Resumo acabou de mostrar e que ainda não viraram alerta. Os alertas só consultam o Congresso quando você pede, em <a href="#/alertas">Alertas</a>.</p>';
  if (!sum.total) {
    return `<section class="card stack u-gap-8" id="since-card" aria-labelledby="since-title">
      <h2 id="since-title" class="h2">Desde sua última visita</h2>
      <p class="sm">Nenhuma novidade registrada desde ${esc(when)}.</p>${note}</section>`;
  }
  const parts = Object.entries(sum.byKind).map(([k, n]) => `${n} ${esc(sum.kindLabels[k] || 'registros')}`);
  const people = sum.byPerson.slice(0, 3).map((p) => `${esc(p.name)} (${p.count})`).join(', ');
  return `<section class="card stack u-gap-8" id="since-card" aria-labelledby="since-title">
    <h2 id="since-title" class="h2">Desde sua última visita</h2>
    <p class="sm"><b>${sum.total} ${sum.total === 1 ? 'novidade' : 'novidades'}</b> desde ${esc(when)}: ${parts.join(', ')}.${people ? ` Mais ativos: ${people}.` : ''}</p>
    <ul class="stack u-gap-4 sm">${sum.items.map((a) => `<li>${esc(a.text)}</li>`).join('')}</ul>
    ${note}
    <a class="btn outlined sm u-align-self-flex-start" href="#/alertas"><span class="mi" aria-hidden="true">notifications</span>Ver todos os alertas</a>
  </section>`;
}

// Os cartões completos ficam em "Quem acompanho"; aqui basta reconhecer a pessoa e abrir a ficha.
function personRow(p) {
  const role = [ROLES[p.roleKey]?.label, p.uf].filter(Boolean).join(' · ');
  return `<li class="region-person">
    <span class="row u-gap-10">${avatar(p, 'sm')}<span class="stack u-gap-2"><b>${esc(p.name)}</b>${partyChip(p) || ''}<span class="sm muted">${esc(role)}</span>${p.rosterMissing ? '<span class="chip gold xs">Fora da lista oficial atual</span>' : ''}</span></span>
    <button type="button" class="btn outlined sm" data-details="${esc(p.id)}">Ver ficha<span class="sr-only"> de ${esc(p.name)}</span></button>
  </li>`;
}

export async function render(root) {
  const { politicians } = store.get();
  const deputies = politicians.filter((p) => p.camaraId);
  const senators = politicians.filter((p) => p.senadoId);

  // Sem ninguém acompanhado: nada a cadastrar, o Painel Público já mostra tudo.
  if (!politicians.length) {
    root.innerHTML = `
      <div class="stack u-gap-24">
        <div class="top">
          <div>
            <h1>Resumo do acompanhamento</h1>
            <p>A consulta pública não exige lista. Acompanhar alguém é opcional.</p>
          </div>
        </div>
        <div class="card stack u-gap-12 u-p-24 welcome-card">
          <span class="mi welcome-icon" aria-hidden="true">account_balance</span>
          <h2 class="h2">Comece pelo Painel Público</h2>
          <p>Abra uma ficha, veja os dados oficiais e, se quiser, selecione <b>Acompanhar</b>. A lista fica só neste aparelho e não indica voto.</p>
          <div class="row u-gap-12">
            <a href="#/painel" class="btn primary"><span class="mi" aria-hidden="true">account_balance</span>Abrir o Painel Público</a>
            <a href="#/comparador" class="btn outlined"><span class="mi" aria-hidden="true">gavel</span>Ver votações abertas</a>
          </div>
        </div>
      </div>`;
    return;
  }

  // Uma coluna: atividade → quem acompanha (linha compacta) → agenda (anexo). Sem dashboard de três colunas.
  root.innerHTML = `
    <div class="top resumo-header">
      <div>
        <h1>Resumo do acompanhamento</h1>
        <p>Você acompanha ${politicians.length} ${politicians.length === 1 ? 'pessoa' : 'pessoas'}. Consulte os gastos nas fichas individuais.</p>
      </div>
      <div class="row page-actions">
        <button class="btn primary" id="btn-refresh"><span class="mi" aria-hidden="true">sync</span>Atualizar atividade</button>
        <a class="btn outlined" href="#/agenda"><span class="mi" aria-hidden="true">calendar_month</span>Agenda</a>
      </div>
    </div>

    <div class="stack u-gap-24 resumo-narrative u-maxw-680">
      ${sinceHtml(store.get())}
      <section class="stack u-gap-12" aria-labelledby="feed-title">
        <div>
          <h2 id="feed-title" class="h2">Atividade recente</h2>
          <p class="sm muted" id="feed-filters-note">Votações nominais recentes de quem você acompanha (Câmara e Senado).</p>
        </div>
        <div id="feed" class="stack">
          ${
            deputies.length || senators.length
              ? skeleton('Carregando votações recentes…', 2)
              : '<div class="card empty"><p class="muted">Acompanhe deputados ou senadores, pelo perfil deles no Painel Público, para ver aqui as votações recentes do Congresso.</p></div>'
          }
        </div>
      </section>

      <section class="stack u-gap-12" aria-labelledby="pol-list-title">
        <h2 id="pol-list-title" class="h2">Quem você acompanha (${politicians.length})</h2>
        <ul class="u-list-none u-p-0" id="politicians-container">${politicians.map(personRow).join('')}</ul>
        <a class="btn outlined sm u-align-self-flex-start" href="#/meus-politicos">
          <span class="mi" aria-hidden="true">bookmark_added</span>Gerenciar a lista
        </a>
      </section>

      <section class="stack u-gap-12" aria-labelledby="agenda-title">
        <div>
          <h2 id="agenda-title" class="h2">Agenda da Câmara</h2>
          <p class="sm muted">Próximos eventos oficiais.</p>
        </div>
        <div class="stack u-gap-10" id="agenda-list">
          ${skeleton('Carregando agenda oficial…', 1)}
        </div>
      </section>
    </div>
  `;

  $('#btn-refresh', root).onclick = () => {
    clearLiveCache();
    render(root);
    $('#btn-refresh', root)?.focus({ preventScroll: true });
  };

  loadAgenda(root);
  bindPoliticianActions(root);

  if (!deputies.length && !senators.length) return;

  const feed = $('#feed', root);
  try {
    const items = [];
    const unavailable = [];
    let rowsCam = [];
    let rowsSen = [];

    if (deputies.length) {
      try {
        rowsCam = await loadComparison(politicians, 6, () => unavailable.push('parte das votações da Câmara'));
      } catch {
        unavailable.push('votações da Câmara');
      }
      for (const v of rowsCam) {
        items.push({
          type: 'camara',
          badge: v.siglaOrgao || 'Câmara dos Deputados',
          date: v.data,
          title: votingLabel(v),
          summary: v.matter?.summary || '',
          votesHtml: deputies
            .map((p) => {
              const shown = voteDisplay(v.byPol[p.id]);
              return `
                <div class="row u-bg-s1 u-p-6-12 u-br-r-sm u-fs-13 u-gap-8">
                  <b>${esc(p.name)}</b>
                  <span class="xs muted">(${esc(p.party)}/${esc(p.uf)})</span>
                  <span class="vote ${shown.css}">${esc(shown.label)}</span>
                </div>
              `;
            })
            .join(''),
        });
      }
    }

    if (senators.length) {
      try {
        rowsSen = await loadSenateComparison(politicians, 6);
      } catch {
        unavailable.push('votações do Senado');
      }
      for (const v of rowsSen) {
        items.push({
          type: 'senado',
          badge: 'Senado Federal',
          date: v.date,
          title: `${v.matter}: ${clip(v.summary, 140)}`,
          votesHtml: senators
            .map((s) => {
              const shown = voteDisplay(v.bySenator[s.id]);
              return `
                <div class="row u-bg-s1 u-p-6-12 u-br-r-sm u-fs-13 u-gap-8">
                  <b>${esc(s.name)}</b>
                  <span class="xs muted">(${esc(s.party)}/${esc(s.uf)})</span>
                  <span class="vote ${shown.css}">${esc(shown.label)}</span>
                </div>
              `;
            })
            .join(''),
        });
      }
    }

    if (isLiveAborted()) return;

    const sinceCard = $('#since-card', root);
    if (sinceCard) {
      const feedEvents = feedVoteEvents({ camara: rowsCam, senado: rowsSen, politicians });
      sinceCard.outerHTML = sinceHtml(store.get(), feedEvents);
    }

    if (!items.length) {
      feed.innerHTML = unavailable.length
        ? `<div class="card empty" role="status"><p>Não foi possível consultar ${esc(unavailable.join(' e '))} agora.</p><button type="button" class="btn outlined sm" data-feed-retry>Tentar de novo</button></div>`
        : '<div class="card empty"><p class="muted">Sem votações nominais recentes registradas.</p></div>';
      feed.querySelector('[data-feed-retry]')?.addEventListener('click', () => render(root));
      announce(root, unavailable.length ? `Não foi possível consultar ${unavailable.join(' e ')}.` : 'Sem votações nominais recentes.');
      return;
    }

    items.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));

    feed.innerHTML =
      (unavailable.length
        ? `<div class="card soft" role="status"><p>Consulta parcial: ${esc(unavailable.join(' e '))} indisponível.</p><button type="button" class="btn outlined sm" data-feed-retry>Tentar de novo</button></div>`
        : '') +
      items
        .map(
          (it, idx) => `
            <article class="card stack u-gap-12">
              <div class="row between">
                <span class="chip ${it.type === 'senado' ? 'blue' : 'green'}">${esc(it.badge)}</span>
                <span class="xs muted">${fmtDate(it.date)}</span>
              </div>
              <h3 class="u-fs-14 u-fw-600 u-lh-1_4">${esc(it.title)}</h3>
              ${it.summary ? `<p class="sm muted">${esc(it.summary)}</p>` : ''}
              <div class="stack u-gap-6">
                <span class="xs muted u-fw-700 u-tt-uppercase">Como votou quem você acompanha</span>
                <div class="row u-gap-8">
                  ${it.votesHtml}
                </div>
              </div>
              <button type="button" class="btn ghost sm btn-feed-analyze u-align-self-flex-start" data-index="${idx}">
                Estimativa local de temas
              </button>
            </article>`
        )
        .join('');

    feed.querySelector('[data-feed-retry]')?.addEventListener('click', () => render(root));
    announce(root, items.length ? `${items.length} votações carregadas.` : 'Sem votações nominais recentes.');
    feed.querySelectorAll('.btn-feed-analyze').forEach((b) => {
      b.onclick = () => {
        const item = items[parseInt(b.dataset.index, 10)];
        if (item) {
          openAnalysisModal({
            summary: item.summary || item.title,
            type: item.type === 'senado' ? 'Deliberação Senado' : 'Votação Plenário',
            number: '',
            year: item.date ? new Date(item.date).getFullYear() : '',
          });
        }
      };
    });
  } catch (err) {
    if (isLiveAborted() || err?.aborted) return;
    feed.innerHTML =
      '<div class="card empty" role="status"><span class="mi" aria-hidden="true">cloud_off</span><p>Falha temporária ao carregar as votações do Congresso.</p><button type="button" class="btn outlined sm" data-feed-retry>Tentar de novo</button></div>';
    announce(root, 'Não foi possível carregar as votações do Congresso.');
    feed.querySelector('[data-feed-retry]')?.addEventListener('click', () => render(root));
  }
}

async function loadAgenda(root) {
  const list = $('#agenda-list', root);
  if (!list) return;
  const when = (iso) => {
    const d = new Date(iso);
    return `${d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' })} • ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
  };
  try {
    const events = await upcomingAgenda(5);
    if (isLiveAborted()) return;
    if (!events.length) {
      list.innerHTML = '<p class="muted sm">Nenhum evento oficial agendado para os próximos 7 dias.</p>';
      return;
    }
    list.innerHTML = events
      .map(
        (e) => `
      ${safeUrl(e.url) ? `<a class="card soft stack u-gap-4 u-p-10 u-text-decoration-none u-c-inherit" href="${esc(safeUrl(e.url))}" target="_blank" rel="noopener noreferrer">` : '<div class="card soft stack u-gap-4 u-p-10">'}
        <div class="row between sm">
          <span class="muted">${esc(when(e.start))}</span>
          <span class="chip sm green">${esc(e.organ || 'Câmara')}</span>
        </div>
        <b class="u-fs-13">${esc(e.description || e.type)}</b>
        <p class="xs muted">${esc(e.type)}${e.place ? ' · ' + esc(e.place) : ''}</p>
      ${safeUrl(e.url) ? '</a>' : '</div>'}`
      )
      .join('');
  } catch {
    list.innerHTML =
      '<p class="muted sm" role="status">Não foi possível carregar a agenda oficial agora.</p><button type="button" class="btn outlined sm" data-agenda-retry>Tentar de novo</button>';
    list.querySelector('[data-agenda-retry]')?.addEventListener('click', () => loadAgenda(root));
  }
}
