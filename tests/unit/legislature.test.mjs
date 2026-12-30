import test from 'node:test';
import assert from 'node:assert/strict';
import { afterInaugurationStatus, currentLegislature, currentLegislatureLabel, legislatureMandate, mandateEnded, officeMandate, officeStatusLabel } from '../../src/legislature.js';

test('calcula a legislatura vigente no início e no fim do ciclo', () => {
  assert.equal(currentLegislature(new Date('2023-02-01T12:00:00Z')), 57);
  assert.equal(currentLegislature(new Date('2026-12-31T12:00:00Z')), 57);
  assert.equal(currentLegislature(new Date('2027-01-31T12:00:00Z')), 57);
  assert.equal(currentLegislature(new Date('2027-02-01T12:00:00Z')), 58);
  assert.equal(currentLegislatureLabel(new Date('2027-02-01T12:00:00Z')), '58ª Legislatura');
});

test('mandato em exercício muda só na posse do ciclo seguinte', () => {
  assert.deepEqual(officeMandate('dep-federal', new Date(2026, 11, 20)), ['2023-02-01', '2027-01-31']);
  assert.deepEqual(officeMandate('dep-federal', new Date(2027, 0, 31)), ['2023-02-01', '2027-01-31']);
  assert.deepEqual(officeMandate('dep-federal', new Date(2027, 1, 1)), ['2027-02-01', '2031-01-31']);
  assert.deepEqual(officeMandate('governador', new Date(2027, 0, 5)), ['2023-01-01', '2027-01-05']);
  assert.deepEqual(officeMandate('governador', new Date(2027, 0, 6)), ['2027-01-06', '2031-01-05']);
});

test('Presidência toma posse em 5/01 e governos estaduais em 6/01 (EC 111/2021)', () => {
  assert.deepEqual(officeMandate('presidente', new Date(2027, 0, 4)), ['2023-01-01', '2027-01-04']);
  assert.deepEqual(officeMandate('presidente', new Date(2027, 0, 5)), ['2027-01-05', '2031-01-04']);
});

test('situação da lista segue a data de hoje', () => {
  const governor = { roleKey: 'governador', mandate: ['2027-01-06', '2031-01-05'], situacao: 'Eleito(a) em 2026 · posse prevista em 6/01/2027 · mandato 2027–2031 (TSE)' };
  assert.equal(officeStatusLabel(governor, new Date(2027, 0, 5)), 'Eleito(a) · posse prevista em 06/01/2027');
  assert.equal(afterInaugurationStatus(governor.situacao), 'Eleito(a) em 2026 · mandato 2027–2031 (TSE)');
  const senator = { roleKey: 'senador', mandate: ['2019-02-01', '2027-01-31'] };
  assert.equal(officeStatusLabel(senator, new Date(2027, 0, 31)), 'Em exercício');
  assert.equal(officeStatusLabel(senator, new Date(2027, 1, 1)), 'Mandato encerrado em 31/01/2027');
});

test('mandato encerrado vale só para cargo eletivo', () => {
  assert.equal(mandateEnded({ roleKey: 'conselheiro-cnj', mandate: ['2024-02-01', '2026-01-31'] }, new Date(2027, 0, 1)), false);
  assert.equal(mandateEnded({ roleKey: 'senador', mandate: null }, new Date(2027, 0, 1)), false);
});

test('mandato de deputado federal segue a legislatura da lista', () => {
  assert.deepEqual(legislatureMandate(57), ['2023-02-01', '2027-01-31']);
  assert.deepEqual(legislatureMandate(58), ['2027-02-01', '2031-01-31']);
});
