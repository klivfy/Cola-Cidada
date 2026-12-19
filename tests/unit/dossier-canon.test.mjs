import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { canonicalJson, sealReport, buildReportData, CANON_FORMAT } from '../../src/dossier-canon.js';

test('JSON canônico ignora a ordem das chaves e descarta undefined', () => {
  assert.equal(canonicalJson({ b: 1, a: { d: [3, undefined], c: undefined } }), '{"a":{"d":[3,null]},"b":1}');
  assert.equal(canonicalJson({ a: 1, b: 2 }), canonicalJson({ b: 2, a: 1 }));
});

test('o código é o SHA-256 do JSON exibido e reproduzível fora do app', async () => {
  const data = buildReportData({
    person: { id: 'camara-1', nome: 'Ana', cargo: 'Deputado(a) Federal', uf: 'SP' },
    issuedAt: '2027-03-10T12:00:00.000Z',
    sections: { ceap: { somaParcial: true, somaDaAmostra: 150.5 } },
    unavailable: ['projetos autorais', 'perfil civil'],
  });
  assert.equal(data.formato, CANON_FORMAT);
  assert.deepEqual(data.indisponiveis, ['perfil civil', 'projetos autorais']);
  const { json, sha256 } = await sealReport(data);
  assert.equal(sha256, createHash('sha256').update(json, 'utf8').digest('hex'));
});

test('alterar qualquer valor muda o código', async () => {
  const base = { person: { id: 'a' }, issuedAt: '2027-03-10T12:00:00.000Z', sections: { ceap: { somaDaAmostra: 100 } } };
  const a = await sealReport(buildReportData(base));
  const b = await sealReport(buildReportData({ ...base, sections: { ceap: { somaDaAmostra: 101 } } }));
  assert.notEqual(a.sha256, b.sha256);
});

test('texto do relatório não sugere certificação nem assinatura do órgão', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../../src/dossier.js', import.meta.url), 'utf8');
  assert.match(src, /não é selo do órgão/);
  assert.match(src, /Não certifica a origem nem a exatidão/);
  assert.doesNotMatch(src, /autentica|certificado digital|assinatura digital/i);
});
