import { modal, esc, brl, fmtDate, avatar, ROLES, mandateProgress, toast } from './ui.js';
import {
  deputyProfile,
  deputyExpenses,
  deputyPropositions,
  senatorVotes,
  getTseElectoralProfile,
  authorEmendas,
  loadOrcamentoUniao,
} from './api.js';
import { deputyPlenaryStats, senatorPlenaryStats } from './plenary.js';
import { birthplace, isMagistrate, partyName } from './simbolos.js';
import { plenaryPanelHtml } from './views/plenaryPanel.js';
import { currentLegislatureLabel } from './legislature.js';
import { APP_NAME } from './brand.js';
import { buildReportData, sealReport, verifySeal, secaoEmendas, secaoOrgao } from './dossier-canon.js';
import { summarizeExpenses, expenseSampleText, fmtQueried } from './provenance.js';
import { competencia } from './orcamento.js';

export async function openDossierModal(p) {
  const m = mandateProgress(p);

  const { el, close } = modal(`
    <div class="row between no-print">
      <div class="row">
        <span class="mi u-c-primary u-fs-24" aria-hidden="true">description</span>
        <h3 class="h2 u-fs-16">Consulta salva neste aparelho</h3>
      </div>
      <div class="row">
        <button class="btn primary sm" id="btn-print-dossier"><span class="mi" aria-hidden="true">print</span>Imprimir / Salvar PDF</button>
        <button class="btn outlined sm" id="btn-download-dossier" type="button">Baixar relatório</button>
        <button class="btn icon ghost" data-close aria-label="Fechar"><span class="mi" aria-hidden="true">close</span></button>
      </div>
    </div>

    <div id="dossier-content" class="stack u-mt-10">
      <div class="row"><span class="spin"></span><span class="muted">Consolidando dados oficiais para o relatório…</span></div>
    </div>
  `);

  const dossierContent = el.querySelector('#dossier-content');
  const btnPrint = el.querySelector('#btn-print-dossier');

  try {
    let profile = null;
    let expenses = [];
    let propositions = [];
    let votes = [];
    let plenary = null;
    let emendas = undefined;
    let orgao = null;
    // Consulta que falha não pode parecer "sem registros": fica listada no relatório como indisponível.
    const unavailable = [];
    const attempt = (label, promise, fallback) =>
      promise.catch(() => {
        unavailable.push(label);
        return fallback;
      });

    const orgaoDaCasa = p.source === 'camara' ? 'camara' : p.source === 'senado' ? 'senado' : null;
    if (p.source === 'camara') {
      [profile, expenses, propositions, plenary, emendas, orgao] = await Promise.all([
        attempt('perfil civil', deputyProfile(p.camaraId), null),
        attempt('despesas da cota parlamentar (CEAP)', deputyExpenses(p.camaraId, 80), []),
        attempt('projetos autorais', deputyPropositions(p.camaraId, 10), []),
        attempt('presença em Plenário', deputyPlenaryStats(p.camaraId), null),
        attempt('emendas parlamentares', authorEmendas(p.name), undefined),
        attempt('orçamento do órgão', loadOrcamentoUniao(), null),
      ]);
    } else if (p.source === 'senado') {
      [votes, plenary, emendas, orgao] = await Promise.all([
        attempt('deliberações nominais do Senado', senatorVotes(p.senadoId, 15), []),
        attempt('presença em Plenário', senatorPlenaryStats(p.senadoId), null),
        attempt('emendas parlamentares', authorEmendas(p.name), undefined),
        attempt('orçamento do órgão', loadOrcamentoUniao(), null),
      ]);
    }

    const tse = getTseElectoralProfile(p);
    const consultedAt = new Date().toISOString();
    const ceap = summarizeExpenses(expenses, { requested: 80 });
    const totalSpent = ceap.total;
    // Mesmos valores que o relatório mostra; o código SHA-256 do rodapé cobre este conteúdo.
    const sections = {};
    if (tse.available) {
      sections.tse = { fonte: 'TSE (dados abertos, base local)', eleicao: tse.electionYear, numeroUrna: tse.ballotNumber, resultado: tse.status, patrimonioDeclarado: tse.declaredAssets ?? null };
    }
    if (plenary) {
      sections.plenario = {
        fonte: p.source === 'senado' ? 'Senado Federal (dados abertos)' : 'Câmara dos Deputados (dados abertos)',
        consultadoEm: consultedAt,
        periodo: { de: plenary.attendance?.from ?? null, ate: plenary.attendance?.to ?? null },
        sessoes: plenary.attendance?.sessions ?? null,
        presencas: plenary.attendance?.presences ?? null,
        votacoes: plenary.fidelity?.votings ?? null,
        votosRegistrados: plenary.fidelity?.voted ?? null,
        alinhadosBancada: plenary.fidelity?.aligned ?? null,
        contraBancada: plenary.fidelity?.diverged ?? null,
      };
    }
    if (expenses.length) {
      sections.ceap = {
        fonte: 'Câmara dos Deputados (cota parlamentar)',
        consultadoEm: consultedAt,
        periodo: { de: ceap.from, ate: ceap.to },
        amostra: ceap.count,
        somaParcial: ceap.partial,
        semValor: ceap.missing,
        somaDaAmostra: Math.round(ceap.total * 100) / 100,
        primeiros: expenses.slice(0, 5).map((x) => ({ data: x.date ?? null, descricao: x.supplier || x.type || null, valor: typeof x.value === 'number' ? x.value : null })),
      };
    }
    if (propositions.length) {
      sections.projetos = {
        fonte: 'Câmara dos Deputados (proposições)',
        consultadoEm: consultedAt,
        itens: propositions.slice(0, 4).map((x) => ({ id: `${x.type} ${x.number}/${x.year}`, data: x.date ?? null })),
      };
    }
    if (votes.length) {
      sections.votosSenado = {
        fonte: 'Senado Federal (dados abertos)',
        consultadoEm: consultedAt,
        itens: votes.slice(0, 5).map((v) => ({ materia: v.matter, voto: v.vote })),
      };
    }
    if (emendas !== undefined) sections.emendas = secaoEmendas(emendas, { consultadoEm: consultedAt });
    if (orgaoDaCasa && orgao) {
      const secao = secaoOrgao(orgao, orgaoDaCasa, competencia(orgao));
      if (secao) sections.orgao = secao;
      else unavailable.push('orçamento do órgão');
    }
    const sealed = await sealReport(
      buildReportData({
        person: { id: p.id, nome: p.name, cargo: ROLES[p.roleKey]?.label || 'Parlamentar', uf: p.uf || null },
        issuedAt: consultedAt,
        sections,
        unavailable,
      })
    );
    const srcLine = (text) => `<p class="xs muted">${esc(text)}</p>`;
    const ufLabel = p.uf ? esc(p.uf) : 'não informado';
    const issuedAt = new Date().toLocaleDateString('pt-BR');

    // Corpo do relatório (sem o rodapé de hash) — o SHA-256 cobre exatamente este HTML.
    const reportBody = `
        <div class="row between u-bb-2-solid-primary u-pb-12">
          <div>
            <span class="sm u-ls-1 u-tt-uppercase u-fw-700 u-c-primary">${APP_NAME.toUpperCase()} · CONSULTA CÍVICA LOCAL</span>
            <h2 class="u-fs-20 u-fw-700 u-mt-2">Relatório local a partir de dados abertos</h2>
            <span class="sm muted">Gerado neste aparelho pelo cidadão — não é documento oficial do órgão público</span>
          </div>
          <div class="u-ta-right">
            <span class="chip green">${currentLegislatureLabel()}</span><br>
            <span class="sm muted u-d-inline-block u-mt-4">Emissão: ${issuedAt}</span>
          </div>
        </div>

        <div class="row u-gap-18 u-ai-flex-start">
          ${avatar(p)}
          <div class="u-flex-1">
            <h3 class="u-fs-18 u-fw-700">${esc(p.name)}</h3>
            <p class="sm muted u-mt-2">
              <b>Cargo:</b> ${ROLES[p.roleKey]?.label || 'Parlamentar'} · ${isMagistrate(p) ? `<b>Natural de:</b> ${esc(birthplace(p)?.texto || 'não informado')}` : `<b>Partido:</b> ${esc(partyName(p) || 'sem partido')} · <b>Estado/UF:</b> ${ufLabel}`}
            </p>
            ${
              profile?.civilName && profile.civilName !== p.name
                ? `<p class="sm muted"><b>Nome Civil Registrado:</b> ${esc(profile.civilName)}</p>`
                : ''
            }
            <div class="row sm u-mt-6 u-gap-16">
              <span><b>Mandato:</b> ${m.pct}% cumprido</span>
              <span><b>Término Previsto:</b> ${m.end}</span>
              <span><b>Dias Restantes:</b> ${m.label}</span>
            </div>
          </div>
        </div>

        ${
          unavailable.length
            ? `
        <div class="card soft stack u-gap-4" role="note">
          <b class="sm">Consultas indisponíveis nesta emissão</b>
          <p class="sm muted">A fonte oficial não respondeu para: ${unavailable.map(esc).join('; ')}. A ausência dessas seções <b>não significa que não haja registros</b>; gere o relatório de novo mais tarde.</p>
        </div>`
            : ''
        }

        ${
          tse.available
            ? `
        <div class="stack u-gap-8 u-bt-1-solid-line u-pt-12">
          <div class="row between">
            <h4 class="u-fs-14 u-tt-uppercase u-fw-700 u-c-text">Origem Eleitoral (TSE)</h4>
            <span class="chip gold sm">Eleição ${tse.electionYear}</span>
          </div>
          <div class="row sm u-gap-16 u-fwrap-wrap">
            <span><b>Número de Urna:</b> <code class="u-fw-700 u-c-primary">${esc(tse.ballotNumber)}</code></span>
            <span><b>Resultado:</b> ${esc(tse.status)}</span>
            <span><b>Coligação/Federação:</b> ${esc(tse.electoralCoalition || (tse.isolatedParty ? 'Partido isolado' : '—'))}</span>
          </div>
          <div class="u-bg-s1 u-p-10 u-br-8">
            <span class="sm muted u-d-block">Patrimônio declarado no registro de candidatura:</span>
            <b class="u-fs-16 u-c-primary">${tse.declaredAssets != null ? brl(tse.declaredAssets) : 'Não informado na base local'}</b>
          </div>
        </div>`
            : ''
        }

        ${
          plenary
            ? `
        <div class="stack u-gap-8 u-bt-1-solid-line u-pt-12">
          <h4 class="u-fs-14 u-tt-uppercase u-fw-700 u-c-text">Presença em Plenário & Fidelidade à Bancada</h4>
          ${plenaryPanelHtml(plenary)}
          ${srcLine(`Fonte: ${sections.plenario.fonte}, consultado em ${fmtQueried(consultedAt)}.`)}
        </div>`
            : ''
        }

        ${
          expenses.length
            ? `
        <div class="stack u-gap-8 u-bt-1-solid-line u-pt-12">
          <div class="row between">
            <h4 class="u-fs-14 u-tt-uppercase u-fw-700 u-c-text">Despesas da cota parlamentar (CEAP)</h4>
            <span class="sm u-fw-700 u-c-primary">Soma da amostra: ${brl(totalSpent)}</span>
          </div>
          <p class="sm muted">${esc(expenseSampleText(ceap))} ${ceap.partial ? '<b>Não é o total do mandato.</b> ' : ''}Abaixo, os 5 primeiros da amostra:</p>
          ${srcLine(`Fonte: ${sections.ceap.fonte}, consultado em ${fmtQueried(consultedAt)}.`)}
          <div class="stack u-gap-4">
            ${expenses
              .slice(0, 5)
              .map(
                (ex) => `
              <div class="row between sm u-bg-s1 u-p-6-10 u-br-6">
                <span class="truncate u-maxw-320">${esc(ex.supplier || ex.type)}</span>
                <span class="muted">${fmtDate(ex.date)}</span>
                <b>${typeof ex.value === 'number' ? brl(ex.value) : 'valor não informado'}</b>
              </div>`
              )
              .join('')}
          </div>
        </div>`
            : ''
        }

        ${
          propositions.length
            ? `
        <div class="stack u-gap-8 u-bt-1-solid-line u-pt-12">
          <h4 class="u-fs-14 u-tt-uppercase u-fw-700 u-c-text">Projetos Autorais Recentes (PLs & PECs)</h4>
          <div class="stack u-gap-6">
            ${propositions
              .slice(0, 4)
              .map(
                (pr) => `
              <div class="stack u-gap-2 u-bg-s1 u-p-8-10 u-br-6">
                <div class="row between sm">
                  <b>${esc(pr.type)} ${esc(pr.number)}/${esc(pr.year)}</b>
                  <span class="muted">${fmtDate(pr.date)}</span>
                </div>
                <p class="sm u-c-text u-lh-1_3">${esc(pr.summary)}</p>
              </div>`
              )
              .join('')}
          </div>
        </div>`
            : ''
        }

        ${
          votes.length
            ? `
        <div class="stack u-gap-8 u-bt-1-solid-line u-pt-12">
          <h4 class="u-fs-14 u-tt-uppercase u-fw-700 u-c-text">Deliberações Nominais no Senado Federal</h4>
          <div class="stack u-gap-6">
            ${votes
              .slice(0, 5)
              .map(
                (v) => `
              <div class="row between sm u-bg-s1 u-p-8-10 u-br-6">
                <div class="u-flex-1">
                  <b>${esc(v.matter)}</b>
                  <p class="muted u-mt-2">${esc(v.summary.slice(0, 90))}…</p>
                </div>
                <span class="chip ${v.vote === 'Sim' ? 'green' : v.vote === 'Não' ? 'red' : 'gold'} u-fw-700">${esc(v.vote)}</span>
              </div>`
              )
              .join('')}
          </div>
        </div>`
            : ''
        }

        ${
          sections.emendas
            ? `
        <div class="stack u-gap-8 u-bt-1-solid-line u-pt-12">
          <h4 class="u-fs-14 u-tt-uppercase u-fw-700 u-c-text">Emendas parlamentares</h4>
          ${
            sections.emendas.encontrado
              ? `<p class="sm">${sections.emendas.emendas ?? 'quantidade não informada'} emendas desde ${esc(sections.emendas.periodo.de || 'o início do resumo')}. Empenhado: <b>${sections.emendas.empenhado == null ? 'não informado' : brl(sections.emendas.empenhado)}</b>${sections.emendas.empenhadoParcial ? ' (soma parcial)' : ''}. Pago: <b>${sections.emendas.pago == null ? 'não informado' : brl(sections.emendas.pago)}</b>${sections.emendas.pagoParcial ? ' (soma parcial)' : ''}.</p>
          ${srcLine(`Fonte: ${sections.emendas.fonte}, resumo de ${sections.emendas.geradoEm || 'data não informada'}. A ligação é pelo nome parlamentar.`)}`
              : `<p class="sm">Nenhuma emenda individual encontrada com este nome parlamentar. A ligação é feita pelo nome: se o Portal da Transparência usa outro nome, ela não aparece aqui.</p>
          ${srcLine(`Fonte: ${sections.emendas.fonte}.`)}`
          }
        </div>`
            : ''
        }

        ${
          sections.orgao
            ? `
        <div class="stack u-gap-8 u-bt-1-solid-line u-pt-12">
          <h4 class="u-fs-14 u-tt-uppercase u-fw-700 u-c-text">Orçamento do órgão · ${esc(sections.orgao.orgao || '')}</h4>
          <p class="sm">${esc(sections.orgao.competencia || 'período não informado')}. Dotação atualizada: <b>${sections.orgao.dotacaoAtualizada == null ? 'não informado pela fonte' : brl(sections.orgao.dotacaoAtualizada)}</b>. Pago: <b>${sections.orgao.pago == null ? 'não informado pela fonte' : brl(sections.orgao.pago)}</b>.</p>
          ${srcLine(`Fonte: ${sections.orgao.fonte}, resumo de ${sections.orgao.geradoEm || 'data não informada'}. Execução baixa ou alta não indica, sozinha, problema.`)}
        </div>`
            : ''
        }

        ${
          typeof p.source === 'string' && /^(al|cm)-/.test(p.source)
            ? `
        <div class="stack u-gap-8 u-bt-1-solid-line u-pt-12">
          <h4 class="u-fs-14 u-tt-uppercase u-fw-700 u-c-text">
            ${
              p.source.startsWith('al-')
                ? `Atuação Estadual · ${esc(p.house || p.uf || '')}`
                : `Atuação Municipal · ${esc(p.house || p.city || '')}`
            }
          </h4>
          <p class="sm"><b>Base Eleitoral / Domicílio:</b> ${esc(p.baseEleitoral || p.uf || 'Geral')}</p>
          ${p.areaAtuacao ? `<p class="sm"><b>Áreas de Atuação:</b> ${esc(p.areaAtuacao)}</p>` : ''}
          <p class="sm"><b>Gabinete:</b> ${esc(p.room || 'Gabinete Parlamentar')} ${p.phone ? `· <b>Telefone:</b> ${esc(p.phone)}` : ''}</p>
        </div>`
            : ''
        }
    `;


    dossierContent.innerHTML = `
      <div class="dossier-paper stack u-gap-16 u-bg-card u-border-1-solid-line u-br-14 u-p-24">
        ${reportBody}
        <div class="u-bt-1-dashed-line u-pt-12 u-mt-6">
          <div class="row between sm muted">
            <span>Código local (SHA-256 do conteúdo verificável abaixo):</span>
            <span>Gerado neste aparelho — não é selo do órgão</span>
          </div>
          <code class="sm u-d-block u-mt-4 u-word-break-break-all u-fs-13 u-c-muted u-bg-s2 u-p-6 u-br-6" id="dossier-sha">${sealed.sha256}</code>
          <p class="xs muted u-mt-4">O código só mostra que o conteúdo abaixo não foi alterado depois de gerado: mudar qualquer valor muda o código. Não certifica a origem nem a exatidão dos dados. Para conferir, calcule o SHA-256 do texto exato abaixo (por exemplo com <code>sha256sum</code>).</p>
          <button type="button" class="btn outlined sm no-print u-mt-6" id="btn-verify-dossier">Conferir o código neste aparelho</button>
          <p class="xs u-mt-4" id="dossier-verify" role="status" aria-live="polite"></p>
          <details class="u-mt-4">
            <summary class="sm">Ver o conteúdo verificável (JSON)</summary>
            <pre class="xs u-fs-13 u-p-6 u-bg-s2 u-br-6 u-word-break-break-all u-ws-pre-wrap" id="dossier-json">${esc(sealed.json)}</pre>
          </details>
        </div>
      </div>
    `;

    btnPrint.onclick = () => window.print();
    const downloadBtn = el.querySelector('#btn-download-dossier');
    if (downloadBtn) {
      downloadBtn.onclick = () => {
        const paper = dossierContent.querySelector('.dossier-paper');
        if (!paper) return;
        const blob = new Blob([`<!doctype html><meta charset="utf-8"><title>Relatório local</title>${paper.outerHTML}`], { type: 'text/html;charset=utf-8' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'relatorio-local.html';
        a.click();
        URL.revokeObjectURL(a.href);
      };
    }
    const verifyBtn = dossierContent.querySelector('#btn-verify-dossier');
    const verifyOut = dossierContent.querySelector('#dossier-verify');
    verifyBtn.onclick = async () => {
      const json = dossierContent.querySelector('#dossier-json').textContent;
      const shown = dossierContent.querySelector('#dossier-sha').textContent;
      const result = await verifySeal(json, shown);
      verifyOut.textContent = result.ok
        ? 'O código confere com o JSON exibido. Isso não certifica a origem nem a exatidão dos dados.'
        : 'O código não confere com o JSON exibido.';
    };
  } catch {
    dossierContent.innerHTML = `<p class="muted">Não foi possível gerar o relatório agora. Feche e tente de novo.</p>`;
  }
}
