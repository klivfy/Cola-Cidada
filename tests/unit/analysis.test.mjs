// Estimativa de desvio temático: linguagem de estimativa, não veredito.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectJabuti, summarizeProposition } from '../../src/analysis.js';

test('detectJabuti usa estimativa alta/média/baixa, não rótulo de risco jurídico', () => {
  const clean = detectJabuti('PL 1/2026', 'Dispõe sobre educação básica e escolas públicas.');
  assert.equal(clean.hasJabuti, false);
  assert.equal(clean.estimate, 'baixa');
  assert.equal(clean.risk, 'baixa');

  const mixed = detectJabuti(
    'MPV de energia',
    'Altera regras de energia elétrica e tarifas.',
    'Fica prorrogado o incentivo fiscal do ICMS e a isenção de PIS/COFINS para cartórios e tabeliães, além de emolumentos.',
  );
  assert.equal(mixed.hasJabuti, true);
  assert.ok(['alta', 'média', 'baixa'].includes(mixed.estimate));
  assert.equal(mixed.risk, mixed.estimate);
  assert.ok(mixed.foreignMatches.length >= 1);
});

test('summarizeProposition expõe estimativa e mantém ementa oficial', () => {
  const s = summarizeProposition({
    type: 'PL',
    number: '10',
    year: '2026',
    summary: 'Institui política de saúde no SUS e leitos hospitalares.',
    date: '2026-01-15',
    url: 'https://www.camara.leg.br/proposicoesWeb/fichadetramitacao?idProposicao=1',
  });
  assert.equal(s.code, 'PL 10/2026');
  assert.match(s.summary, /saúde/i);
  assert.ok(s.analysis);
  assert.ok(['alta', 'média', 'baixa'].includes(s.analysis.estimate));
});
