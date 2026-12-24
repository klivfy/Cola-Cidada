// Gastos por Poder: quanto cada ente monitorado gasta com pessoal no Executivo, no Legislativo e no Judiciário,
// e quanto do limite da LRF isso representa. Dados abertos, sem cadastro; instantâneo do RGF (Siconfi).
import { store } from '../store.js';
import { FEDERATION_UNITS, loadPoderes, loadOrcamentoEntes, loadJusticaNumeros } from '../api.js';
import { SICONFI_URL } from '../contas.js';
import { POWERS, FUNCTIONS, STATE_LIMITS, status, kindLabel, entesOfState, rankStates, rankFunction, functionRows, periodoRgf, mesmoPeriodo } from '../poderes.js';
import { esc, fmtDate, skeleton, reveal, tablist, $ } from '../ui.js';
import { openGlossaryModal } from '../glossary.js';
import { siglaTJ, tribunalPorSigla, indicadores, rotuloBase } from '../justica-numeros.js';
import { PODERES_ORC, entesOrcamentoDaUf, competenciaEntes, fracaoDoAnoEntes, resumoPoder, pctTexto, dataBr, composicaoPago, serieDoEnte, rankEstadosOrc } from '../orcamento.js';

const view = { tab: 'estado', uf: '', measure: 'p:E' };
let orcamento = null; // src/data/orcamento-entes.json, carregado ao abrir a aba
let justica = null; // src/data/justica-numeros.json (CNJ); se falhar, o orçamento aparece sem o bloco

const compact = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 });
const money = (v) => (v == null ? 'não informado' : compact.format(v));
const pct = (v) => (v == null ? 'não informado' : `${v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`);
const usePct = (v) => `${Math.round(v * 100)}%`;
const period = (p) => {
  const month = ['abril', 'agosto', 'dezembro'][p.periodo - 1];
  return month && p.ano ? `12 meses até ${month} de ${p.ano}` : 'Período não informado';
};

// O Tesouro nem sempre tem o mesmo período para todos os estados.
function tablePeriod(periods) {
  const unique = new Set(periods);
  if (!unique.size) return 'Período não informado';
  return unique.size === 1 ? periods[0] : null;
}

function stateHeading(ente, rowPeriod) {
  return `<th scope="row">${esc(ente.nome)}${rowPeriod ? `<span class="xs muted u-d-block">${esc(rowPeriod)}</span>` : ''}</th>`;
}

const homeUf = () => store.domicileUf();

function powerBlock(power, p) {
  const head = (chip) => `<div class="row between"><h3 class="u-fw-600">${power.name}</h3>${chip}</div>`;
  if (!p) return `<div class="stack u-gap-8">${head('')}<p class="sm muted">Sem relatório disponível no Tesouro. Isso não significa gasto zero.</p></div>`;
  if (p.nota) {
    return `<div class="stack u-gap-8">${head('')}<p class="sm muted">${esc(p.nota)}</p><p class="xs muted">${esc(period(p))}.</p></div>`;
  }
  const st = status(p.uso);
  const orgs = p.orgaos.map((o) => o.nome).join(', ') + (p.orgaosTotal > p.orgaos.length ? ` e mais ${p.orgaosTotal - p.orgaos.length}` : '');
  return `
  <div class="stack u-gap-8">
    ${head(`<span class="chip ${st.tone}">${esc(st.label)}</span>`)}
    <p class="xs muted">${esc(orgs)}</p>
    <dl class="painel-figures">
      <div><dt>Gasto líquido com pessoal</dt><dd><b>${money(p.liquida)}</b><span class="xs muted">${p.pctRcl == null ? 'Percentual da receita não informado' : `${pct(p.pctRcl)} da receita corrente líquida`}</span></dd></div>
      <div><dt>Limite máximo</dt><dd><b>${money(p.limite)}</b></dd></div>
    </dl>
    ${
      p.uso != null
        ? `<div class="bar" aria-hidden="true"><i data-w="${Math.min(100, Math.round(p.uso * 100))}"></i></div>
           <p class="xs">Usa <b>${usePct(p.uso)}</b> do limite. ${esc(period(p))}.</p>`
        : `<p class="xs muted">${esc(period(p))}.</p>`
    }
  </div>`;
}

const pctShare = (v) => Number.isFinite(v) ? pct(v * 100) : 'não informado';

