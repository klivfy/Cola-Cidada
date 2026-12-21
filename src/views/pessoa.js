import { findPersonById } from '../busca.js';
import { esc } from '../ui.js';

export async function render(root) {
  const id = decodeURIComponent((location.hash.split('/')[2] || '').split('?')[0] || '');
  root.innerHTML = `<div class="top"><div><h1>Ficha</h1><p>Link direto para uma pessoa do Painel. A lista de quem você acompanha não entra neste endereço.</p></div></div>
    <p class="muted" role="status">Abrindo a ficha…</p>`;
  if (!id) {
    root.innerHTML = `<div class="top"><h1>Ficha</h1></div><p class="muted">Este link não traz o identificador da pessoa.</p>`;
    return;
  }
  try {
    const person = await findPersonById(id);
    if (!person) {
      root.innerHTML = `<div class="top"><h1>Ficha</h1></div><p class="muted">Não encontrei esta pessoa nas listas atuais do app. O identificador pode ser de um mandato anterior.</p><a class="btn outlined" href="#/painel">Voltar ao Painel</a>`;
      return;
    }
    root.innerHTML = `<div class="top"><div><h1>${esc(person.name)}</h1><p>Ficha aberta pelo link direto.</p></div></div>`;
    const { openPoliticianDetails } = await import('./politicos.js');
    await openPoliticianDetails(person);
  } catch {
    root.innerHTML = `<div class="top"><h1>Ficha</h1></div><p class="u-c-error" role="alert">Não foi possível abrir esta ficha agora.</p>`;
  }
}
