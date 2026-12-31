import { store } from '../store.js';
import {
  deputyPropositions,
  deputyExpenses,
  deputyProfile,
  deputyFronts,
  senatorCommittees,
  senatorCeaps,
  authorEmendas,
  cityEmendas,
  cityFacts,
  loadCidades,
  senatorVotes,
  getTseElectoralProfile,
} from '../api.js';
import { ROLES, avatar, partyChip, esc, mandateProgress, modal, fmtDate, VOTE_CLASS, brl, showSourceError, toast, tablist, skeleton } from '../ui.js';
import { deputyPlenaryStats, senatorPlenaryStats } from '../plenary.js';
import { birthplace, isMagistrate, partyOrBirth, photoCredit } from '../simbolos.js';
import { courtByKey } from '../judiciario.js';
import { plenaryPanelHtml } from './plenaryPanel.js';
import { openDossierModal } from '../dossier.js';
import { openShareModal } from '../share.js';
import { openAnalysisModal } from '../analysis.js';
import { currentLegislatureLabel } from '../legislature.js';
import { safeUrl } from '../urls.js';
import { APP_NAME } from '../brand.js';
import { summarizeExpenses, expenseSampleText, fmtQueried } from '../provenance.js';

// Reembolsos CEAP pedidos à Câmara por consulta: a soma exibida é desta amostra, não da legislatura inteira.
const EXPENSE_SAMPLE = 80;
const CAMARA_EXPENSES_LINK =
  '<a href="https://www.camara.leg.br/transparencia/gastos-parlamentares" target="_blank" rel="noopener noreferrer">Câmara dos Deputados (cota parlamentar)<span class="sr-only"> (abre em nova aba)</span></a>';

export function politicianCard(p, { heading = 3 } = {}) {
  const isState =
    p.source === 'alesp' ||
    p.source === 'alerj' ||
    p.source === 'almg' ||
    p.roleKey === 'dep-estadual' ||
    (typeof p.source === 'string' && p.source.startsWith('al-'));
  const isCouncilor =
    p.source === 'cmsp' ||
    p.roleKey === 'vereador' ||
    (typeof p.source === 'string' && p.source.startsWith('cm-'));
  const isSenator = p.source === 'senado' || p.roleKey === 'senador';
  const isDeputy = p.source === 'camara' || p.roleKey === 'dep-federal';

  const sourceLabel =
    p.source === 'camara'
      ? 'Câmara Federal'
      : p.source === 'senado'
      ? 'Senado Federal'
      : isState
      ? (p.house ? p.house.split('(')[0].trim() : `AL (${p.uf || 'Est.'})`)
      : isCouncilor
      ? (p.house ? (p.house.includes('(') ? p.house.split('(')[0].trim() : p.house) : `Câmara (${p.city || p.uf || 'Mun.'})`)
      : 'Executivo / Outro';

  const m = mandateProgress(p);

  return `
  <article class="card stack pol-card u-gap-14 u-position-relative">
    <!-- Header do Card com Avatar e Dados -->
    <div class="pol-head">
      <div class="avatar-wrap">
        ${avatar(p)}
        <span class="avatar-badge-icon" title="Na sua lista de acompanhamento">
          <span class="mi u-fs-13" aria-hidden="true">check</span>
        </span>
      </div>
      <div class="pol-head-text">
        <h${heading} class="h2 u-fs-16 u-fw-700">${esc(p.name)}</h${heading}>
        ${p.rosterMissing ? '<span class="chip gold xs" title="O acompanhamento permanece nesta pessoa e não passa para quem ocupa o cargo agora">Fora da lista oficial atual</span>' : ''}
        <span class="sm muted u-d-block u-mt-2">
          ${ROLES[p.roleKey]?.label || 'Parlamentar'}${isMagistrate(p) ? '' : ` • ${esc(p.uf || 'UF não informada')}`}
          ${p.refreshedAt ? ` · ficha de ${esc(fmtDate(p.refreshedAt))}` : ''}
        </span>
        ${
          p.rosterMissing
            ? '<p class="xs muted u-mt-2">O acompanhamento continua com esta pessoa. Ele não foi transferido para outra.</p>'
            : ''
        }
        ${
          p.mudancas?.length
            ? `<p class="xs muted u-mt-2">${esc(p.mudancas[0].campo)} atualizado em ${esc(fmtDate(p.mudancas[0].em))}: ${esc(p.mudancas[0].de)} → ${esc(p.mudancas[0].para)}</p>`
            : ''
        }
        <div class="row u-gap-6 u-mt-8">
          ${partyChip(p)}
          <span class="chip xs">${esc(sourceLabel)}</span>
        </div>
      </div>
    </div>

    <!-- Barra de Mandato com Anos e Percentual -->
    <div>
      <div class="row between xs muted u-fw-600">
        <span>Mandato: ${m.end ? `Término em ${m.end}` : 'Em curso'}</span>
        <b class="u-c-text">${m.pct}% cumprido</b>
      </div>
      <div class="bar u-m-6-0 u-height-7">
        <i data-w="${m.pct}"></i>
      </div>
      <div class="row between xs muted">
        <span>${m.label}</span>
      </div>
    </div>

    <!-- Ações do Card -->
    <div class="card-actions">
      <button class="btn primary sm" data-details="${esc(p.id)}">
        <span class="mi u-fs-16" aria-hidden="true">analytics</span>
        <span>Ver ficha</span>
      </button>
      <details class="saved-views pol-more" data-more="${esc(p.id)}">
        <summary class="sm">Mais ações<span class="sr-only"> para ${esc(p.name)}</span></summary>
        <div class="stack u-gap-8">
          <button class="btn outlined sm" data-dossier="${esc(p.id)}" aria-label="Relatório PDF de ${esc(p.name)}">
            <span class="mi u-fs-16" aria-hidden="true">description</span>Relatório PDF
          </button>
          <button class="btn outlined sm" data-share="${esc(p.id)}" aria-label="Compartilhar card de ${esc(p.name)}">
            <span class="mi u-fs-16" aria-hidden="true">share</span>Compartilhar card
          </button>
          <button class="btn outlined sm" data-remove="${esc(p.id)}" aria-label="Deixar de acompanhar ${esc(p.name)}">
            <span class="mi u-fs-16" aria-hidden="true">delete</span>Deixar de acompanhar
          </button>
        </div>
      </details>
    </div>
  </article>`;
}

// De onde vem a foto (e, quando a licença pede, quem tirou).
function creditHtml(p) {
  const c = photoCredit(p);
  if (!c) return '';
  return `<span class="xs muted u-d-block">${safeUrl(c.url) ? `<a href="${esc(safeUrl(c.url))}" target="_blank" rel="noopener noreferrer">${esc(c.texto)}<span class="sr-only"> (abre em nova aba)</span></a>` : esc(c.texto)}</span>`;
}

const longDate = (iso) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }) : '');

