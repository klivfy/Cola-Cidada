// Gera src/data/orcamento-uniao.json: quanto cada órgão federal que o app mostra tem autorizado para gastar no ano
// (dotação inicial e atualizada) e quanto já empenhou, liquidou e pagou, a partir dos dados abertos do orçamento federal
// (SIOP, Secretaria de Orçamento Federal), pelo endpoint SPARQL público e sem chave. O SIOP não manda cabeçalho CORS, por
// isso o app lê este resumo em vez de consultar a fonte no aparelho (docs/estudo-orcamento-tres-poderes-2026-12-19.md).
//
// Uso: node scripts/build-orcamento-uniao.mjs [--respostas=arquivo.json] [--gravar-respostas=arquivo.json]
//   --respostas         lê as respostas do SPARQL de um arquivo ({ "<consulta>": <JSON do SPARQL> }) em vez da rede
//   --gravar-respostas  grava as respostas recebidas, para repetir a geração sem rede
// Falha (código 1) se algum órgão não vier: o arquivo anterior fica como está.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SPARQL = 'https://www1.siop.planejamento.gov.br/sparql/';
const GRAFO = (ano) => `http://orcamento.dados.gov.br/${ano}/`;

/**
 * Órgãos do orçamento federal (código SIOP) ligados aos cartões da aba Contas. `uo` escolhe uma unidade orçamentária
 * quando o órgão reúne vários tribunais ou entidades: o cartão mostra a unidade e o órgão inteiro vem como contexto.
 * Códigos conferidos no SIOP na Fase 0 do estudo (seção 11.1).
 */
export const ORGAOS = [
  { chave: 'presidencia', poder: 'E', orgao: '20000', uo: '20101', nome: 'Presidência da República', nomeOrgao: 'Presidência da República', nota: 'É o orçamento do órgão Presidência da República, não o do Governo Federal inteiro.' },
  { chave: 'camara', poder: 'L', orgao: '01000', nome: 'Câmara dos Deputados' },
  { chave: 'senado', poder: 'L', orgao: '02000', nome: 'Senado Federal' },
  { chave: 'tcu', poder: 'L', orgao: '03000', nome: 'Tribunal de Contas da União' },
  { chave: 'stf', poder: 'J', orgao: '10000', nome: 'Supremo Tribunal Federal' },
  { chave: 'stj', poder: 'J', orgao: '11000', nome: 'Superior Tribunal de Justiça' },
  { chave: 'stm', poder: 'J', orgao: '13000', nome: 'Justiça Militar da União', nota: 'O orçamento cobre toda a Justiça Militar da União (o STM e a primeira instância), numa só unidade.' },
  { chave: 'tse', poder: 'J', orgao: '14000', uo: '14101', nome: 'Tribunal Superior Eleitoral', nomeOrgao: 'Justiça Eleitoral' },
  { chave: 'tst', poder: 'J', orgao: '15000', uo: '15101', nome: 'Tribunal Superior do Trabalho', nomeOrgao: 'Justiça do Trabalho' },
  { chave: 'cnj', poder: 'J', orgao: '17000', nome: 'Conselho Nacional de Justiça' },
];

export const CAMPOS = ['dotacaoInicial', 'dotacaoAtualizada', 'empenhado', 'liquidado', 'pago'];

export const FONTE = {
  nome: 'SIOP, Secretaria de Orçamento Federal (dados abertos do orçamento federal)',
  url: 'https://www1.siop.planejamento.gov.br/siopdoc/doku.php/acesso_publico:dados_abertos',
  consulta: SPARQL,
  cobertura: 'Orçamentos fiscal e da seguridade social da União, por órgão e unidade orçamentária, acumulados no ano.',
  limitacoes: [
    'Valores nominais, sem correção pela inflação.',
    'Só o orçamento do ano: despesas de anos anteriores pagas neste ano (restos a pagar) não entram.',
    'Execução baixa ou alta não indica, sozinha, problema: pode ser contingenciamento, calendário de pagamentos ou despesa obrigatória.',
  ],
};

export function consultaAtualizacao(ano) {
  return `PREFIX loa: <http://vocab.e.gov.br/2013/09/loa#>
SELECT ?data WHERE { GRAPH <${GRAFO(ano)}> { <http://orcamento.dados.gov.br/id/${ano}/Exercicio/${ano}> loa:dataUltimaAtualizacao ?data } }`;
}

export function consultaOrgaos(ano, orgaos = ORGAOS) {
  const codigos = [...new Set(orgaos.map((o) => `"${o.orgao}"`))].join(',');
  return `PREFIX loa: <http://vocab.e.gov.br/2013/09/loa#>
PREFIX rdfs: <http://www.w3.org/2000/01/rdf-schema#>
SELECT ?orgao ?uo ?nomeUo
  (SUM(?ini) AS ?dotacaoInicial) (SUM(?atu) AS ?dotacaoAtualizada)
  (SUM(?emp) AS ?empenhado) (SUM(?liq) AS ?liquidado) (SUM(?pag) AS ?pago)
WHERE { GRAPH <${GRAFO(ano)}> {
  ?i a loa:ItemDespesa ;
     loa:temUnidadeOrcamentaria ?u ;
     loa:valorDotacaoInicial ?ini ; loa:valorLeiMaisCredito ?atu ;
     loa:valorEmpenhado ?emp ; loa:valorLiquidado ?liq ; loa:valorPago ?pag .
  ?u loa:temOrgao ?o ; loa:codigo ?uo ; rdfs:label ?nomeUo .
  ?o loa:codigo ?orgao .
  FILTER (?orgao IN (${codigos}))
} } GROUP BY ?orgao ?uo ?nomeUo ORDER BY ?orgao ?uo`;
}

