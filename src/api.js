// Cliente de APIs Oficiais de Dados Abertos (Câmara dos Deputados e Senado Federal)
import { FEDERATION_UNITS } from './data/federation.js';
import { afterInaugurationStatus, beforeInauguration, currentLegislature, inaugurationDay, isoDay, legislatureMandate } from './legislature.js';
import { courtByKey } from './judiciario.js';
import { ceapNet } from './provenance.js';
export { FEDERATION_UNITS };

const CAMARA_BASE = 'https://dadosabertos.camara.leg.br/api/v2';
const SENADO_BASE = 'https://legis.senado.leg.br/dadosabertos';

// Respostas reaproveitadas por 5 minutos: evita rajadas, mas "Atualizar" e "Verificar agora" trazem dados novos.
const cache = new Map();
const pending = new Map();
let cacheEpoch = 0;
const CACHE_TTL_MS = 5 * 60 * 1000;
const REQUEST_TIMEOUT_MS = 15_000;

// Trabalho “vivo” da rota atual: ao trocar de tela, cancela fetches do Congresso ainda em curso.
let liveController = null;

/** Aborta o trabalho da rota anterior e abre um novo ciclo (chamar no início de cada render). */
export function beginLiveWork() {
  liveController?.abort();
  pending.clear();
  liveController = new AbortController();
  return liveController.signal;
}

/** True se a rota atual já foi substituída (não atualizar o DOM). */
export function isLiveAborted() {
  return !!liveController?.signal?.aborted;
}

export function clearLiveCache() {
  cacheEpoch++;
  cache.clear();
  pending.clear();
  deputiesCache = null;
  senatorsCache = null;
}

function abortedError(url) {
  return Object.assign(new Error(`Consulta cancelada: ${url}`), { aborted: true, final: true, name: 'AbortError' });
}

// O cache da API da Câmara guarda respostas pedidas por programas, sem a permissão de CORS, e as repete para o
// navegador, que as recusa. O cache separa as respostas pelo Accept: um valor próprio, que só navegadores usam,
// recebe a permissão; a nova tentativa muda o valor para não cair na mesma resposta guardada.
const camaraAccept = (attempt) => `application/json, */*;q=0.${attempt + 1}`;

// A API da Câmara derruba conexões sob rajadas de requisições: repete falhas de rede, 429 e 5xx com espera crescente.
async function getJson(url, headers = {}, attempts = 4) {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.json;
  if (pending.has(url)) return pending.get(url);
  const epoch = cacheEpoch;
  const request = requestJson(url, headers, epoch, attempts).finally(() => {
    if (pending.get(url) === request) pending.delete(url);
  });
  pending.set(url, request);
  return request;
}