// Ficha do cargo para quem não é parlamentar federal: Executivo e magistrados dos tribunais superiores.
function officeHtml(p, magistrate) {
  const court =
    courtByKey(p.source) ||
    courtByKey(String(p.roleKey || '').replace(/^ministro-/, '').replace(/^conselheiro-/, ''));
  const sinceLabel = court ? `No ${court.label} desde` : 'No cargo desde';
  const rows = magistrate
    ? [
        ['Órgão', p.house || court?.house],
        ['Cargo', p.cargo || (p.roleKey === 'conselheiro-cnj' ? 'Conselheiro(a)' : 'Ministro(a)')],
        ['Nome completo', p.fullName],
        ['Natural de', birthplace(p)?.texto || ''],
        ['Origem da vaga', p.origem || ''],
        [sinceLabel, longDate(p.posse)],
        ['Indicado(a) por', p.indicadoPor],
        ['Aposentadoria compulsória (75 anos)', p.aposentadoriaCompulsoria ? String(p.aposentadoriaCompulsoria) : ''],
      ]
    : [
        ['Órgão', p.house],
        ['Nome completo', p.fullName],
        ['Partido atual', p.party],
        ['Situação', p.situacao],
        ['No cargo desde', longDate(p.desde)],
        [p.roleKey === 'prefeito' ? 'Vice-prefeito(a)' : p.roleKey === 'governador' ? 'Vice-governador(a)' : 'Vice-presidente', p.vice?.name || p.vice?.fullName || 'Não informado'],
        ...(p.eleitoPeloTse ? [['Eleito(a) na chapa original', `${p.eleitoPeloTse.name} (${p.eleitoPeloTse.party}), em ${p.eleitoPeloTse.year}`]] : []),
      ];
  return `
    <div class="card soft stack u-gap-10 u-p-14">
      <dl class="office-list">
        ${rows.filter(([, v]) => v).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}
      </dl>
      ${p.nota ? `<p class="sm muted">${esc(p.nota)}</p>` : ''}
      <p class="xs muted">${
        magistrate
          ? esc(court?.indicatedNote || 'Magistrados dos tribunais superiores não são eleitos pelo voto popular.')
          : p.rosterMissing
            ? 'Esta ficha continua com a pessoa acompanhada. O registro oficial atual não foi copiado para ela.'
            : (p.mandate?.[0] && p.mandate[0] > new Date().toISOString().slice(0, 10)
              ? 'Eleito para o próximo mandato. A posse ainda não ocorreu; esta ficha não substitui quem está no cargo hoje.'
              : 'Ocupante conferido com registros públicos na data indicada no Painel; a ficha eleitoral do TSE é de quem venceu a eleição.')
      }</p>
      ${
        magistrate && court
          ? `<a href="${esc(court.portal)}" target="_blank" rel="noopener noreferrer" class="btn outlined sm u-jc-center">${esc(court.portalLabel)}<span class="sr-only"> (abre em nova aba)</span><span class="mi u-fs-16" aria-hidden="true">open_in_new</span></a>`
          : ''
      }
    </div>`;
}

const compactBrl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 });

// Contexto da cidade (IBGE): ajuda a ler o tamanho do orçamento e da câmara. Vale para capitais e cidades-polo.
function cityFactsHtml(c, ano, popAno, em) {
  const place = c.kind === 'capital' ? `Capital · ${c.rankPib}ª economia do estado` : `${c.rankPib}ª maior economia do estado`;
  const rows = [
    ['Posição no estado (PIB)', place],
    [`PIB (${ano})`, compactBrl.format(c.pib)],
    [`População (Censo ${popAno})`, c.populacao ? c.populacao.toLocaleString('pt-BR') : 'não informada'],
    [`PIB por habitante (PIB ${ano} ÷ população ${popAno})`, c.pibPerCapita ? brl(c.pibPerCapita) : 'não informado'],
  ];
  return `
    <section class="card soft stack u-gap-8 u-p-14" aria-labelledby="city-facts-title">
      <h3 class="sm u-fw-700" id="city-facts-title">A cidade: ${esc(c.nome)}</h3>
      <dl class="office-list">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
      <p class="xs muted">Fonte: <a href="https://www.ibge.gov.br/cidades-e-estados" target="_blank" rel="noopener noreferrer">IBGE<span class="sr-only"> (abre em nova aba)</span></a> (PIB dos Municípios ${esc(ano)} e Censo Demográfico ${esc(popAno)}). Os anos diferem porque o IBGE publica as duas pesquisas em ciclos próprios.</p>
      ${cityEmendasHtml(em)}
    </section>`;
}

const yearsOf = (o) => Object.keys(o).sort().reverse();

// Emendas que a cidade recebeu desde 2023 (todas as modalidades), com os autores que mais enviaram.
function cityEmendasHtml(em) {
  if (!em) return '';
  if (em.vazio) return `<p class="xs muted">Emendas parlamentares: nenhuma registrada para esta cidade desde ${em.desde} (Portal da Transparência).</p>`;
  const tot = Object.values(em.anos).reduce((a, y) => ({ e: a.e + y.empenhado, p: a.p + y.pago }), { e: 0, p: 0 });
  return `
    <div class="stack u-gap-6" id="city-emendas">
      <h4 class="sm u-fw-700">Emendas parlamentares desde ${em.desde}</h4>
      <dl class="office-list">
        <div><dt>Empenhado (reservado)</dt><dd>${compactBrl.format(tot.e)}</dd></div>
        <div><dt>Pago até agora</dt><dd>${compactBrl.format(tot.p)}</dd></div>
        <div><dt>Emendas</dt><dd>${em.emendas}</dd></div>
      </dl>
      <span class="xs muted u-fw-700">Origem: quem mais enviou</span>
      <ul class="stack u-gap-6">${em.autores.map((a) => `<li class="row between figure-row sm u-bg-s2 u-p-6-12 u-br-r-sm"><span class="muted">${esc(a.nome)}</span><b>${compactBrl.format(a.valor)}</b></li>`).join('')}</ul>
      <p class="xs muted">Fonte: Portal da Transparência (CGU), resumo de ${fmtDate(em.geradoEm)}.</p>
    </div>`;
}

