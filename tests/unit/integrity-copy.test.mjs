// Travas de copy: não inventar UF/telefone nem overclaim de auditoria/selo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

test('dossiê não inventa UF SP nem usa copy de auditoria oficial', () => {
  const src = read('src/dossier.js');
  assert.equal(src.includes("p.uf || 'SP'"), false);
  assert.equal(src.includes('AUDITORIA CÍVICA'), false);
  assert.equal(src.includes('CONSULTA CÍVICA LOCAL'), true);
  assert.equal(src.includes('não é documento oficial do órgão público'), true);
  assert.equal(src.includes('não é o total do mandato'), true);
  assert.equal(src.includes('SHA-256 do HTML deste relatório'), true);
});

test('ficha não inventa telefone de gabinete nem dossiê oficial', () => {
  const src = read('src/views/politicos.js');
  assert.equal(src.includes('3215-5000'), false);
  assert.equal(src.includes('Não informado pela Câmara'), true);
  assert.equal(src.includes('Dossiê Oficial'), false);
  assert.equal(src.includes('Mandato Monitorado'), false);
  assert.equal(src.includes('Na sua lista de acompanhamento'), true);
});

test('share não promete privacidade total', () => {
  const src = read('src/share.js');
  assert.equal(src.includes('PRIVACIDADE TOTAL'), false);
  assert.equal(src.includes('DADOS SÓ NESTE APARELHO'), true);
});

test('análise temática não rotula risco ALTO como veredito', () => {
  const src = read('src/analysis.js');
  assert.equal(/risco ALTO/i.test(src), false);
  assert.equal(src.includes('Estimativa ${s.analysis.estimate}'), true);
  assert.equal(src.includes('não é análise jurídica'), true);
});