function functionBlock(f) {
  if (!f) return '<p class="sm muted">Sem declaração anual de gastos por função no Tesouro.</p>';
  const rows = functionRows(f);
  return `
  <div class="stack u-gap-8">
    <h3 class="u-fw-600">Despesa total por função</h3>
    <p class="xs muted">Gasto liquidado em ${esc(f.ano)}: <b>${money(f.total)}</b>. A função indica a finalidade do gasto, não qual Poder gastou.</p>
    <dl class="painel-figures">
      ${rows
        .map((r) => `<div><dt>${esc(r.name)}<span class="xs muted"> · ${esc(r.hint)}</span></dt><dd><b>${money(r.valor)}</b><span class="xs muted">${pctShare(r.pct)} do total</span></dd></div>`)
        .join('')}
    </dl>
  </div>`;
}

function enteCard(e) {
  const isCity = e.tipo === 'capital' || e.tipo === 'polo';
  return `
  <li class="card painel-card poder-card">
    <div class="painel-card-head">
      <div class="painel-card-text">
        <h2 class="painel-name">${esc(e.nome)}${e.uf && isCity ? ` — ${esc(e.uf)}` : ''}</h2>
        <p class="sm muted">${kindLabel(e)}</p>
      </div>
    </div>
    ${POWERS.filter((w) => w.key in e.poderes).map((w) => powerBlock(w, e.poderes[w.key])).join('<hr>')}
    ${isCity ? '<p class="xs muted">Município não tem Judiciário próprio: a Justiça local é do estado.</p>' : ''}
    <hr>
    ${functionBlock(e.funcoes)}
  </li>`;
}

function stateTab(data) {
  const uf = view.uf;
  if (!uf) {
    return `<div class="card empty directory-empty" role="status">
      <p class="muted">Escolha o estado para ver União e contas regionais. O app não assume São Paulo por omissão.</p>
      <p class="sm muted">Ou defina o domicílio em <a href="#/perfil">Perfil</a>.</p>
    </div>`;
  }
  const list = [...data.entes.filter((e) => e.tipo === 'uniao'), ...entesOfState(data, uf)];
  const name = FEDERATION_UNITS.find((u) => u.uf === uf)?.name || uf;
  const mixed = POWERS.some((w) => {
    const periodos = list.map((e) => periodoRgf(e.poderes?.[w.key])).filter(Boolean);
    return periodos.length > 1 && !mesmoPeriodo(periodos);
  });
  return `
    <p class="sm muted" role="status">União e ${esc(name)}${list.length > 2 ? ': governo estadual, capital e duas cidades-polo' : ''}. Valores em reais (R$). Fonte: Tesouro Nacional (Siconfi).</p>
    ${mixed ? '<p class="sm muted" role="status">Os relatórios desta lista não são todos do mesmo período. Cada cartão traz o seu, e os valores não devem ser somados nem lidos como comparação do mesmo intervalo.</p>' : ''}
    <ul class="painel-grid painel-bodies" aria-label="Gastos por Poder">${list.map(enteCard).join('')}</ul>`;
}

function orcamentoPoder(w, p, dados) {
  const r = resumoPoder(p);
  const esperado = fracaoDoAnoEntes(dados);
  const nota = w.nota ? ` <span class="xs muted">(${esc(w.nota)})</span>` : '';
  const barra = r.pagoSobreAutorizado != null
    ? `<div class="bar" aria-hidden="true"><i data-w="${Math.min(100, Math.round(r.pagoSobreAutorizado * 100))}"></i></div>
       <p class="xs">Pago: <b>${pctTexto(r.pagoSobreAutorizado)}</b> do autorizado no ano. Até esse mês, ${pctTexto(esperado)} do ano já tinha passado.</p>`
    : '<p class="xs muted">Dotação autorizada não confirmada no relatório bimestral (RREO): só a execução é mostrada.</p>';
  return `
  <div class="stack u-gap-8">
    <h3 class="u-fw-600">${esc(w.nome)}${nota}</h3>
    <dl class="painel-figures">
      ${p.dotacaoAtualizada == null ? '' : `<div><dt>Autorizado no ano</dt><dd><b>${money(p.dotacaoAtualizada)}</b></dd></div>`}
      <div><dt>Empenhado</dt><dd><b>${money(p.empenhado)}</b></dd></div>
      <div><dt>Liquidado</dt><dd><b>${money(p.liquidado)}</b></dd></div>
      <div><dt>Pago</dt><dd><b>${money(p.pago)}</b></dd></div>
    </dl>
    ${barra}
    ${composicaoHtml(w, p)}
  </div>`;
}