// Emendas individuais do parlamentar desde 2023, do resumo gerado do Portal da Transparência. A ligação é pelo nome parlamentar.
function emendasHtml(e) {
  if (!e) {
    return `<p class="muted">Nenhuma emenda individual encontrada com este nome parlamentar desde 2023. A ligação é feita pelo nome: se o nome no Portal da Transparência for outro, ela não aparece aqui.
      <a href="https://portaldatransparencia.gov.br/emendas" target="_blank" rel="noopener noreferrer">Consultar no Portal<span class="sr-only"> (abre em nova aba)</span></a>.</p>`;
  }
  const years = yearsOf(e.anos);
  const list = (items, label) =>
    items.length
      ? `<section class="card soft stack u-gap-8 u-p-14"><h3 class="sm u-fw-700">${label}</h3>
        <ul class="stack u-gap-6">${items.map((i) => `<li class="row between figure-row sm u-bg-s2 u-p-6-12 u-br-r-sm"><span class="muted">${esc(i.nome)}${i.uf ? ` (${esc(i.uf)})` : ''}</span><b>${brl(i.valor)}</b></li>`).join('')}</ul></section>`
      : '';
  return `
    <div class="row between">
      <span class="chip blue">Emendas individuais desde ${e.desde}</span>
      <span class="xs muted">Resumo de ${fmtDate(e.geradoEm)}</span>
    </div>
    ${years
      .map((y) => {
        const a = e.anos[y];
        return `<section class="card soft stack u-gap-8 u-p-14" aria-labelledby="em-${y}">
          <h3 class="sm u-fw-700" id="em-${y}">${esc(y)}${Number(y) === Number(e.geradoEm.slice(0, 4)) ? ' (até a data do resumo)' : ''}</h3>
          <dl class="office-list"><div><dt>Empenhado (reservado no orçamento)</dt><dd>${brl(a.empenhado)}</dd></div><div><dt>Pago até agora</dt><dd>${brl(a.pago)}</dd></div></dl>
        </section>`;
      })
      .join('')}
    <p class="sm">${e.emendas} emendas no período${e.especial ? `, ${brl(e.especial)} delas em transferências especiais (as "emendas Pix", que vão direto ao caixa do município)` : ''}.</p>
    ${list(e.destinos, 'Destino: municípios que mais receberam')}
    ${list(e.favorecidos, 'Destino: quem mais recebeu o dinheiro')}
    ${e.ligacao === 'nome-ambiguo' ? '<p class="sm">Há outro autor com nome parecido neste resumo. Confira no Portal antes de atribuir estes valores a esta pessoa.</p>' : '<p class="xs muted">A ligação com o parlamentar é pelo nome publicado no Portal, não por um código da Câmara ou do Senado.</p>'}
    <p class="xs muted">Fonte: <a href="https://portaldatransparencia.gov.br/emendas" target="_blank" rel="noopener noreferrer">Portal da Transparência (CGU)<span class="sr-only"> (abre em nova aba)</span></a>.
    Valores desde ${e.desde}; o pago inclui restos a pagar de anos anteriores. O parlamentar é ligado pelo nome parlamentar, e o resumo é gerado de tempos em tempos.</p>`;
}

// Cota para o exercício da atividade parlamentar (CEAPS) do senador, a partir do resumo gerado do dado aberto do Senado.
function ceapsHtml(c) {
  if (!c) return '<p class="muted">Não há despesas da cota registradas para este senador no período do resumo.</p>';
  const years = Object.keys(c.anos).sort().reverse();
  return `
    <div class="row between">
      <span class="chip blue">Cota parlamentar (CEAPS)</span>
      <span class="xs muted">Resumo de ${fmtDate(c.geradoEm)}</span>
    </div>
    ${years
      .map((y) => {
        const a = c.anos[y];
        return `<section class="card soft stack u-gap-8 u-p-14" aria-labelledby="ceaps-${y}">
          <div class="row between"><h3 class="sm u-fw-700" id="ceaps-${y}">${esc(y)}${Number(y) === Number(c.geradoEm.slice(0, 4)) ? ' (até a data do resumo)' : ''}</h3><b class="u-fs-18 u-c-primary">${brl(a.total)}</b></div>
          <span class="sm muted u-fw-700">Principais tipos de despesa:</span>
          <ul class="stack u-gap-6">${a.tipos
            .map((t) => `<li class="row between figure-row sm u-bg-s2 u-p-6-12 u-br-r-sm"><span class="muted">${esc(t.tipo)}</span><b>${brl(t.valor)}</b></li>`)
            .join('')}</ul>
        </section>`;
      })
      .join('')}
    ${
      c.grandes.length
        ? `<section class="card soft stack u-gap-8 u-p-14" aria-labelledby="ceaps-big">
          <h3 class="sm u-fw-700" id="ceaps-big">Despesas a partir de ${brl(c.limite)}, as mais recentes</h3>
          <ul class="stack u-gap-6">${c.grandes
            .map(
              (e) => `<li class="stack u-gap-2 sm u-bg-s2 u-p-8-12 u-br-r-sm"><div class="row between"><b>${brl(e.valor)}</b><span class="xs muted">${fmtDate(e.data)}</span></div>
              <span class="xs muted">${esc(e.tipo)}${e.fornecedor ? ` · ${esc(e.fornecedor)}` : ''}</span></li>`
            )
            .join('')}</ul>
        </section>`
        : ''
    }
    <p class="xs muted">Fonte: dados abertos do Senado (CEAPS). O resumo é gerado de tempos em tempos e pode não ter as despesas dos últimos dias. Notas e recibos: <a href="https://www12.senado.leg.br/transparencia" target="_blank" rel="noopener noreferrer">Transparência do Senado<span class="sr-only"> (abre em nova aba)</span></a>.</p>`;
}

const EXEC_ROLES = new Set(['presidente', 'governador', 'prefeito']);

// Acompanhar é uma escolha feita aqui, depois de ver o perfil; fica só neste aparelho.
function followButtonHtml(followed) {
  return followed
    ? '<span class="mi u-fs-16" aria-hidden="true">bookmark_added</span>Acompanhando'
    : '<span class="mi u-fs-16" aria-hidden="true">bookmark_add</span>Acompanhar';
}

function bindFollow(el, p) {
  const btn = el.querySelector('#follow-btn');
  if (!btn) return;
  const paint = () => {
    const followed = store.get().politicians.some((x) => x.id === p.id);
    btn.setAttribute('aria-pressed', String(followed));
    btn.classList.toggle('primary', !followed);
    btn.classList.toggle('outlined', followed);
    btn.innerHTML = followButtonHtml(followed);
  };
  btn.onclick = () => {
    const followed = store.get().politicians.some((x) => x.id === p.id);
    if (followed) {
      store.removePolitician(p.id);
      toast(`Você deixou de acompanhar ${p.name}.`, 'delete', {
        action: { label: 'Desfazer', onClick: () => { store.addPolitician(p); paint(); } },
      });
    } else {
      store.addPolitician(p);
      toast(`Você passou a acompanhar ${p.name}. Veja a lista em Resumo.`);
    }
    paint();
  };
  paint();
}

// O que esta ficha não cobre, dito só para o cargo da pessoa.
function limitNote({ congress, isState, isCouncilor }) {
  const base = 'Esta ficha mostra só o que as fontes oficiais usadas pelo app publicam.';
  if (congress) return `${base} As emendas são ligadas pelo nome parlamentar.`;
  if (isState) return `${base} Votação, presença e cota de deputado estadual ainda não estão neste app.`;
  if (isCouncilor) return `${base} Votação, presença e cota de vereador ainda não estão neste app.`;
  return base;
}

const EXPENSE_PAGE = 10;

function expenseCard(ex) {
  return `
    <div class="card soft stack u-gap-4 u-p-10" data-expense>
      <div class="row between">
        <span class="sm u-fw-600">${esc(ex.supplier || 'Fornecedor')}</span>
        <b class="u-c-text">${typeof ex.value === 'number' ? brl(ex.value) : 'valor não informado'}</b>
      </div>
      <div class="row between figure-row xs muted">
        <span>${esc(ex.type)}</span>
        <span>${fmtDate(ex.date)}</span>
      </div>
      ${
        safeUrl(ex.receiptUrl)
          ? `<div class="row u-mt-4">
          <a href="${esc(safeUrl(ex.receiptUrl))}" target="_blank" rel="noopener noreferrer" class="xs u-fw-600 u-d-inline-flex u-ai-center u-gap-4">
            <span class="mi u-fs-14" aria-hidden="true">receipt_long</span><span>Ver Nota Fiscal / Comprovante</span>
          </a>
        </div>`
          : ''
      }
    </div>`;
}

