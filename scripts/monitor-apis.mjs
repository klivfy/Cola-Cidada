// Monitor das APIs oficiais (M25): formato, cobertura e disponibilidade, fora do CI dos PRs.
// Uso: node scripts/monitor-apis.mjs [--respostas=arquivo.json]
// Sem --respostas, consulta Câmara, Senado, Siconfi e PNCP. Com --respostas, lê um JSON gravado.
// Saída: um diagnóstico por fonte. Código 1 se alguma fonte falhar.
import { readFileSync } from 'node:fs';

const TIMEOUT_MS = 20_000;

export const FONTES = [
  {
    id: 'camara',
    nome: 'Câmara dos Deputados',
    url: 'https://dadosabertos.camara.leg.br/api/v2/deputados?itens=10&ordem=ASC&ordenarPor=nome',
  },
  {
    id: 'senado',
    nome: 'Senado Federal',
    url: 'https://legis.senado.leg.br/dadosabertos/senador/lista/atual.json',
  },
  {
    id: 'siconfi',
    nome: 'Siconfi, Tesouro Nacional',
    url: 'siconfi',
  },
  {
    id: 'pncp',
    nome: 'PNCP',
    url: 'https://pncp.gov.br/api/consulta/v1/contratos?dataInicial=20261201&dataFinal=20261205&pagina=1&tamanhoPagina=10',
  },
];

function fail(fonte, diagnostico) {
  return { fonte: fonte.id, nome: fonte.nome, ok: false, diagnostico };
}

function ok(fonte, diagnostico) {
  return { fonte: fonte.id, nome: fonte.nome, ok: true, diagnostico };
}

/** Confere o contrato que o app usa. Cobertura baixa ou campo ausente é falha daquela fonte. */
export function diagnosticar(fonte, payload) {
  if (payload == null) return fail(fonte, 'resposta vazia');
  if (fonte.id === 'camara') {
    const rows = payload.dados;
    if (!Array.isArray(rows)) return fail(fonte, 'formato incompatível: falta a lista dados');
    if (rows.length < 5) return fail(fonte, `cobertura anormal: ${rows.length} deputados na amostra`);
    const bad = rows.find((d) => d?.id == null || !d?.nome || !d?.siglaPartido || !d?.siglaUf);
    if (bad) return fail(fonte, 'formato incompatível: deputado sem id, nome, partido ou UF');
    return ok(fonte, `${rows.length} deputados na amostra, com id, nome, partido e UF`);
  }
  if (fonte.id === 'senado') {
    const rows = payload?.ListaParlamentarEmExercicio?.Parlamentares?.Parlamentar;
    if (!Array.isArray(rows)) return fail(fonte, 'formato incompatível: falta Parlamentar');
    if (rows.length < 70) return fail(fonte, `cobertura anormal: ${rows.length} senadores em exercício`);
    const bad = rows.find((s) => !s?.IdentificacaoParlamentar?.CodigoParlamentar || !s?.IdentificacaoParlamentar?.NomeParlamentar);
    if (bad) return fail(fonte, 'formato incompatível: senador sem código ou nome');
    return ok(fonte, `${rows.length} senadores em exercício, com código e nome`);
  }
  if (fonte.id === 'siconfi') {
    const rows = payload.items;
    if (!Array.isArray(rows)) return fail(fonte, 'formato incompatível: falta a lista items');
    if (!rows.length) return fail(fonte, 'cobertura anormal: RREO da União sem linhas');
    const bad = rows.find((r) => !r?.cod_conta || !r?.coluna);
    if (bad) return fail(fonte, 'formato incompatível: linha sem cod_conta ou coluna');
    return ok(fonte, `${rows.length} linhas do RREO da União`);
  }
  if (fonte.id === 'pncp') {
    if (!Array.isArray(payload.data)) return fail(fonte, 'formato incompatível: falta a lista data');
    if (typeof payload.totalRegistros !== 'number') return fail(fonte, 'formato incompatível: falta totalRegistros');
    if (!payload.data.length) return fail(fonte, 'cobertura anormal: nenhum contrato na janela consultada');
    const bad = payload.data.find((c) => !c?.numeroControlePNCP || !c?.tipoContrato?.nome);
    if (bad) return fail(fonte, 'formato incompatível: contrato sem número de controle ou tipo');
    return ok(fonte, `${payload.data.length} contratos na amostra, universo ${payload.totalRegistros}`);
  }
  return fail(fonte, 'fonte desconhecida');
}

function siconfiUrls(now = new Date()) {
  const year = now.getFullYear();
  const closed = Math.floor(now.getMonth() / 2); // bimestres já encerrados
  const periods = [];
  for (let p = Math.max(closed, 1); p >= 1; p--) periods.push([year, p]);
  periods.push([year - 1, 6]);
  return periods.map(
    ([y, p]) =>
      `https://apidatalake.tesouro.gov.br/ords/siconfi/tt/rreo?an_exercicio=${y}&nr_periodo=${p}&co_tipo_demonstrativo=RREO&no_anexo=RREO-Anexo%2001&co_esfera=U&id_ente=1`
  );
}

async function fetchSiconfi() {
  let lastEmpty = null;
  for (const url of siconfiUrls()) {
    const payload = await fetchJson(url);
    if (Array.isArray(payload?.items) && payload.items.length) return payload;
    lastEmpty = payload;
  }
  return lastEmpty;
}

async function fetchJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { headers: { Accept: 'application/json' }, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function monitorar({ respostas } = {}) {
  const results = [];
  for (const fonte of FONTES) {
    try {
      const payload = respostas ? respostas[fonte.id] : fonte.id === 'siconfi' ? await fetchSiconfi() : await fetchJson(fonte.url);
      if (respostas && !(fonte.id in respostas)) {
        results.push(fail(fonte, 'sem resposta gravada para esta fonte'));
        continue;
      }
      results.push(diagnosticar(fonte, payload));
    } catch (err) {
      results.push(fail(fonte, `indisponível: ${err?.name === 'AbortError' ? 'tempo esgotado' : err.message}`));
    }
  }
  return results;
}

const isMain = process.argv[1] && fileURLToPathSafe(process.argv[1]);
function fileURLToPathSafe(p) {
  return p.endsWith('monitor-apis.mjs');
}

if (isMain) {
  const file = process.argv.find((a) => a.startsWith('--respostas='))?.slice('--respostas='.length);
  const respostas = file ? JSON.parse(readFileSync(file, 'utf8')) : undefined;
  const results = await monitorar({ respostas });
  for (const r of results) console.log(`${r.ok ? 'ok' : 'falha'} ${r.fonte}: ${r.diagnostico}`);
  if (results.some((r) => !r.ok)) process.exit(1);
}
