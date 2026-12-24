import { copyFile, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { extname, join, posix, relative } from 'node:path';
import { APP_DESCRIPTION, APP_NAME, COMPANY_NAME, SITE_ORIGIN } from '../src/brand.js';

const output = 'dist';
const rootFiles = [
  'index.html',
  'anuncio.html',
  'sw.js',
  'manifest.webmanifest',
  'icon.svg',
  'apple-touch-icon.png',
  'og.png',
  '_headers',
  'ads.txt',
  'fonts/OFL-Public-Sans.txt',
  'fonts/OFL-Archivo.txt',
];
const directories = new Map([
  ['src', new Set(['.js', '.css', '.json'])],
  ['fonts', new Set(['.woff2'])],
  ['fotos', new Set(['.jpg', '.jpeg', '.png', '.webp'])],
  ['bandeiras', new Set(['.png', '.jpg', '.webp'])],
  ['partidos', new Set(['.png', '.jpg', '.webp'])],
]);
const maxAssetBytes = 25 * 1024 * 1024;
const excludedMetadata = new Set([
  join('fonts', 'OFL-Public-Sans.txt'),
  join('fonts', 'OFL-Archivo.txt'),
  join('fonts', 'icon-names.txt'),
]);
// Laboratório de movimento: fica no repositório para desenvolvimento e não entra no pacote publicado.
const unpublishedDirs = new Set([join('src', 'lib'), join('src', 'tactile-ui'), join('src', 'styles')]);
let count = 0;
let totalBytes = 0;

async function addFile(path) {
  const info = await stat(path);
  if (!info.isFile() || info.size > maxAssetBytes) throw new Error(`Asset inválido ou acima de 25 MiB: ${path}`);
  const target = join(output, path);
  await mkdir(join(target, '..'), { recursive: true });
  await copyFile(path, target);
  count += 1;
  totalBytes += info.size;
}

async function addDirectory(path, extensions) {
  for (const entry of await readdir(path, { withFileTypes: true })) {
    const file = join(path, entry.name);
    if (entry.isDirectory() && unpublishedDirs.has(file)) continue;
    if (entry.isDirectory()) await addDirectory(file, extensions);
    else if (entry.isFile() && extensions.has(extname(entry.name).toLowerCase())) await addFile(file);
    else if (!excludedMetadata.has(file)) throw new Error(`Arquivo inesperado no pacote público: ${relative('.', file)}`);
  }
}

function applyBrandToHtml(html) {
  const pageTitle = `${APP_NAME} — Consulte mandatos com dados oficiais`;
  const description = `${APP_DESCRIPTION} Transparência pública pela ${COMPANY_NAME}.`;
  const origin = SITE_ORIGIN.replace(/\/$/, '');
  return html
    .replace(/<title>[^<]*<\/title>/, `<title>${pageTitle}</title>`)
    .replace(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${description}">`)
    .replace(/<meta name="application-name" content="[^"]*">/, `<meta name="application-name" content="${APP_NAME}">`)
    .replace(/<meta name="author" content="[^"]*">/, `<meta name="author" content="${COMPANY_NAME}">`)
    .replace(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${origin}/">`)
    .replace(/<meta property="og:site_name" content="[^"]*">/, `<meta property="og:site_name" content="${APP_NAME}">`)
    .replace(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${pageTitle}">`)
    .replace(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${description}">`)
    .replace(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${origin}/">`)
    .replace(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${origin}/og.png">`)
    .replace(/<meta property="og:image:alt" content="[^"]*">/, `<meta property="og:image:alt" content="${APP_NAME}: consulte mandatos com dados oficiais">`)
    .replace(/<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${pageTitle}">`)
    .replace(/<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${description}">`);
}

/** Módulos alcançáveis por imports estáticos a partir de `entry` (caminhos tipo /src/x.js). */
async function staticImportGraph(dir, entry) {
  const seen = new Set();
  const stack = [entry];
  const re = /(?:^|[\n;])\s*(?:import|export)\s+(?:[^;'"()]*?\s+from\s*)?['"](\.{1,2}\/[^'"]+)['"]/g;
  while (stack.length) {
    const current = stack.pop();
    if (seen.has(current)) continue;
    seen.add(current);
    const source = await readFile(join(dir, current), 'utf8');
    for (const match of source.matchAll(re)) {
      stack.push(posix.normalize(posix.join(posix.dirname(current), match[1])));
    }
  }
  return [...seen].sort();
}

/** Troca os modulepreload manuais pelo grafo estático completo (evita a cascata de requisições). */
function withModulePreloads(html, modules) {
  const links = modules.map((path) => `  <link rel="modulepreload" href="/${path}">`).join('\n');
  return html.replace(/(  <link rel="modulepreload" href="[^"]*">\n)+/, `${links}\n`);
}

/** Minifica JS/CSS no dist sem mudar caminhos (ESM nativo + SW APP_SHELL). */
async function minifyPublicAssets(dir) {
  let esbuild;
  try {
    esbuild = await import('esbuild');
  } catch {
    console.warn('esbuild ausente: pacote público sem minify (rode npm ci para habilitar).');
    return { js: 0, css: 0, skipped: true };
  }
  const js = [];
  const css = [];
  async function walk(path) {
    for (const entry of await readdir(path, { withFileTypes: true })) {
      const file = join(path, entry.name);
      if (entry.isDirectory()) await walk(file);
      else if (entry.isFile()) {
        const ext = extname(entry.name).toLowerCase();
        if (ext === '.js') js.push(file);
        else if (ext === '.css') css.push(file);
      }
    }
  }
  await walk(dir);
  if (js.length) {
    await esbuild.build({
      entryPoints: js,
      outdir: dir,
      outbase: dir,
      allowOverwrite: true,
      minify: true,
      legalComments: 'none',
      target: ['es2022'],
      format: 'esm',
      logLevel: 'warning',
    });
  }
  if (css.length) {
    await esbuild.build({
      entryPoints: css,
      outdir: dir,
      outbase: dir,
      allowOverwrite: true,
      minify: true,
      legalComments: 'none',
      logLevel: 'warning',
    });
  }
  return { js: js.length, css: css.length };
}

await rm(output, { recursive: true, force: true });
await mkdir(output);
for (const file of rootFiles) await addFile(file);
for (const [path, extensions] of directories) await addDirectory(path, extensions);

const htmlPath = join(output, 'index.html');
const preloads = await staticImportGraph(output, 'src/main.js');
await writeFile(htmlPath, withModulePreloads(applyBrandToHtml(await readFile(htmlPath, 'utf8')), preloads));

const manifestPath = join(output, 'manifest.webmanifest');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
manifest.name = APP_NAME;
manifest.short_name = APP_NAME;
manifest.description = APP_DESCRIPTION;
await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

/** Identifica a revisão publicada: GITHUB_SHA no CI, `git rev-parse` local. */
function currentCommit() {
  const fromEnv = (process.env.GITHUB_SHA || process.env.CF_PAGES_COMMIT_SHA || process.env.WORKERS_CI_COMMIT_SHA || '').trim();
  if (/^[0-9a-f]{40}$/i.test(fromEnv)) return fromEnv.toLowerCase();
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return 'desconhecido';
  }
}
await writeFile(join(output, 'version.json'), `${JSON.stringify({ commit: currentCommit(), builtAt: new Date().toISOString() }, null, 2)}\n`);

const minified = await minifyPublicAssets(output);
const minifyNote = minified.skipped
  ? 'sem minify'
  : `minificados ${minified.js} JS + ${minified.css} CSS`;
console.log(`Pacote público: ${count} arquivos, ${(totalBytes / 1024 / 1024).toFixed(2)} MiB em ${output}/ (${minifyNote})`);
