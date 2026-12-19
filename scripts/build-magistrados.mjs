// Naturalidade e foto dos magistrados/conselheiros em stj/tst/stm/tse/cnj.
// Espelha a lógica do STF (Wikidata + Commons), com descoberta automática do QID quando
// não há entrada em scripts/magistrados-fontes.json. Retrato via scripts/lib/portrait.mjs
// (ImageMagick ou Pillow).
//
// Uso:
//   node scripts/build-magistrados.mjs              # todos os tribunais
//   node scripts/build-magistrados.mjs stj tse       # só estes
//   node scripts/build-magistrados.mjs --force       # refaz foto mesmo se já existir
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { commonsInfo, download } from './lib/commons.mjs';
import { toPortrait } from './lib/portrait.mjs';
import { birthplace } from './build-stf.mjs';
import { readJson } from './build-fotos.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const UA = { 'User-Agent': 'MonitorCidadao/1.0 (https://github.com/klivfy/Cola-Cidada; contato@klivfy.com.br)' };
const COURTS = ['stj', 'tst', 'stm', 'tse', 'cnj'];
const FREE = /^(Public domain|CC0|CC BY(-SA)?|Attribution)/i;

const args = process.argv.slice(2);
const force = args.includes('--force');
const only = args.filter((a) => !a.startsWith('--'));
const courts = only.length ? only : COURTS;

const entity = async (id) =>
  (await (await fetch(`https://www.wikidata.org/wiki/Special:EntityData/${id}.json`, { headers: UA, signal: AbortSignal.timeout(60000) })).json())
    .entities[id];
const claim = (e, p) => e.claims?.[p]?.[0]?.mainsnak?.datavalue?.value;
const claims = (e, p) => (e.claims?.[p] || []).map((c) => c.mainsnak?.datavalue?.value).filter(Boolean);

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function wdSearch(name) {
  const url =
    'https://www.wikidata.org/w/api.php?' +
    new URLSearchParams({ action: 'wbsearchentities', search: name, language: 'pt', uselang: 'pt', format: 'json', limit: '8' });
  await sleep(350);
  const data = await (await fetch(url, { headers: UA, signal: AbortSignal.timeout(60000) })).json();
  return data.search || [];
}

function displayName(m) {
  return String(m.fullName || m.name || '')
    .replace(/^(Min\.|Cons\.)\s+/i, '')
    .trim();
}

function personKey(m) {
  return displayName(m)
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function natOk(n) {
  return n && typeof n.uf === 'string' && /^[A-Z]{2}$/.test(n.uf) && typeof n.cidade === 'string' && n.cidade.trim().length > 1;
}

function loadFontes() {
  const path = join(root, 'scripts', 'magistrados-fontes.json');
  if (!existsSync(path)) return {};
  return JSON.parse(readFileSync(path, 'utf8'));
}

/** Heurística: humano BR com cargo judicial/político, ou descrição com ministro/conselheiro. */
function scoreHit(hit, name) {
  const desc = `${hit.description || ''} ${hit.label || ''}`.toLowerCase();
  let s = 0;
  if (/ministro|ministra|conselheiro|conselheira|jurista|magistrad|desembargador|advogad|ju[ií]z/.test(desc)) s += 5;
  if (/brasil|brazilian|brasileir/.test(desc)) s += 2;
  if (hit.label && personKey({ name: hit.label }) === personKey({ name })) s += 3;
  return s;
}

async function resolveQid(m, fontes) {
  const f = fontes[m.id];
  if (f?.qid) return f.qid;
  const name = displayName(m);
  const hits = await wdSearch(name);
  const ranked = hits
    .map((h) => ({ h, s: scoreHit(h, name) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s);
  if (ranked[0]) return ranked[0].h.id;
  // fallback: primeiro resultado se o rótulo bate forte
  for (const h of hits) {
    if (personKey({ name: h.label || '' }) === personKey({ name })) return h.id;
  }
  return null;
}

async function fillNaturalidade(m, person) {
  if (natOk(m.naturalidade) && !force) return false;
  const nat = await birthplace(person);
  if (!natOk(nat)) return false;
  m.naturalidade = nat;
  return true;
}

function nameTokens(name) {
  const stop = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'junior', 'jr', 'neto', 'filho', 'min', 'cons']);
  return personKey({ name })
    .split('-')
    .filter((t) => t.length > 2 && !stop.has(t));
}

/** Exige que o nome do arquivo do Commons compartilhe tokens com a pessoa (evita PDF/terceiros). */
function arquivoCombinaComPessoa(arquivo, m) {
  const tokens = nameTokens(displayName(m));
  if (!tokens.length) return false;
  const file = personKey({ name: String(arquivo || '').replace(/\.[^.]+$/, '') });
  const hit = tokens.filter((t) => file.includes(t)).length;
  return hit >= (tokens.length >= 2 ? 2 : 1);
}

async function fillPhoto(m, person, court, fontes) {
  if (m.photo && existsSync(join(root, m.photo.replace(/^\//, ''))) && !force) return false;
  const f = fontes[m.id] || {};
  let arquivo = f.arquivo;
  if (!arquivo) {
    const img = claim(person, 'P18');
    if (typeof img !== 'string') return false;
    arquivo = img;
  }
  if (!arquivoCombinaComPessoa(arquivo, m) && !f.arquivo) {
    console.log('  skip arquivo sem nome', m.id, arquivo);
    return false;
  }
  if (/\.pdf$/i.test(arquivo)) {
    console.log('  skip PDF', m.id, arquivo);
    return false;
  }
  const info = await commonsInfo(arquivo, 1280);
  if (!FREE.test(info.licenca || '')) {
    console.log('  skip licença', m.id, info.licenca);
    return false;
  }
  mkdirSync(join(root, 'fotos', court), { recursive: true });
  const fname = m.id.replace(new RegExp(`^${court}-`), '') + '.jpg';
  const rel = `/fotos/${court}/${fname}`;
  const jpeg = await download(info.miniatura);
  writeFileSync(join(root, rel.replace(/^\//, '')), toPortrait(jpeg, f.recorte));
  m.photo = rel;
  m.fotoCredito = { autor: info.autor || 'Wikimedia Commons', licenca: info.licenca, url: info.pagina };
  return true;
}

function reuseAcross(docs) {
  const pool = new Map();
  for (const { doc } of docs) {
    for (const m of doc.obj.ministros || []) {
      if (m.photo && natOk(m.naturalidade)) pool.set(personKey(m), m);
      else if (m.photo) pool.set(personKey(m), m);
    }
  }
  let n = 0;
  for (const { doc } of docs) {
    for (const m of doc.obj.ministros || []) {
      const src = pool.get(personKey(m));
      if (!src || src === m) continue;
      if (!m.photo && src.photo) {
        m.photo = src.photo;
        if (src.fotoCredito) m.fotoCredito = src.fotoCredito;
        n++;
      }
      if (!natOk(m.naturalidade) && natOk(src.naturalidade)) {
        m.naturalidade = src.naturalidade;
        n++;
      }
    }
  }
  return n;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const fontes = loadFontes();
  const docs = [];
  for (const court of courts) {
    if (!COURTS.includes(court)) throw new Error(`tribunal desconhecido: ${court}`);
    const path = join(root, 'src', 'data', `${court}.json`);
    const doc = readJson(path);
    docs.push({ court, path, doc });
    console.log(`\n== ${court.toUpperCase()} (${doc.obj.ministros.length}) ==`);
    let photos = 0;
    let nats = 0;
    for (const m of doc.obj.ministros) {
      try {
        const qid = await resolveQid(m, fontes);
        if (!qid) {
          console.log('  sem QID', m.id);
          continue;
        }
        await sleep(200);
        const person = await entity(qid);
        if (await fillNaturalidade(m, person)) {
          nats++;
          console.log('  nat', m.id, `${m.naturalidade.cidade}/${m.naturalidade.uf}`);
        }
        if (await fillPhoto(m, person, court, fontes)) {
          photos++;
          console.log('  foto', m.id, m.fotoCredito.licenca);
        }
      } catch (e) {
        console.log('  fail', m.id, e.message || e);
      }
    }
    doc.obj.fonteNaturalidade =
      'Wikidata (CC0); fotos do Wikimedia Commons quando a licença é livre (créditos em cada pessoa)';
    doc.obj.consultadoEm = new Date().toISOString().slice(0, 10);
    console.log(`  +${photos} fotos, +${nats} naturalidades`);
  }
  const reused = reuseAcross(docs);
  console.log(`\nreuso cruzado: ${reused}`);
  for (const { path, doc } of docs) writeFileSync(path, JSON.stringify(doc.obj, null, doc.indent) + doc.nl);
}
