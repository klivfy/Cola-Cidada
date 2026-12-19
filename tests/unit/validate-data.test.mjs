import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateDataset, DATASETS } from '../../scripts/validate-data.mjs';

const load = (name) => JSON.parse(readFileSync(new URL(`../../${DATASETS[name].path}`, import.meta.url), 'utf8'));

test('arquivos gerados atuais passam na validação', () => {
  for (const name of Object.keys(DATASETS)) {
    const data = load(name);
    assert.deepEqual(validateDataset(name, data, data, { today: data.geradoEm }), [], name);
  }
});

test('download incompleto de ceaps é reprovado (poucos senadores e queda de cobertura)', () => {
  const prev = load('ceaps');
  const ids = Object.keys(prev.senadores).slice(0, 20);
  const next = { ...prev, senadores: Object.fromEntries(ids.map((id) => [id, prev.senadores[id]])) };
  const issues = validateDataset('ceaps', next, prev, { today: prev.geradoEm });
  assert.match(issues.join('\n'), /só 20 senadores/);
  assert.match(issues.join('\n'), /caiu de \d+ para 20/);
});

test('emendas: ano que sumiu e queda de autores reprovam', () => {
  const prev = load('emendas');
  const anos = { ...prev.anos };
  delete anos['2024'];
  const autores = Object.fromEntries(Object.entries(prev.autores).slice(0, 400));
  const issues = validateDataset('emendas', { ...prev, anos, autores }, prev, { today: prev.geradoEm });
  assert.match(issues.join('\n'), /ano 2024 sumiu/);
  assert.match(issues.join('\n'), /autores: caiu/);
});

test('poderes: entes inválidos e data futura reprovam', () => {
  const prev = load('poderes');
  const entes = prev.entes.map((e, i) => (i < 3 ? { ...e, poderes: {} } : e));
  const issues = validateDataset('poderes', { ...prev, entes, geradoEm: '2999-01-01' }, prev, { today: '2026-12-19' });
  assert.match(issues.join('\n'), /3 entes sem chave, nome ou poderes/);
  assert.match(issues.join('\n'), /no futuro/);
});

test('dados velhos reprovam só quando há limite de idade', () => {
  const data = load('poderes');
  assert.deepEqual(validateDataset('poderes', data, null, { today: '2027-06-01' }), []);
  assert.match(validateDataset('poderes', data, null, { today: '2027-06-01', maxAgeDays: 45 }).join(), /gerados há \d+ dias \(limite 45\)/);
});
