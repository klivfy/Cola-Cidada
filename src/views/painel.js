// Painel público: todos os cargos abertos para consulta, sem cadastro. Acompanhar alguém é opcional
// e só acontece dentro do perfil, depois de a pessoa ver os dados.
import { store } from '../store.js';
import { FEDERATION_UNITS, congressListDate, loadStf, loadCourt, loadExecutive, loadCidades, loadCnpjs, loadOrcamentoUniao, loadJusticaNumeros } from '../api.js';
import { SECTION_GROUPS, SECTIONS, loadSection, placeOf, matches, matchesVice } from '../directory.js';
import { budgetSummary, debtSummary, personnelSpending, federalBodies, stateBodies, recentContracts, clearAccountsCache, SICONFI_URL } from '../contas.js';
import { announce, esc, avatar, partyChip, ROLES, skeleton, tablist, brl, $ } from '../ui.js';
import { creditsHtml } from '../creditos.js';
import { savedViewsHtml, bindSavedViews } from '../saved-views.js';
import { safeUrl } from '../urls.js';
import { openGlossaryModal } from '../glossary.js';
import { COURT_SECTIONS } from '../judiciario.js';
import { orcamentoDe, resumoOrcamento, pctTexto, dataBr } from '../orcamento.js';
import { SIGLA_FEDERAL, tribunalPorSigla, indicadores, rotuloBase } from '../justica-numeros.js';
import { officeStatusLabel, beforeInauguration, inaugurationDay, mandateEnded } from '../legislature.js';
import { loadElectedExecutive, electedStateDeputies, transitionNote } from '../api.js';

// Ficha/dossiê/share/plenário ficam fora do caminho crítico do Painel.
const openPoliticianDetails = async (p) => {
  const { openPoliticianDetails: open } = await import('./politicos.js');
  return open(p);
};

const PAGE = 24;

// Todos os tribunais e conselhos viram uma única aba "Judiciário"; o órgão se escolhe dentro dela.
// As chaves antigas (stf, stj, ...) continuam valendo em vistas salvas e links.
const COURT_KEYS = COURT_SECTIONS.map((c) => c.key);
const JUDICIARIO_TAB = 'judiciario';
const tabOf = (key) => (COURT_KEYS.includes(key) ? JUDICIARIO_TAB : key);
const TAB_SECTIONS = SECTIONS.filter((s) => !COURT_KEYS.includes(s.key)).flatMap((s) =>
  s.group === 'contas'
    ? [{ key: JUDICIARIO_TAB, label: 'Judiciário', group: 'judiciario', hint: 'Tribunais superiores e conselhos do Judiciário federal: escolha o órgão dentro da aba' }, s]
    : [s]
);
let lastCourt = COURT_KEYS[0];

// O que a pessoa escolheu continua valendo ao sair e voltar para o Painel.
const view = {
  section: 'presidencia',
  uf: '',
  city: '',
  q: '',
  shown: PAGE,
};

let entesPromise = null;
const loadEntes = () => (entesPromise ||= fetch('/src/data/entes.json')
  .then((r) => {
    if (!r.ok) throw new Error(`Falha ao carregar entes: HTTP ${r.status}`);
    return r.json();
  })
  .catch((err) => {
    entesPromise = null;
    throw err;
  }));

const homeUf = () => store.domicileUf();

function ufOptions(section, selected) {
  const units = section.key === 'vereadores' || section.key === 'prefeitos' ? FEDERATION_UNITS.filter((u) => u.hasCouncil) : FEDERATION_UNITS;
  const needsPick = section.requiresUf || section.key === 'orgaos';
  const all = needsPick
    ? `<option value="">${selected ? 'Selecione o estado' : 'Selecione o estado'}</option>`
    : `<option value="">Todos os estados</option>`;
  return (
    all +
    units
      .map((u) => `<option value="${u.uf}" ${u.uf === selected ? 'selected' : ''}>${esc(u.name)} (${u.uf})</option>`)
      .join('')
  );
}

const isFollowed = (id) => store.get().politicians.some((p) => p.id === id);

function card(p) {
  const role = ROLES[p.roleKey]?.label || p.role || 'Agente público';
  const followed = isFollowed(p.id);
  const showVice = p.roleKey === 'presidente' || matchesVice(p, view.q);
  const vice = p.vice?.name || p.vice?.fullName;
  const elected = p.eleitoPeloTse;
  return `
  <li class="painel-card mandate-row" data-id="${esc(p.id)}">
    ${avatar(p)}
    <div class="painel-card-text">
      <h2 class="painel-name">${esc(p.name)}</h2>
      <p class="sm muted">${esc(role)} · ${esc(placeOf(p))}</p>
      <p class="sm">${esc(officeStatusLabel(p))}</p>
      ${showVice && vice ? `<p class="sm">Vice: ${esc(vice)}</p>` : ''}
      ${elected ? `<p class="sm">Eleito(a) em ${esc(elected.year)}: ${esc(elected.name)} (${esc(elected.party)})</p>` : ''}
      ${p.condicao ? `<span class="sm">${esc(p.condicao)}</span>` : ''}
      <span class="sm follow-badge" ${followed ? '' : 'hidden'}>
        <span class="mi u-fs-14" aria-hidden="true">bookmark_added</span>Acompanhando
      </span>
    </div>
    <div class="mandate-meta">
      ${partyChip(p)}
      ${p.mandate?.[0] && p.mandate?.[1] ? `<span class="xs muted">${esc(fmtDay(p.mandate[0]))} a ${esc(fmtDay(p.mandate[1]))}</span>` : ''}
    </div>
    <button class="btn outlined sm painel-open" data-open="${esc(p.id)}">
      Ver ficha<span class="sr-only"> de ${esc(p.name)}</span>
    </button>
  </li>`;
}

