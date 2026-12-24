import { store } from '../store.js';
import { isLiveAborted, normName, recentProvisionalMeasures } from '../api.js';
import { loadComparison, loadSenatePublic, loadSenateComparison, partyBreakdown, voteDisplay, votingLabel } from '../votes.js';
import { allSenators } from '../api.js';
import { announce, avatar, esc, fmtDate, showSourceError, tablist, $, skeleton, reveal } from '../ui.js';
import { openGlossaryModal } from '../glossary.js';
import { openShareModal } from '../share.js';
import { safeUrl } from '../urls.js';
import { pageTitle } from '../brand.js';
import { savedViewsHtml, bindSavedViews } from '../saved-views.js';
import { voteSampleText } from '../provenance.js';

// O Comparador pede só as votações nominais mais recentes. O percentual e as listas valem para essa amostra.
const VOTE_SAMPLE = 14;

// Refresh de roster no boot não remonta o Comparador (evita segunda tempestade de API).
export function onStore() {}

function voteLabel(vote) {
  const shown = voteDisplay(vote);
  return `<span class="vote ${shown.css} u-tt-none">${esc(shown.label)}</span>`;
}

const partyUf = (p) => esc([p.party, p.uf].filter(Boolean).join('/'));

function followedList(people, votes) {
  if (!people.length) return '';
  const title = votes ? 'Como votou quem você acompanha' : `Quem você acompanha (${people.length})`;
  return `
    <div class="stack u-gap-8 ${votes ? '' : 'u-mb-16'}">
      <b class="sm">${title}</b>
      <ul aria-label="${title}" ${votes
        ? 'class="followed-votes stack u-gap-8"'
        : 'class="bancada-list row nowrap u-gap-12 u-ovx-auto u-pb-6" data-edge-fade tabindex="0"'}>
        ${people.map((p) => `
          <li class="row nowrap sm u-gap-10">
            ${avatar(p, 'sm')}
            <div class="u-flex-1">
              <b>${esc(p.name)}</b>
              <span class="xs muted u-d-block">${partyUf(p)}</span>
            </div>
            ${votes ? voteLabel(votes[p.id]) : ''}
          </li>`).join('')}
      </ul>
    </div>`;
}

function votePeriod(rows) {
  const dates = rows.map((r) => r.data || r.date).filter(Boolean).sort();
  if (!dates.length) return 'Data não informada';
  const start = fmtDate(dates[0]);
  const end = fmtDate(dates.at(-1));
  return start === end ? start : `${start} a ${end}`;
}

function allVotesDetails(house, i, count, secret = false) {
  if (!count) return '<p class="sm muted">Sem registros individuais para esta votação.</p>';
  const who = house === 'camara' ? 'deputado' : 'senador';
  return `
    <details class="vote-details" data-house="${house}" data-i="${i}">
      <summary>${secret ? 'Ver quem participou' : `Ver votos por partido e por ${who}`} (${count})</summary>
      <div class="vote-details-body"></div>
    </details>`;
}

function allVotesBody(row, house, i) {
  const { votes, secret } = row;
  const parties = partyBreakdown(votes);
  const sorted = [...votes].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  const metric = secret ? 'Participantes por partido' : 'Votos por partido';
  const source = house === 'camara' ? 'Câmara dos Deputados' : 'Senado Federal';
  return `
    <div class="table-wrap" tabindex="0" role="region" aria-label="${metric}">
      <table class="party-table">
        <caption class="table-caption">${metric} · ${votePeriod([row])} · Fonte: ${source}</caption>
        <thead><tr><th scope="col">Partido</th>${secret
          ? '<th scope="col">Participantes</th>'
          : '<th scope="col">Sim</th><th scope="col">Não</th><th scope="col">Outros</th>'}</tr></thead>
        <tbody>${parties
          .map((p) => `<tr><th scope="row">${esc(p.party)}</th>${secret
            ? `<td>${p.total}</td>`
            : `<td>${p.Sim}</td><td>${p.Não}</td><td>${p.Outros}</td>`}</tr>`)
          .join('')}</tbody>
      </table>
    </div>
    <p class="xs muted">${secret ? '' : '“Outros” inclui abstenções e obstruções. '}A falta de registro não confirma ausência.</p>
    <label class="label" for="vote-q-${house}-${i}">Procurar ${house === 'camara' ? 'deputado' : 'senador'} nesta votação</label>
    <input class="input vote-q" id="vote-q-${house}-${i}" type="search" autocomplete="off">
    <ul class="vote-list" tabindex="0" aria-label="${secret ? 'Participantes' : 'Votos individuais'}">${sorted
      .map(
        (v) => `<li data-name="${esc(normName(`${v.name} ${v.party} ${v.uf}`))}">
          <span>${esc(v.name)} <span class="xs muted">${partyUf(v)}</span></span>
          ${voteLabel(v.vote)}</li>`
      )
      .join('')}</ul>`;
}

