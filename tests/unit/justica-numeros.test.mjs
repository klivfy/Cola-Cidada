import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { deflateRawSync } from 'node:zlib';
import { numero, lerCsv, montar, lerZip, linksZip, gerar, COLUNAS } from '../../scripts/build-justica-numeros.mjs';
import { siglaTJ, SIGLA_FEDERAL, tribunalPorSigla, indicadores, rotuloBase } from '../../src/justica-numeros.js';

const amostra = readFileSync(new URL('../fixtures/jn-amostra.csv', import.meta.url), 'utf8');
const dados = JSON.parse(readFileSync(new URL('../../src/data/justica-numeros.json', import.meta.url), 'utf8'));

test('numero lê vírgula decimal, notação científica e "nd"', () => {
  assert.equal(numero('1234,5'), 1234.5);
  assert.equal(numero('6,40934054756061e-05'), 6.40934054756061e-5);
  assert.equal(numero('nd'), null);
  assert.equal(numero(''), null);
  assert.equal(numero(undefined), null);
});

test('lerCsv exige as colunas usadas', () => {
  assert.equal(lerCsv(amostra).length, 11);
  assert.throws(() => lerCsv('ano;sigla\n2025;TJSP'), /sem as colunas/);
});

test('montar: só tribunais de fato, STM com despesa vence a linha com "nd", agregados ficam fora', () => {
  const t = montar(lerCsv(amostra));
  const siglas = t.map((x) => x.sigla);
  assert.ok(!siglas.includes('TJ') && !siglas.includes('TRE'));
  assert.deepEqual(siglas.sort(), ['STJ', 'STM', 'TJDFT', 'TJSP', 'TRE-AC', 'TRT2']);
  const stm = t.find((x) => x.sigla === 'STM');
  assert.equal(stm.anoBase, 2025);
  assert.ok(stm.despesaTotal > 0);
  const sp = t.find((x) => x.sigla === 'TJSP');
  assert.deepEqual(sp.serie.map((p) => p.ano), [2023, 2024, 2025]);
  assert.equal(sp.serie.at(-1).despesaTotal, sp.despesaTotal);
  assert.equal(t.find((x) => x.sigla === 'STJ').despesaPorHabitante, null, 'nd vira nulo, nunca zero');
});

test('gerar guarda o ano-base e a fonte', () => {
  const out = gerar({ texto: amostra, arquivo: { url: null, csv: 'x.csv' }, hoje: new Date('2026-12-20') });
  assert.equal(out.anoBase, 2025);
  assert.equal(out.geradoEm, '2026-12-20');
  assert.ok(out.fonte.limitacoes.some((l) => /licença/.test(l)));
  assert.throws(() => gerar({ texto: `${COLUNAS.join(';')}\n`, arquivo: {} }), /sem tribunais/);
});

test('lerZip lê entradas com deflate e sem compressão', () => {
  const dado = Buffer.from('a;b\n1;2\n'.repeat(50));
  const comp = deflateRawSync(dado);
  const nome = Buffer.from('JN_teste.csv');
  const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(8, 8); local.writeUInt16LE(nome.length, 26);
  const cen = Buffer.alloc(46); cen.writeUInt32LE(0x02014b50, 0); cen.writeUInt16LE(8, 10); cen.writeUInt32LE(comp.length, 20); cen.writeUInt32LE(dado.length, 24); cen.writeUInt16LE(nome.length, 28); cen.writeUInt32LE(0, 42);
  const corpo = Buffer.concat([local, nome, comp]);
  const dir = Buffer.concat([cen, nome]);
  const fim = Buffer.alloc(22); fim.writeUInt32LE(0x06054b50, 0); fim.writeUInt16LE(1, 10); fim.writeUInt32LE(dir.length, 12); fim.writeUInt32LE(corpo.length, 16);
  const zip = Buffer.concat([corpo, dir, fim]);
  const [e] = lerZip(zip);
  assert.equal(e.nome, 'JN_teste.csv');
  assert.equal(e.dados().toString(), dado.toString());
  assert.throws(() => lerZip(Buffer.from('nada')), /não é um ZIP/);
});

test('linksZip resolve links relativos e não repete', () => {
  const html = '<a href="https://www.cnj.jus.br/wp-content/uploads/2026/09/17-set-2026.zip">x</a><a href="/wp-content/uploads/2011/02/a.zip">y</a><a href=\'https://www.cnj.jus.br/wp-content/uploads/2026/09/17-set-2026.zip\'>z</a>';
  assert.deepEqual(linksZip(html), ['https://www.cnj.jus.br/wp-content/uploads/2026/09/17-set-2026.zip', 'https://www.cnj.jus.br/wp-content/uploads/2011/02/a.zip']);
});

test('arquivo gerado: 27 TJs, TJDFT no lugar do DF, superiores presentes', () => {
  assert.equal(dados.tribunais.filter((t) => t.ramo === 'Justiça Estadual').length, 27);
  assert.equal(siglaTJ('DF'), 'TJDFT');
  assert.equal(siglaTJ('SP'), 'TJSP');
  for (const sigla of Object.values(SIGLA_FEDERAL)) assert.ok(tribunalPorSigla(dados, sigla), sigla);
  for (const t of dados.tribunais) assert.equal(t.serie.at(-1).despesaTotal, t.despesaTotal, t.sigla);
});

test('indicadores omitem o que a fonte não informou e rotuloBase explica o ano', () => {
  const stj = tribunalPorSigla(dados, 'STJ');
  const ids = indicadores(stj).map((l) => l.id);
  assert.ok(ids.includes('despesaTotal') && ids.includes('pessoal'));
  assert.ok(!ids.includes('porHabitante'), 'STJ não tem despesa por habitante');
  assert.equal(indicadores(null).length, 0);
  assert.match(rotuloBase(dados, stj), /ano-base 2025, relatório do CNJ publicado em 2026/);
});