const compact = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 });
const money = (v) => (v == null ? 'não informado' : compact.format(v));
const pct = (v) => `${v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;

function bodyCard(b, i) {
  return `
  <li class="card painel-card">
    <div class="painel-card-head">
      <span class="painel-icon"><span class="mi" aria-hidden="true">${b.icon}</span></span>
      <div class="painel-card-text">
        <h2 class="painel-name">${esc(b.name)}</h2>
        <p class="sm muted">${b.budget ? 'Receitas e despesas do orçamento' : b.poder ? 'Gasto com pessoal do órgão' : 'Orçamento do órgão, não o da União inteira'}${b.heavy ? ' · consulta maior (≈ 4 MB)' : ''}${b.note ? ` · ${esc(b.note)}` : ''}</p>
      </div>
    </div>
    <div class="row u-gap-8">
      ${
        b.budget || b.poder
          ? `<button class="btn outlined sm" data-accounts="${i}" aria-expanded="false" aria-controls="acc-${i}">Ver contas<span class="sr-only"> de ${esc(b.name)}</span></button>`
          : ''
      }
      ${
        b.orcamento
          ? `<button class="btn outlined sm" data-orcamento="${i}" aria-expanded="false" aria-controls="orc-${i}">Orçamento<span class="sr-only"> de ${esc(b.name)}</span></button>`
          : ''
      }
      ${
        b.cnpj
          ? `<button class="btn outlined sm" data-contracts="${i}" aria-expanded="false" aria-controls="ct-${i}">Contratos recentes<span class="sr-only"> de ${esc(b.name)}</span></button>`
          : ''
      }
      ${
        safeUrl(b.portal)
          ? `<a class="btn ghost sm" href="${esc(safeUrl(b.portal))}" target="_blank" rel="noopener noreferrer">${esc(b.portalLabel)}<span class="sr-only"> (abre em nova aba)</span><span class="mi u-fs-16" aria-hidden="true">open_in_new</span></a>`
          : ''
      }
    </div>
    ${b.budget || b.poder ? `<div id="acc-${i}" class="painel-accounts" hidden></div>` : ''}
    ${b.orcamento ? `<div id="orc-${i}" class="painel-accounts" hidden></div>` : ''}
    ${b.cnpj ? `<div id="ct-${i}" class="painel-accounts" hidden></div>` : ''}
  </li>`;
}

const fmtDay = (d) => (d ? d.split('-').reverse().join('/') : '');
const queriedAt = (iso) => iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'horário indisponível';

// Contratos exibidos, por id, para o botão "Guardar" montar o registro sem repetir dados no HTML.
const shownContracts = new Map();
const contractRecord = (c) => ({
  id: `contrato:${c.id}`,
  kind: 'contrato',
  title: `${c.value == null ? 'Valor não informado' : brl(c.value)} · ${c.supplier || 'fornecedor não informado'}: ${c.object.slice(0, 200)}`,
  url: c.url,
  source: 'PNCP',
});

function contractItem(c) {
  if (c.id) shownContracts.set(c.id, c);
  const saved = c.id && store.isSaved(`contrato:${c.id}`);
  return `<li class="stack u-gap-2 sm u-bg-s2 u-p-8-12 u-br-r-sm">
    <div class="row between"><b>${c.value == null ? 'valor não informado' : brl(c.value)}</b><span class="xs muted">${fmtDay(c.date)}</span></div>
    <span>${esc(c.object.slice(0, 220))}${c.object.length > 220 ? '…' : ''}</span>
    <span class="xs muted">${esc(c.supplier)}${c.kind ? ` · ${esc(c.kind)}` : ''}${c.emenda ? ' · <b>emenda parlamentar</b>' : ''}${c.compra ? ` · contratação ${esc(c.compra)}` : ''}</span>
    ${
      c.aditivosConsultados && c.aditivos?.length
        ? `<span class="xs muted">Aditivos deste contrato: ${c.aditivos.map((a) => `${esc(a.numero || a.sequencial || 'sem número')}${a.valorAcrescido == null ? '' : ` (${brl(a.valorAcrescido)})`}`).join('; ')}. O valor do aditivo não entra de novo na soma.</span>`
        : c.aditivosConsultados
          ? '<span class="xs muted">Nenhum termo aditivo publicado para este contrato.</span>'
          : c.aditivosConsultados === false
            ? '<span class="xs muted">Os termos aditivos deste contrato não foram consultados.</span>'
            : ''
    }
    <span class="row">
      ${safeUrl(c.url) ? `<a class="xs" href="${esc(safeUrl(c.url))}" target="_blank" rel="noopener noreferrer">Ver no PNCP<span class="sr-only"> (abre em nova aba)</span></a>` : ''}
      ${c.id ? `<button type="button" class="btn ghost sm" data-contract-save="${esc(c.id)}" aria-pressed="${Boolean(saved)}" aria-label="Guardar contrato para ler depois: ${esc(c.object.slice(0, 60))}">${saved ? 'Guardado' : 'Guardar'}</button>` : ''}
    </span>
  </li>`;
}

function contractsHtml(b, data) {
  if (!data.total) return `<p class="sm muted">Nenhum contrato publicado no PNCP nos últimos ${data.days} dias por esta prefeitura. Fonte: PNCP, consultado em ${esc(queriedAt(data.consultedAt))}.</p>`;
  return `
    <dl class="painel-figures">
      <div><dt>Contratos publicados (${data.days} dias)</dt><dd><b>${data.total.toLocaleString('pt-BR')}</b>${data.partial ? `<span class="xs muted">somados só os ${data.sampled.toLocaleString('pt-BR')} mais recentes${data.sampleFrom ? `, de ${esc(fmtDay(data.sampleFrom))} a ${esc(fmtDay(data.sampleTo))}` : ''}</span>` : ''}</dd></div>
      <div><dt>Soma dos valores informados</dt><dd><b>${money(data.sum)}</b><span class="xs muted">${data.partial ? `Soma parcial, não é o total dos ${data.total.toLocaleString('pt-BR')}; ` : ''}empenhos, contratos e aditivos entram juntos, então não é despesa nova${data.withoutValue ? `; ${data.withoutValue} sem valor informado ficam fora da soma` : ''}</span></dd></div>
    </dl>
    ${
      data.byKind.length > 1
        ? `<p class="xs muted">Por tipo de instrumento: ${data.byKind.map((k) => `${esc(k.kind)} (${k.count.toLocaleString('pt-BR')}, ${esc(money(k.sum))})`).join('; ')}.</p>`
        : ''
    }
    <h3 class="sm u-fw-700">Maiores contratos</h3>
    <ul class="stack u-gap-8">${data.biggest.map(contractItem).join('')}</ul>
    <h3 class="sm u-fw-700">Mais recentes</h3>
    <ul class="stack u-gap-8">${data.items.map(contractItem).join('')}</ul>
    <p class="xs muted">Fonte: <a href="https://pncp.gov.br/app/contratos" target="_blank" rel="noopener noreferrer">Portal Nacional de Contratações Públicas (PNCP)<span class="sr-only"> (abre em nova aba)</span></a>, consultado em ${esc(queriedAt(data.consultedAt))}.
    Só o que a prefeitura publicou lá; a Câmara Municipal e outras entidades da cidade têm CNPJ próprio.</p>`;
}

const moneyOrNa = (v) => (v == null ? 'não informado pela fonte' : compact.format(v));

// Dotação x execução do órgão no ano (SIOP). Descreve, não qualifica: a fração do ano decorrida dá a escala.
const fmtJn = { brl: (v) => compact.format(v), brl2: (v) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }), pct: (v) => pctTexto(v), num: (v, c = 0) => v.toLocaleString('pt-BR', { maximumFractionDigits: c, minimumFractionDigits: 0 }) };

/** Indicadores do CNJ dos tribunais superiores (STJ, TST, TSE, STM); outros órgãos não aparecem no Justiça em Números. */
function justicaHtml(b, jn) {
  const sigla = SIGLA_FEDERAL[b.orcamento];
  const t = sigla && jn ? tribunalPorSigla(jn, sigla) : null;
  const linhas = indicadores(t);
  if (!linhas.length) return '';
  return `
    <hr>
    <p class="sm u-fw-600">Justiça em Números: ${esc(t.sigla)}</p>
    <dl class="painel-figures">
      ${linhas.map((l) => `<div><dt>${esc(l.rotulo)}</dt><dd><b>${esc(fmtJn[l.tipo](l.valor, l.casas))}</b></dd></div>`).join('')}
    </dl>
    <p class="xs muted">Dados do CNJ, ${esc(rotuloBase(jn, t))}, declarados pelo tribunal. A despesa total do CNJ e o pago do orçamento federal acima usam recortes e períodos diferentes: não são o mesmo número.
    Fonte: <a href="${esc(safeUrl(jn.fonte?.url) || '')}" target="_blank" rel="noopener noreferrer">${esc(jn.fonte?.nome || 'CNJ')}<span class="sr-only"> (abre em nova aba)</span></a>.</p>`;
}

function orcamentoHtml(b, dados, jn) {
  const o = orcamentoDe(dados, b.orcamento);
  if (!o) return '<p class="sm muted">Este órgão não está no resumo do orçamento federal.</p>';
  const v = o.valores;
  const r = resumoOrcamento(o, dados);
  const share = (f) => (f == null ? '' : `${pctTexto(f)} do autorizado`);
  const rows = [
    ['Autorizado no ano', moneyOrNa(v.dotacaoAtualizada), v.dotacaoInicial == null ? '' : `${moneyOrNa(v.dotacaoInicial)} na lei aprovada`],
    ['Empenhado', moneyOrNa(v.empenhado), share(r.empenhadoSobreAutorizado)],
    ['Liquidado', moneyOrNa(v.liquidado), share(r.liquidadoSobreAutorizado)],
    ['Pago', moneyOrNa(v.pago), share(r.pagoSobreAutorizado)],
  ];
  const unidade = o.uo ? `Unidade orçamentária ${esc(o.uo.nome)} (${esc(o.uo.codigo)}), do órgão ${esc(o.totalOrgao?.nome || o.nome)} (${esc(o.orgao)}).` : `Órgão ${esc(o.nome)} (${esc(o.orgao)}) no orçamento federal.`;
  const total = o.totalOrgao
    ? `<p class="xs muted">${esc(o.totalOrgao.nome)} inteira, com ${o.totalOrgao.unidades} unidades: ${moneyOrNa(o.totalOrgao.valores.dotacaoAtualizada)} autorizados e ${moneyOrNa(o.totalOrgao.valores.pago)} pagos. Esse total não entra nos números acima.</p>`
    : '';
  const outras = o.unidades?.length > 1 && o.unidades.length <= 5
    ? `<p class="xs muted">Unidades do órgão: ${o.unidades.map((u) => `${esc(u.nome)} (${moneyOrNa(u.valores.pago)} pagos de ${moneyOrNa(u.valores.dotacaoAtualizada)})`).join('; ')}.</p>`
    : '';
  const ritmo = r.pagoSobreAutorizado == null
    ? ''
    : `<div class="bar" aria-hidden="true"><i data-w="${Math.min(100, Math.round(r.pagoSobreAutorizado * 100))}"></i></div>
       <p class="xs">Pagou <b>${pctTexto(r.pagoSobreAutorizado)}</b> do autorizado${r.fracaoDoAno == null ? '' : r.fracaoDoAno >= 1 ? ' no exercício' : `; na data da base tinham passado ${pctTexto(r.fracaoDoAno)} do ano`}.</p>`;
  return `
  <div class="stack u-gap-8">
    <p class="xs muted">${unidade}</p>
    <dl class="painel-figures">
      ${rows.map(([k, val, note]) => `<div><dt>${k}</dt><dd><b>${val}</b>${note ? `<span class="xs muted">${note}</span>` : ''}</dd></div>`).join('')}
    </dl>
    ${ritmo}
    <p class="xs muted">Autorizado: dotação atualizada, a lei aprovada mais os créditos do ano. Empenhado: compromisso assumido. Liquidado: serviço ou bem entregue. Pago: dinheiro que saiu.</p>
    ${o.nota ? `<p class="xs muted">${esc(o.nota)}</p>` : ''}
    ${total}
    ${outras}
    <p class="xs muted">Fonte: <a href="${esc(safeUrl(dados.fonte?.url) || '')}" target="_blank" rel="noopener noreferrer">${esc(dados.fonte?.nome || 'SIOP')}<span class="sr-only"> (abre em nova aba)</span></a>.
    Valores: ${esc(r.competencia)}; resumo gerado em ${esc(dataBr(dados.geradoEm))}.</p>
    <p class="xs muted">${esc(dados.fonte?.cobertura || '')} ${(dados.fonte?.limitacoes || []).map(esc).join(' ')}</p>
    ${justicaHtml(b, jn)}
  </div>`;
}

function flowHtml(title, hint, rows) {
  if (!rows?.length) return '';
  return `<div class="stack u-gap-6">
    <h3 class="sm u-fw-700">${title}</h3>
    <p class="xs muted">${hint}</p>
    <dl class="painel-figures">${rows.map((r) => `<div><dt>${esc(r.label)}</dt><dd><b>${money(r.valor)}</b></dd></div>`).join('')}</dl>
  </div>`;
}

function debtHtml(debt, debtFailed) {
  if (debtFailed) return '<p class="xs muted">Não foi possível consultar a dívida agora. O balanço acima continua valendo.</p>';
  if (!debt) return '<p class="xs muted">O relatório de dívida deste ente não estava no Tesouro nos últimos quadrimestres.</p>';
  const pct = (v) => (v == null ? 'não informado' : `${Number(v).toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`);
  const serie = (debt.serie || [])
    .map((p) => `<div><dt>${esc(p.rotulo)}</dt><dd><b>${money(p.consolidada)}</b><span class="xs muted">líquida ${money(p.liquida)}</span></dd></div>`)
    .join('');
  return `<div class="stack u-gap-6">
    <h3 class="sm u-fw-700">Dívida do ente</h3>
    <p class="xs muted">Estoque da dívida, não o gasto do ano. O relatório é o do Executivo, no ${esc(debt.periodLabel)}. Fonte: Siconfi, RGF Anexo 02${debt.consultedAt ? `. Consultado em ${esc(queriedAt(debt.consultedAt))}` : ''}.</p>
    <dl class="painel-figures">${serie}</dl>
    ${flowHtml('De onde vem a dívida', 'Composição do estoque no quadrimestre. A soma destas linhas não precisa fechar a dívida consolidada: o relatório traz outras parcelas.', debt.composicao)}
    <dl class="painel-figures">
      <div><dt>Dívida líquida em relação à receita de 12 meses</dt><dd><b>${pct(debt.pctRcl)}</b></dd></div>
      ${debt.limite != null ? `<div><dt>Limite da resolução do Senado</dt><dd><b>${money(debt.limite)}</b></dd></div>` : ''}
    </dl>
    <p class="xs muted">Dívida líquida desconta caixa e haveres. Se ela cai e a dívida consolidada sobe, o caixa cresceu mais que a dívida. Valor negativo quer dizer caixa e haveres maiores que a dívida consolidada. O limite, quando o relatório o traz, está em reais.</p>
  </div>`;
}

function accountsHtml(b, data, debt) {
  if (!data) return '<p class="sm muted">Este órgão ainda não entregou o relatório ao Tesouro nos últimos períodos.</p>';
  const rows = b.budget
    ? [
        ['Receita arrecadada até o período', money(data.revenue), data.revenueForecast ? `de ${money(data.revenueForecast)} previstos` : ''],
        ['Despesa empenhada (contratada)', money(data.committed), data.budget ? `de ${money(data.budget)} autorizados` : ''],
        ['Despesa liquidada (serviço entregue)', money(data.liquidated), ''],
        ['Despesa paga', money(data.paid), ''],
      ]
    : [
        ['Gasto com pessoal', money(data.gross), 'ativos, aposentados e pensionistas'],
        ...(data.rclPct != null ? [['Peso na receita corrente líquida', pct(data.rclPct), 'a Lei de Responsabilidade Fiscal limita esse percentual']] : []),
      ];
  return `
    <dl class="painel-figures">
      ${rows.map(([k, v, note]) => `<div><dt>${k}</dt><dd><b>${v}</b>${note ? `<span class="xs muted">${note}</span>` : ''}</dd></div>`).join('')}
    </dl>
    ${b.budget ? flowHtml('De onde veio a receita', 'Receita arrecadada até o bimestre, pela origem declarada no balanço. Transferência recebida não é receita própria. Linha marcada “Das quais” já está dentro da linha de cima e não se soma de novo. O total do balanço continua sendo a cifra de controle: pode haver linhas menores fora desta lista.', data.origem) : ''}
    ${b.budget ? flowHtml('Para onde foi o dinheiro pago', 'Despesa paga até o bimestre, pelo tipo de gasto. Juros e amortização são o serviço da dívida no ano, não o estoque. Linha marcada “Das quais” já está dentro da linha de cima.', data.destino) : ''}
    ${b.budget ? debtHtml(debt, data.debtFailed) : ''}
    <p class="xs muted">${esc(data.institution)} · ${esc(data.periodLabel)}. Fonte: <a href="${SICONFI_URL}" target="_blank" rel="noopener noreferrer">Siconfi, Tesouro Nacional<span class="sr-only"> (abre em nova aba)</span></a>. Consultado em ${esc(queriedAt(data.consultedAt))}.</p>`;
}

export async function render(root) {
  // Default: poder da seção atual (não "Todos") — evita parede de 9 cargos no primeiro viewport.
  const initialPower =
    SECTIONS.find((s) => s.key === view.section)?.group || SECTION_GROUPS[0]?.key || 'all';

  root.innerHTML = `
    <div class="top directory-intro"><h1>Painel público</h1><a class="poderes-back row sm" href="#/posse">Posses de 2027: quem entra e quem sai<span class="mi" aria-hidden="true">arrow_forward</span></a></div>
    <div class="section-picker">
      <div class="painel-power-filters row u-gap-6" id="painel-power" data-edge-fade role="group" aria-label="Filtrar por poder">
        <button type="button" class="chip${initialPower === 'all' ? ' green' : ''}" data-power="all" aria-pressed="${initialPower === 'all'}">Todos</button>
        ${SECTION_GROUPS.map((g) => `<button type="button" class="chip${g.key === initialPower ? ' green' : ''}" data-power="${g.key}" aria-pressed="${g.key === initialPower}">${esc(g.label)}</button>`).join('')}
      </div>
      <div class="tabs painel-tabs" id="painel-tabs" aria-label="Cargos e órgãos">
        ${TAB_SECTIONS.map((s) => `<button class="${s.key === tabOf(view.section) ? 'on' : ''}" data-section="${s.key}" data-group="${s.group}" title="${esc(s.hint || s.label)}">${esc(s.label)}</button>`).join('')}
      </div>
      <div class="section-select" hidden>
        <label class="label" for="painel-section">Cargo ou órgão</label>
        <select class="input" id="painel-section" aria-controls="painel-panel">
          ${SECTION_GROUPS.map((g) => {
            const items = TAB_SECTIONS.filter((s) => s.group === g.key);
            return `<optgroup label="${esc(g.label)}">${items.map((s) => `<option value="${s.key}">${esc(s.label)}</option>`).join('')}</optgroup>`;
          }).join('')}
        </select>
      </div>
    </div>

    ${savedViewsHtml()}

    <section id="painel-panel" class="stack u-gap-14"></section>

    <section class="creditos" id="creditos">
      <button class="btn ghost sm" id="creditos-btn" aria-expanded="false" aria-controls="creditos-body">Créditos das imagens</button>
      <div class="stack u-gap-8" id="creditos-body" hidden></div>
    </section>
  `;
  $('#creditos-btn', root).addEventListener('click', async (e) => {
    const box = $('#creditos-body', root);
    const open = e.currentTarget.getAttribute('aria-expanded') === 'true';
    e.currentTarget.setAttribute('aria-expanded', String(!open));
    box.hidden = open;
    if (open || box.dataset.loaded) return;
    box.dataset.loaded = '1';
    const keys = ['stf', 'stj', 'tst', 'tse', 'stm', 'cnj'];
    const courts = {};
    await Promise.all(
      keys.map(async (key) => {
        courts[key] = await loadCourt(key).catch(() => null);
      })
    );
    box.innerHTML = creditsHtml(courts);
  });

  // As abas são montadas uma vez: trocar de aba só refaz o painel, e o foco fica na aba (setas continuam funcionando).
  const tabs = $('#painel-tabs', root);
  const picker = $('#painel-section', root);
  const panel = $('#painel-panel', root);
  const powerBar = $('#painel-power', root);
  let powerFilter = initialPower;
  picker.value = tabOf(view.section);
  tablist(tabs, () => panel);

  // A faixa de abas continua mensurável quando oculta. Filtros por poder ficam sempre
  // visíveis: no modo compacto o <select> herda o mesmo filtro via options ocultas.
  // Com uma aba só no poder escolhido (Judiciário, Contas), a barra não escolhe nada: some, e o painel vira região.
  const adapt = () => {
    const single = tabs.querySelectorAll('button[data-section]:not([hidden])').length < 2;
    tabs.hidden = single;
    const compact = !single && tabs.scrollWidth > tabs.clientWidth + 1;
    const transferFocus = compact ? tabs.contains(document.activeElement) : document.activeElement === picker;
    tabs.classList.toggle('compact', compact);
    picker.parentElement.hidden = !compact;
    const selected = tabs.querySelector('[aria-selected="true"]:not([hidden])') || tabs.querySelector('[aria-selected="true"]');
    if (compact || single) {
      panel.setAttribute('role', 'region');
      panel.removeAttribute('aria-labelledby');
      const label = picker.selectedOptions[0]?.text || selected?.textContent || 'Painel';
      panel.setAttribute('aria-label', label);
    } else {
      panel.setAttribute('role', 'tabpanel');
      panel.removeAttribute('aria-label');
      if (selected) panel.setAttribute('aria-labelledby', selected.id);
    }
    if (transferFocus && !single) (compact ? picker : selected)?.focus({ preventScroll: true });
  };

  const applyPowerFilter = () => {
    tabs.querySelectorAll('button[data-section]').forEach((b) => {
      b.hidden = !(powerFilter === 'all' || b.dataset.group === powerFilter);
    });
    picker.querySelectorAll('option').forEach((o) => {
      const section = TAB_SECTIONS.find((s) => s.key === o.value);
      o.hidden = !(powerFilter === 'all' || section?.group === powerFilter);
      o.disabled = o.hidden;
    });
    picker.querySelectorAll('optgroup').forEach((g) => {
      g.hidden = ![...g.querySelectorAll('option')].some((o) => !o.hidden);
    });
    const visibleTabs = [...tabs.querySelectorAll('button[data-section]:not([hidden])')];
    if (!visibleTabs.some((b) => b.dataset.section === tabOf(view.section)) && visibleTabs[0]) {
      visibleTabs[0].click();
    } else if (picker.options.length && picker.selectedOptions[0]?.hidden) {
      const next = [...picker.options].find((o) => !o.hidden);
      if (next) {
        picker.value = next.value;
        tabs.querySelector(`[data-section="${next.value}"]`)?.click();
      }
    }
    adapt();
  };

  powerBar.querySelectorAll('button[data-power]').forEach((btn) => {
    btn.addEventListener('click', () => {
      powerFilter = btn.dataset.power;
      powerBar.querySelectorAll('button[data-power]').forEach((b) => {
        const on = b === btn;
        b.classList.toggle('green', on);
        b.setAttribute('aria-pressed', String(on));
      });
      applyPowerFilter();
    });
  });

  picker.onchange = () => tabs.querySelector(`[data-section="${picker.value}"]`)?.click();
  const observer = new ResizeObserver(adapt);
  observer.observe(tabs);
  tabs.querySelectorAll('button[data-section]').forEach((b) => {
    observer.observe(b);
    b.addEventListener('click', () => {
      picker.value = b.dataset.section;
      adapt();
      if (b.dataset.section === tabOf(view.section)) return;
      view.section = b.dataset.section === JUDICIARIO_TAB ? lastCourt : b.dataset.section;
      view.q = '';
      view.city = '';
      view.shown = PAGE;
      const next = SECTIONS.find((s) => s.key === view.section);
      if (!next.filter && next.key !== 'orgaos') view.uf = '';
      renderPanel(panel);
    });
  });
  applyPowerFilter();
  bindSavedViews(root, 'painel', {
    read: () => ({ section: view.section, uf: view.uf, city: view.city, q: view.q }),
    apply: (f) => {
      const target = SECTIONS.find((x) => x.key === f.section);
      if (!target) return;
      if (tabOf(target.key) !== tabOf(view.section)) {
        // o poder do cargo precisa estar na barra para a aba aparecer marcada
        root.querySelector(`#painel-power [data-power="${target.group}"]`)?.click();
        tabs.querySelector(`[data-section="${tabOf(target.key)}"]`)?.click();
      }
      view.section = target.key;
      if (target.filter === 'uf' || target.key === 'orgaos' || target.requiresUf) view.uf = f.uf || '';
      view.city = target.key === 'vereadores' ? f.city || '' : '';
      view.q = target.key === 'orgaos' ? '' : f.q || '';
      view.shown = PAGE;
      renderPanel(panel);
    },
  });
  await renderPanel(panel);
  return () => observer.disconnect();
}