function camaraVotingCard(v, deputies, i) {
  const total = (v.secret ? v.tally.Sim + v.tally.Não + v.tally.Outros : v.votes.length) || 1;
  const pctSim = ((v.tally.Sim / total) * 100).toFixed(1);
  const pctNao = ((v.tally.Não / total) * 100).toFixed(1);
  const result = v.aprovacao === 1 ? 'Aprovada' : v.aprovacao === 0 ? 'Rejeitada' : 'Resultado não informado';

  return `
  <article class="card stack u-gap-14" data-text="${esc(normName(`${votingLabel(v)} ${v.matter?.summary || ''}`))}" data-category="${v.category || 'geral'}">
    <div class="row between">
      <span class="sm u-fw-600">${result}</span>
      <span class="xs muted">${fmtDate(v.data) || 'Data não informada'}</span>
    </div>

    <div class="stack u-gap-6">
      ${v.matter?.summary
        ? `<h2 class="u-fs-16 u-fw-700 u-lh-1_35">${esc(v.matter.code)}: ${esc(v.matter.summary)}</h2>
      <p class="sm"><b>O que foi votado:</b> ${esc(v.descricao || 'Votação nominal no Plenário')}</p>`
        : `<h2 class="u-fs-16 u-fw-700 u-lh-1_35">${esc(votingLabel(v))}</h2>`}
    </div>

    <div class="stack u-gap-6">
      <div class="row between xs u-fw-700">
        <span class="u-c-primary">Sim: ${v.tally.Sim} (${pctSim.replace('.', ',')}%)</span>
        <span class="u-c-error">Não: ${v.tally.Não} (${pctNao.replace('.', ',')}%)</span>
        <span class="muted">Outros: ${v.tally.Outros}</span>
      </div>
      <div class="quorum-bar" aria-hidden="true">
        <i class="sim-part" data-w="${pctSim}"></i>
        <i class="nao-part" data-w="${pctNao}"></i>
        <i class="abs-part" data-w="${((v.tally.Outros / total) * 100).toFixed(1)}"></i>
      </div>
    </div>

    ${v.secret ? '<p class="sm muted">Votação secreta: a Câmara publica o placar e quem votou, não como cada um votou.</p>' : ''}
    ${allVotesDetails('camara', i, v.votes.length, v.secret)}

    ${followedList(deputies, v.byPol)}
  </article>`;
}

function senadoVotingCard(v, senators, i) {
  return `
  <article class="card stack u-gap-14" data-text="${esc(normName(`${v.matter} ${v.summary}`))}" data-category="${v.category || 'geral'}">
    <div class="row between">
      <div class="row u-gap-8">
        <b class="sm">${esc(v.matter)}${v.round ? ` (${esc(v.round)})` : ''}</b>
        <span class="sm muted">${esc(v.result || 'Resultado não informado')}</span>
      </div>
      <span class="xs muted">${fmtDate(v.date) || 'Data não informada'}</span>
    </div>

    <div>
      <h2 class="u-fs-16 u-fw-700 u-lh-1_35">${esc(v.summary || 'Deliberação no Senado Federal')}</h2>
    </div>

    ${
      v.yes > 0 || v.no > 0
        ? `
      <div class="stack u-gap-6">
        <div class="row between xs u-fw-700">
          <span class="u-c-primary">Sim: ${v.yes}</span>
          <span class="u-c-error">Não: ${v.no}</span>
        </div>
        <div class="quorum-bar" aria-hidden="true">
          <i class="sim-part" data-w="${Math.round((v.yes / (v.yes + v.no || 1)) * 100)}"></i>
          <i class="nao-part" data-w="${Math.round((v.no / (v.yes + v.no || 1)) * 100)}"></i>
        </div>
      </div>`
        : ''
    }

    ${v.secret ? '<p class="sm muted">Votação secreta: a lista mostra quem votou, não como votou.</p>' : ''}
    ${allVotesDetails('senado', i, v.votes.length, v.secret)}
    ${followedList(senators, v.bySenator)}
  </article>`;
}

