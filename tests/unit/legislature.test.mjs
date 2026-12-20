import test from 'node:test';
import assert from 'node:assert/strict';
import { currentLegislature, currentLegislatureLabel, officeMandate } from '../../src/legislature.js';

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
