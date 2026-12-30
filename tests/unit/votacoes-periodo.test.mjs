// Períodos das consultas ao vivo da Câmara: a tela promete "as mais recentes".
import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { clearLiveCache, recentNominalVotings, recentPlenarySessions } from '../../src/api.js';

const DAY = 86400000;
let real;
let urls;
beforeEach(() => { real = globalThis.fetch; urls = []; clearLiveCache(); });
afterEach(() => { globalThis.fetch = real; });

const serve = (reply) => {
  globalThis.fetch = async (url) => {
    urls.push(new URL(url));
    return { ok: true, status: 200, headers: new Headers(), json: async () => ({ dados: reply(new URL(url)) }) };
  };
};
const symbolic = (n) => Array.from({ length: n }, (_, i) => ({ id: `s${i}`, descricao: 'Aprovada a Redação Final.', aprovacao: 1 }));
const nominal = (id) => ({ id, descricao: 'Mantido o texto. Sim: 10; Não: 5; Total: 15.', aprovacao: 1 });

test('toda consulta de votações tem data final, começa em hoje e cabe no limite de 3 meses da API', async () => {
  serve(() => []);
  assert.deepEqual(await recentNominalVotings(5), []);
  const today = new Date().toISOString().slice(0, 10);
  assert.equal(urls[0].searchParams.get('dataFim'), today);
  let previousStart = null;
  for (const u of urls) {
    const from = Date.parse(u.searchParams.get('dataInicio'));
    const to = Date.parse(u.searchParams.get('dataFim'));
    assert.ok(to >= from && to - from <= 89 * DAY, u.search);
    if (previousStart != null) assert.equal(to, previousStart - DAY, 'sem buraco nem sobreposição entre períodos');
    previousStart = from;
  }
  assert.ok(Date.now() - previousStart >= 179 * DAY);
});

test('continua além da sexta página quando o mês é quase todo de votações simbólicas', async () => {
  serve((u) => {
    const page = Number(u.searchParams.get('pagina'));
    return page < 9 ? symbolic(100) : page === 9 ? [nominal('a'), nominal('b'), ...symbolic(98)] : symbolic(100);
  });
  assert.deepEqual((await recentNominalVotings(2)).map((v) => v.id), ['a', 'b']);
  assert.equal(new Set(urls.map((u) => u.searchParams.get('dataFim'))).size, 1);
});

test('passa ao período anterior só quando faltam votações, e não repete a mesma votação', async () => {
  const today = new Date().toISOString().slice(0, 10);
  serve((u) => (u.searchParams.get('dataFim') === today ? [nominal('nova')] : [nominal('nova'), nominal('antiga')]));
  assert.deepEqual((await recentNominalVotings(2)).map((v) => v.id), ['nova', 'antiga']);
});

test('presença usa as sessões mais recentes mesmo com a API em ordem crescente', async () => {
  const session = (d) => ({ id: d, dataHoraInicio: `2026-12-${d}T10:00`, situacao: 'Encerrada', orgaos: [{ sigla: 'PLEN' }] });
  serve(() => ['01', '02', '03', '04'].map(session));
  assert.deepEqual((await recentPlenarySessions(2)).map((s) => s.date), ['2026-12-04', '2026-12-03']);
});
