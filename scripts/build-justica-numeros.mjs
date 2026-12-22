// Gera src/data/justica-numeros.json: indicadores do Justiça em Números (CNJ) por tribunal, para pôr ao lado da execução
// orçamentária: despesa total, despesa com pessoal e encargos, despesa por habitante, magistrados por 100 mil habitantes e
// casos novos por magistrado. É a base anual aberta do CNJ (ZIP com um CSV por todos os tribunais), com um ano de defasagem.
// O CNJ não envia cabeçalhos CORS: o arquivo é gerado no CI, nunca no navegador (docs/estudo-orcamento-tres-poderes-2026-12-19.md, 11.3 e 11.4).
//
// Uso: node scripts/build-justica-numeros.mjs [--zip=arquivo.zip] [--csv=arquivo.csv] [--hoje=AAAA-MM-DD]
//   --zip  usa um ZIP já baixado em vez de procurar o link na página do CNJ
//   --csv  usa direto o CSV (também aceita uma versão reduzida, desde que traga as colunas usadas aqui)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateRawSync } from 'node:zlib';

export const PAGINA = 'https://www.cnj.jus.br/pesquisas-judiciarias/justica-em-numeros/';
/** Colunas do CSV usadas aqui (códigos do dicionário "Variáveis - JN.csv" do próprio ZIP). */
export const COLUNAS = ['ano', 'justica', 'sigla', 'seq_orgao', 'dpj', 'dpe', 'dpea', 'dpei', 'g7', 'h2', 'g1', 'f2', 'mag', 'serv', 'cn', 'cm', 'cs'];
/** Anos guardados na série de despesa total (o mais recente com valor e os anteriores). */
export const ANOS_DA_SERIE = 5;
/** Siglas de tribunais de fato; as linhas agregadas (TJ, TRE, TRT, TRF, TJM, AudM, JMU) e a sigla "nd" ficam de fora. */
const TRIBUNAL = /^(TJ[A-Z]{2,4}|TRF\d|TRT\d{1,2}|TRE-[A-Z]{2}|STJ|TST|TSE|STM)$/;

export const FONTE = {
  nome: 'Conselho Nacional de Justiça (CNJ), Justiça em Números: base de dados',
  url: PAGINA,
  cobertura: 'Despesa total, pessoal e força de trabalho de cada tribunal, no ano-base. Não inclui o STF nem o CNJ, que não respondem a este levantamento.',
  limitacoes: [
    'Os dados são do ano anterior ao da publicação do relatório e vêm declarados pelos próprios tribunais.',
    'A despesa total do CNJ e o pago do orçamento estadual (Siconfi) usam recortes diferentes e não devem ser somados nem confrontados item a item.',
    'Valores nominais, sem correção pela inflação.',
    'O CNJ não publica licença aberta explícita: a base é de consulta pública (Portaria CNJ 216/2012) e é citada aqui com a fonte e a data do arquivo.',
  ],
};

