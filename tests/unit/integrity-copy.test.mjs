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
  assert.equal(src.includes('Não é o total do mandato'), true);
  // o código cobre o JSON canônico exibido, não o HTML (M19)
  assert.equal(src.includes('SHA-256 do conteúdo verificável'), true);
  assert.equal(src.includes('SHA-256 do HTML deste relatório'), false);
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

test('store não inventa domicílio SP por omissão', () => {
  const src = read('src/store.js');
  assert.match(src, /domicile:\s*\{\s*state:\s*''/);
  assert.equal(src.includes("state: 'SP'"), false);
  assert.equal(src.includes("city: 'São Paulo'"), false);
  assert.match(src, /export function domicileUf/);
});

test('api estadual/capital exige UF — sem default SP', () => {
  const src = read('src/api.js');
  assert.equal(src.includes("allStateDeputies(uf = 'SP')"), false);
  assert.equal(src.includes("searchStateDeputies(uf = 'SP'"), false);
  assert.equal(src.includes("allCapitalCouncilors(uf = 'SP')"), false);
  assert.equal(src.includes("searchCapitalCouncilors(uf = 'SP'"), false);
  assert.match(src, /UF obrigatória para deputados estaduais/);
  assert.match(src, /UF obrigatória para vereadores da capital/);
});

test('share e dossiê usam tom de consulta, não fiscalização oficial', () => {
  const share = read('src/share.js');
  const dossier = read('src/dossier.js');
  assert.equal(share.includes('CONTROLE SOCIAL E FISCALIZAÇÃO'), false);
  assert.equal(share.includes('CONSULTA A DADOS ABERTOS'), true);
  assert.equal(dossier.includes('Dossiê Cívico de Prestação de Contas'), false);
  assert.equal(dossier.includes('Consulta salva neste aparelho'), true);
});

test('perfil e brand não vendem auditoria nem minimização absoluta', () => {
  const perfil = read('src/views/perfil.js');
  const brand = read('src/brand.js');
  assert.equal(perfil.includes('minimização absoluta'), false);
  assert.equal(perfil.includes('histórico de auditoria'), false);
  assert.equal(perfil.includes('Não definido'), true);
  assert.equal(brand.includes('auditoria'), false);
  assert.match(brand, /Software cívico para consulta/);
});

test('abas tocáveis têm piso de 44px', () => {
  const css = read('src/styles.css');
  assert.match(css, /\.tabs button\s*\{[^}]*min-height:\s*44px/s);
});

test('ficha não inventa UF BR', () => {
  const src = read('src/views/politicos.js');
  assert.equal(src.includes("p.uf || 'BR'"), false);
  assert.equal(src.includes('Fiscalização de Mandato'), false);
  assert.equal(src.includes('UF não informada'), true);
});
