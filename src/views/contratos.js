import { loadCnpjs, loadCidades } from '../api.js';
import { recentContracts } from '../contas.js';
import { store } from '../store.js';
import { esc, brl, $ } from '../ui.js';
import { downloadText, toCsv } from '../export-csv.js';

export async function render(root) {
  root.innerHTML = `
    <div class="top"><div>
      <a class="poderes-back row sm" href="#/painel"><span class="mi" aria-hidden="true">arrow_back</span>Voltar ao Painel › Contas</a>
      <h1>Contratos da prefeitura</h1>
      <p>Consulta ao PNCP pelo CNPJ da prefeitura. A amostra não é o universo de todos os contratos do município.</p>
    </div></div>
    <form class="stack u-gap-12 u-maxw-680" id="contratos-form">
      <label class="label" for="contratos-city">Município coberto</label>
      <select class="input" id="contratos-city"><option value="">Carregando municípios…</option></select>
      <label class="label" for="contratos-q">Filtrar por objeto ou fornecedor</label>
      <input class="input" id="contratos-q" placeholder="Palavra do objeto ou nome do fornecedor">
      <div class="row">
        <button class="btn primary" type="submit">Consultar</button>
        <button class="btn outlined" type="button" id="contratos-csv">Baixar CSV desta consulta</button>
      </div>
    </form>
    <div id="contratos-status" class="sm muted u-mt-14" role="status"></div>
    <ul class="stack u-gap-8 u-list-none u-p-0" id="contratos-list"></ul>`;

  const select = $('#contratos-city', root);
  const status = $('#contratos-status', root);
  const list = $('#contratos-list', root);
  let cidades = [];
  let cnpjs = {};
  try {
    const [cat, codes] = await Promise.all([loadCidades(), loadCnpjs()]);
    cidades = cat.cidades || [];
    cnpjs = codes;
    const home = store.get().domicile;
    // Sem domicílio coberto, ninguém escolhe pela pessoa: a primeira opção é vazia.
    select.innerHTML = '<option value="">Escolha o município</option>' + cidades
      .map((c) => `<option value="${esc(c.ibge)}" ${home?.city === c.nome && home?.state === c.uf ? 'selected' : ''}>${esc(c.nome)} · ${esc(c.uf)}</option>`)
      .join('');
  } catch {
    select.innerHTML = '<option value="">Não foi possível carregar os municípios</option>';
  }

  $('#contratos-csv', root).onclick = () => {
    const rows = JSON.parse(root.dataset.csv || '[]');
    if (!rows.length) {
      status.textContent = 'Consulte os contratos antes de baixar o CSV.';
      return;
    }
    downloadText('contratos-prefeitura.csv', toCsv(rows, { fonte: 'PNCP', periodo: 'amostra dos últimos 90 dias' }));
  };
  $('#contratos-form', root).onsubmit = async (event) => {
    event.preventDefault();
    const city = cidades.find((c) => String(c.ibge) === select.value);
    const cnpj = city && (cnpjs[city.ibge] || cnpjs[String(city.ibge)]);
    list.innerHTML = '';
    root.dataset.csv = '[]';
    if (!city) {
      status.textContent = 'Escolha um município para consultar.';
      select.focus();
      return;
    }
    if (!cnpj) {
      status.textContent = 'Este município não tem CNPJ de prefeitura no cadastro do app.';
      return;
    }
    status.textContent = 'Consultando o PNCP…';
    try {
      const data = await recentContracts(String(cnpj).replace(/\D/g, ''), { days: 90, keep: 40 });
      const q = $('#contratos-q', root).value.trim().toLowerCase();
      const rows = [...(data.items || []), ...(data.biggest || [])]
        .filter((c, i, arr) => arr.findIndex((x) => x.id === c.id) === i)
        .filter((c) => !q || `${c.object || ''} ${c.supplier || ''}`.toLowerCase().includes(q));
      status.textContent = `${data.total || 0} contratos publicados em ${data.days} dias. Mostrando ${rows.length} desta consulta${data.partial ? ' (amostra parcial)' : ''}.`;
      list.innerHTML = rows
        .map(
          (c) => `<li class="card stack u-gap-4">
            <b>${esc(c.object || 'Objeto não informado')}</b>
            <span class="sm">${esc(c.supplier || 'Fornecedor não informado')} · ${c.value == null ? 'valor não informado' : esc(brl(c.value))}</span>
            ${c.url ? `<a class="sm" href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">Ver no PNCP</a>` : ''}
          </li>`
        )
        .join('') || '<li class="muted">Nenhum contrato desta amostra combina com o filtro.</li>';
      root.dataset.csv = JSON.stringify(rows.map((c) => ({ objeto: c.object, fornecedor: c.supplier, valor: c.value, url: c.url })));
    } catch {
      status.textContent = 'Não foi possível consultar o PNCP agora.';
    }
  };
}
