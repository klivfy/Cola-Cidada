// Gera src/data/orcamento-entes.json: quanto cada Poder de cada estado, capital e cidade-polo tem autorizado para gastar
// no ano e quanto já empenhou, liquidou e pagou, a partir da Matriz de Saldos Contábeis orçamentária (MSC) que o ente
// entrega ao Tesouro Nacional (Siconfi), separada por Poder/órgão (`poder_orgao`). Cada ente é conferido com o total da
// despesa do RREO (Anexo 01) do mesmo período: se a soma dos Poderes se afastar mais que `TOLERANCIA`, o ente sai com aviso
// e sem números, nunca com número errado (docs/estudo-orcamento-tres-poderes-2026-12-19.md, seções 7 e 11.2).
//
// Uso: node scripts/build-orcamento-entes.mjs [--respostas=arquivo.json] [--gravar-respostas=arquivo.json]
//   --respostas         lê as respostas já reduzidas de um arquivo em vez da rede
//   --gravar-respostas  grava as respostas recebidas (já reduzidas), para repetir a geração sem rede
// A MSC de um ente e mês tem dezenas de milhares de linhas: o arquivo gravado guarda só as somas por conta e órgão.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SICONFI = 'https://apidatalake.tesouro.gov.br/ords/siconfi/tt';

/** Poder (primeiro dígito do `poder_orgao` da MSC) e como a tela o chama. */
export const PODERES = [
  { chave: 'E', digito: '1', nome: 'Executivo' },
  { chave: 'L', digito: '2', nome: 'Legislativo' },
  { chave: 'J', digito: '3', nome: 'Judiciário' },
  { chave: 'M', digito: '5', nome: 'Ministério Público' },
  { chave: 'D', digito: '6', nome: 'Defensoria Pública' },
];
export const CAMPOS = ['dotacaoInicial', 'dotacaoAtualizada', 'empenhado', 'liquidado', 'pago'];
/** Diferença aceita entre a soma dos Poderes na MSC e o total do RREO (1%). */
export const TOLERANCIA = 0.01;
/** Cobertura mínima de entes com MSC no mês para ele servir de competência de todos. */
export const COBERTURA_MINIMA = 0.8;

export const FONTE = {
  nome: 'Tesouro Nacional, Siconfi: Matriz de Saldos Contábeis orçamentária (MSC), conferida com o RREO (Anexo 01)',
  url: 'https://siconfi.tesouro.gov.br/siconfi/index.jsf',
  cobertura: 'Orçamento do ente por Poder e órgão: administração direta e indireta, inclusive fundos e regimes de previdência, sem as estatais independentes.',
  limitacoes: [
    'Valores nominais, sem correção pela inflação.',
    'O Poder é o que o ente declarou na matriz; entes diferentes podem classificar de modo diferente despesas como inativos e pensionistas, então compare só as parcelas, não os valores.',
    'Execução baixa ou alta não indica, sozinha, problema: pode ser calendário de pagamentos, contingenciamento ou despesa obrigatória.',
  ],
};

/**
 * Soma, por estágio da despesa e `poder_orgao`, as linhas da MSC (qualquer classe de conta). Função pura e sem dependências:
 * o texto dela também roda no navegador para reduzir a resposta antes de gravá-la.
 * Estágios (PCASP): dotação inicial = 5221101xx (devedora); dotação atualizada = 62211 + 62212 + 62213 (credoras, crédito
 * disponível, indisponível e utilizado); empenhado = 6221301..04; liquidado = 6221303 e 04; pago = 6221304.
 * Além dos estágios, `pg<GND>|órgão` guarda o pago por grupo de despesa (x = natureza ausente).
 * @returns {Record<string, number>} chave "estágio|poder_orgao" → soma em reais
 */
export function reduzirMsc(items) {
  const out = {};
  const soma = (k, po, v) => { out[`${k}|${po}`] = (out[`${k}|${po}`] || 0) + v; };
  for (const it of items) {
    const c = String(it.conta_contabil);
    const v = (it.natureza_conta === 'C' ? 1 : -1) * Number(it.valor);
    if (!Number.isFinite(v)) continue;
    const po = String(it.poder_orgao);
    if (c.startsWith('5221101')) soma('ini', po, -v); // devedora: sinal oposto ao da natureza credora
    else if (c.startsWith('62211') || c.startsWith('62212') || c.startsWith('62213')) soma('atu', po, v);
    if (c.startsWith('6221301') || c.startsWith('6221302') || c.startsWith('6221303') || c.startsWith('6221304')) soma('emp', po, v);
    if (c.startsWith('6221303') || c.startsWith('6221304')) soma('liq', po, v);
    if (c.startsWith('6221304')) {
      soma('pag', po, v);
      // Grupo de natureza da despesa (GND): 2º dígito da natureza (1 pessoal, 2 juros, 3 outras correntes, 4 investimentos, 5 inversões, 6 amortização).
      const g = /^\d{8}$/.test(String(it.natureza_despesa)) ? String(it.natureza_despesa)[1] : 'x';
      soma(`pg${g}`, po, v);
    }
  }
  return out;
}