function mpvCard(m) {
  return `
  <article class="card stack u-gap-12" data-text="${esc(normName(`${m.number}/${m.year} ${m.summary}`))}" data-category="executivo">
    <div class="row between">
      <b class="sm">Medida provisória ${esc(m.number)}/${esc(m.year)}</b>
      <span class="xs muted">${m.date ? fmtDate(m.date) : ''}</span>
    </div>
    <h3 class="u-fw-700 u-fs-14 u-lh-1_4">${esc(m.summary)}</h3>

    <div class="row">
      ${safeUrl(m.url) ? `<a href="${esc(safeUrl(m.url))}" target="_blank" rel="noopener noreferrer" class="btn primary sm u-fw-600">
        <span>Ver andamento na Câmara</span><span class="mi u-fs-14" aria-hidden="true">open_in_new</span>
      </a>` : ''}
    </div>
  </article>`;
}


// Um job por superfície: Votações (Câmara/Senado) · Confrontar · Medidas.
const JOBS = {
  votacoes: { title: 'Votações', blurb: 'Votações nominais recentes da Câmara e do Senado.' },
  confronto: { title: 'Confrontar deputados', blurb: 'Compare como dois deputados federais votaram nas mesmas matérias.' },
  medidas: { title: 'Medidas e emendas', blurb: 'Medidas provisórias recentes e guia das emendas Pix.' },
};

