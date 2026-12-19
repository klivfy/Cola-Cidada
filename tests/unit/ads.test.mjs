// AdSense: desligado por padrão, só com consentimento, CSP sem inline/eval, ads.txt coerente com o ID.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { ADSENSE_CLIENT, ADSENSE_SLOTS } from '../../src/brand.js';
import { adsContentSecurityPolicy, contentSecurityPolicy } from '../../scripts/csp-from-headers.mjs';

const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');

function stubWindow() {
  const data = new Map();
  const events = [];
  globalThis.localStorage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)), removeItem: (k) => data.delete(k) };
  globalThis.window = { dispatchEvent: (e) => events.push(e.type) };
  globalThis.CustomEvent = class { constructor(type, init) { this.type = type; this.detail = init?.detail; } };
  return { data, events };
}

test('configuração: IDs inválidos ou vazios deixam o recurso desligado', async () => {
  const { adsConfigured } = await import('../../src/ads.js');
  assert.equal(adsConfigured('', { rodape: '' }), false);
  assert.equal(adsConfigured('ca-pub-123', { rodape: '1234567890' }), false);
  assert.equal(adsConfigured('ca-pub-1234567890123456', { rodape: '' }), false);
  assert.equal(adsConfigured('ca-pub-1234567890123456', { rodape: 'abc' }), false);
  assert.equal(adsConfigured('ca-pub-1234567890123456', { rodape: '1234567890' }), true);
});

test('consentimento: começa sem escolha, valores estranhos viram "sem escolha"', async () => {
  const { data, events } = stubWindow();
  const { getConsent, setConsent, CONSENT_KEY } = await import('../../src/ads.js');
  assert.equal(getConsent(), null);
  setConsent('granted');
  assert.equal(getConsent(), 'granted');
  setConsent('denied');
  assert.equal(getConsent(), 'denied');
  data.set(CONSENT_KEY, 'talvez');
  assert.equal(getConsent(), null);
  setConsent(null);
  assert.equal(data.has(CONSENT_KEY), false);
  assert.equal(events.length, 3);
});

test('o script do Google só é citado em src/anuncio.js; o app não carrega o AdSense na página principal', () => {
  for (const f of readdirSync(new URL('../../src', import.meta.url)).filter((n) => n.endsWith('.js'))) {
    const text = read(`src/${f}`);
    if (f !== 'anuncio.js') assert.doesNotMatch(text, /googlesyndication/, `${f} cita o Google`);
  }
  assert.doesNotMatch(read('src/main.js'), /import[^;\n]*from '\.\/ads\.js'/);
  assert.doesNotMatch(read('index.html'), /googlesyndication|adsbygoogle/);
  assert.match(read('src/ads.js'), /src: '\/anuncio'/);
  assert.match(read('src/ads.js'), /sandbox', 'allow-scripts allow-popups allow-popups-to-escape-sandbox'/);
  const ads = read('src/anuncio.js');
  assert.match(ads, /requestNonPersonalizedAds = 1/);
  assert.match(ads, /crossOrigin = 'anonymous'/);
  assert.match(ads, /window\.parent !== window/);
});

test('CSP do app não libera o Google; a página do anúncio sim, sem unsafe-inline', () => {
  const csp = contentSecurityPolicy();
  assert.doesNotMatch(csp, /googlesyndication|doubleclick|google\.com|adtrafficquality/);
  assert.match(csp, /frame-src 'self'/);
  for (const d of ['script-src', 'style-src', 'frame-src']) {
    const v = csp.match(new RegExp(`${d}[^;]*`))[0];
    assert.doesNotMatch(v, /unsafe-|\*(?!\.)|http:/, `${d}: ${v}`);
  }
  assert.match(csp, /frame-ancestors 'none'/);
  assert.match(csp, /object-src 'none'/);
  const ads = adsContentSecurityPolicy();
  assert.match(ads, /pagead2\.googlesyndication\.com/);
  assert.match(ads, /frame-ancestors 'self'/);
  for (const d of ['script-src', 'style-src', 'frame-src']) {
    const v = ads.match(new RegExp(`${d}[^;]*`))[0];
    assert.doesNotMatch(v, /unsafe-|\*(?!\.)|http:/, `anúncio ${d}: ${v}`);
  }
});

test('ads.txt existe e, com ID configurado, tem a linha DIRECT da conta', () => {
  const txt = read('ads.txt');
  assert.match(txt, /^#/m);
  if (ADSENSE_CLIENT) {
    const pub = ADSENSE_CLIENT.replace('ca-pub-', 'pub-');
    assert.match(txt, new RegExp(`^google\\.com, ${pub}, DIRECT, f08c47fec0942fa0$`, 'm'));
    assert.match(read('index.html'), new RegExp(`<meta name="google-adsense-account" content="${ADSENSE_CLIENT}">`));
    assert.match(String(ADSENSE_SLOTS.rodape), /^(\d{6,20})?$/);
  } else {
    assert.doesNotMatch(txt, /^google\.com/m, 'ads.txt tem linha de vendedor, mas o AdSense está desligado');
  }
});