async function requestJson(url, headers, epoch, attempts) {
  let lastError;
  let retryDelay = 0;
  for (let attempt = 0; attempt < attempts; attempt++) {
    const live = liveController?.signal;
    if (live?.aborted) throw abortedError(url);
    if (attempt) await new Promise((r) => setTimeout(r, Math.max(600 * attempt, retryDelay)));
    if (live?.aborted) throw abortedError(url);
    retryDelay = 0;
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), REQUEST_TIMEOUT_MS);
    const onLiveAbort = () => timeout.abort();
    live?.addEventListener('abort', onLiveAbort, { once: true });
    const signal =
      live && typeof AbortSignal.any === 'function' ? AbortSignal.any([timeout.signal, live]) : timeout.signal;
    try {
      const accept = url.startsWith(CAMARA_BASE) ? camaraAccept(attempt) : 'application/json';
      const res = await fetch(url, { headers: { Accept: accept, ...headers }, signal });
      if (live?.aborted) throw abortedError(url);
      if (res.status === 429 || res.status >= 500) {
        lastError = new Error(`HTTP ${res.status} para ${url}`);
        if (res.status === 429) {
          const raw = res.headers?.get?.('Retry-After');
          const seconds = Number(raw);
          const delay = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(raw) - Date.now();
          retryDelay = Number.isFinite(delay) ? Math.min(10_000, Math.max(0, delay)) : 0;
        }
        continue;
      }
      if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status} para ${url}`), { final: true });
      const json = await res.json();
      if (live?.aborted) throw abortedError(url);
      if (epoch === cacheEpoch) cache.set(url, { json, at: Date.now() });
      return json;
    } catch (err) {
      if (err.final || err.aborted) throw err;
      if (live?.aborted) throw abortedError(url);
      lastError = err?.name === 'AbortError' ? new Error(`Consulta excedeu ${REQUEST_TIMEOUT_MS / 1000}s: ${url}`) : err;
    } finally {
      clearTimeout(timer);
      live?.removeEventListener('abort', onLiveAbort);
    }
  }
  throw lastError;
}

/* ================= CÂMARA DOS DEPUTADOS ================= */

export async function searchDeputies(name) {
  const q = encodeURIComponent(name.trim());
  const { dados } = await getJson(`${CAMARA_BASE}/deputados?nome=${q}&itens=8&ordem=ASC&ordenarPor=nome`);
  return (dados || []).map((d) => ({
    camaraId: d.id,
    name: d.nome,
    party: d.siglaPartido,
    uf: d.siglaUf,
    photo: d.urlFoto,
  }));
}

export async function deputyProfile(camaraId) {
  const { dados } = await getJson(`${CAMARA_BASE}/deputados/${camaraId}`);
  return {
    civilName: dados.nomeCivil,
    electoralName: dados.ultimoStatus?.nomeEleitoral || dados.nomeCivil,
    electoralCondition: dados.ultimoStatus?.condicaoEleitoral || 'Titular',
    status: dados.ultimoStatus?.situacao || 'Exercício',
    birthDate: dados.dataNascimento,
    birthCity: dados.municipioNascimento ? `${dados.municipioNascimento}/${dados.ufNascimento}` : '',
    schooling: dados.escolaridade || 'Não informada',
    cabinet: dados.ultimoStatus?.gabinete
      ? {
          room: dados.ultimoStatus.gabinete.sala,
          building: dados.ultimoStatus.gabinete.predio,
          floor: dados.ultimoStatus.gabinete.andar,
          phone: dados.ultimoStatus.gabinete.telefone,
          email: dados.ultimoStatus.gabinete.email,
        }
      : null,
  };
}

// Frentes parlamentares de que o deputado participa na legislatura atual (Câmara, dados abertos).
export async function deputyFronts(camaraId) {
  const { dados } = await getJson(`${CAMARA_BASE}/deputados/${camaraId}/frentes`);
  const current = Math.max(0, ...(dados || []).map((f) => f.idLegislatura || 0));
  return (dados || [])
    .filter((f) => f.idLegislatura === current)
    .map((f) => ({ id: f.id, title: String(f.titulo || '').replace(/\s+/g, ' ').trim() }))
    .sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
}

export async function deputyPropositions(camaraId, limit = 8) {
  const { dados } = await getJson(
    `${CAMARA_BASE}/proposicoes?idDeputadoAutor=${camaraId}&siglaTipo=PL,PEC&ordem=DESC&ordenarPor=id&itens=${limit}`
  );
  return (dados || []).map((p) => ({
    id: p.id,
    type: p.siglaTipo,
    number: p.numero,
    year: p.ano,
    summary: p.ementa,
    date: p.dataApresentacao,
    url: `https://www.camara.leg.br/proposicoesWeb/fichadetramitacao?idProposicao=${p.id}`,
  }));
}

export async function deputyExpenses(camaraId, limit = 100) {
  const { dados } = await getJson(
    `${CAMARA_BASE}/deputados/${camaraId}/despesas?idLegislatura=${currentLegislature()}&itens=${limit}&ordem=DESC&ordenarPor=dataDocumento`
  );
  return (dados || []).map((d) => ({
    year: d.ano,
    month: d.mes,
    type: d.tipoDespesa,
    supplier: d.nomeFornecedor,
    cnpjCpf: d.cnpjCpfFornecedor,
    docNumber: d.numDocumento,
    date: d.dataDocumento,
    ...ceapNet(d.valorDocumento, d.valorLiquido),
    receiptUrl: d.urlDocumento,
  }));
}

export async function votesOf(votingId) {
  const { dados } = await getJson(`${CAMARA_BASE}/votacoes/${votingId}/votos`);
  return dados || [];
}

