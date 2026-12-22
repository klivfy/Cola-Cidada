// Copia os dados públicos do PWA (../src/data) e as imagens (../fotos, ../partidos, ../bandeiras) para o app nativo, que
// não enxerga arquivos fora de expo-app/. Rode depois de atualizar os dados do PWA, e antes de abrir ou compilar o app:
//   node scripts/sync-data.mjs
// Os dados e o índice das imagens (src/data) vão para o git; as cópias das imagens (assets/fotos e assets/simbolos) não:
// são geradas aqui a cada rodada (o EAS roda este script antes de compilar).
// O teste src/lib/__tests__/data.test.ts falha se as cópias ficarem diferentes das originais.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const app = dirname(dirname(fileURLToPath(import.meta.url)));
const repo = dirname(app);
const from = join(repo, 'src', 'data');
const { FEDERATION_UNITS } = await import(pathToFileURL(join(from, 'federation.js')).href);
const { PARTIDOS, BANDEIRAS } = await import(pathToFileURL(join(from, 'simbolos.js')).href);

// Gere tudo no mesmo volume antes de substituir as cópias usadas pelo Expo.
const staging = mkdtempSync(join(app, '.sync-data-'));
const assets = join(staging, 'assets');
const data = join(app, 'src', 'data');
const to = join(staging, 'data');
const replacements = [
  { source: to, target: data },
  { source: join(assets, 'fotos'), target: join(app, 'assets', 'fotos') },
  { source: join(assets, 'simbolos'), target: join(app, 'assets', 'simbolos') },
];
const started = [];
let preserveStaging = false;

function writeGenerated(name, content) {
  const current = join(data, name);
  const usesCrlf = existsSync(current) && readFileSync(current, 'utf8').includes('\r\n');
  writeFileSync(join(to, name), usesCrlf ? content.replaceAll('\n', '\r\n') : content);
}