function composicaoHtml(w, p) {
  const comp = composicaoPago(p);
  if (!comp) return '';
  return `<p class="xs"><span class="u-fw-600">Do que foi pago:</span> ${comp.filter((g) => g.valor > 0).map((g) => `${esc(g.nome.replace(/ \(.*\)/, ''))} <b>${pctTexto(g.fracao)}</b>`).join(' · ')}</p>`;
}

const fmtJn = { brl: (v) => money(v), brl2: (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }), pct: (v) => pctTexto(v), num: (v, c = 0) => v.toLocaleString('pt-BR', { maximumFractionDigits: c, minimumFractionDigits: 0 }) };

/** Indicadores do CNJ do tribunal de justiça do estado, para ler junto do Judiciário acima. */
function justicaHtml(e) {
  if (e.tipo !== 'estado' || !justica) return '';
  const t = tribunalPorSigla(justica, siglaTJ(e.uf));
  const linhas = indicadores(t);
  if (!linhas.length) return '';
  return `
  <div class="stack u-gap-8">
    <h3 class="u-fw-600">Justiça em Números: ${esc(t.sigla)}</h3>
    <dl class="painel-figures">
      ${linhas.map((l) => `<div><dt>${esc(l.rotulo)}</dt><dd><b>${esc(fmtJn[l.tipo](l.valor, l.casas))}</b></dd></div>`).join('')}
    </dl>
    <p class="xs muted">Dados do CNJ, ${esc(rotuloBase(justica, t))}, declarados pelo tribunal. A despesa total do CNJ e o pago do Judiciário acima (Siconfi) usam recortes e períodos diferentes: não são o mesmo número. Sem ranking: tribunais têm tamanhos e competências diferentes.
    Fonte: <a href="${esc(justica.fonte.url)}" target="_blank" rel="noopener noreferrer">${esc(justica.fonte.nome)}<span class="sr-only"> (abre em nova aba)</span></a>.</p>
  </div>`;
}

function serieHtml(e, dados) {
  const s = serieDoEnte(e, dados.ano);
  if (!s) return '';
  return `
  <details class="sm muted">
    <summary>Pago em anos anteriores (valores nominais)</summary>
    <div class="table-wrap" tabindex="0" role="region" aria-label="Pago por ano em ${esc(e.nome)}">
      <table class="party-table">
        <caption class="table-caption">Pago no ano (dezembro) por Poder em ${esc(e.nome)}, em reais nominais, sem correção pela inflação</caption>
        <thead><tr><th scope="col">Ano</th>${s.poderes.map((w) => `<th scope="col">${esc(w.nome)}</th>`).join('')}</tr></thead>
        <tbody>${s.linhas.map((l) => `<tr><th scope="row">${l.ano}</th>${l.valores.map((v) => `<td>${v == null ? 'não informado' : money(v)}</td>`).join('')}</tr>`).join('')}</tbody>
      </table>
    </div>
    <p class="xs">Anos em que a soma dos Poderes não bate com o relatório bimestral (RREO) ficam de fora.</p>
  </details>`;
}

function orcamentoCard(e, dados) {
  const isCity = e.tipo === 'capital' || e.tipo === 'polo';
  const corpo = e.poderes
    ? PODERES_ORC.filter((w) => w.key in e.poderes).map((w) => orcamentoPoder(w, e.poderes[w.key], dados)).join('<hr>') +
      (isCity ? '<p class="xs muted">Município não tem Judiciário próprio: a Justiça local é do estado.</p>' : '') +
      (justicaHtml(e) ? `<hr>${justicaHtml(e)}` : '') +
      serieHtml(e, dados)
    : `<p class="sm muted">${esc(e.aviso)} Isso não significa gasto zero.</p>`;
  return `
  <li class="card painel-card poder-card">
    <div class="painel-card-head">
      <div class="painel-card-text">
        <h2 class="painel-name">${esc(e.nome)}${e.uf && isCity ? ` — ${esc(e.uf)}` : ''}</h2>
        <p class="sm muted">${kindLabel(e)}</p>
      </div>
    </div>
    ${corpo}
  </li>`;
}