// Projeto a que a votação se refere: a lista de votações só diz o que foi decidido ("Rejeitado o requerimento…").
// É um complemento: sem resposta, a votação aparece só com o texto oficial (null), sem insistir quatro vezes.
export async function votingMatter(votingId) {
  try {
    const { dados } = await getJson(`${CAMARA_BASE}/votacoes/${votingId}`, {}, 2);
    return matterOf(dados?.proposicoesAfetadas);
  } catch {
    return null;
  }
}

export function matterOf(affected) {
  const list = (affected || []).filter((p) => p?.siglaTipo && p.numero);
  if (!list.length) return null;
  const [p] = list;
  return {
    code: `${p.siglaTipo} ${p.numero}${p.ano ? `/${p.ano}` : ''}${list.length > 1 ? ` e mais ${list.length - 1}` : ''}`,
    summary: String(p.ementa || '').replace(/\s+/g, ' ').trim(),
  };
}

export async function votingDetail(votingId) {
  const { dados } = await getJson(`${CAMARA_BASE}/votacoes/${votingId}`);
  return dados;
}

export async function votingOrientations(votingId) {
  const { dados } = await getJson(`${CAMARA_BASE}/votacoes/${votingId}/orientacoes`);
  return dados || [];
}

// `enough` encerra a leitura antes do fim quando as páginas já lidas bastam.
async function camaraPages(makeUrl, maxPages, enough = () => false) {
  const first = await getJson(makeUrl(1));
  const pages = [first.dados || []];
  if (pages[0].length < 100 || enough(pages)) return pages;
  for (let start = 2; start <= maxPages; start += 2) {
    const batch = [];
    for (let page = start; page < start + 2 && page <= maxPages; page++) batch.push(getJson(makeUrl(page)));
    const results = await Promise.all(batch);
    for (const result of results) pages.push(result.dados || []);
    if (results.some((result) => (result.dados || []).length < 100) || enough(pages)) break;
  }
  return pages;
}

// Sem dataFim, a API não chega até hoje: devolve só o começo do período. Com dataFim, recusa mais de 3 meses.
const VOTING_WINDOW_DAYS = 30;
const VOTING_WINDOWS = 6;
// Um mês de fim de ano passa de 1.200 votações, quase todas simbólicas.
const VOTING_MAX_PAGES = 20;
const isNominal = (v) => v.aprovacao !== null && /Sim:\s*\d+/.test(v.descricao || '');

// Votações nominais do Plenário (a descrição traz o placar "Sim: N; Não: N"), mais recentes primeiro.
export async function recentNominalVotings(limit = 20) {
  const day = (back) => new Date(Date.now() - back * 86400000).toISOString().slice(0, 10);
  const found = new Map();
  for (let w = 0; w < VOTING_WINDOWS && found.size < limit; w++) {
    const until = day(w * VOTING_WINDOW_DAYS);
    const since = day((w + 1) * VOTING_WINDOW_DAYS - 1);
    const pages = await camaraPages(
      (page) => `${CAMARA_BASE}/votacoes?ordem=DESC&ordenarPor=dataHoraRegistro&itens=100&pagina=${page}&idOrgao=180&dataInicio=${since}&dataFim=${until}`,
      VOTING_MAX_PAGES,
      (read) => found.size + read.flat().filter(isNominal).length >= limit
    );
    for (const v of pages.flat()) if (isNominal(v)) found.set(v.id, v);
  }
  return [...found.values()].slice(0, limit);
}

// Sessões deliberativas do Plenário já encerradas nos últimos 90 dias.
export async function recentPlenarySessions(limit = 15) {
  const iso = (d) => d.toISOString().slice(0, 10);
  const now = new Date();
  const { dados } = await getJson(
    `${CAMARA_BASE}/eventos?dataInicio=${iso(new Date(now.getTime() - 90 * 86400000))}&dataFim=${iso(now)}&codTipoEvento=110&itens=100&ordem=DESC&ordenarPor=dataHoraInicio`
  );
  return (dados || [])
    .filter((e) => /encerrada/i.test(e.situacao || '') && e.orgaos?.some((o) => o.sigla === 'PLEN'))
    // a API ignora ordem=DESC em eventos: sem isto, o corte ficaria com as sessões mais antigas
    .sort((a, b) => String(b.dataHoraInicio).localeCompare(String(a.dataHoraInicio)))
    .slice(0, limit)
    .map((e) => ({ id: e.id, date: e.dataHoraInicio?.slice(0, 10), description: e.descricao }));
}