export async function openPoliticianDetails(p) {
  const isExec = EXEC_ROLES.has(p.roleKey);
  const magistrate = isMagistrate(p);
  const court =
    courtByKey(p.source) ||
    courtByKey(String(p.roleKey || '').replace(/^ministro-/, '').replace(/^conselheiro-/, ''));
  const isDeputy = p.source === 'camara' || p.roleKey === 'dep-federal';
  const isSenator = p.source === 'senado' || p.roleKey === 'senador';
  const isCouncilor =
    p.source === 'cmsp' ||
    p.roleKey === 'vereador' ||
    (typeof p.source === 'string' && p.source.startsWith('cm-'));
  const isState =
    p.source === 'alesp' ||
    p.source === 'alerj' ||
    p.source === 'almg' ||
    p.roleKey === 'dep-estadual' ||
    (typeof p.source === 'string' && p.source.startsWith('al-'));
  const tse = getTseElectoralProfile(p);
  const m = mandateProgress(p);

  const { el, close } = modal(`
    <!-- Cabeçalho do Modal no Estilo Stitch -->
    <div class="stack u-gap-14">
      <div class="row between nowrap profile-heading">
        <div class="row nowrap u-gap-14 profile-identity">
          ${avatar(p)}
          <div>
            <div class="row u-gap-6">
              <h3 class="h2 u-fs-18">${esc(p.name)}</h3>
              ${partyChip(p)}
            </div>
            <span class="sm muted">${ROLES[p.roleKey]?.label || ''}${isMagistrate(p) ? '' : ` • ${esc(p.city ? `${p.city}/${p.uf}` : p.uf || 'UF não informada')}`}</span>
            ${p.rosterMissing ? '<p class="xs muted u-mt-2">Fora da lista oficial atual. O acompanhamento continua com esta pessoa e não foi transferido para outra.</p>' : ''}
            ${creditHtml(p)}
          </div>
        </div>
        <button class="btn icon ghost" data-close aria-label="Fechar"><span class="mi" aria-hidden="true">close</span></button>
      </div>

      <div class="row u-gap-10 follow-row">
        <button class="btn sm" id="follow-btn" aria-pressed="false" aria-describedby="follow-note"></button>
        <span class="xs muted" id="follow-note">Opcional. A lista de quem você acompanha fica salva só neste aparelho.</span>
      </div>

      <!-- Barra de Mandato & Badges Superiores -->
      <div class="card soft stack u-gap-8 u-p-12">
        ${
          m.open || m.pending
            ? `<p class="sm"><b>${esc(m.label)}</b></p>`
            : `<div class="row between sm">
          <span>Mandato até <b>${m.end || 'em exercício'}</b></span>
          <b class="u-c-primary">${m.pct}% concluído</b>
        </div>
        <div class="bar u-height-7"><i data-w="${m.pct}"></i></div>`
        }
      </div>
    </div>

    ${p.roleKey === 'prefeito' || isCouncilor ? '<div id="city-facts" aria-live="polite"></div>' : ''}

    <!-- Navegação de Abas MD3 -->
    <div class="tabs u-ovx-auto u-maxw-100pct u-white-space-nowrap u-p-4" id="pol-tabs" aria-label="Seções da ficha">
      ${
        isDeputy
          ? `
        <button class="on" data-tab="gastos">Gastos</button>
        <button data-tab="projetos">Projetos</button>
        <button data-tab="perfil">Gabinete</button>
        <button data-tab="emendas">Emendas</button>
        <button data-tab="plenario">Presença</button>
      `
          : isSenator
          ? `
        <button class="on" data-tab="senado">Votações</button>
        <button data-tab="cota">Cota</button>
        <button data-tab="emendas">Emendas</button>
        <button data-tab="comissoes">Comissões</button>
        <button data-tab="plenario">Presença</button>
      `
          : `
        <button class="on" data-tab="local">${magistrate ? esc(court?.tabLabel || 'No tribunal') : isExec ? 'No cargo' : isCouncilor ? 'Mandato Municipal' : 'Mandato Estadual'}</button>
      `
      }
      ${magistrate ? '' : '<button data-tab="tse">Eleição</button>'}
    </div>

    <!-- ABA 1: Gastos CEAP (Deputados) -->
    ${
      isDeputy
        ? `
      <div id="tab-gastos" class="stack pol-pane u-mt-4">
        ${skeleton('Carregando despesas da cota (CEAP)…', 2)}
      </div>
      <div id="tab-projetos" class="stack pol-pane hidden u-mt-4">
        ${skeleton('Consultando projetos de lei…', 2)}
      </div>
      <div id="tab-perfil" class="stack pol-pane hidden u-mt-4">
        ${skeleton('Consultando dados do gabinete oficial…', 1)}
      </div>
      <div id="tab-emendas" class="stack pol-pane hidden u-mt-4">
        ${skeleton('Carregando as emendas parlamentares…', 1)}
      </div>
      <div id="tab-plenario" class="stack pol-pane hidden u-mt-4">
        ${skeleton('Calculando presença e fidelidade a partir das sessões e votações oficiais…', 1)}
      </div>
    `
        : isSenator
        ? `
      <div id="tab-senado" class="stack pol-pane u-mt-4">
        ${skeleton('Carregando votações nominais no Senado…', 2)}
      </div>
      <div id="tab-cota" class="stack pol-pane hidden u-mt-4">
        ${skeleton('Carregando o resumo da cota parlamentar…', 1)}
      </div>
      <div id="tab-emendas" class="stack pol-pane hidden u-mt-4">
        ${skeleton('Carregando as emendas parlamentares…', 1)}
      </div>
      <div id="tab-comissoes" class="stack pol-pane hidden u-mt-4">
        ${skeleton('Consultando as comissões do Senado…', 1)}
      </div>
      <div id="tab-plenario" class="stack pol-pane hidden u-mt-4">
        ${skeleton('Calculando presença e fidelidade a partir das votações oficiais do Senado…', 1)}
      </div>
    `
        : `
      <div id="tab-local" class="stack pol-pane u-mt-4">
        ${magistrate || isExec ? officeHtml(p, magistrate) : ''}
        <div class="stack u-gap-12 ${magistrate || isExec ? 'hidden' : ''}">
        <div class="card soft stack u-gap-10 u-p-14">
          <div class="row between">
            <span class="chip ${isCouncilor ? 'teal' : 'purple'}">${esc(p.house || 'Casa Legislativa')}</span>
            <span class="sm muted">Situação: ${esc(p.situacao || 'Situação não informada pela fonte')}</span>
          </div>
          <div>
            <span class="xs muted u-fw-700">Nome Parlamentar</span>
            <p class="u-fw-700 u-fs-16">${esc(p.name)}</p>
          </div>
          ${
            p.baseEleitoral
              ? `<div>
                <span class="xs muted u-fw-700">Base Eleitoral & Cidades / Bairros</span>
                <p class="u-fs-13 u-lh-1_4">${esc(p.baseEleitoral)}</p>
              </div>`
              : ''
          }
          ${
            p.areaAtuacao
              ? `<div>
                <span class="xs muted u-fw-700">Áreas de Atuação Principal</span>
                <p class="u-fs-13 u-lh-1_4">${esc(p.areaAtuacao)}</p>
              </div>`
              : ''
          }
        </div>

        <div class="card soft stack u-gap-10 u-p-14">
          <span class="sm muted u-fw-600">Gabinete Oficial e Contatos:</span>
          <div class="grid u-cols-1fr-1fr u-gap-8">
            <div class="stat u-p-10">
              <span>Localização</span>
              <b class="u-fs-13">${esc(p.room || 'Gabinete')}</b>
              <span class="xs muted">${esc(p.house || '')}</span>
            </div>
            <div class="stat u-p-10">
              <span>Telefone</span>
              <b class="u-fs-13">${esc(p.phone || 'Contato')}</b>
              <span class="xs muted">Canal aberto ao cidadão</span>
            </div>
          </div>
          ${
            p.email
              ? `
            <div class="row between sm u-bg-s2 u-p-8-12 u-br-r-sm">
              <span class="muted">E-mail Parlamentar:</span>
              <a href="mailto:${esc(p.email)}" class="u-fw-600">${esc(p.email)}</a>
            </div>`
              : ''
          }
          ${
            safeUrl(p.pageUrl)
              ? `
            <div class="row u-mt-4">
              <a href="${esc(safeUrl(p.pageUrl))}" target="_blank" rel="noopener noreferrer" class="btn primary sm u-width-100pct u-jc-center">
                <span>Página Oficial na Casa Legislativa</span><span class="mi u-fs-16" aria-hidden="true">open_in_new</span>
              </a>
            </div>`
              : ''
          }
        </div>
        </div>
      </div>
    `
    }

    <!-- ABA TSE & ELEITORAL -->
    <div id="tab-tse" class="stack pol-pane hidden u-mt-4">
      <div class="card soft stack u-gap-12 u-p-16">
        <div class="row between">
          <b>Registro eleitoral · TSE</b>
          <span class="xs muted">${esc(tse.status || '')}</span>
        </div>
        ${p.eleitoPeloTse ? `<p>Eleito(a) na chapa original: <b>${esc(p.eleitoPeloTse.name)}</b> (${esc(p.eleitoPeloTse.party)}), em ${esc(p.eleitoPeloTse.year)}. Ocupante na data da conferência: ${esc(p.name)}.</p>` : ''}
        ${
          tse.available
            ? `
        <div class="grid u-cols-1fr-1fr u-gap-8">
          <div class="stat u-p-10">
            <span>Número na Urna</span>
            <b class="u-fs-20 u-c-primary">${esc(tse.ballotNumber)}</b>
            <span class="xs muted">Eleição de ${esc(tse.electionYear)} • ${esc(p.eleitoPeloTse?.party || p.party || '')}</span>
          </div>
          <div class="stat u-p-10">
            <span>Patrimônio Declarado</span>
            <b class="u-fs-18">${tse.declaredAssets != null ? brl(tse.declaredAssets) : 'Não informado na base local'}</b>
            <span class="xs muted">Bens declarados ao TSE no registro de candidatura de ${esc(tse.electionYear)}; não reflete o patrimônio atual</span>
          </div>
        </div>
        <div class="row between sm u-bg-s2 u-p-8-12 u-br-r-sm">
          <span class="muted">Coligação / Federação:</span>
          <b>${esc(tse.electoralCoalition || (tse.isolatedParty ? 'Partido isolado' : '—'))}</b>
        </div>`
            : `
        <p class="sm muted">Os dados eleitorais deste mandato não estão carregados localmente. Consulte a ficha oficial no TSE.</p>`
        }
        <p class="xs muted">Prestação de contas de campanha (arrecadação e doadores): consulte a ficha oficial no TSE.</p>
        ${safeUrl(tse.tseUrl) ? `<div class="row u-mt-4">
          <a href="${esc(safeUrl(tse.tseUrl))}" target="_blank" rel="noopener noreferrer" class="btn primary sm u-width-100pct u-jc-center">
            <span>Consultar Ficha Eleitoral no TSE (DivulgaCandContas)</span><span class="mi u-fs-16" aria-hidden="true">open_in_new</span>
          </a>
        </div>` : ''}
      </div>
    </div>

    <!-- Os dados vêm primeiro: limites e ferramentas ficam no fim. -->
    <p class="xs muted u-mt-12" id="ficha-limit">${limitNote({ congress: isDeputy || isSenator, isState, isCouncilor })}</p>
    <details class="settings-section saved-views" id="ficha-tools">
      <summary class="sm">Mais ações</summary>
      <div class="stack u-gap-8 u-mt-8">
        <div class="row">
          <button type="button" class="btn ghost sm" id="btn-link">Copiar link</button>
          <button type="button" class="btn ghost sm" id="btn-cite">Copiar citação</button>
          <button type="button" class="btn ghost sm" id="btn-lai">Rascunho de pedido de informação</button>
          <button type="button" class="btn ghost sm" id="btn-report">Relatar possível erro</button>
        </div>
        <label class="label" for="ficha-note">Anotação só neste aparelho</label>
        <textarea class="input" id="ficha-note" rows="2" maxlength="4000">${esc(store.noteOf(p.id))}</textarea>
      </div>
    </details>
  `);

  const note = el.querySelector('#ficha-note');
  note?.addEventListener('change', () => {
    try {
      store.setNote(p.id, note.value);
      toast('Anotação guardada neste aparelho.');
    } catch {
      toast('Não foi possível guardar a anotação.', 'error');
    }
  });
  el.querySelector('#btn-link')?.addEventListener('click', async () => {
    const link = `${location.origin}${location.pathname}#/pessoa/${encodeURIComponent(p.id)}`;
    try {
      await navigator.clipboard.writeText(link);
      toast('Link da ficha copiado.');
    } catch {
      toast(`Não foi possível copiar. O link é ${link}`, 'error');
    }
  });
  el.querySelector('#btn-cite')?.addEventListener('click', async () => {
    const text = `${p.name} · ${p.role || p.roleKey || 'cargo'} · ${p.situacao || 'situação conforme a ficha'} · fonte: ${p.pageUrl || 'Painel do Monitor Cidadão'} · consulta em ${new Date().toLocaleString('pt-BR')}`;
    try {
      await navigator.clipboard.writeText(text);
      toast('Citação copiada.');
    } catch {
      toast('Não foi possível copiar. Selecione o texto da ficha.', 'error');
    }
  });
  el.querySelector('#btn-lai')?.addEventListener('click', async () => {
    const text = `Pedido de acesso à informação\n\nÓrgão: ${p.house || p.role || 'órgão responsável'}\nAssunto: informação não encontrada na consulta pública sobre ${p.name}\nPeríodo: mandato em curso ou o intervalo que você indicar\nReferência: ficha consultada no Monitor Cidadão em ${new Date().toLocaleDateString('pt-BR')}\n\nPeço a informação abaixo, com base na Lei 12.527/2011:\n\n[descreva o documento ou o dado]\n\nEste texto é um rascunho. Revise e envie pelo canal oficial do órgão. O aplicativo não envia o pedido.`;
    try {
      await navigator.clipboard.writeText(text);
      toast('Rascunho copiado. Revise antes de enviar pelo canal oficial.');
    } catch {
      toast('Não foi possível copiar o rascunho.', 'error');
    }
  });
  el.querySelector('#btn-report')?.addEventListener('click', async () => {
    const text = `Possível erro no Monitor Cidadão\nPessoa: ${p.name}\nIdentificador: ${p.id}\nEndereço: ${location.origin}${location.pathname}#/pessoa/${encodeURIComponent(p.id)}\nVersão: consulta local em ${new Date().toISOString()}\nO que parece inconsistente:\n\nA lista de quem você acompanha não entra neste relato.`;
    try {
      await navigator.clipboard.writeText(text);
      toast('Relato copiado. Envie só se quiser, pelo contato do Perfil.');
    } catch {
      toast('Não foi possível copiar o relato.', 'error');
    }
  });

  // Alternância de abas do modal
  const tabs = el.querySelectorAll('#pol-tabs button');
  tabs.forEach((btn) => {
    btn.onclick = () => {
      tabs.forEach((b) => b.classList.remove('on'));
      btn.classList.add('on');
      btn.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      const targetTab = btn.dataset.tab;
      el.querySelectorAll('.pol-pane').forEach((p) => p.classList.add('hidden'));
      const activePane = el.querySelector(`#tab-${targetTab}`);
      if (activePane) activePane.classList.remove('hidden');
    };
  });
  tablist(el.querySelector('#pol-tabs'), (b) => el.querySelector(`#tab-${b.dataset.tab}`));
  bindFollow(el, p);

  const factsBox = el.querySelector('#city-facts');
  if (factsBox) {
    Promise.all([cityFacts(p.state || p.uf, p.city), loadCidades()])
      .then(async ([c, meta]) => {
        if (!c) return;
        const em = await cityEmendas(c.ibge).catch(() => null);
        factsBox.innerHTML = cityFactsHtml(c, meta.pibAno, meta.populacaoAno, em);
      })
      .catch(() => {});
  }

  if (isDeputy || isSenator) {
    const paneEmendas = el.querySelector('#tab-emendas');
    // emendas.json ~588 KB: só parseia quando a aba abre
    let emendasStarted = false;
    const loadEmendas = () => {
      if (emendasStarted || !paneEmendas) return;
      emendasStarted = true;
      paneEmendas.innerHTML = '<p class="muted">Carregando emendas…</p>';
      authorEmendas(p.name)
        .then((e) => (paneEmendas.innerHTML = emendasHtml(e)))
        .catch(() =>
          showSourceError(paneEmendas, 'Não foi possível carregar as emendas agora.', () => {
            emendasStarted = false;
            loadEmendas();
          })
        );
    };
    el.querySelector('#pol-tabs [data-tab=emendas]')?.addEventListener('click', loadEmendas);
  }

  if (isDeputy) {
    const paneGastos = el.querySelector('#tab-gastos');
    const paneProjetos = el.querySelector('#tab-projetos');
    const panePerfil = el.querySelector('#tab-perfil');
    const panePlenario = el.querySelector('#tab-plenario');

    // Plenário (~55 requests): só sob demanda quando a aba abre
    let plenaryStarted = false;
    const loadPlenary = () => {
      if (plenaryStarted || !panePlenario) return;
      plenaryStarted = true;
      panePlenario.innerHTML = '<p class="muted">Consultando sessões e orientações…</p>';
      deputyPlenaryStats(p.camaraId)
        .then((stats) => (panePlenario.innerHTML = plenaryPanelHtml(stats)))
        .catch(() =>
          showSourceError(panePlenario, 'Não foi possível consultar a presença e as orientações agora.', () => {
            plenaryStarted = false;
            loadPlenary();
          })
        );
    };
    el.querySelector('#pol-tabs [data-tab=plenario]')?.addEventListener('click', loadPlenary);

    // 1. Carrega Gastos CEAP
    const loadExpenses = async () => {
      try {
        const expenses = await deputyExpenses(p.camaraId, EXPENSE_SAMPLE);
        const consultedAt = new Date().toISOString();
        if (!expenses.length) {
          paneGastos.innerHTML = `<p class="muted">Nenhum reembolso da cota parlamentar registrado nesta legislatura.</p>
            <p class="xs muted">Fonte: ${CAMARA_EXPENSES_LINK}, consultado em ${esc(fmtQueried(consultedAt))}.</p>`;
        } else {
          const sum = summarizeExpenses(expenses, { requested: EXPENSE_SAMPLE });
          const topCategories = sum.categories.slice(0, 4);

          paneGastos.innerHTML = `
            <div class="card soft row between u-p-14 u-bg-primary-soft">
              <div>
                <span class="xs muted u-fw-700">${sum.partial ? 'Soma parcial dos reembolsos consultados' : 'Soma dos reembolsos da legislatura'}</span>
                <h2 class="u-fs-24 u-c-primary u-fw-700 u-mt-2">${brl(sum.total)}</h2>
                <span class="xs muted" id="ceap-sample">${esc(expenseSampleText(sum))}${sum.partial ? ' Não é o total da legislatura.' : ''}</span>
              </div>
              <span class="chip green">${currentLegislatureLabel()}</span>
            </div>
            <p class="xs muted">Fonte: ${CAMARA_EXPENSES_LINK}, consultado em ${esc(fmtQueried(consultedAt))}. Valor líquido reembolsado; um valor alto não indica irregularidade.</p>

            <div>
              <span class="sm muted u-fw-700">Principais áreas de despesa nesta amostra:</span>
              <div class="stack u-gap-6 u-mt-6">
                ${topCategories
                  .map(
                    ([cat, val]) => `
                  <div class="row between figure-row sm u-bg-s2 u-p-6-12 u-br-r-sm">
                    <span class="muted">${esc(cat)}</span>
                    <b>${brl(val)}</b>
                  </div>`
                  )
                  .join('')}
              </div>
            </div>

            <div class="row between u-mt-6">
              <span class="sm muted u-fw-700">Notas Fiscais e Recibos Recentes:</span>
              <span class="xs muted">Fonte: Câmara dos Deputados</span>
            </div>

            <div class="stack u-gap-8" id="ceap-list"></div>
            <button type="button" class="btn outlined sm u-align-self-flex-start" id="ceap-more">Mostrar mais</button>
          `;
          const list = paneGastos.querySelector('#ceap-list');
          const more = paneGastos.querySelector('#ceap-more');
          let shown = 0;
          const showMore = () => {
            list.insertAdjacentHTML('beforeend', expenses.slice(shown, shown + EXPENSE_PAGE).map(expenseCard).join(''));
            shown = Math.min(shown + EXPENSE_PAGE, expenses.length);
            more.hidden = shown >= expenses.length;
            more.textContent = `Mostrar mais (${shown} de ${expenses.length})`;
          };
          showMore();
          more.onclick = () => {
            const first = shown;
            showMore();
            // o foco vai para o primeiro lançamento novo
            const next = list.children[first];
            next.tabIndex = -1;
            next.focus();
          };
        }
      } catch {
        showSourceError(paneGastos, 'Não foi possível consultar os gastos da cota agora.', loadExpenses);
      }
    };
    await loadExpenses();

    // 2. Carrega Projetos de Lei
    const loadProjects = async () => {
      try {
        const projects = await deputyPropositions(p.camaraId, 10);
        if (!projects.length) {
          paneProjetos.innerHTML = '<p class="muted">Nenhuma proposição autoral recente encontrada.</p>';
        } else {
          paneProjetos.innerHTML = `
            <div class="stack u-gap-10">
              ${projects
                .map(
                  (item, idx) => `
                <div class="card soft stack u-gap-6 u-p-12">
                  <div class="row between">
                    <span class="chip blue">${esc(item.type)} ${esc(item.number)}/${esc(item.year)}</span>
                    <span class="xs muted">${fmtDate(item.date)}</span>
                  </div>
                  <p class="u-fs-13 u-lh-1_4">${esc(item.summary)}</p>
                  <div class="row between u-mt-4">
                    ${safeUrl(item.url) ? `<a href="${esc(safeUrl(item.url))}" target="_blank" rel="noopener noreferrer" class="sm u-fw-600 u-d-inline-flex u-ai-center u-gap-4">
                      <span>Ficha oficial de tramitação</span><span class="mi u-fs-14" aria-hidden="true">open_in_new</span>
                    </a>` : ''}
                    <span class="row">
                      ${saveButtonHtml(projectRecord(item), idx, `${item.type} ${item.number}/${item.year}`)}
                      <button class="btn ghost sm btn-analyze-proj u-p-4-8 u-fs-13" data-index="${idx}">
                        <span class="mi u-fs-14 u-c-primary" aria-hidden="true">psychology</span>
                        <span>Estimativa local de temas</span>
                      </button>
                    </span>
                  </div>
                </div>`
                )
                .join('')}
            </div>
          `;

          wireSaveButtons(paneProjetos, projects.map(projectRecord));
          paneProjetos.querySelectorAll('.btn-analyze-proj').forEach((b) => {
            b.onclick = () => {
              const idx = parseInt(b.dataset.index, 10);
              if (projects[idx]) openAnalysisModal(projects[idx]);
            };
          });
        }
      } catch {
        showSourceError(paneProjetos, 'Não foi possível consultar os projetos agora.', loadProjects);
      }
    };
    await loadProjects();

    // 3. Carrega Perfil e Gabinete Oficial
    const loadProfile = async () => {
      try {
        const prof = await deputyProfile(p.camaraId);
        panePerfil.innerHTML = `
          <div class="card soft stack u-gap-10 u-p-14">
            <div class="row between">
              <span class="chip green">Registro Institucional Oficial</span>
              <span class="xs muted">${esc(prof.status)}</span>
            </div>
            <div>
              <span class="xs muted u-fw-700">Nome Civil Completo</span>
              <p class="u-fw-700 u-fs-14">${esc(prof.civilName)}</p>
            </div>
            <div class="row between sm">
              <div><span class="muted">Condição:</span> <b>${esc(prof.electoralCondition)}</b></div>
              <div><span class="muted">Escolaridade:</span> <b>${esc(prof.schooling)}</b></div>
            </div>
          </div>

          ${
            prof.cabinet
              ? `
          <div class="card soft stack u-gap-10 u-p-14">
            <span class="sm muted u-fw-700">Gabinete em Brasília:</span>
            <div class="grid u-cols-1fr-1fr u-gap-8">
              <div class="stat u-p-10">
                <span>Localização</span>
                <b class="u-fs-13">Anexo ${esc(prof.cabinet.building)}, Sala ${esc(prof.cabinet.room)}</b>
                <span class="xs muted">${esc(prof.cabinet.floor)}º Andar</span>
              </div>
              <div class="stat u-p-10">
                <span>Telefone</span>
                <b class="u-fs-13">${prof.cabinet.phone ? `(61) ${esc(prof.cabinet.phone)}` : 'Não informado pela Câmara'}</b>
              </div>
            </div>
            ${
              prof.cabinet.email
                ? `
            <div class="row between sm u-bg-s2 u-p-8-12 u-br-r-sm">
              <span class="muted">E-mail Institucional:</span>
              <a href="mailto:${esc(prof.cabinet.email)}" class="u-fw-600">${esc(prof.cabinet.email)}</a>
            </div>`
                : ''
            }
          </div>`
              : ''
          }
        `;
      } catch {
        showSourceError(panePerfil, 'Não foi possível consultar o perfil e o gabinete agora.', loadProfile);
      }
      loadFronts(); // entra depois do perfil, também quando ele falha
    };
    const loadFronts = () => deputyFronts(p.camaraId)
      .then((fronts) => {
        if (!fronts.length) return;
        panePerfil.insertAdjacentHTML(
          'beforeend',
          `<section class="card soft stack u-gap-8 u-p-14" aria-labelledby="fronts-title">
            <h3 class="sm u-fw-700" id="fronts-title">Frentes parlamentares (${fronts.length})</h3>
            <p class="xs muted">Grupos suprapartidários de apoio a um tema. Participar de uma frente não é voto, mas mostra os temas a que o mandato se associa.</p>
            <ul class="stack u-gap-4 sm">${fronts.map((f) => `<li>${esc(f.title)}</li>`).join('')}</ul>
          </section>`
        );
      })
      .catch(() => {});
    await loadProfile();
  } else if (isSenator) {
    const paneSenator = el.querySelector('#tab-senado');
    const panePlenario = el.querySelector('#tab-plenario');
    const paneComissoes = el.querySelector('#tab-comissoes');
    const paneCota = el.querySelector('#tab-cota');
    const loadCota = () =>
      senatorCeaps(p.senadoId)
        .then((c) => (paneCota.innerHTML = ceapsHtml(c)))
        .catch(() => showSourceError(paneCota, 'Não foi possível carregar o resumo da cota agora.', loadCota));
    loadCota();
    const loadCommittees = () => senatorCommittees(p.senadoId)
      .then((list) => {
        paneComissoes.innerHTML = list.length
          ? `<div class="row between"><span class="chip blue">Comissões em que atua hoje (${list.length})</span><span class="xs muted">Fonte: API Senado Federal</span></div>
            <ul class="stack u-gap-8">${list
              .map(
                (c) => `<li class="card soft u-p-12 stack u-gap-4">
                  <b class="sm">${esc(c.name)}${c.acronym ? ` (${esc(c.acronym)})` : ''}</b>
                  <span class="xs muted">${esc(c.role)}${c.since ? ` · desde ${fmtDate(c.since)}` : ''}</span>
                </li>`
              )
              .join('')}</ul>`
          : '<p class="muted">Nenhuma comissão ativa registrada para este senador.</p>';
      })
      .catch(() => showSourceError(paneComissoes, 'Não foi possível consultar as comissões agora.', loadCommittees));
    loadCommittees();
    let senPlenaryStarted = false;
    const loadSenPlenary = () => {
      if (senPlenaryStarted || !panePlenario) return;
      senPlenaryStarted = true;
      panePlenario.innerHTML = '<p class="muted">Consultando sessões e orientações…</p>';
      senatorPlenaryStats(p.senadoId)
        .then((stats) => (panePlenario.innerHTML = plenaryPanelHtml(stats)))
        .catch(() =>
          showSourceError(panePlenario, 'Não foi possível consultar a presença e as orientações agora.', () => {
            senPlenaryStarted = false;
            loadSenPlenary();
          })
        );
    };
    el.querySelector('#pol-tabs [data-tab=plenario]')?.addEventListener('click', loadSenPlenary);
    const loadSenatorVotes = async () => {
      try {
        const votes = await senatorVotes(p.senadoId, 12);
        if (!votes.length) {
          paneSenator.innerHTML = '<p class="muted">Nenhum registro recente de votação encontrado para este senador.</p>';
        } else {
          paneSenator.innerHTML = `
            <div class="row between">
              <span class="chip blue">Histórico de Votações Nominais</span>
              <span class="xs muted">Fonte: API Senado Federal</span>
            </div>
            <div class="stack u-gap-10">
              ${votes
                .map(
                  (v) => `
                <div class="card soft stack u-gap-6 u-p-12">
                  <div class="row between">
                    <span class="chip blue">${esc(v.matter)}</span>
                    <span class="vote ${VOTE_CLASS[v.vote] || ''}">${esc(v.vote)}</span>
                  </div>
                  <p class="u-fs-13 u-fw-600 u-lh-1_4">${esc(v.summary || 'Deliberação no Plenário')}</p>
                  <div class="row between xs muted">
                    <span>Resultado: <b>${esc(v.result || 'Concluído')}</b></span>
                    <span>${fmtDate(v.date)}</span>
                  </div>
                  <div>${v.code != null ? saveButtonHtml(senateVoteRecord(p, v), votes.indexOf(v), v.matter) : ''}</div>
                </div>`
                )
                .join('')}
            </div>
          `;
          wireSaveButtons(paneSenator, votes.map((v) => (v.code != null ? senateVoteRecord(p, v) : null)));
        }
      } catch {
        showSourceError(paneSenator, 'Não foi possível consultar as votações do Senado agora.', loadSenatorVotes);
      }
    };
    await loadSenatorVotes();
  }
}

