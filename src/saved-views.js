// Consultas salvas de uma tela (Painel, Comparador): os filtros escolhidos viram um nome que a pessoa reaplica depois.
// Ficam em store.queries com `filters.scope` indicando a tela; a Central de Alertas usa as sem escopo.
import { store } from './store.js';
import { esc } from './ui.js';

const own = (scope) => store.get().queries.filter((q) => q.filters.scope === scope);

export function savedViewsHtml() {
  return `<details class="settings-section saved-views" id="sv">
    <summary class="sm">Consultas salvas</summary>
    <div class="stack u-gap-8 u-mt-8">
      <div id="sv-box" hidden>
        <div class="row">
          <label class="sr-only" for="sv-select">Consulta salva</label>
          <select class="input u-maxw-320" id="sv-select"></select>
          <button type="button" class="btn outlined sm" id="sv-apply">Aplicar</button>
          <button type="button" class="btn ghost sm" id="sv-delete">Excluir</button>
        </div>
      </div>
      <div class="row">
        <label class="sr-only" for="sv-name">Nome da consulta</label>
        <input class="input u-maxw-320" type="text" id="sv-name" maxlength="60" placeholder="Nome da consulta" autocomplete="off">
        <button type="button" class="btn outlined sm" id="sv-save">Salvar filtros atuais</button>
      </div>
      <p class="sm muted" id="sv-status" role="status"></p>
    </div>
  </details>`;
}

// read() devolve os filtros atuais (só textos); apply(filtros) os reaplica na tela.
export function bindSavedViews(root, scope, { read, apply }) {
  const select = root.querySelector('#sv-select');
  const box = root.querySelector('#sv-box');
  const name = root.querySelector('#sv-name');
  const status = root.querySelector('#sv-status');
  const refresh = (keep) => {
    const list = own(scope);
    select.innerHTML = list.map((q) => `<option value="${esc(q.id)}">${esc(q.name)}</option>`).join('');
    if (keep && list.some((q) => q.id === keep)) select.value = keep;
    box.hidden = !list.length;
  };
  refresh();
  root.querySelector('#sv-save').onclick = () => {
    if (!name.value.trim()) {
      status.textContent = 'Dê um nome à consulta para salvar.';
      name.focus();
      return;
    }
    try {
      const id = store.saveQuery(name.value, { ...read(), scope });
      status.textContent = id ? `Consulta "${name.value.trim()}" salva.` : 'Limite de consultas salvas atingido. Exclua uma para criar outra.';
      if (id) {
        name.value = '';
        refresh(id);
      }
    } catch {
      status.textContent = 'Não foi possível salvar a consulta. Confira o espaço disponível.';
    }
  };
  root.querySelector('#sv-apply').onclick = () => {
    const q = own(scope).find((x) => x.id === select.value);
    if (!q) return;
    apply(q.filters);
    name.value = q.name; // salvar de novo com o mesmo nome edita a consulta
    status.textContent = `Consulta "${q.name}" aplicada.`;
  };
  root.querySelector('#sv-delete').onclick = () => {
    const q = own(scope).find((x) => x.id === select.value);
    if (!q) return;
    try {
      store.removeQuery(q.id);
      status.textContent = `Consulta "${q.name}" excluída.`;
      refresh();
      name.focus();
    } catch {
      // O aviso global de armazenamento já explica a falha.
    }
  };
}