/** "1234,5" → 1234.5; "nd" e vazio → null; aceita notação científica com vírgula ("6,4e-05"). */
export function numero(texto) {
  const t = String(texto ?? '').trim();
  if (!t || t.toLowerCase() === 'nd') return null;
  const n = Number(t.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

/** Lê o CSV (separado por ponto e vírgula, primeira linha com os códigos) como lista de objetos só com as colunas usadas. */
export function lerCsv(texto) {
  const linhas = texto.split(/\r?\n/).filter(Boolean);
  const cab = linhas[0].replace(/^﻿/, '').split(';').map((c) => c.trim().toLowerCase());
  const falta = COLUNAS.filter((c) => !cab.includes(c));
  if (falta.length) throw new Error(`CSV do CNJ sem as colunas ${falta.join(', ')}: o formato mudou, o arquivo anterior fica.`);
  const pos = Object.fromEntries(COLUNAS.map((c) => [c, cab.indexOf(c)]));
  return linhas.slice(1).map((l) => {
    const r = l.split(';');
    return Object.fromEntries(COLUNAS.map((c) => [c, r[pos[c]]]));
  });
}

const RAMOS = { Estadual: 'Justiça Estadual', Federal: 'Justiça Federal', Trabalho: 'Justiça do Trabalho', Eleitoral: 'Justiça Eleitoral', Superior: 'Tribunal superior', 'Militar Estadual': 'Justiça Militar Estadual', 'Militar da União': 'Justiça Militar da União', 'Militar Uniao': 'Justiça Militar da União' };

/** Uma linha por tribunal, com o ano-base mais recente que tem despesa e a série da despesa total. */
export function montar(linhas) {
  const porSigla = new Map();
  for (const l of linhas) {
    const sigla = String(l.sigla || '').trim();
    const ano = Number(l.ano);
    if (!TRIBUNAL.test(sigla) || !Number.isInteger(ano)) continue;
    const reg = {
      ano,
      ramo: RAMOS[l.justica] || l.justica,
      despesaTotal: numero(l.dpj),
      pessoalEncargos: numero(l.dpe),
      pessoalAtivo: numero(l.dpea),
      pessoalInativo: numero(l.dpei),
      despesaPorHabitante: numero(l.g7),
      despesaSobrePib: numero(l.g1),
      magistrados: numero(l.mag),
      servidores: numero(l.serv),
      magistradosPor100mil: numero(l.f2),
      casosNovos: numero(l.cn),
      casosNovosPorMagistrado: numero(l.cm),
      casosNovosPorServidor: numero(l.cs),
    };
    const lista = porSigla.get(sigla) || new Map();
    const antes = lista.get(ano);
    // O STM aparece em duas linhas no mesmo ano (uma só com "nd"): vale a que traz despesa.
    if (!antes || (antes.despesaTotal == null && reg.despesaTotal != null)) lista.set(ano, reg);
    porSigla.set(sigla, lista);
  }
  const tribunais = [];
  for (const [sigla, anos] of porSigla) {
    const comValor = [...anos.values()].filter((r) => r.despesaTotal != null).sort((a, b) => a.ano - b.ano);
    if (!comValor.length) continue;
    const { ano, ramo, ...atual } = comValor[comValor.length - 1];
    tribunais.push({
      sigla,
      ramo,
      anoBase: ano,
      ...atual,
      serie: comValor.filter((r) => r.ano > ano - ANOS_DA_SERIE).map((r) => ({ ano: r.ano, despesaTotal: r.despesaTotal })),
    });
  }
  return tribunais.sort((a, b) => a.sigla.localeCompare(b.sigla, 'pt-BR', { numeric: true }));
}

/** Entradas de um ZIP (formato comum: diretório central, deflate ou sem compressão), sem dependências. */
export function lerZip(buf) {
  let fim = buf.length - 22;
  while (fim >= 0 && buf.readUInt32LE(fim) !== 0x06054b50) fim--;
  if (fim < 0) throw new Error('arquivo não é um ZIP');
  const n = buf.readUInt16LE(fim + 10);
  let p = buf.readUInt32LE(fim + 16);
  const entradas = [];
  for (let i = 0; i < n; i++) {
    const metodo = buf.readUInt16LE(p + 10);
    const tamanho = buf.readUInt32LE(p + 20);
    const nl = buf.readUInt16LE(p + 28);
    const el = buf.readUInt16LE(p + 30);
    const cl = buf.readUInt16LE(p + 32);
    const local = buf.readUInt32LE(p + 42);
    const nome = buf.subarray(p + 46, p + 46 + nl).toString('utf8');
    const ini = local + 30 + buf.readUInt16LE(local + 26) + buf.readUInt16LE(local + 28);
    entradas.push({ nome, dados: () => { const c = buf.subarray(ini, ini + tamanho); return metodo === 8 ? inflateRawSync(c) : c; } });
    p += 46 + nl + el + cl;
  }
  return entradas;
}

/** Links .zip da página do CNJ, na ordem em que aparecem, sem repetir. */
export function linksZip(html, base = PAGINA) {
  const vistos = new Set();
  for (const m of html.matchAll(/href=["']([^"']+\.zip)["']/gi)) vistos.add(new URL(m[1], base).href);
  return [...vistos];
}

async function baixar(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(180_000) });
  if (!res.ok) throw new Error(`CNJ respondeu ${res.status} em ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

/** Procura, nos ZIPs linkados na página, o primeiro com o CSV principal `JN_*.csv` (a página também linka outros pacotes). */
export async function acharBase(baixarFn = baixar) {
  const html = (await baixarFn(PAGINA)).toString('utf8');
  for (const url of linksZip(html).filter((u) => /\/uploads\/20(2[3-9]|[3-9]\d)\//.test(u) && !/dea/i.test(u))) {
    const csv = lerZip(await baixarFn(url)).find((e) => /^JN_.*\.csv$/i.test(e.nome));
    if (csv) return { url, csv: csv.nome, texto: new TextDecoder('windows-1252').decode(csv.dados()) };
  }
  throw new Error('Nenhum ZIP da página do CNJ traz o CSV JN_*.csv: o arquivo anterior fica.');
}

export function gerar({ texto, arquivo, hoje = new Date() }) {
  const tribunais = montar(lerCsv(texto));
  if (!tribunais.length) throw new Error('CSV do CNJ sem tribunais com despesa: o arquivo anterior fica.');
  const anoBase = Math.max(...tribunais.map((t) => t.anoBase));
  return { geradoEm: hoje.toISOString().slice(0, 10), anoBase, arquivo, fonte: FONTE, tribunais };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (nome) => process.argv.find((a) => a.startsWith(`--${nome}=`))?.slice(nome.length + 3);
  const dados = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data');
  try {
    let base;
    if (arg('csv')) base = { url: null, csv: arg('csv').split('/').pop(), texto: new TextDecoder('windows-1252').decode(readFileSync(arg('csv'))) };
    else if (arg('zip')) {
      const csv = lerZip(readFileSync(arg('zip'))).find((e) => /^JN_.*\.csv$/i.test(e.nome));
      if (!csv) throw new Error('ZIP sem JN_*.csv');
      base = { url: null, csv: csv.nome, texto: new TextDecoder('windows-1252').decode(csv.dados()) };
    } else base = await acharBase();
    const out = gerar({ texto: base.texto, arquivo: { url: base.url, csv: base.csv }, hoje: arg('hoje') ? new Date(arg('hoje')) : new Date() });
    writeFileSync(join(dados, 'justica-numeros.json'), JSON.stringify(out));
    console.log(`Justiça em Números ${out.anoBase}: ${out.tribunais.length} tribunais (${base.csv})`);
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  }
}
