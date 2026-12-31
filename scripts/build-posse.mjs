// Gera src/data/eleitos/posse.json: quem entra, quem continua e quem sai nas posses de 2027.
// Eleitos: dados abertos do TSE (consulta_cand 2026). No cargo: os arquivos de src/data já publicados (Executivo,
// Câmara, Senado e, nas assembleias, os eleitos de 2022). É uma fotografia de antes das posses: depois de 01/02/2027
// as listas de "no cargo" passam a ser as novas e a comparação deixa de fazer sentido, por isso o script se recusa a rodar.
//
// Uso: node scripts/build-posse.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FEDERATION_UNITS } from '../src/data/federation.js';
import { openRemoteZip, readEntry } from './lib/remote-zip.mjs';
import { isElected, parseCsvText } from './lib/tse.mjs';
import { compare, compareSenate } from './lib/posse.mjs';
import { matchSubstitute } from './build-fotos.mjs';

const today = new Date().toISOString().slice(0, 10);
if (today >= '2027-02-01') throw new Error('As posses já começaram: posse.json é o retrato de antes delas e não se refaz.');

const data = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data');
const read = (path) => JSON.parse(readFileSync(join(data, path), 'utf8'));
const CDN = 'https://cdn.tse.jus.br/estatistica/sead/odsele/consulta_cand';

/** Linhas do TSE de um ano, por UF (BR traz a Presidência). */
async function candidates(year) {
  const zip = await openRemoteZip(`${CDN}/consulta_cand_${year}.zip`);
  const byUf = new Map();
  for (const [name, entry] of zip.entries) {
    const uf = name.match(/^consulta_cand_\d{4}_([A-Z]{2})\.csv$/)?.[1];
    if (uf) byUf.set(uf, parseCsvText(new TextDecoder('latin1').decode(await readEntry(zip, entry))));
  }
  return byUf;
}

async function getJson(url) {
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
      if (!res.ok) throw new Error(`${url} respondeu ${res.status}`);
      return await res.json();
    } catch (err) {
      if (i >= 3) throw err;
      await new Promise((r) => setTimeout(r, 1000 * (i + 1)));
    }
  }
}
async function mapLimit(list, n, fn) {
  const out = [];
  let next = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (next < list.length) { const i = next++; out[i] = await fn(list[i]); } }));
  return out;
}
const brDate = (iso) => String(iso || '').split('-').reverse().join('/');

const [now, before] = await Promise.all([candidates(2026), candidates(2022)]);
const bySq = new Map([...before.values()].flat().map((r) => [r.SQ_CANDIDATO, r]));
const elected = (uf, ...cargos) => [...new Map((now.get(uf) || []).filter((r) => isElected(r) && cargos.includes(r.DS_CARGO)).map((r) => [r.SQ_CANDIDATO, r])).values()];

// quem veio de arquivo do TSE: o registro de 2022 dá o título. Quem assumiu depois não tem ficha, mas quase sempre
// foi candidato (vice, ou presidente da Assembleia): o registro é achado pelo nome.
const fromFile = (p) => {
  const rows = before.get(p.state) || [];
  const row = bySq.get(p.tse?.sq || matchSubstitute(rows, { ...p, fullName: p.fullName || p.name.replace(/^Gov\. /, '') }));
  return { exibir: p.name.replace(/^(Dep\.|Gov\.|Presidente) /, ''), partido: p.party, nome: p.fullName || p.name, apelido: p.name, nasc: row?.DT_NASCIMENTO, titulo: row?.NR_TITULO_ELEITORAL_CANDIDATO };
};

const executive = read('executivo.json');
const deputies = read('deputados.json');
const senators = read('senadores.json');

const civil = await mapLimit(deputies.deputados, 6, async (d) => {
  const { dados } = await getJson(`https://dadosabertos.camara.leg.br/api/v2/deputados/${d.camaraId}`);
  return { exibir: d.name, partido: d.party, uf: d.uf, nome: dados.nomeCivil, apelido: d.name, nasc: brDate(dados.dataNascimento) };
});
const senate = await mapLimit(senators.senadores, 4, async (s) => {
  const json = await getJson(`https://legis.senado.leg.br/dadosabertos/senador/${s.senadoId}`);
  const basic = json.DetalheParlamentar.Parlamentar.DadosBasicosParlamentar;
  return { exibir: s.name, partido: s.party, uf: s.uf, nome: s.fullName, apelido: s.name, nasc: brDate(basic?.DataNascimento), fim: s.mandate[1] };
});

const president = [
  ...compare(executive.presidente.map(fromFile), elected('BR', 'PRESIDENTE')),
  ...compare(executive.presidente.map((p) => ({ exibir: p.vice.name, partido: p.vice.party, nome: p.vice.fullName || p.vice.name })), elected('BR', 'VICE-PRESIDENTE'))
    .map((row) => ({ ...row, vice: true })),
];

const ufs = {};
for (const { uf, totalDep } of FEDERATION_UNITS) {
  const assembly = uf === 'DF' ? 'DEPUTADO DISTRITAL' : 'DEPUTADO ESTADUAL';
  const others = [...elected(uf, 'GOVERNADOR', 'VICE-GOVERNADOR', 'SENADOR', 'DEPUTADO FEDERAL', assembly), ...elected('BR', 'PRESIDENTE', 'VICE-PRESIDENTE')];
  const count = (list, n, what) => { if (list.length !== n) throw new Error(`${uf}: ${list.length} eleitos para ${what}, esperava ${n}`); return list; };
  ufs[uf] = {
    governador: compare(executive.governadores.filter((p) => p.state === uf).map(fromFile), count(elected(uf, 'GOVERNADOR'), 1, 'governador'), others),
    senado: compareSenate(senate.filter((s) => s.uf === uf), count(elected(uf, 'SENADOR'), 2, 'senador'), others),
    camara: compare(civil.filter((d) => d.uf === uf), elected(uf, 'DEPUTADO FEDERAL'), others),
    assembleia: compare(read(`states/${uf.toLowerCase()}.json`).map(fromFile), count(elected(uf, assembly), totalDep, 'assembleia'), others),
  };
}
const federal = Object.values(ufs).flatMap((u) => u.camara).filter((r) => r.s !== 'sai').length;
if (federal !== 513) throw new Error(`${federal} deputados federais eleitos, esperava 513`);

const out = {
  geradoEm: today,
  noCargoEm: [executive.consultadoEm, deputies.geradoEm, senators.geradoEm].sort()[0],
  fonte: 'TSE (eleições de 2022 e 2026), Câmara dos Deputados e Senado Federal',
  presidencia: president,
  uf: ufs,
};
writeFileSync(join(data, 'eleitos', 'posse.json'), `${JSON.stringify(out)}\n`);

for (const cargo of ['governador', 'senado', 'camara', 'assembleia']) {
  const rows = Object.values(ufs).flatMap((u) => u[cargo]);
  const total = (s) => rows.filter((r) => r.s === s).length;
  console.log(cargo, 'entram', total('entra'), 'continuam', total('continua'), 'saem', total('sai'), 'seguem', total('segue'), 'com destino', rows.filter((r) => r.para).length);
}
console.log('presidência', JSON.stringify(president));