// Blocos e federações partidárias da legislatura atual (nome lista os partidos membros).
export async function legislatureBlocs() {
  const { dados } = await getJson(`${CAMARA_BASE}/blocos?idLegislatura=${currentLegislature()}&itens=50`);
  return (dados || []).map((b) => ({ id: b.id, name: b.nome, federation: !!b.federacao }));
}

export async function sessionAttendees(eventId) {
  const { dados } = await getJson(`${CAMARA_BASE}/eventos/${eventId}/deputados`);
  return dados || [];
}

let deputiesCache = null;
let deputiesCacheAt = 0;

// Todos os deputados em exercício: a API entrega até 100 por página (≈ 6 páginas), então a lista é montada uma vez.
export async function allDeputies() {
  if (deputiesCache && Date.now() - deputiesCacheAt < CACHE_TTL_MS) return deputiesCache;
  try {
    const data = await staticJson('/src/data/deputados.json');
    if (Array.isArray(data?.deputados) && data.deputados.length >= 500) {
      // O mandato é o da legislatura da lista, não o de hoje: depois da posse, a lista antiga aparece como encerrada.
      const mandate = legislatureMandate(data.legislatura || currentLegislature(new Date(`${data.geradoEm}T12:00:00`)));
      deputiesCache = data.deputados.map((d) => ({ ...d, mandate }));
      deputiesCacheAt = Date.now();
      return deputiesCache;
    }
  } catch {
    // arquivo ausente ou inválido: a consulta à API continua sendo a reserva
  }
  const list = [];
  const pages = await camaraPages(
    (page) => `${CAMARA_BASE}/deputados?itens=100&pagina=${page}&ordem=ASC&ordenarPor=nome`,
    10
  );
  for (const dados of pages) {
    list.push(...dados);
    if (dados.length < 100) break;
  }
  deputiesCache = list.map((d) => ({
    camaraId: d.id,
    name: d.nome,
    party: d.siglaPartido,
    uf: d.siglaUf,
    photo: d.urlFoto,
    mandate: legislatureMandate(d.idLegislatura || currentLegislature()),
  }));
  deputiesCacheAt = Date.now();
  return deputiesCache;
}

/* ================= SENADO FEDERAL ================= */

let senatorsCache = null;
let senatorsCacheAt = 0;

export async function allSenators() {
  if (senatorsCache && Date.now() - senatorsCacheAt < CACHE_TTL_MS) return senatorsCache;
  try {
    const packed = await staticJson('/src/data/senadores.json');
    if (Array.isArray(packed?.senadores) && packed.senadores.length >= 70) {
      senatorsCache = packed.senadores;
      senatorsCacheAt = Date.now();
      return senatorsCache;
    }
  } catch {
    // arquivo ausente ou inválido: a consulta à API continua sendo a reserva
  }
  const data = await getJson(`${SENADO_BASE}/senador/lista/atual.json`);
  const list = data?.ListaParlamentarEmExercicio?.Parlamentares?.Parlamentar || [];
  senatorsCache = list.map((item) => {
    const id = item.IdentificacaoParlamentar;
    const man = item.Mandato;
    const leg2 = man?.SegundaLegislaturaDoMandato;
    const leg1 = man?.PrimeiraLegislaturaDoMandato;
    const end = leg2?.DataFim || leg1?.DataFim || '2027-01-31';
    const start = leg1?.DataInicio || '2023-02-01';

    return {
      senadoId: id.CodigoParlamentar,
      name: id.NomeParlamentar,
      fullName: id.NomeCompletoParlamentar,
      party: id.SiglaPartidoParlamentar,
      uf: id.UfParlamentar,
      photo: id.UrlFotoParlamentar,
      email: id.EmailParlamentar,
      mandate: [start, end],
    };
  });
  senatorsCacheAt = Date.now();
  return senatorsCache;
}

/** Dia em que o app gerou a lista de deputados ou senadores. Nulo quando ela veio direto da API. */
export async function congressListDate(house) {
  try {
    return (await staticJson(`/src/data/${house === 'camara' ? 'deputados' : 'senadores'}.json`)).geradoEm || null;
  } catch {
    return null;
  }
}