export async function render(root) {
  const { politicians } = store.get();
  const deputies = politicians.filter((p) => p.camaraId);
  const senators = politicians.filter((p) => p.senadoId);
  let job = 'votacoes';
  let house = 'camara';

  root.innerHTML = `
    <header class="top comparador-top">
      <div class="comparador-top-row">
        <h1>Comparador</h1>
        <button class="btn ghost sm" id="btn-glossary"><span class="mi" aria-hidden="true">menu_book</span>Glossário</button>
      </div>
      <p class="sm muted" id="comparador-blurb">${JOBS.votacoes.blurb}</p>
    </header>
    <div class="comparador-filters stack u-gap-8 u-mb-16">
      <div class="tabs" id="job-tabs" aria-label="O que consultar">
        <button class="on" data-job="votacoes">Votações</button>
        <button data-job="confronto">Confrontar</button>
        <button data-job="medidas">Medidas</button>
      </div>
      <!-- A casa é filtro da lista de votações (chips), não uma segunda barra de abas sob a das tarefas. -->
      <div class="row u-gap-6" id="house-tabs" role="group" aria-label="Casa legislativa">
        <button type="button" class="chip green" data-house="camara" aria-pressed="true">Câmara</button>
        <button type="button" class="chip" data-house="senado" aria-pressed="false">Senado</button>
      </div>
      <div class="row between" id="comparador-tools">
        <div class="comparador-search u-flex-1">
          <label class="label" for="search-filter">Buscar votações</label>
          <input class="input" id="search-filter" placeholder="Palavra-chave ou tema">
        </div>
      </div>
      <details class="comparador-themes-wrap" id="theme-chips-wrap">
        <summary class="sm">Filtrar por tema (opcional)</summary>
        <fieldset class="comparador-themes row u-gap-6 u-mt-8" id="theme-chips" data-edge-fade>
          <legend class="sr-only">Filtrar por tema</legend>
          <button type="button" class="chip green u-cursor-pointer" data-filter="all" aria-pressed="true">Todos os temas</button>
          <button type="button" class="chip u-cursor-pointer" data-filter="economia">Economia e impostos</button>
          <button type="button" class="chip u-cursor-pointer" data-filter="tecnologia">Tecnologia e dados</button>
          <button type="button" class="chip u-cursor-pointer" data-filter="social-saude">Social e saúde</button>
          <button type="button" class="chip u-cursor-pointer" data-filter="meio-ambiente">Meio ambiente e terras</button>
          <button type="button" class="chip u-cursor-pointer" data-filter="seguranca">Segurança</button>
        </fieldset>
      </details>
    </div>

    ${savedViewsHtml()}

    ${followedList(politicians)}

    <div id="votacoes-pane" class="stack">
      <div id="camara-pane" class="stack">
        <div id="camara-list" class="stack">${skeleton('Carregando votações da Câmara dos Deputados…', 2)}</div>
      </div>
      <div id="senado-pane" class="stack hidden">
        <div id="senado-list" class="stack">${skeleton('Carregando votações do Senado Federal…', 2)}</div>
      </div>
    </div>

    <div id="confronto-pane" class="stack hidden">
      <h2 class="h2 u-fs-16">Como votaram os dois deputados?</h2>
      <p class="sm muted">Escolha dois deputados federais. A comparação considera apenas as votações recentes em que há registro de voto dos dois.</p>
      <div class="card soft stack u-gap-8 u-p-12" id="senado-confronto">
        <h3 class="h3">Confrontar dois senadores</h3>
        <p class="xs muted">Usa as votações nominais recentes do Senado em que os dois têm registro. Voto secreto ou falta de registro não conta como discordância.</p>
        <div class="row">
          <label class="label" for="sen-a">Senador A</label>
          <select class="input" id="sen-a"></select>
          <label class="label" for="sen-b">Senador B</label>
          <select class="input" id="sen-b"></select>
          <button type="button" class="btn outlined sm" id="sen-compare">Comparar</button>
        </div>
        <p class="sm" id="sen-compare-out" role="status"></p>
      </div>
      <div id="confronto-form" class="stack u-gap-14">${skeleton('Carregando a lista de deputados das votações recentes…', 1)}</div>
    </div>

    <div id="medidas-pane" class="stack hidden">
      <details class="emendas-guide">
        <summary>Como acompanhar as emendas Pix da sua cidade?</summary>
        <div class="stack sm u-gap-8">
          <p>Deputados e senadores podem destinar parte do orçamento da União aos municípios. Nas emendas Pix, o dinheiro vai direto para a prefeitura, sem convênio prévio (Emenda Constitucional 105/2019).</p>
          <p>A prefeitura deve divulgar o plano de trabalho e aplicar pelo menos 70% dos recursos em investimentos. Não pode usar o dinheiro para pagar pessoal ou dívidas.</p>
          <p>Consulte os repasses nos portais oficiais:</p>
          <div class="row u-gap-8">
            <a href="https://portaldatransparencia.gov.br/emendas" target="_blank" rel="noopener noreferrer" class="btn sm primary">
              <span>Portal da Transparência</span><span class="mi u-fs-13" aria-hidden="true">open_in_new</span>
            </a>
            <a href="https://www12.senado.leg.br/orcamento/sigabrasil" target="_blank" rel="noopener noreferrer" class="btn sm outlined">
              <span>Siga Brasil (Senado)</span><span class="mi u-fs-13" aria-hidden="true">open_in_new</span>
            </a>
          </div>
        </div>
      </details>

      <div class="row between u-mt-10">
        <h2 class="h2 u-fs-16">Medidas provisórias recentes</h2>
        <span class="xs muted">Fonte: Câmara dos Deputados</span>
      </div>
      <p class="sm muted">A Presidência da República pode editar medidas provisórias com validade de 60 dias, prorrogável por mais 60 (art. 62 da Constituição).</p>

      <div id="mpv-list" class="stack">
        ${skeleton('Carregando Medidas Provisórias…', 2)}
      </div>
    </div>
  `;

  $('#btn-glossary', root).onclick = () => openGlossaryModal();

  const jobTabs = root.querySelectorAll('#job-tabs button');
  const houseTabs = root.querySelectorAll('#house-tabs button');
  const votacoesPane = $('#votacoes-pane', root);
  const camaraPane = $('#camara-pane', root);
  const senadoPane = $('#senado-pane', root);
  const confrontoPane = $('#confronto-pane', root);
  const medidasPane = $('#medidas-pane', root);
  const blurbEl = $('#comparador-blurb', root);

  let mpvLoaded = false;

  async function loadMpvList() {
    if (mpvLoaded) return;
    const mpvContainer = $('#mpv-list', root);
    try {
      const mpvs = await recentProvisionalMeasures(10);
      mpvContainer.innerHTML = mpvs.length
        ? mpvs.map(mpvCard).join('')
        : '<p class="muted" role="status">Nenhuma medida provisória recente encontrada.</p>';
      mpvLoaded = true;
      applyFilters();
    } catch {
      showSourceError(mpvContainer, 'Não foi possível consultar as medidas provisórias agora.', loadMpvList);
    }
  }

  async function computeConfrontation() {
    const resEl = $('#confronto-results', confrontoPane);
    if (!resEl) return;
    const selA = $('#sel-pol-a', confrontoPane)?.value;
    const selB = $('#sel-pol-b', confrontoPane)?.value;
    if (!selA || !selB || selA === selB) {
      resEl.innerHTML = '<p class="sm muted">Escolha dois deputados diferentes para comparar.</p>';
      return;
    }

    const rows = await camaraRows;
    const nameOf = (id) => rows.flatMap((r) => r.votes).find((x) => String(x.id) === id);
    const polA = nameOf(selA);
    const polB = nameOf(selB);
    if (!polA || !polB) return;

    try {
      let matches = 0;
      let diffs = 0;
      const commonVotes = [];

      for (const row of rows) {
        if (row.secret) continue; // ninguém sabe se os votos foram iguais
        const vA = row.votes.find((x) => String(x.id) === selA)?.vote;
        const vB = row.votes.find((x) => String(x.id) === selB)?.vote;
        if (vA && vB) {
          const isSame = vA.toLowerCase() === vB.toLowerCase();
          if (isSame) matches++;
          else diffs++;
          commonVotes.push({
            matter: votingLabel(row),
            date: row.data,
            voteA: vA,
            voteB: vB,
            isSame,
          });
        }
      }

      const total = matches + diffs;
      if (!total) {
        resEl.innerHTML = `
          <p>Nenhuma votação tem registro de voto dos dois. Isso não confirma ausência. Tente outra dupla.</p>
          <p class="xs muted">${esc(voteSampleText({ count: rows.length, requested: VOTE_SAMPLE, dates: rows.map((r) => r.data), consultedAt: $('#camara-list', root)?.dataset.consultedAt, incomplete: partial }))} Fonte: Câmara dos Deputados.</p>`;
        return;
      }
      const pct = Math.round((matches / total) * 100);
      const excluded = rows.length - total;
      const sampleNote = excluded
        ? `<p class="xs muted">${excluded === 1 ? 'Uma votação ficou' : `${excluded} votações ficaram`} de fora por ser secreta ou por falta de registro de um dos dois deputados. Isso não confirma ausência.</p>`
        : '';
      const period = votePeriod(commonVotes);
      const consultedAt = $('#camara-list', root)?.dataset.consultedAt;
      const sample = voteSampleText({
        count: rows.length,
        requested: VOTE_SAMPLE,
        dates: rows.map((r) => r.data),
        consultedAt,
        incomplete: partial,
      });

      resEl.innerHTML = `
        <div class="row between">
          <div>
            <h3 class="h2">${pct}% de votos iguais</h3>
            <p class="sm muted">Votaram da mesma forma em ${matches} de ${total} ${total === 1 ? 'votação' : 'votações'} com registro dos dois. O percentual vale só para essa amostra.</p>
            <p class="xs muted" id="confronto-sample">${esc(sample)} Fonte: Câmara dos Deputados.</p>
          </div>
          <button class="btn outlined sm" id="btn-share-confronto"><span class="mi" aria-hidden="true">share</span>Compartilhar</button>
        </div>
        ${sampleNote}
        <div class="table-wrap" tabindex="0" role="region" aria-label="Votos lado a lado">
          <table class="party-table comparison-table">
            <caption class="table-caption">Votos por deputado · ${period} · Fonte: Câmara dos Deputados</caption>
            <thead><tr><th scope="col">Votação</th><th scope="col">${esc(polA.name)}</th><th scope="col">${esc(polB.name)}</th></tr></thead>
            <tbody>${commonVotes.map((cv) => `
              <tr>
                <th scope="row">
                  <span class="xs muted u-d-block">${fmtDate(cv.date) || 'Data não informada'} · Votos ${cv.isSame ? 'iguais' : 'diferentes'}</span>
                  ${esc(cv.matter)}
                </th>
                <td>${voteLabel(cv.voteA)}</td><td>${voteLabel(cv.voteB)}</td>
              </tr>`).join('')}</tbody>
          </table>
        </div>
      `;

      $('#btn-share-confronto', resEl).onclick = () => openShareModal({
        politician: { name: polA.name, party: polA.party, uf: polA.uf },
        title: `Câmara dos Deputados · ${period}`,
        highlight: `${polA.name} e ${polB.name}: ${pct}% de votos iguais em ${total} ${total === 1 ? 'votação' : 'votações'}.`,
        badge: `${pct}% de votos iguais`,
        detailText: `Iguais: ${matches} · Diferentes: ${diffs}`,
      });
    } catch {
      resEl.innerHTML = '<p class="muted">Não foi possível comparar os votos. Tente outra dupla.</p>';
    }
  }

  function paintJob() {
    const meta = JOBS[job] || JOBS.votacoes;
    blurbEl.textContent = meta.blurb;
    // O título da tela acompanha o menu ("Comparador"); a tarefa fica nas abas, no texto de apoio e no título da aba do navegador.
    document.title = pageTitle(`${meta.title} · Comparador`);
    jobTabs.forEach((b) => b.classList.toggle('on', b.dataset.job === job));
    votacoesPane.classList.toggle('hidden', job !== 'votacoes');
    confrontoPane.classList.toggle('hidden', job !== 'confronto');
    medidasPane.classList.toggle('hidden', job !== 'medidas');
    $('#house-tabs', root).hidden = job !== 'votacoes';
    $('#theme-chips-wrap', root).classList.toggle('hidden', job !== 'votacoes');
    $('.comparador-search', root).classList.toggle('hidden', job === 'confronto');
    $('label[for="search-filter"]', root).textContent =
      job === 'medidas' ? 'Buscar medidas provisórias' : 'Buscar votações';
    if (job === 'votacoes') paintHouse();
    if (job === 'medidas') loadMpvList();
    if (job === 'confronto') computeConfrontation();
  }

  function paintHouse() {
    houseTabs.forEach((b) => {
      const on = b.dataset.house === house;
      b.classList.toggle('green', on);
      b.setAttribute('aria-pressed', String(on));
    });
    camaraPane.classList.toggle('hidden', house !== 'camara');
    senadoPane.classList.toggle('hidden', house !== 'senado');
  }

  jobTabs.forEach((btn) => {
    btn.onclick = () => {
      if (btn.dataset.job === job) return;
      job = btn.dataset.job;
      paintJob();
    };
  });
  houseTabs.forEach((btn) => {
    btn.onclick = () => {
      if (btn.dataset.house === house) return;
      house = btn.dataset.house;
      paintHouse();
    };
  });
  tablist($('#job-tabs', root), (b) => $(`#${b.dataset.job}-pane`, root));
  paintJob();

  // Filtros combinados
  let activeTheme = 'all';
  const filterInput = $('#search-filter', root);
  const lists = root.querySelectorAll('#camara-list, #senado-list, #mpv-list');

  function applyFilters() {
    const q = normName(filterInput.value);
    lists.forEach((list) => {
      const cards = list.querySelectorAll('article');
      if (!cards.length) return;
      const theme = list.id === 'mpv-list' ? 'all' : activeTheme;
      let count = 0;
      cards.forEach((card) => {
        const match = card.dataset.text.includes(q) && (theme === 'all' || card.dataset.category === theme);
        card.classList.toggle('hidden', !match);
        if (match) count++;
      });
      const empty = list.querySelector('.filter-empty');
      if (count) empty?.remove();
      else if (!empty) list.insertAdjacentHTML('beforeend', '<p class="filter-empty sm muted" role="status">Nenhum resultado. Tente outra busca ou limpe os filtros.</p>');
    });
  }

  filterInput.oninput = applyFilters;

  root.querySelectorAll('#theme-chips button').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.classList.contains('green')));
    btn.onclick = () => {
      root.querySelectorAll('#theme-chips button').forEach((b) => {
        b.classList.remove('green');
        b.setAttribute('aria-pressed', 'false');
      });
      btn.classList.add('green');
      btn.setAttribute('aria-pressed', 'true');
      activeTheme = btn.dataset.filter;
      applyFilters();
    };
  });

  bindSavedViews(root, 'comparador', {
    read: () => ({ house, theme: activeTheme, q: filterInput.value }),
    apply: (f) => {
      if (job !== 'votacoes') $('#job-tabs [data-job="votacoes"]', root)?.click();
      if (f.house && f.house !== house) $(`#house-tabs [data-house="${f.house}"]`, root)?.click();
      filterInput.value = f.q || '';
      const chip = $(`#theme-chips [data-filter="${f.theme || 'all'}"]`, root);
      if (chip) chip.click();
      applyFilters();
    },
  });

  // Lista completa de votos: montada só quando a pessoa abre (centenas de nomes por votação)
  const rowsByHouse = { camara: [], senado: [] };
  function showVoteDetails(e) {
    const d = e.target;
    if (!d.matches?.('details.vote-details') || !d.open) return;
    const body = d.querySelector('.vote-details-body');
    if (body.childElementCount) return;
    const row = rowsByHouse[d.dataset.house][Number(d.dataset.i)];
    body.innerHTML = allVotesBody(row, d.dataset.house, d.dataset.i);
    const q = body.querySelector('.vote-q');
    q.oninput = () => {
      const term = normName(q.value);
      body.querySelectorAll('.vote-list li').forEach((li) => (li.hidden = !li.dataset.name.includes(term)));
    };
  }
  camaraPane.addEventListener('toggle', showVoteDetails, true);
  senadoPane.addEventListener('toggle', showVoteDetails, true);

  // Câmara: todas as votações, abertas a qualquer pessoa
  const camaraList = $('#camara-list', root);
  let partial = false;
  let camaraRows;
  const loadCamara = () => {
    partial = false;
    camaraRows = loadComparison(politicians, VOTE_SAMPLE, () => { partial = true; });
    return camaraRows.then((rows) => {
      if (isLiveAborted()) return;
      rowsByHouse.camara = rows;
      const consultedAt = new Date().toISOString();
      camaraList.dataset.consultedAt = consultedAt;
      const sample = voteSampleText({
        count: rows.length,
        requested: VOTE_SAMPLE,
        dates: rows.map((r) => r.data),
        consultedAt,
        incomplete: partial,
      });
      reveal(camaraList, rows.length
        ? `<p class="xs muted" id="camara-sample">${esc(sample)} Fonte: Câmara dos Deputados.</p>` +
          rows.map((v, i) => camaraVotingCard(v, deputies, i)).join('')
        : '<div class="card empty"><p class="muted">Sem votações nominais recentes na Câmara.</p></div>');
      if (partial) camaraList.insertAdjacentHTML('afterbegin', '<p class="sm muted" role="status">Algumas votações da Câmara não carregaram. A lista e a comparação estão incompletas.</p>');
      announce(root, rows.length ? `${rows.length} votações da Câmara carregadas.` : 'Sem votações nominais recentes na Câmara.');
      applyFilters();
      fillConfrontoForm(rows);
    }).catch((err) => {
      if (isLiveAborted() || err?.aborted) return;
      showSourceError(camaraList, 'Não foi possível consultar as votações da Câmara agora.', loadCamara);
      announce(root, 'Falha ao consultar a Câmara dos Deputados.');
      showSourceError($('#confronto-form', confrontoPane), 'Sem as votações da Câmara não há o que comparar agora.', loadCamara);
    });
  };
  loadCamara();

  // Confronto: qualquer deputado que votou nas votações carregadas; quem a pessoa acompanha vem primeiro
  function fillConfrontoForm(rows) {
    const form = $('#confronto-form', confrontoPane);
    const all = new Map();
    for (const r of rows) for (const v of r.votes) if (v.id && !all.has(v.id)) all.set(v.id, v);
    const list = [...all.values()].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
    if (list.length < 2) {
      form.innerHTML = '<p class="muted">Ainda não há votações suficientes para comparar.</p>';
      return;
    }
    const followed = deputies.map((d) => all.get(d.camaraId)).filter(Boolean);
    const opt = (v, sel) => `<option value="${esc(v.id)}" ${sel ? 'selected' : ''}>${esc(v.name)}${partyUf(v) ? ` (${partyUf(v)})` : ''}</option>`;
    const [a, b] = followed.length >= 2 ? followed : [list[0], list[1]];
    const options = (pick) =>
      (followed.length ? `<optgroup label="Quem você acompanha">${followed.map((v) => opt(v, v === pick)).join('')}</optgroup>` : '') +
      `<optgroup label="Todos os deputados (A–Z)">${list.map((v) => opt(v, !followed.includes(pick) && v === pick)).join('')}</optgroup>`;
    form.innerHTML = `
      ${partial ? '<p class="sm muted">Algumas votações da Câmara não carregaram e ficaram fora da comparação.</p>' : ''}
      <div class="grid g2 u-gap-14">
        <div>
          <label class="label" for="sel-pol-a">Deputado(a) A</label>
          <select class="input" id="sel-pol-a">${options(a)}</select>
        </div>
        <div>
          <label class="label" for="sel-pol-b">Deputado(a) B</label>
          <select class="input" id="sel-pol-b">${options(b)}</select>
        </div>
      </div>
      <div id="confronto-results" class="stack u-mt-8" aria-live="polite"></div>`;
    $('#sel-pol-a', form).onchange = computeConfrontation;
    $('#sel-pol-b', form).onchange = computeConfrontation;
    if (!confrontoPane.classList.contains('hidden')) computeConfrontation();
  }

  // Senado: todas as votações nominais do período, com o voto de cada senador presente
  const senadoList = $('#senado-list', root);
  const loadSenado = async () => {
    try {
      const rows = await loadSenatePublic(politicians, VOTE_SAMPLE);
      if (isLiveAborted()) return;
      rowsByHouse.senado = rows;
      const consultedAt = new Date().toISOString();
      const sample = voteSampleText({
        count: rows.length,
        requested: VOTE_SAMPLE,
        dates: rows.map((r) => r.date),
        consultedAt,
      });
      reveal(senadoList, rows.length
        ? `<p class="xs muted" id="senado-sample">${esc(sample)} Fonte: Senado Federal.</p>` +
          rows.map((v, i) => senadoVotingCard(v, senators, i)).join('')
        : '<div class="card empty"><p class="muted">Sem votações nominais recentes no Senado.</p></div>');
      announce(root, rows.length ? `${rows.length} votações do Senado carregadas.` : 'Sem votações nominais recentes no Senado.');
      applyFilters();
    } catch (err) {
      if (!isLiveAborted() && !err?.aborted) {
        showSourceError(senadoList, 'Não foi possível consultar as votações do Senado agora.', loadSenado);
        announce(root, 'Falha ao consultar o Senado Federal.');
      }
    }
  };
  await loadSenado();
  if (isLiveAborted()) return;
  await camaraRows.catch(() => {});

  const senA = $('#sen-a', root);
  const senB = $('#sen-b', root);
  const senOut = $('#sen-compare-out', root);
  if (senA && senB) {
    try {
      const all = await allSenators();
      const opts = all.map((s) => `<option value="${esc(s.senadoId)}">${esc(s.name)} (${esc(s.party)}/${esc(s.uf)})</option>`).join('');
      senA.innerHTML = opts;
      senB.innerHTML = opts;
      if (all[1]) senB.selectedIndex = 1;
    } catch {
      senOut.textContent = 'Não foi possível carregar a lista de senadores agora.';
    }
    $('#sen-compare', root).onclick = async () => {
      if (senA.value === senB.value) {
        senOut.textContent = 'Escolha dois senadores diferentes.';
        return;
      }
      senOut.textContent = 'Comparando…';
      const picked = [senA, senB].map((sel) => {
        const option = sel.selectedOptions[0];
        return { id: sel.value, senadoId: sel.value, name: option?.textContent || sel.value };
      });
      try {
        const rows = await loadSenateComparison(picked, 14);
        let same = 0;
        let diff = 0;
        let skip = 0;
        for (const v of rows) {
          const a = v.bySenator[picked[0].id];
          const b = v.bySenator[picked[1].id];
          if (!a || !b || v.secret) {
            skip++;
            continue;
          }
          if (String(a).toUpperCase() === String(b).toUpperCase()) same++;
          else diff++;
        }
        const measured = same + diff;
        senOut.textContent = measured
          ? `Nas ${measured} votações com registro dos dois: ${same} iguais e ${diff} diferentes. ${skip} ficaram de fora por falta de registro ou sigilo. A amostra é das votações recentes, não do mandato inteiro.`
          : 'Não há votação recente com registro dos dois senadores nesta amostra.';
      } catch {
        senOut.textContent = 'Não foi possível comparar agora.';
      }
    };
  }
}