// Botão "Guardar" de um registro da ficha: alterna em store.saved sem remontar a lista.
const saveButtonHtml = (record, index, label) => {
  const saved = store.isSaved(record.id);
  return `<button type="button" class="btn ghost sm u-p-4-8 u-fs-13" data-save="${index}" aria-pressed="${saved}" aria-label="Guardar para ler depois: ${esc(label.slice(0, 70))}">${saved ? 'Guardado' : 'Guardar'}</button>`;
};
function wireSaveButtons(container, records) {
  container.querySelectorAll('[data-save]').forEach((b) => {
    b.onclick = () => {
      const record = records[Number(b.dataset.save)];
      if (!record) return;
      try {
        const now = store.toggleSaved(record);
        b.setAttribute('aria-pressed', String(now));
        b.textContent = now ? 'Guardado' : 'Guardar';
      } catch {
        // O aviso global de armazenamento já explica a falha.
      }
    };
  });
}
const projectRecord = (item) => ({
  id: `proposicao:${item.id}`,
  kind: 'projeto',
  title: `${item.type} ${item.number}/${item.year}: ${item.summary}`,
  url: item.url,
  source: 'Câmara dos Deputados',
});
const senateVoteRecord = (p, v) => ({
  id: `senado-voto:${p.senadoId}:${v.code}`,
  kind: 'votacao',
  title: `${p.name} votou "${v.vote}" em ${v.matter}${v.summary ? `: ${v.summary}` : ''}`,
  url: null,
  source: 'Senado Federal',
});

