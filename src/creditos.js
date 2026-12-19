// Créditos das imagens do app: de onde vem cada foto e bandeira, e a licença de quem exige crédito.
import { PARTIDOS, BANDEIRAS } from './data/simbolos.js';
import { esc } from './ui.js';
import { safeUrl } from './urls.js';

const link = (url, text) => safeUrl(url) ? `<a href="${esc(safeUrl(url))}" target="_blank" rel="noopener noreferrer">${esc(text)}<span class="sr-only"> (abre em nova aba)</span></a>` : esc(text);

export function creditsHtml(courts = {}) {
  const credited = (list) => (list || []).filter((m) => m.fotoCredito);
  const courtBlock = (title, list) =>
    list.length
      ? `<h3 class="sm u-fw-700">${esc(title)}</h3>
         <ul class="xs muted stack u-gap-4">${list.map((m) => `<li>${link(m.fotoCredito.url, m.name)}: ${esc(m.fotoCredito.autor)} · ${esc(m.fotoCredito.licenca)}</li>`).join('')}</ul>`
      : '';
  // Compat: chamada antiga passava só o JSON do STF
  const stf = Array.isArray(courts?.ministros) ? courts : courts.stf;
  const blocks = [
    courtBlock('Fotos dos ministros do STF (Wikimedia Commons)', credited(stf?.ministros)),
    courtBlock('Fotos dos ministros do STJ (Wikimedia Commons)', credited(courts.stj?.ministros)),
    courtBlock('Fotos dos ministros do TST (Wikimedia Commons)', credited(courts.tst?.ministros)),
    courtBlock('Fotos dos ministros do TSE (Wikimedia Commons)', credited(courts.tse?.ministros)),
    courtBlock('Fotos dos ministros do STM (Wikimedia Commons)', credited(courts.stm?.ministros)),
    courtBlock('Fotos dos conselheiros do CNJ (Wikimedia Commons)', credited(courts.cnj?.ministros)),
  ].join('');
  const files = (obj) =>
    Object.values(obj)
      .map((v) => `<li>${link(v.pagina, `${v.sigla} — ${v.nome}`)}: ${esc(v.autor || 'autoria não informada')} · ${esc(v.licenca)}</li>`)
      .join('');
  return `
    <p class="xs muted">Fotos dos governadores, prefeitos, deputados estaduais e vereadores: ${link('https://dadosabertos.tse.jus.br/', 'Tribunal Superior Eleitoral')} (dados abertos das eleições de 2022 e 2024).
    Fotos dos deputados federais e senadores: Câmara dos Deputados e Senado Federal.</p>
    ${blocks}
    <h3 class="sm u-fw-700">Bandeiras dos partidos (Wikimedia Commons, domínio público)</h3>
    <ul class="xs muted stack u-gap-4">${files(PARTIDOS)}</ul>
    <h3 class="sm u-fw-700">Bandeiras dos estados (Wikimedia Commons, domínio público)</h3>
    <ul class="xs muted stack u-gap-4">${files(BANDEIRAS)}</ul>
    <p class="xs muted">Magistrados e conselheiros do Judiciário federal não têm vínculo partidário: no lugar do partido, o app mostra o estado onde nasceram quando conhecido (dado do Wikidata, conferido pela data de nascimento).
    Nomes, logos e bandeiras de partidos podem ser marcas registradas dos respectivos partidos; aparecem aqui apenas para identificá-los.</p>`;
}