export async function searchSenators(query) {
  const list = await allSenators();
  const q = query.trim().toLowerCase();
  if (!q) return list.slice(0, 8);
  return list
    .filter((s) => s.name.toLowerCase().includes(q) || s.uf.toLowerCase() === q || s.party.toLowerCase().includes(q))
    .slice(0, 8);
}

// Janela padrão das consultas ao Senado: mesmas datas => mesma URL => resposta reaproveitada do cache.
export const SENATE_WINDOW_DAYS = 180;
export function senateWindow() {
  const iso = (d) => d.toISOString().slice(0, 10);
  const now = new Date();
  return { since: iso(new Date(now.getTime() - SENATE_WINDOW_DAYS * 86400000)), until: iso(now) };
}

const SENATE_RESULT = { A: 'Aprovado', R: 'Rejeitado' };

// Votações nominais recentes de um senador (endpoint /votacao; o antigo /senador/{id}/votacoes está obsoleto).
export async function senatorVotes(senadoId, limit = 10) {
  try {
    const { since, until } = senateWindow();
    const votings = await senateNominalVotings(since, until);
    const id = Number(senadoId);
    return votings
      .map((v) => {
        const mine = (v.votos || []).find((x) => x.codigoParlamentar === id);
        if (!mine || mine.siglaVotoParlamentar === 'NA') return null;
        const secret = v.votacaoSecreta === 'S';
        const tally = (label) => (v.votos || []).filter((x) => x.siglaVotoParlamentar === label).length;
        return {
          code: v.codigoSessaoVotacao,
          matter: v.identificacao || 'Matéria',
          summary: v.ementa || v.descricaoVotacao || '',
          date: v.dataSessao || '',
          result: SENATE_RESULT[v.resultadoVotacao] || v.resultadoVotacao || '',
          secret,
          vote: secret && mine.siglaVotoParlamentar === 'Votou' ? 'Voto secreto' : mine.descricaoVotoParlamentar || mine.siglaVotoParlamentar,
          yes: v.totalVotosSim ?? tally('Sim'),
          no: v.totalVotosNao ?? tally('Não'),
        };
      })
      .filter(Boolean)
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))
      .slice(0, limit);
  } catch (err) {
    console.warn(`Erro ao carregar votações do senador ${senadoId}:`, err);
    throw err;
  }
}

// Resumo da cota dos senadores (CEAPS), gerado por scripts/build-ceaps.mjs: a API do Senado devolve ~10 MB por ano
// e não filtra por senador, então o app lê este resumo. A data de geração aparece na tela.
export const loadCeaps = () => staticJson('/src/data/ceaps.json');
export async function senatorCeaps(senadoId) {
  const data = await loadCeaps();
  const s = data.senadores[String(senadoId)];
  return s ? { ...s, geradoEm: data.geradoEm, ultimaDespesa: data.ultimaDespesa, limite: data.limiteDespesaGrande } : null;
}