try {
  mkdirSync(to, { recursive: true });
  for (const f of ['executivo.json', 'stf.json', 'stj.json', 'tst.json', 'tse.json', 'stm.json', 'cnj.json', 'entes.json', 'cidades.json', 'prefeitos-cidades.json', 'ceaps.json', 'poderes.json', 'emendas.json', 'cnpjs.json', 'deputados.json', 'senadores.json', 'orcamento-uniao.json', 'orcamento-entes.json', 'justica-numeros.json']) cpSync(join(from, f), join(to, f));
  cpSync(join(from, 'states'), join(to, 'states'), { recursive: true });
  cpSync(join(from, 'capitais'), join(to, 'capitais'), { recursive: true });
  cpSync(join(from, 'cidades'), join(to, 'cidades'), { recursive: true });

  // federation.js é um módulo do PWA; aqui vira JSON
  writeGenerated('federation.json', JSON.stringify(FEDERATION_UNITS, null, 1));

  // Metro só empacota o que é importado de forma estática: um índice com um require por UF
  const ufs = FEDERATION_UNITS.map((u) => u.uf.toLowerCase());
  const caps = FEDERATION_UNITS.filter((u) => u.hasCouncil).map((u) => u.uf.toLowerCase());
  writeGenerated(
    'index.ts',
    `// Gerado por scripts/sync-data.mjs: não edite à mão.\n` +
      `export const STATES: Record<string, () => any[]> = {\n${ufs.map((u) => `  ${u}: () => require('./states/${u}.json'),`).join('\n')}\n};\n\n` +
      `export const CAPITALS: Record<string, () => any[]> = {\n${caps.map((u) => `  ${u}: () => require('./capitais/${u}.json'),`).join('\n')}\n};\n\n` +
      `// vereadores das cidades-polo (as duas maiores economias de cada estado, fora a capital)\n` +
      `export const POLOS: Record<string, () => any[]> = {\n${caps.map((u) => `  ${u}: () => require('./cidades/${u}.json'),`).join('\n')}\n};\n`
  );
  // bandeiras dos partidos e dos estados (com licença e autoria, em simbolos.json)
  writeGenerated('simbolos.json', JSON.stringify({ PARTIDOS, BANDEIRAS }, null, 1));

  // imagens: copia para assets/ e gera, em src/data/imagens.ts, um require por arquivo (Metro só empacota o que é estático)
  cpSync(join(repo, 'fotos'), join(assets, 'fotos'), { recursive: true });
  cpSync(join(repo, 'partidos'), join(assets, 'simbolos', 'partidos'), { recursive: true });
  cpSync(join(repo, 'bandeiras'), join(assets, 'simbolos', 'bandeiras'), { recursive: true });
  const list = (dir) => (existsSync(join(assets, dir)) ? readdirSync(join(assets, dir)).sort() : []);
  const entries = (dir) =>
    existsSync(join(assets, dir))
      ? readdirSync(join(assets, dir), { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))
      : [];
  const req = (rel) => `() => require('../../assets/${rel}')`;
  const photos = [];
  for (const court of ['stf', 'stj', 'tst', 'stm', 'cnj']) {
    for (const f of list(`fotos/${court}`).filter((name) => /\.(jpe?g|png|webp)$/i.test(name))) {
      photos.push(`fotos/${court}/${f}`);
    }
  }
  // TSE: fotos de candidatos em subpastas por ano + fotos de magistrados na raiz
  for (const ent of entries('fotos/tse')) {
    if (ent.isFile() && /\.(jpe?g|png|webp)$/i.test(ent.name)) photos.push(`fotos/tse/${ent.name}`);
    else if (ent.isDirectory()) {
      for (const f of list(`fotos/tse/${ent.name}`).filter((name) => /\.(jpe?g|png|webp)$/i.test(name))) {
        photos.push(`fotos/tse/${ent.name}/${f}`);
      }
    }
  }
  const byFile = (dir) => list(dir).map((f) => `  ${JSON.stringify(f.replace(/\.png$/, ''))}: ${req(`${dir}/${f}`)},`).join('\n');
  writeGenerated(
    'imagens.ts',
    `// Gerado por scripts/sync-data.mjs: não edite à mão.\n` +
      `// Fotos (chave = o caminho do PWA, sem a barra inicial, como em \`photo\`) e bandeiras. As cópias ficam em assets/ e não vão para o git.\n` +
      `export const PHOTOS: Record<string, () => number> = {\n${photos.map((rel) => `  ${JSON.stringify(rel)}: ${req(rel)},`).join('\n')}\n};\n\n` +
      `export const PARTY_IMAGES: Record<string, () => number> = {\n${byFile('simbolos/partidos')}\n};\n\n` +
      `export const STATE_IMAGES: Record<string, () => number> = {\n${byFile('simbolos/bandeiras')}\n};\n`
  );

  const parties = list('simbolos/partidos').length;
  const states = list('simbolos/bandeiras').length;

  for (const [index, replacement] of replacements.entries()) {
    const { source, target } = replacement;
    const backup = existsSync(target) ? join(staging, 'previous-' + index) : null;
    if (backup) renameSync(target, backup);
    const entry = { source, target, backup, installed: false };
    started.push(entry);
    renameSync(source, target);
    entry.installed = true;
  }
  console.log(`dados copiados: ${ufs.length} assembleias, ${caps.length} câmaras de capitais e de cidades-polo, executivo, STF, entes e cidades; ${photos.length} fotos, ${parties} bandeiras de partidos e ${states} de estados`);
} catch (error) {
  const recoveryErrors = [];
  for (const { source, target, backup, installed } of started.reverse()) {
    try {
      if (installed) renameSync(target, source);
      if (backup) renameSync(backup, target);
    } catch (recoveryError) {
      recoveryErrors.push(recoveryError);
    }
  }
  if (recoveryErrors.length) {
    preserveStaging = true;
    throw new AggregateError([error, ...recoveryErrors], 'Falha ao restaurar dados do Expo. Cópias em ' + staging);
  }
  throw error;
} finally {
  if (!preserveStaging) rmSync(staging, { recursive: true, force: true });
}