function orcamentoTab(dados) {
  const uf = view.uf;
  if (!uf) {
    return `<div class="card empty directory-empty" role="status">
      <p class="muted">Escolha o estado para ver o orçamento por Poder. O app não assume São Paulo por omissão.</p>
      <p class="sm muted">Ou defina o domicílio em <a href="#/perfil">Perfil</a>.</p>
    </div>`;
  }
  const list = entesOrcamentoDaUf(dados, uf);
  const f = dados.fonte;
  return `
    <p class="sm muted" role="status">Orçamento do ano por Poder, ${esc(competenciaEntes(dados))}. Valores em reais (R$), sem correção pela inflação.</p>
    <ul class="painel-grid painel-bodies" aria-label="Orçamento por Poder">${list.map((e) => orcamentoCard(e, dados)).join('')}</ul>
    <details class="sm muted">
      <summary>Fonte, cobertura e limitações</summary>
      <p>Fonte: <a href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">${esc(f.nome)}<span class="sr-only"> (abre em nova aba)</span></a>. Dados de ${esc(dataBr(dados.geradoEm))}.</p>
      <p>${esc(f.cobertura)}</p>
      <ul>${f.limitacoes.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
    </details>`;
}

const MEASURES = [
  ...POWERS.map((w) => ({ id: `p:${w.key}`, label: `${w.name}: gasto com pessoal` })),
  ...POWERS.map((w) => ({ id: `o:exec:${w.key}`, label: `Orçamento, ${w.name}: pago sobre o autorizado` })),
  ...POWERS.map((w) => ({ id: `o:pessoal:${w.key}`, label: `Orçamento, ${w.name}: pessoal no que foi pago` })),
  ...FUNCTIONS.slice(0, 3).map((f) => ({ id: `f:${f.key}`, label: `Função ${f.name}: parcela do gasto total` })),
];

function compareOrcamento() {
  const [, tipo, poder] = view.measure.split(':');
  const nome = POWERS.find((w) => w.key === poder).name;
  if (!orcamento) return '<div class="card empty" role="status"><p class="muted">Não foi possível carregar o orçamento por Poder. Isso não significa gasto zero.</p></div>';
  const rows = rankEstadosOrc(orcamento, tipo, poder);
  const titulo = tipo === 'exec' ? 'Pago sobre o autorizado no ano' : 'Parcela de pessoal no que foi pago';
  const esperado = fracaoDoAnoEntes(orcamento);
  return `
    <p class="sm muted">${tipo === 'exec' ? `Mostra quanto do autorizado para o ${esc(nome)} já foi pago, ${esc(competenciaEntes(orcamento))}: nesse mês, ${pctTexto(esperado)} do ano já tinha passado. Execução baixa ou alta não indica problema por si só.` : `Mostra que parte do que o ${esc(nome)} pagou foi com pessoal e encargos. Estados classificam inativos e pensionistas de formas diferentes.`}</p>
    <div class="table-wrap" tabindex="0" role="region" aria-label="${esc(titulo)}: ${esc(nome)} por estado">
      <table class="party-table">
        <caption class="table-caption">${esc(titulo)}, ${esc(nome)}, por estado · ${esc(competenciaEntes(orcamento))} · Fonte: Tesouro Nacional (Siconfi, MSC conferida com o RREO)</caption>
        <thead><tr><th scope="col">Estado</th><th scope="col">${tipo === 'exec' ? 'Pago sobre o autorizado' : 'Pessoal no pago'}</th><th scope="col">Pago</th></tr></thead>
        <tbody>${rows
          .map(({ ente, p, valor }) =>
            valor != null
              ? `<tr><th scope="row">${esc(ente.nome)}</th><td>${pctTexto(valor)}</td><td>${money(p.pago)}</td></tr>`
              : `<tr><th scope="row">${esc(ente.nome)}</th><td colspan="2" class="muted">${p ? 'dotação não confirmada no RREO' : esc(ente.aviso || 'sem dados')}</td></tr>`)
          .join('')}</tbody>
      </table>
    </div>`;
}