async function paintElected(panel, section, token) {
  const role = { presidencia: 'presidente', governadores: 'governador', assembleias: 'dep-estadual' }[section.key];
  const boxId = 'painel-eleitos';
  panel.querySelector(`#${boxId}`)?.remove();
  if (!role || !beforeInauguration(role)) return;
  if (section.key === 'assembleias' && !view.uf) return;
  let people = [];
  try {
    if (section.key === 'assembleias') {
      people = (await electedStateDeputies(view.uf)).map((d) => ({
        ...d,
        uf: d.state || view.uf,
        roleKey: 'dep-estadual',
      }));
    } else {
      const elected = await loadElectedExecutive();
      const rows = section.key === 'presidencia' ? elected?.presidente || [] : elected?.governadores || [];
      people = rows
        .filter((p) => !view.uf || p.state === view.uf)
        .map((p) => ({ ...p, uf: p.state }));
    }
  } catch {
    return;
  }
  if (token !== panelToken || !panel.isConnected || !people.length) return;
  const note = transitionNote(role);
  const box = document.createElement('details');
  box.id = boxId;
  box.className = 'card soft stack u-gap-8 u-mt-14';
  box.innerHTML = `<summary class="sm painel-eleitos-summary"><span><b>Eleitos de 2026</b> · ${people.length} ${people.length === 1 ? 'pessoa' : 'pessoas'} · ainda não ${people.length === 1 ? 'tomou' : 'tomaram'} posse</span></summary>
    <p class="xs muted">${esc(note)} A lista acima é de quem exerce o cargo. Abrir a ficha do eleito não troca o ocupante atual.</p>
    <ul class="stack u-gap-8 u-list-none u-p-0">${people
      .slice(0, 40)
      .map(
        (p) => `<li class="row between"><span><b>${esc(p.name)}</b> <span class="xs muted">${esc(p.party || '')}${p.uf ? ` · ${esc(p.uf)}` : ''}</span></span>
        <button type="button" class="btn ghost sm" data-elected="${esc(p.id)}">Ver ficha<span class="sr-only"> de ${esc(p.name)}</span></button></li>`
      )
      .join('')}</ul>
    ${people.length > 40 ? `<p class="xs muted">Mostrando 40 de ${people.length}. Use a busca da lista em exercício ou a busca geral para achar outro nome.</p>` : ''}`;
  panel.appendChild(box);
  const byId = new Map(people.map((p) => [p.id, p]));
  box.querySelectorAll('[data-elected]').forEach((btn) => {
    btn.onclick = () => {
      const person = byId.get(btn.dataset.elected);
      if (person) openPoliticianDetails(person);
    };
  });
}