/** Junta duas reduções (classe 5 e classe 6 de um mesmo ente e mês). */
export function juntarReducoes(...reducoes) {
  const out = {};
  for (const r of reducoes) for (const [k, v] of Object.entries(r || {})) out[k] = (out[k] || 0) + v;
  return out;
}

const round2 = (v) => Math.round(v * 100) / 100;
/** Grupos mostrados na tela: GND 1 pessoal, 3 outras despesas correntes (custeio), 4 investimentos; o resto fica em "outros". */
export const GRUPOS = ['pessoal', 'custeio', 'investimento', 'outros'];
const GRUPO_DO_GND = { 1: 'pessoal', 3: 'custeio', 4: 'investimento' };
const ESTAGIO = { ini: 'dotacaoInicial', atu: 'dotacaoAtualizada', emp: 'empenhado', liq: 'liquidado', pag: 'pago' };

/** Agrupa a redução por Poder. Códigos de órgão de primeiro dígito desconhecido ficam em `outros`, e entram no total. */
export function porPoder(reducao) {
  const poderes = {};
  const grupos = {};
  const outros = Object.fromEntries(CAMPOS.map((c) => [c, 0]));
  let temOutros = false;
  const total = Object.fromEntries(CAMPOS.map((c) => [c, 0]));
  for (const [k, v] of Object.entries(reducao)) {
    const [estagio, po] = k.split('|');
    if (/^pg[0-9x]$/.test(estagio)) {
      const poderG = PODERES.find((p) => p.digito === po[0]);
      if (!poderG) continue;
      const alvoG = (grupos[poderG.chave] ||= Object.fromEntries(GRUPOS.map((g) => [g, 0])));
      alvoG[GRUPO_DO_GND[estagio[2]] || 'outros'] += v;
      continue;
    }
    const campo = ESTAGIO[estagio];
    if (!campo) continue;
    total[campo] += v;
    const poder = PODERES.find((p) => p.digito === po[0]);
    if (!poder) {
      outros[campo] += v;
      temOutros = true;
      continue;
    }
    const alvo = (poderes[poder.chave] ||= { ...Object.fromEntries(CAMPOS.map((c) => [c, 0])), orgaos: [] });
    alvo[campo] += v;
    if (!alvo.orgaos.includes(po)) alvo.orgaos.push(po);
  }
  for (const p of Object.values(poderes)) {
    for (const c of CAMPOS) p[c] = round2(p[c]);
    p.orgaos.sort();
  }
  for (const [chave, g] of Object.entries(grupos)) {
    if (!poderes[chave]) continue;
    for (const k of GRUPOS) g[k] = round2(g[k]);
    poderes[chave].grupos = g;
  }
  for (const c of CAMPOS) {
    total[c] = round2(total[c]);
    outros[c] = round2(outros[c]);
  }
  return { poderes, total, ...(temOutros ? { outros } : {}) };
}

/** Totais da despesa do RREO (Anexo 01): é com eles que a soma da MSC é conferida. */
export function totaisRreo(items) {
  const v = (col) => items.find((i) => i.cod_conta === 'TotalDespesas' && String(i.coluna).toUpperCase().startsWith(col))?.valor ?? null;
  const r = { dotacaoAtualizada: v('DOTAÇÃO ATUALIZADA'), empenhado: v('DESPESAS EMPENHADAS ATÉ'), liquidado: v('DESPESAS LIQUIDADAS ATÉ'), pago: v('DESPESAS PAGAS ATÉ') };
  return Object.values(r).some((x) => typeof x === 'number') ? r : null;
}