function compareTab(data) {
  const [kind, key] = view.measure.split(':');
  if (kind === 'o') return compareOrcamento();
  if (kind === 'f') {
    const fn = FUNCTIONS.find((f) => f.key === key);
    const rows = rankFunction(data, key);
    const year = tablePeriod(rows.filter(({ f }) => f).map(({ f }) => f.ano || 'Ano não informado'));
    return `
    <p class="sm muted">${year ? `Os estados aparecem da maior para a menor parcela do gasto com ${esc(fn.hint)}.` : 'Os anos não são os mesmos, então a lista fica em ordem alfabética e não é um ranking.'}
    Função não é Poder: uma aposentadoria, por exemplo, pode entrar em outra função.</p>
    <div class="table-wrap" tabindex="0" role="region" aria-label="Estados por parcela da função ${esc(fn.name)}">
      <table class="party-table">
        <caption class="table-caption">Gasto liquidado na função ${esc(fn.name)} por estado (R$ e % da despesa total) · ${esc(year ?? 'Ano indicado em cada estado')} · Fonte: Tesouro Nacional (Siconfi, DCA)</caption>
        <thead><tr><th scope="col">Estado</th><th scope="col">Gasto na função</th><th scope="col">% da despesa total</th></tr></thead>
        <tbody>${rows
          .map(({ ente, f, valor, pct: share }) =>
            f ? `<tr>${stateHeading(ente, year ? null : f.ano || 'Ano não informado')}<td>${money(valor)}</td><td>${valor == null ? 'não informado' : pctShare(share)}</td></tr>`
              : `<tr><th scope="row">${esc(ente.nome)}</th><td colspan="2" class="muted">sem declaração</td></tr>`)
          .join('')}</tbody>
      </table>
    </div>`;
  }
  const power = POWERS.find((w) => w.key === key);
  const rows = rankStates(data, power.key);
  const limit = STATE_LIMITS[power.key];
  const commonPeriod = tablePeriod(rows.filter(({ p }) => p).map(({ p }) => period(p)));
  return `
    <p class="sm muted">${commonPeriod ? 'Os estados aparecem do maior para o menor percentual da receita corrente líquida usado com pessoal.' : 'Os períodos não são os mesmos, então a lista fica em ordem alfabética e não é um ranking.'}
    Para o ${power.name} estadual, a Lei de Responsabilidade Fiscal fixa o limite em <b>${limit}%</b> dessa receita.</p>
    <div class="table-wrap" tabindex="0" role="region" aria-label="Gasto com pessoal do ${power.name} por estado">
      <table class="party-table">
        <caption class="table-caption">Gasto líquido com pessoal do ${power.name} por estado (R$ e %) · ${esc(commonPeriod ?? 'Período indicado em cada estado')} · Fonte: Tesouro Nacional (Siconfi, RGF)</caption>
        <thead><tr><th scope="col">Estado</th><th scope="col">Pessoal</th><th scope="col">% da receita</th><th scope="col">Uso do limite</th></tr></thead>
        <tbody>${rows
          .map(({ ente, p }) => {
            if (!p) return `<tr><th scope="row">${esc(ente.nome)}</th><td colspan="3" class="muted">sem relatório</td></tr>`;
            const st = status(p.uso);
            return `<tr>${stateHeading(ente, commonPeriod ? null : period(p))}<td>${money(p.liquida)}</td><td>${pct(p.pctRcl)}</td>
              <td>${p.uso == null ? 'não informado' : `${usePct(p.uso)} <span class="chip ${st.tone}">${esc(st.label)}</span>`}</td></tr>`;
          })
          .join('')}</tbody>
      </table>
    </div>`;
}

export function onStore() {}

