// Glossário Cívico do Cidadão — Tradução didática dos termos legislativos e orçamentários.
import { modal, esc } from './ui.js';

export const GLOSSARY_TERMS = [
  {
    term: 'Quórum Qualificado (3/5)',
    category: 'Votação',
    summary: 'Exigência de votos para aprovar Propostas de Emenda à Constituição (PEC).',
    explanation: 'Na Câmara, são necessários ao menos 308 deputados (de 513). No Senado, 49 senadores (de 81), em dois turnos de votação em cada casa.',
  },
  {
    term: 'Obstrução Parlamentar',
    category: 'Estratégia',
    summary: 'Manobra regimental para impedir ou atrasar a votação de um projeto.',
    explanation: 'Os partidos orientam seus membros a não registrar presença ou a apresentar requerimentos regimentais para forçar o governo a negociar concessões.',
  },
  {
    term: 'Jabuti (Contrabando Legislativo)',
    category: 'Alerta',
    summary: 'Artigo ou emenda inserida no projeto sem relação com o tema original.',
    explanation: 'Expressão popular que ilustra que "jabuti não sobe em árvore: ou foi enchente ou mão de gente". O STF já declarou inconstitucional a inclusão de temas estranhos em MPs.',
  },
  {
    term: 'Substitutivo',
    category: 'Tramitação',
    summary: 'Novo texto que substitui integralmente a proposta inicial.',
    explanation: 'Quando o relator de uma comissão elabora um parecer alternativo que reformula todo o projeto original. Se aprovado, é o substitutivo que segue para sanção.',
  },
  {
    term: 'Destaque para Votação em Separado (DVS)',
    category: 'Plenário',
    summary: 'Votação individual de um trecho específico de um projeto.',
    explanation: 'Permite que os parlamentares excluam ou preservem um artigo controverso sem derrubar o projeto de lei inteiro.',
  },
  {
    term: 'Emenda Pix (Transferência Especial)',
    category: 'Orçamento',
    summary: 'Repasse direto de verba federal para prefeituras e governos estaduais.',
    explanation: 'Criada pela Emenda Constitucional 105/2019, o dinheiro cai diretamente na conta do município sem necessidade de convênio prévio com ministérios, mas sujeito a fiscalização do TCU/CGU.',
  },
  {
    term: 'Medida Provisória (MPV)',
    category: 'Poder Executivo',
    summary: 'Norma com força imediata de lei editada pelo Presidente da República.',
    explanation: 'Tem vigência de 60 dias (prorrogável por mais 60). Precisa ser aprovada pela Câmara e pelo Senado; se não for votada a tempo, perde a eficácia (caduca).',
  },
  {
    term: 'Cota Parlamentar (CEAP)',
    category: 'Finanças',
    summary: 'Cota para o Exercício da Atividade Parlamentar.',
    explanation: 'Verba mensal de reembolso destinada a custear passagens aéreas, combustível, telefonia, locação de escritórios e consultorias ligadas ao exercício do mandato.',
  },
];

const ACCOUNT_TERMS = [
  {
    term: 'Autorizado (dotação)',
    category: 'Contas públicas',
    summary: 'Quanto a lei do orçamento permite gastar no ano.',
    explanation: 'Começa com o valor aprovado na lei e muda com os créditos abertos durante o ano. Autorizar não obriga a gastar tudo.',
  },
  {
    term: 'Empenhado, liquidado e pago',
    category: 'Contas públicas',
    summary: 'As três etapas de um gasto público.',
    explanation: 'Empenhado: o governo reservou o dinheiro para um compromisso. Liquidado: o serviço ou bem foi entregue e conferido. Pago: o dinheiro saiu do caixa.',
  },
  {
    term: 'Receita corrente líquida (RCL)',
    category: 'Contas públicas',
    summary: 'A receita regular de 12 meses, depois dos descontos previstos em lei.',
    explanation: 'Reúne impostos, contribuições e transferências, menos deduções como os repasses obrigatórios a estados e municípios. É a base usada para medir os limites de pessoal e de dívida.',
  },
  {
    term: 'Dívida consolidada líquida (DCL)',
    category: 'Contas públicas',
    summary: 'O total da dívida menos o dinheiro em caixa e outros haveres financeiros.',
    explanation: 'Costuma ser comparada com a receita corrente líquida. “DCL sobre a RCL” de 50% quer dizer que a dívida líquida equivale à metade da receita de 12 meses.',
  },
  {
    term: 'RREO e RGF',
    category: 'Contas públicas',
    summary: 'Os relatórios que União, estados e municípios entregam ao Tesouro Nacional.',
    explanation: 'O Relatório Resumido da Execução Orçamentária (RREO) sai a cada dois meses e mostra receitas e despesas. O Relatório de Gestão Fiscal (RGF) mostra gasto com pessoal e dívida, em geral a cada quatro meses.',
  },
  {
    term: 'Limite de gasto com pessoal',
    category: 'Contas públicas',
    summary: 'A parte máxima da receita que cada Poder pode usar com pessoal.',
    explanation: 'Está na Lei de Responsabilidade Fiscal. Nos estados, por exemplo, o Executivo pode usar até 49% da receita corrente líquida.',
  },
];
GLOSSARY_TERMS.push(...ACCOUNT_TERMS);

/** `accounts` abre com os termos de contas públicas no começo da lista. */
export function openGlossaryModal({ accounts = false } = {}) {
  const terms = accounts ? [...ACCOUNT_TERMS, ...GLOSSARY_TERMS.filter((t) => !ACCOUNT_TERMS.includes(t))] : GLOSSARY_TERMS;
  const { el } = modal(`
    <div class="row between">
      <div class="row">
        <span class="mi u-c-primary u-fs-24" aria-hidden="true">menu_book</span>
        <h3 class="h2 u-fs-16">Glossário Cívico do Cidadão</h3>
      </div>
      <button class="btn icon ghost" data-close aria-label="Fechar"><span class="mi" aria-hidden="true">close</span></button>
    </div>

    <div class="u-m-4-0-8">
      <input class="input u-fs-13" id="q-glossary" aria-label="Pesquisar termo" placeholder="${accounts ? 'Ex.: empenhado, RCL, dívida' : 'Ex.: jabuti, quórum, empenhado'}" autocomplete="off">
    </div>

    <div id="glossary-list" class="stack u-gap-10 u-maxh-60vh u-ovy-auto u-pr-4">
      ${renderTerms(terms)}
    </div>
  `);

  const listEl = el.querySelector('#glossary-list');
  const inputEl = el.querySelector('#q-glossary');

  inputEl.addEventListener('input', (e) => {
    const q = e.target.value.toLowerCase().trim();
    const filtered = terms.filter(
      (t) => t.term.toLowerCase().includes(q) || t.summary.toLowerCase().includes(q) || t.explanation.toLowerCase().includes(q)
    );
    listEl.innerHTML = filtered.length
      ? renderTerms(filtered)
      : '<p class="muted">Nenhum termo encontrado para essa busca.</p>';
  });
}

function renderTerms(items) {
  return items
    .map(
      (t) => `
    <div class="card soft stack u-gap-6 u-p-12">
      <div class="row between">
        <b class="u-fs-14 u-c-text">${esc(t.term)}</b>
        <span class="chip blue">${esc(t.category)}</span>
      </div>
      <p class="u-fs-13 u-fw-600 u-c-text">${esc(t.summary)}</p>
      <p class="sm muted u-lh-1_4">${esc(t.explanation)}</p>
    </div>`
    )
    .join('');
}