/** Diferença relativa (soma da MSC contra o RREO) em dotação atualizada, empenhado, liquidado e pago. */
export function conferir(total, rreo) {
  if (!rreo) return null;
  const dif = {};
  for (const c of ['dotacaoAtualizada', 'empenhado', 'liquidado', 'pago']) {
    dif[c] = typeof rreo[c] === 'number' && rreo[c] > 0 ? Math.round(((total[c] - rreo[c]) / rreo[c]) * 1e5) / 1e5 : null;
  }
  const execucao = ['empenhado', 'liquidado', 'pago'].map((c) => dif[c]).filter((x) => x != null);
  const ok = execucao.length > 0 && execucao.every((x) => Math.abs(x) <= TOLERANCIA);
  // Dotação atualizada confere à parte: em vários entes a matriz traz mais que o RREO, sem causa identificada.
  const dotacaoOk = dif.dotacaoAtualizada != null && Math.abs(dif.dotacaoAtualizada) <= TOLERANCIA;
  return { rreo, dif, ok, dotacaoOk };
}

const rotuloMes = (ano, mes) => `${['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'][mes - 1]} de ${ano}`;

/** Registro final de um ente: valores por Poder, ou aviso quando a matriz não veio ou não confere com o RREO. */
export function montarEnte(ente, { ano, mes }, dados) {
  const base = { chave: ente.chave, tipo: ente.tipo, nome: ente.nome, uf: ente.uf, ibge: ente.ibge };
  const reducao = dados?.msc;
  if (!reducao || !Object.keys(reducao).length) {
    return { ...base, poderes: null, aviso: `A matriz de saldos contábeis de ${rotuloMes(ano, mes)} não foi entregue ao Tesouro. Isso não significa gasto zero.` };
  }
  const grupos = porPoder(reducao);
  const conf = conferir(grupos.total, dados.rreo);
  if (!conf) {
    return { ...base, poderes: null, aviso: `O relatório bimestral (RREO) de ${rotuloMes(ano, mes)} não está disponível para conferir a matriz; os valores não são mostrados.` };
  }
  if (!conf.ok) {
    return { ...base, poderes: null, conferencia: conf, aviso: `Empenhado, liquidado ou pago somados na matriz diferem do total do relatório bimestral (RREO) em mais de ${TOLERANCIA * 100}%; os valores não são mostrados.` };
  }
  let poderes = grupos.poderes;
  let outros = grupos.outros;
  let dotacao = true;
  // Dotação só aparece se bate com o RREO no total e se nenhum Poder empenhou mais que a própria dotação.
  const incoerente = Object.values(poderes).some((p) => p.empenhado > p.dotacaoAtualizada * 1.001);
  if ((conf && !conf.dotacaoOk) || incoerente) {
    // Sem confirmação no RREO, a dotação não é mostrada; empenhado, liquidado e pago seguem verificados.
    dotacao = false;
    const sem = (p) => ({ ...p, dotacaoInicial: null, dotacaoAtualizada: null });
    poderes = Object.fromEntries(Object.entries(poderes).map(([k, p]) => [k, sem(p)]));
    if (outros) outros = sem(outros);
  }
  return { ...base, poderes, ...(outros ? { outros } : {}), dotacao, conferencia: conf };
}

/** Anos fechados da série histórica: os `quantos` anteriores ao da competência (valores de dezembro). */
export const ANOS_DA_SERIE = 5;

/**
 * Série do pago por Poder: um ponto por ano fechado em que a soma dos Poderes bate com o pago do RREO (1%).
 * Ano sem matriz, sem RREO ou que não confere fica de fora, e nunca vira zero.
 * @param {Record<number, {msc: Record<string,number>|null, rreo: object|null}|null>} porAno
 * @returns {Record<string, {ano:number, pago:number}[]>}
 */
export function montarSerie(porAno) {
  const serie = {};
  for (const [ano, dados] of Object.entries(porAno).sort((a, b) => a[0] - b[0])) {
    if (!dados?.msc || !Object.keys(dados.msc).length) continue;
    const g = porPoder(dados.msc);
    const conf = conferir(g.total, dados.rreo);
    if (!conf || conf.dif.pago == null || Math.abs(conf.dif.pago) > TOLERANCIA) continue;
    for (const [poder, v] of Object.entries(g.poderes)) (serie[poder] ||= []).push({ ano: Number(ano), pago: v.pago });
  }
  return serie;
}

/** Meses fechados de bimestre (RREO) do mais recente para trás: dá para conferir com o RREO. Até `quantos` candidatos. */
export function competenciasCandidatas(hoje = new Date(), quantos = 3) {
  let ano = hoje.getUTCFullYear();
  let mes = hoje.getUTCMonth(); // meses já encerrados no ano
  if (mes < 2) { ano -= 1; mes = 12; }
  else mes -= mes % 2;
  const lista = [];
  while (lista.length < quantos) {
    lista.push({ ano, mes });
    mes -= 2;
    if (mes < 2) { ano -= 1; mes = 12; }
  }
  return lista;
}

