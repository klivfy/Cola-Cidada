import { searchAll } from '../busca.js';
import { store } from '../store.js';
import { esc, $ } from '../ui.js';

const PAGE = 40;

// O termo fica no endereço (depois do #, que o navegador não envia ao servidor): recarregar ou voltar refaz a busca.
const termFromHash = () => new URLSearchParams(location.hash.split('?')[1] || '').get('q') || '';

export async function render(root) {
  const uf = store.domicileUf();
  root.innerHTML = `
    <div class="top">
      <div>
        <h1>Busca geral</h1>
        <p>Pessoas do Painel: nome, partido, cidade ou cargo. O termo fica neste aparelho.</p>
      </div>
    </div>
    <form class="stack u-gap-12 u-maxw-680" id="busca-form" role="search">
      <label class="label" for="busca-q">O que você procura</label>
      <input class="input" id="busca-q" name="q" type="search" enterkeyhint="search" minlength="2" value="${esc(termFromHash())}" placeholder="Nome, partido ou cidade" autocomplete="off">
      <p class="xs muted">${uf ? `A busca inclui os deputados estaduais das 27 UFs; os de ${esc(uf)} aparecem primeiro.` : 'A busca inclui os deputados estaduais das 27 UFs e pode demorar um pouco.'} Vereadores não entram aqui: procure em Painel, no cargo Vereadores.</p>
      <button class="btn primary u-align-self-flex-start" type="submit">Buscar</button>
    </form>
    <div id="busca-status" class="sm muted u-mt-14" role="status"></div>
    <ul class="stack u-gap-8 u-list-none u-p-0 u-mt-12" id="busca-results"></ul>
    <button type="button" class="btn outlined u-mt-12" id="busca-more" hidden>Mostrar mais</button>`;

  const form = $('#busca-form', root);
  const input = $('#busca-q', root);
  const status = $('#busca-status', root);
  const list = $('#busca-results', root);
  const more = $('#busca-more', root);
  let rows = [];
  let failed = [];
  let shown = PAGE;
  let run = 0;

  const paint = () => {
    const visible = rows.slice(0, shown);
    const found = rows.length
      ? `${rows.length} ${rows.length === 1 ? 'resultado' : 'resultados'}${visible.length < rows.length ? `, mostrando ${visible.length}` : ''}.`
      : failed.length
        ? 'Nenhuma pessoa encontrada nas fontes que responderam.'
        : 'Nenhuma pessoa encontrada com esse termo.';
    status.textContent = failed.length ? `${found} A busca está incompleta. Não responderam: ${failed.join(', ')}.` : found;
    list.innerHTML = visible
      .map(
        (r, i) => `<li class="card row between">
            <span><b>${esc(r.name)}</b><span class="xs muted u-d-block">${esc(r.tipo)} · ${esc(r.detalhe || '—')} · ${esc(r.fonte)}</span></span>
            <button type="button" class="btn outlined sm" data-row="${i}" aria-label="Abrir ficha de ${esc(r.name)}">Abrir ficha</button>
          </li>`
      )
      .join('');
    more.hidden = visible.length >= rows.length;
  };

  const search = async (q) => {
    const token = ++run;
    list.innerHTML = '';
    more.hidden = true;
    if (q.length < 2) {
      status.textContent = 'Digite pelo menos duas letras.';
      return;
    }
    status.textContent = 'Buscando…';
    try {
      const found = await searchAll(q, { uf });
      if (token !== run || !list.isConnected) return; // outra busca começou, ou a pessoa saiu da tela
      ({ rows, failed } = found);
      shown = PAGE;
      paint();
    } catch {
      if (token === run) status.textContent = 'Não foi possível concluir a busca agora.';
    }
  };

  form.onsubmit = (event) => {
    event.preventDefault();
    const q = input.value.trim();
    history.replaceState(history.state, '', q.length < 2 ? '#/busca' : `#/busca?q=${encodeURIComponent(q)}`);
    search(q);
  };
  // A ficha abre sobre a Busca: ao fechar, o termo, a lista e o foco continuam no lugar.
  list.onclick = async (event) => {
    const row = rows[event.target.closest('[data-row]')?.dataset.row];
    if (!row) return;
    const { openPoliticianDetails } = await import('./politicos.js');
    openPoliticianDetails(row.person);
  };
  more.onclick = () => {
    const first = shown;
    shown += PAGE;
    paint();
    list.querySelectorAll('[data-row]')[first]?.focus();
  };

  if (input.value) search(input.value.trim());
}

// Acompanhar alguém pela ficha não remonta a tela, para a lista de resultados não se perder.
export function onStore() {}
