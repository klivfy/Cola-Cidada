// Minha região: quem representa o estado e o município que a pessoa escolheu. Escolha explícita (sem GPS),
// município identificado pelo código do IBGE, e o que não tem cobertura aparece dito, nunca como lista vazia.
import { store } from '../store.js';
import { FEDERATION_UNITS, loadCidades } from '../api.js';
import { loadSection } from '../directory.js';
import { announce, esc, avatar, partyChip, toast, $ } from '../ui.js';

const fold = (s) => String(s || '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

const SECTIONS = [
  { key: 'governadores', title: 'Governador do estado', scope: 'uf' },
  { key: 'senado', title: 'Senadores do estado', scope: 'uf' },
  { key: 'camara', title: 'Deputados federais do estado', scope: 'uf' },
  { key: 'assembleias', title: 'Deputados estaduais', scope: 'uf' },
  { key: 'prefeitos', title: 'Prefeito do município', scope: 'city' },
  { key: 'vereadores', title: 'Vereadores do município', scope: 'city' },
];

export function cityMatches(person, city) {
  if (!city) return false;
  const name = fold(person.city);
  return name === fold(city.nome) || (city.kind === 'capital' && name === 'capital');
}

export function personOfRegion(person, section, uf, city) {
  if (fold(person.uf || person.state) !== fold(uf)) return false;
  return section.scope === 'uf' || cityMatches(person, city);
}

function row(p) {
  personCache.set(p.id, p);
  const followed = store.get().politicians.some((x) => x.id === p.id);
  return `<li class="row between settings-section" data-person-id="${esc(p.id)}">
    <span class="row u-gap-10">${avatar(p, 'sm')}<span class="stack u-gap-2"><b>${esc(p.name)}</b><span class="sm muted">${partyChip(p) || ''}${esc(p.house || p.role || '')}</span></span></span>
    <button type="button" class="btn ${followed ? 'outlined' : 'ghost'} sm" data-follow="${esc(p.id)}" aria-pressed="${followed}" aria-label="${followed ? 'Deixar de acompanhar' : 'Acompanhar'} ${esc(p.name)}">${followed ? 'Acompanhando' : 'Acompanhar'}</button>
  </li>`;
}

export function render(root) {
  const uf = store.domicileUf();
  root.innerHTML = `
    <div class="top">
      <div>
        <h1>Minha região</h1>
        <p>Quem representa o seu estado e o seu município. Você escolhe a região; o app não usa localização do aparelho.</p>
      </div>
    </div>
    <div class="stack u-gap-24 u-maxw-680">
      <form class="stack settings-section" id="region-form">
        <div class="grid g2">
          <div>
            <label class="label" for="region-uf">Estado (UF)</label>
            <select class="input" id="region-uf">
              <option value="">Escolha o estado</option>
              ${FEDERATION_UNITS.map((u) => `<option value="${u.uf}">${esc(u.name)} (${u.uf})</option>`).join('')}
            </select>
          </div>
          <div>
            <label class="label" for="region-city">Município</label>
            <select class="input" id="region-city" disabled><option value="">Escolha o estado primeiro</option></select>
          </div>
        </div>
        <p class="sm muted" id="region-coverage" role="status"></p>
      </form>
      <div class="stack u-gap-24" id="region-results"></div>
      <p class="sm muted">Fontes: Câmara dos Deputados, Senado Federal, TSE, IBGE e assembleias legislativas, nos mesmos dados das demais telas. Cobertura municipal: capitais e as duas maiores cidades de cada estado por PIB.</p>
    </div>`;

  const ufSel = $('#region-uf', root);
  const citySel = $('#region-city', root);
  const coverage = $('#region-coverage', root);
  const results = $('#region-results', root);
  let cidades = [];
  let token = 0;

  const currentCity = () => cidades.find((c) => String(c.ibge) === citySel.value) || null;

  async function load() {
    const mine = ++token;
    const state = ufSel.value;
    results.innerHTML = '';
    if (!state) {
      coverage.textContent = uf ? '' : 'Escolha um estado para ver os representantes. Sem escolha, o app não assume nenhuma região.';
      return;
    }
    const city = currentCity();
    const chosenName = city?.nome || '';
    coverage.textContent = city
      ? `Município com cobertura: ${city.nome} (código IBGE ${city.ibge}).`
      : citySel.value === 'outro'
        ? `Sem cobertura municipal para ${store.get().domicile.city && store.get().domicile.state === state ? store.get().domicile.city : 'este município'}: o app cobre só capitais e as duas maiores cidades de cada estado. Abaixo, os representantes do estado e da União.`
        : 'Escolha um município para incluir prefeito e vereadores. Sem isso, aparecem só os representantes do estado.';
    const wanted = SECTIONS.filter((s) => s.scope === 'uf' || city);
    results.innerHTML = wanted.map((s) => `<section class="stack" aria-labelledby="reg-${s.key}"><h2 class="h2" id="reg-${s.key}">${s.title}</h2><div id="reg-body-${s.key}" aria-busy="true"><p class="muted" role="status">Carregando…</p></div></section>`).join('');
    await Promise.all(wanted.map(async (s) => {
      const body = $(`#reg-body-${s.key}`, results);
      try {
        const all = await loadSection(s.key, state);
        if (mine !== token) return;
        const list = all.filter((p) => personOfRegion(p, s, state, city));
        body.removeAttribute('aria-busy');
        body.innerHTML = list.length
          ? `<details${list.length <= 4 ? ' open' : ''}><summary>${list.length} ${list.length === 1 ? 'pessoa' : 'pessoas'}</summary><ul class="stack u-gap-8 u-list-none u-p-0">${list.map(row).join('')}</ul></details>`
          : `<p class="muted">Nenhum registro nos dados do app para ${esc(s.scope === 'city' ? chosenName : state)}. Isso não significa que o cargo esteja vago: pode faltar cobertura.</p>`;
      } catch {
        if (mine !== token) return;
        body.removeAttribute('aria-busy');
        body.innerHTML = '<p class="u-c-error" role="alert">Não foi possível carregar esta lista agora.</p><button type="button" class="btn outlined sm" data-retry>Tentar de novo</button>';
        body.querySelector('[data-retry]').onclick = load;
      }
    }));
    announce(root, 'Listas da região carregadas.');
  }

  async function fillCities() {
    const state = ufSel.value;
    citySel.disabled = !state;
    if (!state) {
      citySel.innerHTML = '<option value="">Escolha o estado primeiro</option>';
      return;
    }
    try {
      cidades = (await loadCidades()).cidades.filter((c) => c.uf === state);
    } catch {
      cidades = [];
      coverage.textContent = 'Não foi possível carregar a lista de municípios agora. Os representantes do estado continuam disponíveis.';
    }
    const saved = store.get().domicile;
    const match = saved?.state === state ? cidades.find((c) => fold(c.nome) === fold(saved.city)) : null;
    citySel.innerHTML = `<option value="">Só o estado</option>${cidades.map((c) => `<option value="${c.ibge}">${esc(c.nome)}${c.kind === 'capital' ? ' (capital)' : ''}</option>`).join('')}<option value="outro">Outro município (sem cobertura)</option>`;
    citySel.value = match ? String(match.ibge) : saved?.state === state && saved.city ? 'outro' : '';
  }

  ufSel.value = uf;
  fillCities().then(load);
  ufSel.onchange = async () => { await fillCities(); load(); };
  citySel.onchange = () => {
    const city = currentCity();
    try {
      // A escolha vira o domicílio: assim as demais telas sugerem a mesma região.
      if (city) store.setDomicile(ufSel.value, city.nome);
    } catch {
      toast('Não foi possível guardar a região neste aparelho.', 'error');
    }
    load();
  };
  $('#region-form', root).onsubmit = (event) => event.preventDefault();

  results.onclick = (event) => {
    const btn = event.target.closest('[data-follow]');
    if (!btn) return;
    const id = btn.dataset.follow;
    const person = btn.closest('[data-person-id]');
    try {
      if (store.get().politicians.some((x) => x.id === id)) {
        store.removePolitician(id);
      } else {
        const found = person && personCache.get(id);
        if (found) store.addPolitician(found);
      }
    } catch {
      return;
    }
    const nowFollowed = store.get().politicians.some((x) => x.id === id);
    btn.setAttribute('aria-pressed', String(nowFollowed));
    btn.textContent = nowFollowed ? 'Acompanhando' : 'Acompanhar';
    btn.setAttribute('aria-label', `${nowFollowed ? 'Deixar de acompanhar' : 'Acompanhar'} ${personCache.get(id)?.name || ''}`);
    btn.classList.toggle('outlined', nowFollowed);
    btn.classList.toggle('ghost', !nowFollowed);
  };
}

const personCache = new Map();