export async function render(root) {
  if (!view.uf) view.uf = homeUf();
  root.innerHTML = `
    <header class="top poderes-top">
      <div>
        <a class="poderes-back row sm" href="#/painel"><span class="mi" aria-hidden="true">arrow_back</span>Voltar ao Painel › Contas</a>
        <h1>Gastos por Poder</h1>
        <p>Quanto cada Poder gasta com pessoal e quanto do limite já usou?</p>
      </div>
      <button type="button" class="btn ghost sm" id="poderes-glossary"><span class="mi" aria-hidden="true">menu_book</span>Glossário</button>
    </header>
    <div class="tabs painel-tabs" id="poderes-tabs" aria-label="Formas de ver">
      <button class="${view.tab === 'estado' ? 'on' : ''}" data-tab="estado"><span class="mi u-fs-18" aria-hidden="true">map</span>Por estado e cidades</button>
      <button class="${view.tab === 'orcamento' ? 'on' : ''}" data-tab="orcamento"><span class="mi u-fs-18" aria-hidden="true">account_balance</span>Orçamento por Poder</button>
      <button class="${view.tab === 'comparar' ? 'on' : ''}" data-tab="comparar"><span class="mi u-fs-18" aria-hidden="true">leaderboard</span>Comparar estados</button>
    </div>
    <section id="poderes-panel" class="stack u-gap-14"></section>`;
  $('#poderes-glossary', root).onclick = () => openGlossaryModal({ accounts: true });
  const tabs = $('#poderes-tabs', root);
  const panel = $('#poderes-panel', root);
  tablist(tabs, () => panel);
  const selected = tabs.querySelector('[aria-selected="true"]');
  if (selected) panel.setAttribute('aria-labelledby', selected.id);
  tabs.querySelectorAll('button').forEach((b) =>
    b.addEventListener('click', () => {
      panel.setAttribute('aria-labelledby', b.id);
      if (b.dataset.tab === view.tab) return;
      view.tab = b.dataset.tab;
      if (data) loadTab().then(paint);
    })
  );

  panel.innerHTML = skeleton('Carregando os relatórios do Tesouro…', 3);
  let data;
  try {
    data = await loadPoderes();
  } catch {
    reveal(panel, '<div class="card empty" role="status"><p class="muted">Não foi possível carregar os dados de gastos por Poder.</p><button class="btn outlined sm" data-retry>Tentar de novo</button></div>');
    panel.querySelector('[data-retry]').onclick = () => render(root);
    return;
  }

  // A aba de orçamento carrega o próprio arquivo; falha dela não derruba as outras abas.
  async function loadTab() {
    const precisa = view.tab === 'orcamento' || (view.tab === 'comparar' && view.measure.startsWith('o:'));
    if (!precisa || orcamento) return;
    try {
      orcamento = await loadOrcamentoEntes();
    } catch {
      orcamento = null;
    }
    try {
      justica = await loadJusticaNumeros();
    } catch {
      justica = null;
    }
  }

  function paint() {
    const isState = view.tab === 'estado';
    const isBudget = view.tab === 'orcamento';
    reveal(panel, `
      <div class="painel-filters">
        ${
          isState || isBudget
            ? `<div class="painel-field"><label class="label" for="poderes-uf">Estado e cidades</label>
               <select class="input" id="poderes-uf"><option value="">Selecione o estado</option>${FEDERATION_UNITS.map((u) => `<option value="${u.uf}" ${u.uf === view.uf ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select></div>`
            : `<div class="painel-field"><label class="label" for="poderes-poder">O que comparar</label>
               <select class="input" id="poderes-poder">${MEASURES.map((m) => `<option value="${m.id}" ${m.id === view.measure ? 'selected' : ''}>${esc(m.label)}</option>`).join('')}</select></div>`
        }
      </div>
      <div id="poderes-body" class="stack u-gap-14">${isBudget ? budgetBody() : isState ? stateTab(data) : compareTab(data)}</div>
      ${isBudget || (!isState && view.measure.startsWith('o:')) ? '' : `<p class="xs muted">A falta de dados não significa gasto zero.
        Fonte: <a href="${SICONFI_URL}" target="_blank" rel="noopener noreferrer">Tesouro Nacional (Siconfi)<span class="sr-only"> (abre em nova aba)</span></a>, consultado em ${fmtDate(data.geradoEm)}.</p>
      <details class="sm muted">
        <summary>O que entra nesses valores?</summary>
        <p>O Relatório de Gestão Fiscal (RGF, anexo 01) mostra a despesa líquida com pessoal: servidores ativos, aposentados e pensionistas, com os descontos previstos em lei. Não inclui custeio nem investimentos. Acima de 100%, o gasto supera o limite informado no relatório.</p>
        <p>A Declaração de Contas Anuais (DCA, anexo I-E) reúne os gastos por função, não só os de pessoal.</p>
      </details>`}`);
    $('#poderes-uf', panel)?.addEventListener('change', (ev) => {
      view.uf = ev.target.value;
      $('#poderes-body', panel).innerHTML = isBudget ? budgetBody() : stateTab(data);
    });
    $('#poderes-poder', panel)?.addEventListener('change', async (ev) => {
      view.measure = ev.target.value;
      await loadTab();
      $('#poderes-body', panel).innerHTML = compareTab(data);
    });
  }
  function budgetBody() {
    return orcamento
      ? orcamentoTab(orcamento)
      : '<div class="card empty" role="status"><p class="muted">Não foi possível carregar o orçamento por Poder. Isso não significa gasto zero.</p></div>';
  }
  await loadTab();
  paint();
}