let panelToken = 0;

async function renderPanel(panel) {
  const token = ++panelToken;
  const section = SECTIONS.find((s) => s.key === view.section) || SECTIONS[0];
  if (COURT_KEYS.includes(section.key)) lastCourt = section.key;
  if ((section.requiresUf || section.key === 'orgaos') && !view.uf) view.uf = homeUf();
  const example = {
    presidencia: 'Nome do titular ou vice',
    stf: 'Nome do ministro',
    stj: 'Nome do ministro',
    tst: 'Nome do ministro',
    tse: 'Nome do ministro',
    stm: 'Nome do ministro',
    governadores: 'Nome, vice, partido ou UF',
    prefeitos: 'Nome, vice, partido ou cidade',
    vereadores: 'Nome, partido ou cidade',
  }[section.key] || 'Nome, partido ou UF';

  panel.innerHTML = `
      <div class="painel-filters">
        ${
          COURT_KEYS.includes(section.key)
            ? `<div class="painel-field">
          <label class="label" for="painel-court">Órgão do Judiciário</label>
          <select class="input" id="painel-court">${COURT_SECTIONS.map((c) => `<option value="${c.key}"${c.key === section.key ? ' selected' : ''}>${esc(c.label)} · ${esc(c.house)}</option>`).join('')}</select>
        </div>`
            : ''
        }
        ${
          section.key === 'orgaos'
            ? ''
            : `<div class="painel-field painel-search">
          <label class="label" for="painel-q">Buscar em ${esc(section.label)}</label>
          <input class="input" type="search" id="painel-q" value="${esc(view.q)}" placeholder="${example}" autocomplete="off" enterkeyhint="search">
        </div>`
        }
        ${
          section.filter === 'uf' || section.key === 'orgaos'
            ? `<div class="painel-field">
          <label class="label" for="painel-uf">${section.key === 'orgaos' ? 'Estado e cidades' : 'Estado'}</label>
          <select class="input" id="painel-uf">${ufOptions(section, view.uf)}</select>
        </div>`
            : ''
        }
        ${
          section.key === 'vereadores'
            ? `<div class="painel-field" id="painel-city-field" hidden>
          <label class="label" for="painel-city">Cidade</label>
          <select class="input" id="painel-city"></select>
        </div>`
            : ''
        }
      </div>
      <div class="row between">
        <p class="sm u-fw-600" id="painel-count" role="status" aria-live="polite"></p>
        <span class="xs muted" id="painel-hint">${esc(section.hint)}</span>
      </div>
      <div id="painel-results">${skeleton('Carregando dados…', section.key === 'presidencia' ? 1 : 3)}</div>
  `;

  $('#painel-court', panel)?.addEventListener('change', (e) => {
    view.section = e.target.value;
    view.q = '';
    view.shown = PAGE;
    renderPanel(panel).then(() => $('#painel-court', panel)?.focus());
  });

  const results = $('#painel-results', panel);
  const count = $('#painel-count', panel);
  const ufSel = $('#painel-uf', panel);
  const search = $('#painel-q', panel);
  const citySel = $('#painel-city', panel);

  if (section.key === 'orgaos') return renderBodies(results, count, ufSel);

  // Os controles já valem enquanto a lista carrega: trocar o estado nesse intervalo não pode ser ignorado.
  let loaded = false;
  let timer;
  if (search)
    search.addEventListener('input', () => {
      clearTimeout(timer);
      view.q = search.value;
      view.shown = PAGE;
      timer = setTimeout(() => {
        if (loaded && search.isConnected) paint();
      }, 200);
    });
  if (ufSel)
    ufSel.onchange = () => {
      view.uf = ufSel.value;
      view.city = '';
      view.shown = PAGE;
      if (section.requiresUf) {
        renderPanel(panel);
        $('#painel-uf', panel)?.focus();
      } else if (loaded) paint();
    };

  // Sem UF inventada: seções estaduais pedem escolha explícita (ou domicílio no Perfil).
  if (section.requiresUf && !view.uf) {
    count.textContent = '';
    results.innerHTML = `<div class="card empty directory-empty" role="status">
      <p class="muted">Escolha o estado para ver ${esc(section.label.toLowerCase())}.</p>
      <p class="sm muted">Ou defina o domicílio eleitoral em <a href="#/perfil">Perfil</a>.</p>
    </div>`;
    return;
  }

  let list = [];
  const paint = () => {
    const filtered = list.filter((p) => (!view.uf || p.uf === view.uf) && (!view.city || p.city === view.city) && matches(p, view.q));
    const visible = filtered.slice(0, view.shown);
    count.textContent = filtered.length
      ? `${filtered.length} ${filtered.length === 1 ? 'resultado' : 'resultados'}${filtered.length > visible.length ? `, mostrando ${visible.length}` : ''}`
      : `Nenhum resultado em ${section.label}${view.q ? ` para “${view.q}”` : ''}.`;
    results.innerHTML = `
      ${visible.length ? `<ul class="painel-grid mandate-list" aria-label="${esc(section.label)}">${visible.map(card).join('')}</ul>` : `<div class="empty directory-empty"><p>Tente outro nome ou mude o cargo.</p>${view.q ? `<p class="row"><a class="btn primary" href="#/busca?q=${encodeURIComponent(view.q.trim())}">Buscar em todos os cargos</a> <button class="btn outlined" id="clear-search">Limpar busca</button></p>` : ''}</div>`}
      ${filtered.length > visible.length ? `<button class="btn outlined painel-more" id="painel-more">Mostrar mais ${Math.min(PAGE, filtered.length - visible.length)}</button>` : ''}
      ${stfNote ? `<p class="sm muted">${esc(stfNote)}</p>` : ''}`;
    $('#clear-search', results)?.addEventListener('click', () => {
      search.value = view.q = '';
      paint();
      search.focus();
    });
    results.querySelectorAll('[data-open]').forEach((b) => {
      b.onclick = () => {
        const p = list.find((x) => x.id === b.dataset.open);
        if (p) openPoliticianDetails(p);
      };
    });
    const more = $('#painel-more', results);
    if (more)
      more.onclick = () => {
        const first = view.shown;
        view.shown += PAGE;
        paint();
        // o foco vai para o primeiro item novo, e não volta ao topo da lista
        results.querySelectorAll('.painel-open')[first]?.focus();
      };
  };

  let stfNote = '';
  let source;
  try {
    list = await loadSection(section.key, view.uf);
    if (['stf', 'stj', 'tst', 'tse', 'stm', 'cnj'].includes(section.key)) {
      const court = await loadCourt(section.key);
      stfNote = court.vaga || '';
      source = `${court.fonte} · ${fmtDay(court.consultadoEm) || 'Data não informada'}`;
    } else if (['governadores', 'prefeitos'].includes(section.key)) {
      const { consultadoEm, fonteOcupantes } = await loadExecutive();
      source = `${fonteOcupantes} · ${fmtDay(consultadoEm) || 'Data não informada'}. A ocupação pode mudar após a conferência.`;
      if (section.key === 'prefeitos') {
        const { ocupantesConsultadosEm: d } = await loadCidades();
        source += ` Fora das capitais, ocupantes conferidos em notícias de ${fmtDay(d) || 'data não informada'}.`;
      }
    } else {
      source = {
        presidencia: `TSE · Eleição de ${beforeInauguration('presidente') ? 2022 : 2026}`,
        assembleias: `TSE · Eleitos em ${beforeInauguration('dep-estadual') ? 2022 : 2026}`,
        vereadores: 'TSE · Eleitos em 2024',
        camara: 'Dados abertos da Câmara dos Deputados',
        senado: 'Dados abertos do Senado Federal',
      }[section.key];
      const day = ['camara', 'senado'].includes(section.key) && fmtDay(await congressListDate(section.key));
      if (day) source += ` · lista de ${day}`;
    }
  } catch {
    count.textContent = '';
    results.innerHTML = `<div class="card empty" role="status"><span class="mi" aria-hidden="true">cloud_off</span>
      <p class="muted">Não foi possível carregar agora. Verifique a conexão e tente de novo.</p>
      <button class="btn outlined" id="painel-retry">Tentar de novo</button></div>`;
    $('#painel-retry', results).onclick = () => renderPanel(panel);
    announce(panel, 'Não foi possível carregar a lista agora.');
    return;
  }
  if (!panel.isConnected || token !== panelToken) return;
  // Entre a posse e a próxima atualização, a lista do Congresso ainda traz quem deixou o cargo.
  const outdated = ['camara', 'senado'].includes(section.key) && list.some((p) => mandateEnded(p));
  const hint = outdated ? `Lista anterior à posse de ${fmtDay(inaugurationDay('dep-federal'))}, em atualização` : section.hint;
  $('#painel-hint', panel).textContent = section.key === 'presidencia' ? source : `${hint} · ${source}`;
  if (citySel) {
    const cities = [...new Set(list.filter((p) => !view.uf || p.uf === view.uf).map((p) => p.city))].sort((x, y) => x.localeCompare(y, 'pt-BR'));
    if (!cities.includes(view.city)) view.city = '';
    citySel.innerHTML = `<option value="">Todas as cidades (${cities.length})</option>${cities
      .map((c) => `<option value="${esc(c)}" ${c === view.city ? 'selected' : ''}>${esc(c)}</option>`)
      .join('')}`;
    $('#painel-city-field', panel).hidden = cities.length < 2;
    citySel.onchange = () => {
      view.city = citySel.value;
      view.shown = PAGE;
      paint();
    };
  }
  loaded = true;
  paint();
  await paintElected(panel, section, token);
  announce(panel, `${list.length} ${list.length === 1 ? 'pessoa carregada' : 'pessoas carregadas'} em ${section.label}.`);
}

