import { searchAll } from '../busca.js';
import { store } from '../store.js';
import { esc, $ } from '../ui.js';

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
      <input class="input" id="busca-q" name="q" minlength="2" placeholder="Nome, partido ou cidade" autocomplete="off">
      <p class="xs muted">${uf ? `A busca de deputados estaduais começa por ${esc(uf)} e depois percorre as outras UFs.` : 'Sem domicílio, a busca de assembleias percorre as 27 UFs e pode demorar um pouco.'}</p>
      <button class="btn primary u-align-self-flex-start" type="submit">Buscar</button>
    </form>
    <div id="busca-status" class="sm muted u-mt-14" role="status"></div>
    <ul class="stack u-gap-8 u-list-none u-p-0 u-mt-12" id="busca-results"></ul>`;

  const form = $('#busca-form', root);
  const status = $('#busca-status', root);
  const list = $('#busca-results', root);
  form.onsubmit = async (event) => {
    event.preventDefault();
    const q = $('#busca-q', root).value.trim();
    list.innerHTML = '';
    if (q.length < 2) {
      status.textContent = 'Digite pelo menos duas letras.';
      return;
    }
    status.textContent = 'Buscando…';
    try {
      const rows = await searchAll(q, { uf });
      status.textContent = rows.length ? `${rows.length} ${rows.length === 1 ? 'resultado' : 'resultados'}.` : 'Nenhuma pessoa encontrada com esse termo nas fontes já carregadas.';
      list.innerHTML = rows
        .map(
          (r) => `<li class="card row between">
            <span><b>${esc(r.name)}</b><span class="xs muted u-d-block">${esc(r.tipo)} · ${esc(r.detalhe || '—')} · ${esc(r.fonte)}</span></span>
            <a class="btn outlined sm" href="#/pessoa/${encodeURIComponent(r.id)}">Abrir ficha</a>
          </li>`
        )
        .join('');
    } catch {
      status.textContent = 'Não foi possível concluir a busca agora.';
    }
  };
}
