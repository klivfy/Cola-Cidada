// Política de Cookies: texto da página e o markdown dizem o mesmo e batem com o que o código realmente grava.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CONSENT_KEY } from '../../src/ads.js';
import { PRIVACY_EMAIL } from '../../src/brand.js';

const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
const view = read('src/views/cookies.js');
const doc = read('docs/politica-de-cookies.md');

test('chaves de armazenamento listadas existem no código e na política', () => {
  assert.match(read('src/store.js'), /const KEY = 'monitor-cidadao:v1'/);
  assert.match(read('src/visit.js'), /const KEY = 'monitor-cidadao:visit'/);
  for (const key of ['monitor-cidadao:v1', 'monitor-cidadao:visit', CONSENT_KEY]) {
    assert.ok(view.includes(key), `view sem ${key}`);
    assert.ok(doc.includes(key), `doc sem ${key}`);
  }
});

test('contato, data e afirmações-chave iguais na página e no markdown', () => {
  assert.equal(PRIVACY_EMAIL, 'privacidade@klivfy.com');
  assert.ok(view.includes('PRIVACY_EMAIL') && doc.includes(PRIVACY_EMAIL));
  assert.ok(view.includes('19 de dezembro de 2026') && doc.includes('19 de dezembro de 2026'));
  for (const t of ['não grava cookies próprios', 'Permitir anúncios', 'Agora não', 'não personalizados']) {
    assert.ok(view.includes(t) && doc.includes(t), `falta: ${t}`);
  }
});

test('"sem cookies próprios" continua verdade: nenhum código grava document.cookie', () => {
  const files = ['src', 'src/views'].flatMap((d) => readdirSync(new URL(`../../${d}/`, import.meta.url)).filter((f) => f.endsWith('.js')).map((f) => `${d}/${f}`));
  for (const f of files) assert.equal(/document\.cookie/.test(read(f)), false, f);
});

test('copy honesta: sem selo oficial nem auditoria', () => {
  assert.equal(/auditoria|fiscaliza|certificad/i.test(view), false);
});
