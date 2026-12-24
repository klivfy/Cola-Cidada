// Verificações estáticas: sintaxe, ícones da fonte subconjunto e textos fictícios removidos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { contentSecurityPolicy } from '../../scripts/csp-from-headers.mjs';

const root = new URL('../../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');
const sources = [
  ...readdirSync(new URL('src/', root)).filter((f) => f.endsWith('.js')).map((f) => `src/${f}`),
  ...readdirSync(new URL('src/views/', root)).filter((f) => f.endsWith('.js')).map((f) => `src/views/${f}`),
  'sw.js',
  'server.js',
];

test('todos os scripts têm sintaxe válida', () => {
  for (const f of sources) execFileSync(process.execPath, ['--check', fileURLToPath(new URL(f, root))]);
});

test('ícones escritos literalmente estão no subconjunto da fonte', () => {
  const list = read('fonts/icon-names.txt').split(/\r?\n/).filter(Boolean);
  assert.deepEqual([...list].sort(), list, 'icon-names.txt precisa estar em ordem alfabética');
  const known = new Set(list);
  const missing = new Set();
  for (const f of sources) {
    for (const m of read(f).matchAll(/class="mi[^"]*"[^>]*>\s*([a-z0-9_]+)\s*</g)) if (!known.has(m[1])) missing.add(`${m[1]} (${f})`);
  }
  assert.deepEqual([...missing], []);
});

test('service worker guarda o shell do Painel, sem JSON/views pesados', () => {
  const sw = read('sw.js');
  for (const f of [
    'src/main.js',
    'src/api.js',
    'src/judiciario.js',
    'src/votes.js',
    'src/views/painel.js',
    'src/data/executivo.json',
    'src/data/stf.json',
  ]) {
    assert.ok(sw.includes(`'/${f}'`), `${f} fora do APP_SHELL`);
  }
  assert.match(sw, /PHOTOS_CACHE|monitor-cidadao-fotos/, 'fotos devem ter cache separado do shell');
  for (const f of [
    'src/views/comparador.js',
    'src/views/politicos.js',
    'src/dossier.js',
    'src/share.js',
    'src/data/ceaps.json',
    'src/data/poderes.json',
    'src/data/emendas.json',
    'src/data/cidades.json',
    'src/data/prefeitos-cidades.json',
    'src/data/cnpjs.json',
  ]) {
    assert.equal(sw.includes(`'/${f}'`), false, `${f} não deveria estar no APP_SHELL`);
  }
  assert.match(sw, /camara\.leg\.br.*\n[\s\S]*respondWith\(fetch\(e\.request\)\)/, 'Congresso deve ir só pela rede');
  assert.match(sw, /isShellAsset/, 'shell versionado deve sair do cache sem revalidar');
});

test('rotas secundárias entram sob demanda; painel fica no caminho crítico', () => {
  const main = read('src/main.js');
  assert.match(main, /import \* as painel from '\.\/views\/painel\.js'/);
  assert.match(main, /import\('\.\/views\/inicio\.js'\)/);
  assert.match(main, /import\('\.\/views\/politicos\.js'\)/);
  assert.match(main, /import\('\.\/views\/comparador\.js'\)/);
  assert.match(main, /import\('\.\/views\/alertas\.js'\)/);
  assert.match(main, /import\('\.\/views\/perfil\.js'\)/);
  assert.match(main, /import\('\.\/views\/poderes\.js'\)/);
  assert.doesNotMatch(main, /import \* as inicio from/);
  assert.doesNotMatch(main, /import \* as politicos from/);
  assert.doesNotMatch(main, /import \* as comparador from/);
  // ficha/dossiê fora do grafo estático do Painel
  assert.doesNotMatch(read('src/views/painel.js'), /import \{ openPoliticianDetails \} from/);
  assert.match(read('src/views/painel.js'), /import\('\.\/politicos\.js'\)/);
});

test('textos fictícios não voltaram', () => {
  const banned = /Eleitor\(a\) Biométrico|Identificador Cívico|Framework Cívico|Atualizado a cada|ao vivo|Sincronia Oficial|Painel Ativo|Quórum Nominal|Eleitor Regular|Cidadão Conectado|Protocolo Cívico|Chave Criptográfica|Encerramento Automático|Total Auditado|Selo Digital|Aderência LAI|Impacto Financeiro|Quem Ganha e Quem Paga|AUDITORIA CÍVICA|Dossiê Oficial|Mandato Monitorado|PRIVACIDADE TOTAL|3215-5000/i;
  for (const f of sources) {
    const hit = read(f).match(banned);
    assert.equal(hit, null, `${f}: "${hit?.[0]}"`);
  }
});

test('marca antiga não voltou na UI nem nos metadados', () => {
  const files = [
    ...sources,
    'index.html',
    'manifest.webmanifest',
    'package.json',
    'src/brand.js',
    'src/styles.css',
    'LICENSE',
  ];
  const banned = /Cola Cidad[aã]|Mestry'?s?|mestrys\.com\.br|COLA CIDADÃ/i;
  for (const f of files) {
    const text = read(f);
    // Compat temporária: só o alias do evento de storage pode citar o nome antigo.
    const scrubbed = text.replace(/cola:storage-error/g, '');
    const hit = scrubbed.match(banned);
    assert.equal(hit, null, `${f}: "${hit?.[0]}"`);
  }
  assert.ok(read('sw.js').includes("'/src/brand.js'"), 'brand.js fora do APP_SHELL');
  assert.ok(read('index.html').includes('og:url'), 'index sem Open Graph');
  assert.ok(read('index.html').includes('rel="canonical"'), 'index sem canonical');
});

test('dados da empresa batem em brand.js, LICENSE, README e Política de Cookies', async () => {
  const b = await import('../../src/brand.js');
  assert.equal(b.COMPANY_LEGAL_NAME, 'Klivfy Tecnologia e Consultoria em TI LTDA');
  assert.equal(b.COMPANY_CNPJ, '68.027.889/0001-34');
  assert.equal(b.COMPANY_ADDRESS, 'Rua Pais Leme, 215, Conj 1713, Pinheiros, São Paulo/SP, CEP 05424-150');
  assert.ok(read('LICENSE').includes(b.COMPANY_LEGAL_NAME), 'LICENSE fora de sincronia');
  for (const f of ['README.md', 'docs/politica-de-cookies.md']) {
    const text = read(f);
    for (const v of [b.COMPANY_LEGAL_NAME, b.COMPANY_CNPJ, b.COMPANY_ADDRESS]) assert.ok(text.includes(v), `${f} sem "${v}"`);
  }
});

test('sem style= no HTML gerado: a CSP não aceita estilo inline', () => {
  for (const f of sources.filter((f) => f.startsWith('src/'))) assert.doesNotMatch(read(f), /\sstyle=["']/, `${f} voltou a usar style=`);
  assert.doesNotMatch(read('index.html'), /\sstyle=["']|<style/);
  const csp = contentSecurityPolicy();
  assert.doesNotMatch(csp.match(/style-src[^;]*/)[0], /unsafe-inline/);
});

test('toda classe utilitária u-* usada nas views existe em utilities.css', () => {
  const css = read('src/utilities.css');
  const defined = new Set([...css.matchAll(/\.(u-[\w-]+)\{/g)].map((m) => m[1]));
  const missing = new Set();
  for (const f of sources.filter((f) => f.startsWith('src/'))) {
    for (const m of read(f).matchAll(/\b(u-[a-z0-9_-]+)/g)) if (!defined.has(m[1])) missing.add(`${m[1]} (${f})`);
  }
  assert.deepEqual([...missing], []);
});

test('ícones da fonte ficam fora do leitor de tela (o nome da ligadura seria lido)', () => {
  for (const f of sources.filter((f) => f.startsWith('src/'))) {
    const bare = [...read(f).matchAll(/<span class="mi[ "][^>]*>/g)].map((m) => m[0]).filter((t) => !t.includes('aria-hidden="true"'));
    assert.deepEqual(bare, [], `${f}: ícone sem aria-hidden`);
  }
});

test('fontes são servidas do próprio app: nenhum pedido ao Google (LGPD) e nenhum arquivo faltando', () => {
  for (const f of ['index.html', 'src/styles.css', '_headers', 'sw.js']) assert.doesNotMatch(read(f), /fonts\.(googleapis|gstatic)\.com/, `${f} chama o Google Fonts`);
  const css = read('src/styles.css');
  const files = [...css.matchAll(/url\('\.\.\/(fonts\/[^']+)'\)/g)].map((m) => m[1]);
  assert.ok(files.length >= 2);
  const sw = read('sw.js');
  for (const f of files) {
    assert.ok(readFileSync(new URL(f, root)).length > 5000, `${f} vazio`);
    assert.ok(sw.includes(`'/${f}'`), `${f} fora do APP_SHELL`);
  }
});

test('deploy Cloudflare não publica dependências nem código de desenvolvimento', () => {
  const config = JSON.parse(read('wrangler.jsonc'));
  assert.equal(config.assets.directory, './dist');
  assert.equal(config.build.command, 'npm run build:public');
  execFileSync(process.execPath, ['scripts/build-public.mjs'], { cwd: root });
  for (const entry of ['index.html', 'anuncio.html', 'sw.js', '_headers', 'src/main.js', 'src/anuncio.js', 'fonts/public-sans-latin.woff2', 'fonts/archivo-latin.woff2', 'fonts/OFL-Public-Sans.txt', 'fonts/OFL-Archivo.txt']) {
    assert.ok(existsSync(new URL(`dist/${entry}`, root)), `${entry} ausente do pacote`);
  }
  for (const entry of ['node_modules', 'expo-app', 'tests', 'scripts', 'README.md', 'package.json', 'vercel.json']) {
    assert.ok(!existsSync(new URL(`dist/${entry}`, root)), `${entry} incluído no pacote`);
  }
  assert.ok(read('_headers').includes('Content-Security-Policy:'), '_headers sem CSP');
  // version.json identifica o commit publicado e nunca fica em cache (usado por scripts/verify-public.mjs)
  const sha = 'a'.repeat(40);
  execFileSync(process.execPath, ['scripts/build-public.mjs'], { cwd: root, env: { ...process.env, GITHUB_SHA: sha } });
  const info = JSON.parse(readFileSync(new URL('dist/version.json', root), 'utf8'));
  assert.equal(info.commit, sha);
  assert.ok(!Number.isNaN(Date.parse(info.builtAt)));
  assert.match(read('_headers'), /\/version\.json\n {2}Content-Type: application\/json\n {2}Cache-Control: no-cache/);
  assert.equal(config.name, 'monitor-cidadao');
  assert.match(JSON.stringify(config.routes || []), /monitor-cidadao\.com\.br/);
  assert.equal(config.previews && typeof config.previews, 'object');
  assert.equal(config.preview_urls, true);
});

test('publicação espera o CI da main, inclusive o navegador', () => {
  const deploy = read('.github/workflows/deploy.yml');
  assert.match(deploy, /workflow_run:/);
  assert.match(deploy, /workflows: \[CI\]/);
  assert.match(deploy, /workflow_run\.conclusion == 'success'/);
  assert.match(deploy, /workflow_run\.head_sha/);
  assert.doesNotMatch(deploy, /^on:\n(?:.*\n)*?  push:/m);
  assert.match(deploy, /github\.event_name == 'workflow_dispatch'/);
  assert.match(deploy, /npm run test:e2e/);
});

test('dados gerados têm cache curto com revalidação em segundo plano', () => {
  assert.match(read('_headers'), /\/src\/data\/\*\.json\n {2}Cache-Control: public, max-age=3600, stale-while-revalidate=86400/);
});

test('o build público pré-carrega o grafo estático de módulos', () => {
  const build = read('scripts/build-public.mjs');
  assert.match(build, /staticImportGraph\(output, 'src\/main\.js'\)/);
  assert.match(build, /withModulePreloads/);
});