export function bindPoliticianActions(root) {
  root.querySelectorAll('[data-remove]').forEach((b) => {
    b.onclick = () => {
      const list = store.get().politicians;
      const index = list.findIndex((x) => x.id === b.dataset.remove);
      if (index < 0) return;
      const removed = list[index];
      store.removePolitician(removed.id);
      toast(`Você deixou de acompanhar ${removed.name}.`, 'delete', {
        action: {
          label: 'Desfazer',
          onClick: () => {
            const now = store.get().politicians;
            if (now.some((x) => x.id === removed.id)) return;
            store.set({ politicians: [...now.slice(0, index), removed, ...now.slice(index)] });
          },
        },
      });
    };
  });

  root.querySelectorAll('[data-details]').forEach((b) => {
    b.onclick = () => {
      const p = store.get().politicians.find((x) => x.id === b.dataset.details);
      if (p) openPoliticianDetails(p);
    };
  });

  root.querySelectorAll('[data-dossier]').forEach((b) => {
    b.onclick = () => {
      const p = store.get().politicians.find((x) => x.id === b.dataset.dossier);
      if (p) openDossierModal(p);
    };
  });

  root.querySelectorAll('[data-share]').forEach((b) => {
    b.onclick = () => {
      const p = store.get().politicians.find((x) => x.id === b.dataset.share);
      if (p) {
        const m = mandateProgress(p);
        openShareModal({
          politician: p,
          title: 'Consulta de mandato',
          highlight: `${p.rosterMissing ? 'Fora da lista oficial atual' : 'Mandato em exercício'} • ${partyOrBirth(p) || p.uf || 'UF não informada'}`,
          badge: APP_NAME.toUpperCase(),
          detailText: p.rosterMissing ? 'Esta pessoa não aparece na lista oficial consultada pelo app.' : `Término previsto: ${m.end}`,
        });
      }
    };
  });
}