/** Linhas do JSON do SPARQL (`results.bindings`) como objetos simples de texto. */
export const linhas = (json) => (json?.results?.bindings || []).map((b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value])));

const reais = (v) => {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n) : null;
};
const valoresDe = (l) => Object.fromEntries(CAMPOS.map((c) => [c, reais(l[c])]));
const somar = (lista) =>
  Object.fromEntries(CAMPOS.map((c) => {
    const vs = lista.map((v) => v[c]).filter((x) => typeof x === 'number');
    return [c, vs.length ? vs.reduce((a, b) => a + b, 0) : null];
  }));

/** Data (AAAA-MM-DD, no fuso de Brasília como a fonte escreve) a partir de `loa:dataUltimaAtualizacao`. */
export const dataDe = (iso) => (typeof iso === 'string' && /^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10) : null);

/**
 * Monta o resumo a partir das linhas por órgão e UO. Lança erro se algum órgão de `orgaos` não vier, ou se a unidade
 * mostrada no cartão vier sem dotação: melhor manter o arquivo anterior do que publicar um órgão vazio.
 */
export function montar({ ano, atualizadoEm, linhas: rows, geradoEm, orgaos = ORGAOS }) {
  const faltas = [];
  const lista = orgaos.map((o) => {
    const doOrgao = rows.filter((l) => l.orgao === o.orgao);
    if (!doOrgao.length) {
      faltas.push(`${o.nome} (${o.orgao}) não veio`);
      return null;
    }
    const unidades = doOrgao.map((l) => ({ codigo: l.uo, nome: l.nomeUo, valores: valoresDe(l) }));
    const total = somar(unidades.map((u) => u.valores));
    const principal = o.uo ? unidades.find((u) => u.codigo === o.uo) : null;
    if (o.uo && !principal) faltas.push(`${o.nome}: unidade ${o.uo} não veio`);
    const valores = principal ? principal.valores : total;
    if (!(valores.dotacaoAtualizada > 0)) faltas.push(`${o.nome}: sem dotação atualizada`);
    return {
      chave: o.chave,
      poder: o.poder,
      orgao: o.orgao,
      nome: o.nome,
      uo: principal ? { codigo: principal.codigo, nome: principal.nome } : null,
      ...(o.nota ? { nota: o.nota } : {}),
      valores,
      // o órgão inteiro, quando o cartão mostra só uma unidade dele (TSE dentro da Justiça Eleitoral etc.)
      ...(principal ? { totalOrgao: { nome: o.nomeOrgao || o.nome, unidades: unidades.length, valores: total } } : {}),
      unidades: unidades.length > 1 ? unidades : [],
    };
  });
  if (faltas.length) throw new Error(`SIOP incompleto para ${ano}: ${faltas.join('; ')}`);
  return { geradoEm, ano, atualizadoEm, fonte: FONTE, orgaos: lista };
}

async function sparqlRede(query) {
  let last;
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 2000 * attempt));
    try {
      const url = `${SPARQL}?query=${encodeURIComponent(query)}&format=${encodeURIComponent('application/sparql-results+json')}`;
      const res = await fetch(url, { headers: { Accept: 'application/sparql-results+json' }, signal: AbortSignal.timeout(180_000) });
      if (!res.ok) throw new Error(`SIOP respondeu ${res.status}`);
      return await res.json();
    } catch (err) {
      last = err;
    }
  }
  throw last;
}

/**
 * Do ano corrente para trás: em janeiro, antes de a lei orçamentária sair, o grafo do ano novo pode estar vazio ou sem
 * dotação. Usa o primeiro ano em que todos os órgãos vêm completos.
 */
export async function gerar({ sparql, hoje = new Date(), orgaos = ORGAOS }) {
  const anoAtual = Number(hoje.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }).slice(0, 4));
  const geradoEm = hoje.toISOString().slice(0, 10);
  let ultimoErro;
  for (const ano of [anoAtual, anoAtual - 1]) {
    const atualizadoEm = dataDe(linhas(await sparql(consultaAtualizacao(ano)))[0]?.data);
    if (!atualizadoEm) {
      ultimoErro = new Error(`SIOP sem data de atualização para ${ano}`);
      continue;
    }
    try {
      return montar({ ano, atualizadoEm, linhas: linhas(await sparql(consultaOrgaos(ano, orgaos))), geradoEm, orgaos });
    } catch (err) {
      ultimoErro = err;
    }
  }
  throw ultimoErro;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const arquivo = arg('respostas');
  const gravar = arg('gravar-respostas');
  const salvas = arquivo ? JSON.parse(readFileSync(arquivo, 'utf8')) : null;
  const recebidas = {};
  const sparql = async (q) => {
    if (salvas) {
      if (!(q in salvas)) return { results: { bindings: [] } };
      return salvas[q];
    }
    return (recebidas[q] = await sparqlRede(q));
  };
  try {
    const out = await gerar({ sparql });
    const destino = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'orcamento-uniao.json');
    writeFileSync(destino, JSON.stringify(out));
    console.log(`orçamento ${out.ano} até ${out.atualizadoEm}: ${out.orgaos.length} órgãos`);
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  } finally {
    if (gravar) writeFileSync(gravar, JSON.stringify(recebidas));
  }
}