// Comissões em que o senador atua hoje (sem data de fim), com a função (titular, suplente, presidente...).
export async function senatorCommittees(senadoId) {
  const data = await getJson(`${SENADO_BASE}/senador/${senadoId}/comissoes.json`);
  const raw = data?.MembroComissaoParlamentar?.Parlamentar?.MembroComissoes?.Comissao;
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  return list
    .filter((c) => !c.DataFim)
    .map((c) => ({
      code: c.IdentificacaoComissao?.CodigoComissao,
      acronym: c.IdentificacaoComissao?.SiglaComissao || '',
      name: c.IdentificacaoComissao?.NomeComissao || '',
      house: c.IdentificacaoComissao?.SiglaCasaComissao || '',
      role: c.DescricaoParticipacao || '',
      since: c.DataInicio || '',
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

// Votações nominais do Plenário do Senado com a situação de cada senador (voto, presença, licença...).
export async function senateNominalVotings(sinceIso, untilIso) {
  const list = await getJson(`${SENADO_BASE}/votacao?dataInicio=${sinceIso}&dataFim=${untilIso}`);
  return Array.isArray(list) ? list : [];
}

// Orientações de bancada (liderança) por votação, para o mesmo período.
export async function senateOrientations(sinceIso, untilIso) {
  const compact = (d) => d.replaceAll('-', '');
  const data = await getJson(`${SENADO_BASE}/plenario/votacao/orientacaoBancada/${compact(sinceIso)}/${compact(untilIso)}`);
  return data?.votacoes || [];
}

/* ================= AGENDA LEGISLATIVA (CÂMARA) ================= */

// Próximos eventos oficiais da Câmara (sessões e reuniões de comissão) nos próximos 7 dias.
export async function upcomingAgenda(limit = 5) {
  const iso = (d) => d.toISOString().slice(0, 10);
  const now = new Date();
  const end = new Date(now.getTime() + 7 * 86400000);
  const { dados } = await getJson(
    `${CAMARA_BASE}/eventos?dataInicio=${iso(now)}&dataFim=${iso(end)}&ordem=ASC&ordenarPor=dataHoraInicio&itens=100`
  );
  const rank = (e) => (/Deliberativa/.test(e.descricaoTipo || '') && !/N[ãa]o/.test(e.descricaoTipo || '') ? 0 : 1);
  return (dados || [])
    .filter((e) => !/cancelad/i.test(e.situacao || ''))
    .map((e, i) => ({ e, i }))
    .sort((a, b) => rank(a.e) - rank(b.e) || a.i - b.i)
    .slice(0, limit)
    .map(({ e }) => ({
      id: e.id,
      start: e.dataHoraInicio,
      type: e.descricaoTipo,
      description: e.descricao,
      organ: e.orgaos?.[0]?.sigla || '',
      organName: e.orgaos?.[0]?.nome || '',
      place: e.localCamara?.nome || e.localExterno || '',
      url: `https://www.camara.leg.br/evento-legislativo/${e.id}`,
    }))
    .sort((a, b) => String(a.start).localeCompare(String(b.start)));
}

/* ================= ATOS DO EXECUTIVO / MEDIDAS PROVISÓRIAS ================= */

export async function recentProvisionalMeasures(limit = 10) {
  const { dados } = await getJson(
    `${CAMARA_BASE}/proposicoes?siglaTipo=MPV&ordem=DESC&ordenarPor=id&itens=${limit}`
  );
  return (dados || []).map((p) => ({
    id: p.id,
    type: p.siglaTipo,
    number: p.numero,
    year: p.ano,
    summary: p.ementa,
    date: p.dataApresentacao,
    url: `https://www.camara.leg.br/proposicoesWeb/fichadetramitacao?idProposicao=${p.id}`,
  }));
}

/* ================= FEDERAÇÃO COMPLETA: 27 ASSEMBLEIAS & 26 CAPITAIS ================= */

const stateDepCache = new Map();

export async function allStateDeputies(uf) {
  const key = String(uf || '')
    .toLowerCase()
    .trim();
  if (!/^[a-z]{2}$/.test(key)) throw new Error('UF obrigatória para deputados estaduais');
  if (stateDepCache.has(key)) return stateDepCache.get(key);
  // Até 31/01/2027 a lista pública é a de quem foi eleito em 2022. Os eleitos de 2026 ficam em /eleitos.
  const path = beforeInauguration('dep-estadual')
    ? `/src/data/states/${key}.json`
    : `/src/data/eleitos/states/${key}.json`;
  const data = await staticJson(path);
  stateDepCache.set(key, data);
  return data;
}

export async function electedStateDeputies(uf) {
  const key = String(uf || '')
    .toLowerCase()
    .trim();
  if (!/^[a-z]{2}$/.test(key)) throw new Error('UF obrigatória para deputados estaduais');
  if (!beforeInauguration('dep-estadual')) return [];
  return staticJson(`/src/data/eleitos/states/${key}.json`);
}

export async function searchStateDeputies(uf, query = '') {
  const list = await allStateDeputies(uf);
  const q = query.trim().toLowerCase();
  if (!q) return list.slice(0, 16);
  return list.filter(
    (d) =>
      d.name.toLowerCase().includes(q) ||
      d.party.toLowerCase().includes(q) ||
      (d.baseEleitoral && d.baseEleitoral.toLowerCase().includes(q)) ||
      (d.areaAtuacao && d.areaAtuacao.toLowerCase().includes(q))
  ).slice(0, 16);
}

const capitalCouncilCache = new Map();

export async function allCapitalCouncilors(uf) {
  const key = String(uf || '')
    .toLowerCase()
    .trim();
  if (!/^[a-z]{2}$/.test(key)) throw new Error('UF obrigatória para vereadores da capital');
  if (capitalCouncilCache.has(key)) return capitalCouncilCache.get(key);
  const data = await staticJson(`/src/data/capitais/${key}.json`);
  capitalCouncilCache.set(key, data);
  return data;
}

export async function searchCapitalCouncilors(uf, query = '') {
  const list = await allCapitalCouncilors(uf);
  const q = query.trim().toLowerCase();
  if (!q) return list.slice(0, 16);
  return list.filter(
    (c) =>
      c.name.toLowerCase().includes(q) ||
      c.party.toLowerCase().includes(q) ||
      (c.baseEleitoral && c.baseEleitoral.toLowerCase().includes(q)) ||
      (c.city && c.city.toLowerCase().includes(q)) ||
      (c.areaAtuacao && c.areaAtuacao.toLowerCase().includes(q))
  ).slice(0, 16);
}

/* ================= EXECUTIVO E TRIBUNAIS SUPERIORES (arquivos estáticos) ================= */

const staticCache = new Map();
const staticPending = new Map();
async function staticJson(path) {
  if (staticCache.has(path)) return staticCache.get(path);
  if (staticPending.has(path)) return staticPending.get(path);
  const work = (async () => {
    const res = await fetch(path);
    if (!res.ok) throw new Error(`Falha ao carregar ${path}`);
    const data = await res.json();
    staticCache.set(path, data);
    return data;
  })().finally(() => staticPending.delete(path));
  staticPending.set(path, work);
  return work;
}

// Presidente, governadores e prefeitos das capitais (TSE, com os ocupantes atuais por cima: scripts/build-executive-data.mjs).
// O arquivo principal traz quem está no cargo até a posse. Os eleitos de 2026 entram em 5/01/2027 (Presidência) e
// 6/01/2027 (governos estaduais), como manda a EC 111/2021; os prefeitos seguem o ciclo de 2024.
export async function loadExecutive() {
  const current = await staticJson('/src/data/executivo.json');
  if (beforeInauguration('presidente')) return current;
  const next = await staticJson('/src/data/eleitos/executivo.json');
  const sworn = (rows) => rows.map((p) => ({ ...p, situacao: afterInaugurationStatus(p.situacao) }));
  if (beforeInauguration('governador')) return { ...current, presidente: sworn(next.presidente) };
  return {
    ...next,
    presidente: sworn(next.presidente),
    governadores: sworn(next.governadores),
    prefeitos: current.prefeitos,
    consultadoEm: next.consultadoEm || current.consultadoEm,
    fonteOcupantes: next.fonteOcupantes || current.fonteOcupantes,
  };
}

// Quem entra e quem sai nas posses de 2027 (scripts/build-posse.mjs).
export const loadPosse = () => staticJson('/src/data/eleitos/posse.json');

export async function loadElectedExecutive() {
  if (!beforeInauguration('governador') && !beforeInauguration('presidente')) return null;
  return staticJson('/src/data/eleitos/executivo.json');
}

export const transitionNote = (role) => {
  if (!beforeInauguration(role)) return '';
  const [year, month, day] = inaugurationDay(role).split('-');
  return `Esta lista mostra quem está no cargo hoje. Os eleitos de 2026 tomam posse em ${day === '01' ? '1º' : Number(day)}/${month}/${year}.`;
};

export { isoDay };
export const loadStf = () => loadCourt('stf');
export function loadCourt(key) {
  const court = courtByKey(key);
  if (!court) throw new Error(`Tribunal desconhecido: ${key}`);
  return staticJson(court.dataPath);
}

/* ================= CIDADES-POLO (as duas maiores economias de cada estado, fora a capital) ================= */

// Catálogo com PIB, população e posição no estado (IBGE), de capitais e polos: scripts/build-cidades.mjs.
export const loadCidades = () => staticJson('/src/data/cidades.json');
// Prefeitos dos polos (TSE 2024), no mesmo formato dos prefeitos das capitais.
export const loadPoloMayors = () => staticJson('/src/data/prefeitos-cidades.json');

const poloCouncilCache = new Map();
export async function poloCouncilors(uf) {
  const key = String(uf || '').toLowerCase();
  if (!/^[a-z]{2}$/.test(key) || key === 'df') return [];
  if (poloCouncilCache.has(key)) return poloCouncilCache.get(key);
  const data = await staticJson(`/src/data/cidades/${key}.json`);
  poloCouncilCache.set(key, data);
  return data;
}

export async function cityFacts(uf, name) {
  const { cidades } = await loadCidades();
  return cidades.find((c) => c.uf === uf && c.nome === name) || null;
}

/* ================= DADOS ELEITORAIS DO TSE (DIVULGACANDCONTAS) ================= */

// Usa apenas dados reais vindos do TSE (p.tse, gerado por scripts/build-regional-data.mjs).
// Para parlamentares sem registro local (Câmara/Senado/manual) os campos ficam nulos e a
// interface aponta para a ficha oficial no DivulgaCandContas.
export function getTseElectoralProfile(p) {
  const t = p.tse || null;
  const coalition = t?.coalition && t.coalition !== 'PARTIDO ISOLADO' ? t.coalition : null;
  return {
    available: !!t,
    electionYear: t?.year ?? null,
    status: t?.status ?? null,
    ballotNumber: t?.ballotNumber ?? null,
    electoralCoalition: coalition,
    isolatedParty: t?.coalition === 'PARTIDO ISOLADO',
    declaredAssets: t?.declaredAssets ?? null,
    tseUrl: p.pageUrl && p.pageUrl.includes('divulgacandcontas') ? p.pageUrl : 'https://divulgacandcontas.tse.jus.br/divulga/',
  };
}

/* ================= GASTOS POR PODER ================= */

// Despesa com pessoal por Poder de cada ente (RGF, Siconfi), gerada por scripts/build-poderes.mjs.
export const loadPoderes = () => staticJson('/src/data/poderes.json');
// Dotação e execução dos órgãos federais no ano (SIOP; scripts/build-orcamento-uniao.mjs).
export const loadOrcamentoUniao = () => staticJson('/src/data/orcamento-uniao.json');
// Orçamento por Poder de estados, capitais e cidades-polo (Siconfi MSC; scripts/build-orcamento-entes.mjs).
export const loadOrcamentoEntes = () => staticJson('/src/data/orcamento-entes.json');
// Indicadores do Justiça em Números (CNJ) por tribunal (scripts/build-justica-numeros.mjs).
export const loadJusticaNumeros = () => staticJson('/src/data/justica-numeros.json');

/* ================= EMENDAS PARLAMENTARES ================= */

// Emendas desde 2023 (Portal da Transparência), geradas por scripts/build-emendas.mjs: por parlamentar (emendas individuais)
// e por cidade monitorada. O dado traz o nome parlamentar do autor, não o código da Câmara ou do Senado: a ligação é pelo nome.
export const loadEmendas = () => staticJson('/src/data/emendas.json');
export const normName = (s = '') => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toUpperCase().replace(/\s+/g, ' ').trim();
const emendasMeta = (d) => ({ geradoEm: d.geradoEm, desde: d.desde, fonte: d.fonte });
export async function authorEmendas(name) {
  const d = await loadEmendas();
  const key = normName(name);
  const a = d.autores[key];
  if (!a) return null;
  // Homônimo: se outro autor do resumo começa pelo mesmo nome parlamentar, a ligação fica marcada como incerta.
  const ambiguous = Object.keys(d.autores).some((other) => other !== key && (other.startsWith(`${key} `) || key.startsWith(`${other} `)));
  return { ...a, ...emendasMeta(d), ligacao: ambiguous ? 'nome-ambiguo' : 'nome' };
}
export async function cityEmendas(ibge) {
  const d = await loadEmendas();
  const c = d.cidades[String(ibge)];
  return c ? { ...c, ...emendasMeta(d) } : { ...emendasMeta(d), vazio: true };
}

// CNPJ da prefeitura de cada capital e cidade-polo (Siconfi), para consultar os contratos no PNCP: scripts/build-cnpjs.mjs.
export const loadCnpjs = () => staticJson('/src/data/cnpjs.json');