export function listarEntes({ entes, cidades, nomeUf }) {
  const lista = [];
  for (const [uf, ids] of Object.entries(entes.ufs)) lista.push({ chave: uf, tipo: 'estado', nome: uf === 'DF' ? 'Distrito Federal' : nomeUf(uf), uf, ibge: ids.estado, esfera: 'E' });
  for (const c of cidades) lista.push({ chave: String(c.ibge), tipo: c.kind === 'capital' ? 'capital' : 'polo', nome: c.nome, uf: c.uf, ibge: c.ibge, esfera: 'M' });
  return lista;
}

/**
 * @param {{ entes: object[], cobertura: (ano:number, mes:number, ibges:number[]) => Promise<Set<number>>,
 *           ente: (ente:object, ano:number, mes:number) => Promise<{ msc: Record<string,number>|null, rreo: object|null }>,
 *           serie?: (ente:object, ano:number) => Promise<{ msc: Record<string,number>|null, rreo: object|null }|null>,
 *           hoje?: Date, aoProgresso?: () => void }} o
 */
export async function gerar({ entes, cobertura, ente: carregar, serie: carregarAno = async () => null, hoje = new Date(), aoProgresso = () => {} }) {
  const geradoEm = hoje.toISOString().slice(0, 10);
  let escolhida = null;
  for (const cand of competenciasCandidatas(hoje)) {
    const com = await cobertura(cand.ano, cand.mes, entes.map((e) => e.ibge));
    if (com.size / entes.length >= COBERTURA_MINIMA) { escolhida = { ...cand, com }; break; }
  }
  if (!escolhida) throw new Error('Nenhum dos últimos meses fechados tem a matriz entregue por 80% dos entes: o arquivo anterior fica.');
  const { ano, mes, com } = escolhida;
  const lista = await mapLimit(entes, 3, async (e) => {
    const dados = com.has(e.ibge) ? await carregar(e, ano, mes) : null;
    aoProgresso();
    const { esfera, ...resto } = e;
    const registro = montarEnte(resto, { ano, mes }, dados);
    // A série histórica é só dos estados: são 5 consultas pesadas por ente e o tempo do CI não comporta as 78 cidades.
    if (registro.poderes && e.tipo === 'estado') {
      const porAno = {};
      for (let a = ano - ANOS_DA_SERIE; a < ano; a++) porAno[a] = await carregarAno(e, a);
      const serie = montarSerie(porAno);
      for (const [poder, pontos] of Object.entries(serie)) if (registro.poderes[poder]) registro.poderes[poder].serie = pontos;
    }
    return registro;
  });
  const comValores = lista.filter((e) => e.poderes).length;
  if (comValores / lista.length < COBERTURA_MINIMA) throw new Error(`Só ${comValores} de ${lista.length} entes com valores conferidos: o arquivo anterior fica.`);
  return { geradoEm, ano, mes, competencia: `${ano}-${String(mes).padStart(2, '0')}`, fonte: FONTE, entes: lista };
}

export async function mapLimit(list, n, fn) {
  const out = new Array(list.length);
  let next = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (next < list.length) { const i = next++; out[i] = await fn(list[i], i); } }));
  return out;
}

async function getJson(url) {
  let last;
  for (let attempt = 0; attempt < 4; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 1000 * attempt));
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(120_000) });
      if (!res.ok) throw new Error(`Siconfi respondeu ${res.status}`);
      return await res.json();
    } catch (err) {
      last = err;
    }
  }
  throw last;
}

const consulta = (path, q) => `${SICONFI}/${path}?${Object.entries(q).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}&origem=node`;

async function mscPaginas(ibge, ano, mes, classe) {
  const reducoes = [];
  for (let offset = 0; ; offset += 5000) {
    const page = await getJson(consulta('msc_orcamentaria', { id_ente: ibge, an_referencia: ano, me_referencia: mes, co_tipo_matriz: 'MSCC', classe_conta: classe, id_tv: 'ending_balance', ...(offset ? { offset } : {}) }));
    reducoes.push(reduzirMsc(page.items || []));
    if (!page.hasMore) return juntarReducoes(...reducoes);
  }
}

