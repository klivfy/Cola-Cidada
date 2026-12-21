// Monitor das APIs oficiais (M25): diagnóstico por fonte, sem rede.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { diagnosticar, monitorar, FONTES } from '../../scripts/monitor-apis.mjs';

const fonte = (id) => FONTES.find((f) => f.id === id);

const camaraOk = {
  dados: Array.from({ length: 5 }, (_, i) => ({ id: i + 1, nome: `Dep ${i}`, siglaPartido: 'ABC', siglaUf: 'SP' })),
};
const senadoOk = {
  ListaParlamentarEmExercicio: {
    Parlamentares: {
      Parlamentar: Array.from({ length: 70 }, (_, i) => ({ IdentificacaoParlamentar: { CodigoParlamentar: String(i + 1), NomeParlamentar: `Sen ${i}` } })),
    },
  },
};

test('formato incompatível e cobertura anormal geram diagnóstico da própria fonte', () => {
  assert.equal(diagnosticar(fonte('camara'), { dados: [{ id: 1 }] }).ok, false);
  assert.match(diagnosticar(fonte('camara'), { lista: [] }).diagnostico, /formato incompatível/);
  assert.match(diagnosticar(fonte('senado'), { ListaParlamentarEmExercicio: { Parlamentares: { Parlamentar: [] } } }).diagnostico, /cobertura anormal/);
  assert.equal(diagnosticar(fonte('camara'), camaraOk).ok, true);
  assert.equal(diagnosticar(fonte('senado'), senadoOk).ok, true);
});

test('uma fonte quebrada não apaga o diagnóstico das outras', async () => {
  const results = await monitorar({
    respostas: {
      camara: camaraOk,
      senado: senadoOk,
      siconfi: { items: [] },
      pncp: { data: [{ numeroControlePNCP: '1', tipoContrato: { nome: 'Contrato' } }], totalRegistros: 1 },
    },
  });
  assert.deepEqual(results.map((r) => [r.fonte, r.ok]), [
    ['camara', true],
    ['senado', true],
    ['siconfi', false],
    ['pncp', true],
  ]);
  assert.match(results.find((r) => r.fonte === 'siconfi').diagnostico, /cobertura anormal/);
});

test('o monitor não entra no CI dos pull requests', () => {
  const ci = readFileSync(new URL('../../.github/workflows/ci.yml', import.meta.url), 'utf8');
  const monitor = readFileSync(new URL('../../.github/workflows/monitorar-apis.yml', import.meta.url), 'utf8');
  assert.equal(ci.includes('monitor-apis'), false);
  assert.equal(monitor.includes('pull_request'), false);
  assert.match(monitor, /schedule:/);
});