export function render(root) {
  const { politicians } = store.get();
  // A atualização das fichas em segundo plano remonta a lista: o menu que a pessoa abriu continua aberto.
  const open = new Set([...root.querySelectorAll('.pol-more[open]')].map((el) => el.dataset.more));
  root.innerHTML = `
    <div class="top">
      <div>
        <a class="poderes-back row sm" href="#/inicio"><span class="mi" aria-hidden="true">arrow_back</span>Voltar ao Resumo</a>
        <h1>Quem acompanho</h1>
        <p>Sua lista fica só neste aparelho.</p>
      </div>
      <div class="row">
        <a class="btn primary" href="#/painel"><span class="mi" aria-hidden="true">account_balance</span>Painel Público</a>
      </div>
    </div>
    ${
      politicians.length
        ? `<p class="directory-count">${politicians.length} ${politicians.length === 1 ? 'pessoa acompanhada' : 'pessoas acompanhadas'}</p><div class="grid g3">${politicians.map((p) => politicianCard(p, { heading: 2 })).join('')}</div>`
        : `
      <div class="card empty">
        <span class="mi" aria-hidden="true">bookmark_add</span>
        <h2>Você ainda não acompanha ninguém</h2>
        <p>Todos os cargos estão abertos no <a href="#/painel">Painel Público</a>. Abra um perfil e toque em Acompanhar, se quiser.</p>
        <a class="btn primary" href="#/painel">Explorar o Painel Público</a>
      </div>`
    }
  `;
  root.querySelectorAll('.pol-more').forEach((el) => { el.open = open.has(el.dataset.more); });
  bindPoliticianActions(root);
}
