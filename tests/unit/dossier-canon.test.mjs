import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { canonicalJson, sealReport, buildReportData, CANON_FORMAT, verifySeal, secaoEmendas, secaoOrgao } from '../../src/dossier-canon.js';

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

test('a conferência no aparelho aceita o JSON exibido e recusa valor alterado', async () => {
  const { json, sha256 } = await sealReport(buildReportData({ person: { id: 'a' }, issuedAt: '2027-03-10T12:00:00.000Z', sections: { emendas: { emendas: 2 } } }));
  assert.equal((await verifySeal(json, sha256)).ok, true);
  assert.equal((await verifySeal(json.replace('"emendas":2', '"emendas":3'), sha256)).ok, false);
});

test('emendas sem valor não entram como zero, e órgão sem número fica nulo', () => {
  const emendas = secaoEmendas({
    fonte: 'Portal da Transparência (CGU)',
    geradoEm: '2026-12-14',
    desde: 2023,
    emendas: 2,
    anos: { 2023: { empenhado: 10 }, 2024: { pago: 4 } },
    destinos: [{ nome: 'Cidade', uf: 'BA', valor: 10 }],
  });
  assert.equal(emendas.empenhado, 10);
  assert.equal(emendas.empenhadoParcial, true);
  assert.equal(emendas.pago, 4);
  assert.equal(emendas.pagoParcial, true);
  assert.equal(secaoEmendas(null).encontrado, false);

  const orgao = secaoOrgao(
    { geradoEm: '2026-12-20', ano: 2026, atualizadoEm: '2026-12-19', fonte: { nome: 'SIOP' }, orgaos: [{ chave: 'camara', nome: 'Câmara dos Deputados', valores: { pago: 5 } }] },
    'camara',
    'acumulado em 2026 até 19/12/2026'
  );
  assert.equal(orgao.pago, 5);
  assert.equal(orgao.dotacaoAtualizada, null);
  assert.equal(orgao.empenhado, null);
});