export const fonteRede = {
  /** Dezembro de um ano fechado: só a classe 6 (execução) e o RREO do 6º bimestre. */
  async serie(e, ano) {
    const com = await getJson(consulta('msc_orcamentaria', { id_ente: e.ibge, an_referencia: ano, me_referencia: 12, co_tipo_matriz: 'MSCC', classe_conta: 6, id_tv: 'ending_balance', limit: 1 }));
    if (!com.items?.length) return null;
    const msc = await mscPaginas(e.ibge, ano, 12, 6);
    const page = await getJson(consulta('rreo', { an_exercicio: ano, nr_periodo: 6, co_tipo_demonstrativo: 'RREO', no_anexo: 'RREO-Anexo 01', co_esfera: e.esfera, id_ente: e.ibge }));
    return { msc, rreo: page.items?.length ? totaisRreo(page.items) : null };
  },
  async cobertura(ano, mes, ibges) {
    const com = new Set();
    await mapLimit(ibges, 4, async (id) => {
      const page = await getJson(consulta('msc_orcamentaria', { id_ente: id, an_referencia: ano, me_referencia: mes, co_tipo_matriz: 'MSCC', classe_conta: 6, id_tv: 'ending_balance', limit: 1 }));
      if (page.items?.length) com.add(id);
    });
    return com;
  },
  async ente(e, ano, mes) {
    const msc = juntarReducoes(await mscPaginas(e.ibge, ano, mes, 5), await mscPaginas(e.ibge, ano, mes, 6));
    const page = await getJson(consulta('rreo', { an_exercicio: ano, nr_periodo: mes / 2, co_tipo_demonstrativo: 'RREO', no_anexo: 'RREO-Anexo 01', co_esfera: e.esfera, id_ente: e.ibge }));
    return { msc, rreo: page.items?.length ? totaisRreo(page.items) : null };
  },
};

/** Lê respostas gravadas antes: `{ coberturas: { "2026-10": [ibge…] }, entes: { "2026-10:35": { msc, rreo } } }`. */
export function fonteArquivo(salvas) {
  const rotulo = (ano, mes) => `${ano}-${String(mes).padStart(2, '0')}`;
  return {
    async cobertura(ano, mes) { return new Set(salvas.coberturas?.[rotulo(ano, mes)] || []); },
    async ente(e, ano, mes) { return salvas.entes?.[`${rotulo(ano, mes)}:${e.ibge}`] || { msc: null, rreo: null }; },
    async serie(e, ano) { return salvas.entes?.[`${rotulo(ano, 12)}:${e.ibge}`] || null; },
  };
}

/** Embrulha uma fonte e guarda o que ela devolve, no formato de `fonteArquivo`. */
export function gravando(fonte) {
  const salvas = { coberturas: {}, entes: {} };
  const rotulo = (ano, mes) => `${ano}-${String(mes).padStart(2, '0')}`;
  return {
    salvas,
    async cobertura(ano, mes, ibges) {
      const com = await fonte.cobertura(ano, mes, ibges);
      salvas.coberturas[rotulo(ano, mes)] = [...com];
      return com;
    },
    async ente(e, ano, mes) {
      const r = await fonte.ente(e, ano, mes);
      salvas.entes[`${rotulo(ano, mes)}:${e.ibge}`] = r;
      return r;
    },
    async serie(e, ano) {
      const r = await fonte.serie(e, ano);
      if (r) salvas.entes[`${rotulo(ano, 12)}:${e.ibge}`] = r;
      return r;
    },
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const arquivo = arg('respostas');
  const gravar = arg('gravar-respostas');
  const dados = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data');
  const entes = JSON.parse(readFileSync(join(dados, 'entes.json'), 'utf8'));
  const { cidades } = JSON.parse(readFileSync(join(dados, 'cidades.json'), 'utf8'));
  const { FEDERATION_UNITS } = await import(join(dados, 'federation.js'));
  const lista = listarEntes({ entes, cidades, nomeUf: (uf) => FEDERATION_UNITS.find((u) => u.uf === uf)?.name || uf });
  const base = arquivo ? fonteArquivo(JSON.parse(readFileSync(arquivo, 'utf8'))) : fonteRede;
  const fonte = gravar ? gravando(base) : base;
  try {
    const hoje = arg('hoje') ? new Date(arg('hoje')) : new Date();
    const out = await gerar({ entes: lista, cobertura: (...a) => fonte.cobertura(...a), ente: (...a) => fonte.ente(...a), serie: (...a) => fonte.serie(...a), hoje, aoProgresso: () => process.stdout.write('.') });
    console.log();
    writeFileSync(join(dados, 'orcamento-entes.json'), JSON.stringify(out));
    const sem = out.entes.filter((e) => !e.poderes);
    console.log(`orçamento por Poder em ${out.competencia}: ${out.entes.length - sem.length} entes com valores, ${sem.length} com aviso${sem.length ? ` (${sem.map((e) => e.nome).join(', ')})` : ''}`);
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  } finally {
    if (gravar && fonte.salvas) writeFileSync(gravar, JSON.stringify(fonte.salvas));
  }
}