async function renderBodies(results, count, ufSel) {
  if (ufSel)
    ufSel.onchange = () => {
      view.uf = ufSel.value;
      renderBodies(results, count, ufSel);
      ufSel.focus();
    };
  if (!view.uf) {
    count.textContent = '';
    results.innerHTML = `<div class="card empty directory-empty" role="status">
      <p class="muted">Escolha o estado para ver órgãos e contas regionais. Órgãos federais aparecem junto com o estado selecionado.</p>
      <p class="sm muted">Ou defina o domicílio em <a href="#/perfil">Perfil</a>.</p>
    </div>`;
    return;
  }
  let entes, cidades, cnpjs;
  try {
    [entes, { cidades }, cnpjs] = await Promise.all([loadEntes(), loadCidades(), loadCnpjs()]);
  } catch {
    count.textContent = '';
    results.innerHTML = '<div class="card empty" role="status"><p class="muted">Não foi possível carregar a lista de órgãos ou cidades agora.</p><button class="btn outlined sm" data-retry>Tentar de novo</button></div>';
    results.querySelector('[data-retry]').onclick = () => renderBodies(results, count, ufSel);
    return;
  }
  const bodies = [...federalBodies(), ...stateBodies(view.uf, entes, cidades, cnpjs)];
  const uf = FEDERATION_UNITS.find((u) => u.uf === view.uf);
  const hasCities = cidades.some((c) => c.uf === view.uf && c.kind === 'polo');
  count.textContent = `${bodies.length} órgãos: federais, de ${uf?.name || view.uf}${hasCities ? ', da capital e das duas maiores cidades do estado' : ''}`;
  results.innerHTML = `
    <p class="row"><a class="btn outlined sm" href="#/poderes"><span class="mi u-fs-18" aria-hidden="true">balance</span>Ver gastos por Poder</a>
    <a class="btn outlined sm" href="#/contratos">Contratos da prefeitura</a> <a class="btn outlined sm" href="#/busca">Busca geral</a>
    <button type="button" class="btn ghost sm" id="contas-glossary"><span class="mi u-fs-18" aria-hidden="true">menu_book</span>Glossário</button></p>
    <ul class="painel-grid painel-bodies" aria-label="Órgãos e contas">${bodies.map(bodyCard).join('')}</ul>
    <p class="xs muted">As contas vêm dos relatórios que a União, os estados e os municípios entregam ao Tesouro Nacional por exigência da
    Lei de Responsabilidade Fiscal (RREO e RGF). O orçamento dos órgãos federais vem do SIOP, da Secretaria de Orçamento Federal.
    Valores acumulados no período indicado em cada órgão.</p>`;

  $('#contas-glossary', results).onclick = () => openGlossaryModal({ accounts: true });
  results.querySelectorAll('[data-contracts]').forEach((btn) => {
    btn.onclick = async () => {
      const b = bodies[Number(btn.dataset.contracts)];
      const box = $(`#ct-${btn.dataset.contracts}`, results);
      const open = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!open));
      box.hidden = open;
      if (open || box.dataset.loaded) return;
      const load = async () => {
        box.innerHTML = skeleton('Consultando o PNCP…', 1);
        try {
          box.innerHTML = contractsHtml(b, await recentContracts(b.cnpj)) + '<button class="btn outlined sm" data-refresh>Atualizar contratos</button>';
          box.dataset.loaded = '1';
          box.querySelector('[data-refresh]').onclick = () => {
            clearAccountsCache();
            load();
          };
        } catch {
          box.innerHTML = `<p class="sm muted" role="status">Falha ao consultar o PNCP.</p><button class="btn outlined sm" data-retry>Tentar de novo</button>`;
          box.querySelector('[data-retry]').onclick = load;
        }
      };
      await load();
    };
  });

  results.onclick = (event) => { // propriedade, não addEventListener: renderBodies roda de novo sobre o mesmo nó
    const btn = event.target.closest('[data-contract-save]');
    const c = btn && shownContracts.get(btn.dataset.contractSave);
    if (!c) return;
    try {
      const nowSaved = store.toggleSaved(contractRecord(c));
      btn.setAttribute('aria-pressed', String(nowSaved));
      btn.textContent = nowSaved ? 'Guardado' : 'Guardar';
    } catch {
      // O aviso global de armazenamento já explica a falha.
    }
  };

  results.querySelectorAll('[data-orcamento]').forEach((btn) => {
    btn.onclick = async () => {
      const b = bodies[Number(btn.dataset.orcamento)];
      const box = $(`#orc-${btn.dataset.orcamento}`, results);
      const open = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!open));
      box.hidden = open;
      if (open || box.dataset.loaded) return;
      const load = async (retrying) => {
        box.innerHTML = skeleton('Carregando o orçamento…', 1);
        try {
          box.innerHTML = orcamentoHtml(b, await loadOrcamentoUniao(), SIGLA_FEDERAL[b.orcamento] ? await loadJusticaNumeros().catch(() => null) : null);
          box.dataset.loaded = '1';
          if (retrying) {
            box.tabIndex = -1;
            box.focus();
          }
        } catch {
          box.innerHTML = `<p class="sm muted" role="status">Não foi possível carregar o resumo do orçamento.</p>
            <button class="btn outlined sm" data-retry>Tentar de novo<span class="sr-only"> (orçamento de ${esc(b.name)})</span></button>`;
          box.querySelector('[data-retry]').onclick = () => load(true);
          if (retrying) box.querySelector('[data-retry]').focus();
        }
      };
      load(false);
    };
  });

  results.querySelectorAll('[data-accounts]').forEach((btn) => {
    btn.onclick = async () => {
      const b = bodies[Number(btn.dataset.accounts)];
      const box = $(`#acc-${btn.dataset.accounts}`, results);
      const open = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!open));
      box.hidden = open;
      if (open || box.dataset.loaded) return;
      const load = async (retrying) => {
        box.innerHTML = skeleton('Consultando o Tesouro Nacional…', 1);
        try {
          const data = b.budget
            ? await budgetSummary(b.ente)
            : await personnelSpending(b.ente, b.poder, b.match, { complete: !!b.heavy });
          let debt = null;
          if (b.budget && data) {
            try {
              debt = await debtSummary(b.ente);
            } catch {
              data.debtFailed = true;
            }
          }
          box.innerHTML = accountsHtml(b, data, debt) + '<button class="btn outlined sm" data-refresh>Atualizar contas</button>';
          box.dataset.loaded = '1';
          box.querySelector('[data-refresh]').onclick = () => {
            clearAccountsCache();
            load(true);
          };
        } catch {
          box.innerHTML = `<p class="sm muted" role="status">Falha ao consultar o Tesouro Nacional.</p>
            <button class="btn outlined sm" data-retry>Tentar de novo<span class="sr-only"> (${esc(b.name)})</span></button>`;
          box.querySelector('[data-retry]').onclick = async () => {
            await load(true);
            // o botão some ao recarregar: o foco vai para o resultado ou para o novo botão
            if (box.dataset.loaded) {
              box.tabIndex = -1;
              box.focus();
            }
          };
          if (retrying) box.querySelector('[data-retry]').focus();
        }
      };
      load(false);
    };
  });

  ufSel.onchange = () => {
    view.uf = ufSel.value;
    renderBodies(results, count, ufSel);
  };
}

// O Painel não é remontado quando o usuário passa a acompanhar alguém (isso fecharia o lugar onde ele está):
// só os selos "Acompanhando" mudam.
export function onStore(root) {
  root.querySelectorAll('.painel-card[data-id]').forEach((li) => {
    const badge = li.querySelector('.follow-badge');
    if (badge) badge.hidden = !isFollowed(li.dataset.id);
  });
}
