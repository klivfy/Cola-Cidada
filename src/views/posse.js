// Quem entra e quem sai nas posses de 2027: eleitos de 2026 comparados com quem estava no cargo antes.
// A comparação vem pronta de scripts/build-posse.mjs; aqui só se escolhe o estado e se mostra.
import { store } from '../store.js';
import { FEDERATION_UNITS, loadPosse } from '../api.js';
import { inaugurationDay } from '../legislature.js';
import { esc, $ } from '../ui.js';

const CARGOS = [
  { key: 'governador', title: 'Governo do estado', national: 'Governos estaduais', role: 'governador' },
  { key: 'senado', title: 'Senado', national: 'Senado', role: 'dep-federal' },
  { key: 'camara', title: 'Câmara dos Deputados', national: 'Câmara dos Deputados', role: 'dep-federal' },
  { key: 'assembleia', title: 'Assembleia Legislativa', national: 'Assembleias', role: 'dep-estadual' },
];

const GROUPS = [
  { s: 'entra', label: 'Entram', hint: 'Foram eleitos e não estavam no cargo.' },
  { s: 'continua', label: 'Continuam', hint: 'Estavam no cargo e foram eleitos de novo.' },
  { s: 'sai', label: 'Saem', hint: 'Estavam no cargo e não seguem nele.' },
  { s: 'segue', label: 'Seguem até 2031', hint: 'Senadores cujo mandato não foi a voto.' },
];

const brDay = (iso) => String(iso).split('-').reverse().join('/');
const posse = (role) => `posse em ${brDay(inaugurationDay(role))}`;
const COUNT = { entra: ['entra', 'entram'], continua: ['continua', 'continuam'], sai: ['sai', 'saem'], segue: ['segue até 2031', 'seguem até 2031'] };

export function tally(rows) {
  return GROUPS.map(({ s }) => [s, rows.filter((r) => r.s === s).length])
    .filter(([, n]) => n)
    .map(([s, n]) => `${n} ${COUNT[s][n === 1 ? 0 : 1]}`)
    .join(' · ');
}

const person = (r) =>
  `<li><b>${esc(r.nome)}</b> <span class="xs muted">${esc([r.uf, r.partido].filter(Boolean).join(' · '))}${r.para ? ` · vai para ${esc(r.para)}` : ''}</span></li>`;

function groupsHtml(rows) {
  return GROUPS.map(({ s, label, hint }) => {
    const list = rows.filter((r) => r.s === s);
    if (!list.length) return '';
    // Listas curtas ficam à vista; as longas abrem por escolha, para a tela não virar um rolo de nomes.
    return `<details class="saved-views posse-group" data-group="${s}"${list.length <= 6 ? ' open' : ''}>
      <summary>${label} (${list.length})</summary>
      <p class="xs muted">${hint}</p>
      <ul class="stack u-gap-8 u-list-none u-p-0">${list.map(person).join('')}</ul>
    </details>`;
  }).join('');
}

const section = (id, title, when, rows, body) => `<section class="settings-section stack u-gap-8" aria-labelledby="posse-${id}">
    <h2 class="h2" id="posse-${id}">${esc(title)}</h2>
    <p class="sm muted">${when}${rows ? ` · ${tally(rows)}` : ''}</p>
    ${body}
  </section>`;

export function bodyHtml(data, uf) {
  const president = section(
    'presidencia',
    'Presidência',
    posse('presidente'),
    null,
    `<ul class="stack u-gap-8 u-list-none u-p-0">${data.presidencia
      .map((r) => `<li><b>${esc(r.nome)}</b> <span class="xs muted">${r.vice ? 'Vice' : 'Presidente'} · ${esc(r.partido)} · ${r.s === 'entra' ? 'novo no cargo' : r.s === 'sai' ? 'deixa o cargo' : 'continua no cargo'}</span></li>`)
      .join('')}</ul>`
  );
  if (uf) {
    const state = data.uf[uf];
    return (
      president +
      CARGOS.map((c) => {
        const note = c.key === 'assembleia' ? '<p class="xs muted">Aqui a comparação é com os eleitos de 2022, não com quem exerce o cargo hoje.</p>' : '';
        return section(c.key, c.key === 'assembleia' && uf === 'DF' ? 'Câmara Legislativa' : c.title, posse(c.role), state[c.key], note + groupsHtml(state[c.key]));
      }).join('')
    );
  }
  return (
    president +
    CARGOS.map((c) => {
      const rows = Object.entries(data.uf).flatMap(([code, state]) => state[c.key].map((r) => ({ ...r, uf: code })));
      // 27 governos cabem na tela; nas outras casas os nomes aparecem depois de escolher o estado.
      const body = c.key === 'governador' ? groupsHtml(rows) : '<p class="sm">Escolha o estado para ver os nomes.</p>';
      return section(c.key, c.national, posse(c.role), rows, body);
    }).join('')
  );
}

export function render(root) {
  const home = store.domicileUf();
  root.innerHTML = `
    <div class="top">
      <div>
        <a class="poderes-back row sm" href="#/painel"><span class="mi" aria-hidden="true">arrow_back</span>Voltar ao Painel</a>
        <h1>Quem entra e quem sai</h1>
        <p>As posses de 2027: o resultado da eleição de 2026 comparado com quem estava no cargo antes.</p>
      </div>
    </div>
    <div class="stack u-gap-24 u-maxw-680">
      <div>
        <label class="label" for="posse-uf">Estado (UF)</label>
        <select class="input" id="posse-uf">
          <option value="">Todo o Brasil</option>
          ${FEDERATION_UNITS.map((u) => `<option value="${u.uf}">${esc(u.name)} (${u.uf})</option>`).join('')}
        </select>
      </div>
      <p class="sr-only" id="posse-status" role="status"></p>
      <div class="stack u-gap-24" id="posse-body"><p class="muted" aria-busy="true">Carregando…</p></div>
      <p class="xs muted" id="posse-source"></p>
    </div>`;

  const select = $('#posse-uf', root);
  const body = $('#posse-body', root);
  select.value = home && FEDERATION_UNITS.some((u) => u.uf === home) ? home : '';

  let data = null;
  const paint = () => {
    body.innerHTML = bodyHtml(data, select.value);
    $('#posse-status', root).textContent = `Mostrando ${select.selectedOptions[0].textContent}.`;
  };
  const load = async () => {
    try {
      data = await loadPosse();
    } catch {
      if (!body.isConnected) return;
      body.innerHTML = `<div class="card stack u-gap-8" role="alert"><p>Não foi possível carregar a comparação. Confira a conexão.</p>
        <button type="button" class="btn outlined sm u-align-self-flex-start" id="posse-retry">Tentar de novo</button></div>`;
      $('#posse-retry', body).onclick = load;
      return;
    }
    if (!body.isConnected) return;
    $('#posse-source', root).textContent = `Fontes: ${data.fonte}. Quem estava no cargo: dados de ${brDay(data.noCargoEm)}. Licenças, renúncias e decisões da Justiça depois dessa data não aparecem.`;
    paint();
  };
  select.onchange = () => data && paint();
  load();
}

// Nada gravado no aparelho muda esta tela: não remontar evita perder o estado escolhido e a posição na lista.
export function onStore() {}
