// Votações abertas: placar por partido e pool de consultas (sem rede).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { secretTally, partyBreakdown, mapLimit, roundOf, voteDisplay, VOTE_MISSING_LABEL, votingLabel } from '../../src/votes.js';
import { matterOf } from '../../src/api.js';

test('voto sem registro não é rotulado como Ausente', () => {
  assert.deepEqual(voteDisplay(null), { label: VOTE_MISSING_LABEL, kind: 'missing', css: 'abstencao' });
  assert.deepEqual(voteDisplay(''), { label: VOTE_MISSING_LABEL, kind: 'missing', css: 'abstencao' });
  assert.equal(voteDisplay(null).label.includes('Ausente'), false);
  assert.equal(voteDisplay('Sim').kind, 'sim');
  assert.equal(voteDisplay('Não').kind, 'nao');
  assert.equal(voteDisplay('Voto secreto').kind, 'secret');
  assert.equal(voteDisplay('Obstrução').kind, 'other');
  // "Ausente" oficial permanece o rótulo da API; não é inventado a partir de null.
  assert.equal(voteDisplay('Ausente').kind, 'other');
  assert.equal(voteDisplay('Ausente').label, 'Ausente');
});

test('placar por partido separa Sim, Não e o resto, maiores bancadas primeiro', () => {
  const rows = partyBreakdown([
    { party: 'PT', vote: 'Sim' },
    { party: 'PT', vote: 'Sim' },
    { party: 'PL', vote: 'Não' },
    { party: 'PT', vote: 'Obstrução' },
    { party: '', vote: 'Abstenção' },
  ]);
  assert.deepEqual(rows[0], { party: 'PT', Sim: 2, Não: 0, Outros: 1, total: 3 });
  assert.deepEqual(rows.map((r) => r.party), ['PT', 'PL', 'Sem partido']);
});

test('mapLimit mantém a ordem e nunca passa do limite de consultas simultâneas', async () => {
  let running = 0;
  let peak = 0;
  const out = await mapLimit([5, 1, 3, 2, 4], 2, async (n) => {
    running++;
    peak = Math.max(peak, running);
    await new Promise((r) => setTimeout(r, n));
    running--;
    return n * 10;
  });
  assert.deepEqual(out, [50, 10, 30, 20, 40]);
  assert.equal(peak, 2);
});

test('turno distingue votações da mesma matéria (sem alertas duplicados)', () => {
  assert.equal(roundOf('Votação nominal da PEC nº 221, de 2019, em primeiro turno.'), '1º turno');
  assert.equal(roundOf('Votação nominal da PEC nº 221, de 2019, em segundo turno.'), '2º turno');
  assert.equal(roundOf('Votação nominal do PL 1/2026'), '');
  assert.equal(roundOf(), '');
});

test('votação secreta da Câmara usa o placar oficial do texto, não a lista sem votos', () => {
  const raw = Array.from({ length: 466 }, () => ({ tipoVoto: null }));
  assert.deepEqual(secretTally(raw, 'Aprovado o PDL nº 995. Sim: 404; Não: 61; Abstenção: 1; Total: 466.'), { Sim: 404, Não: 61, Outros: 1 });
  assert.equal(secretTally([{ tipoVoto: 'Sim' }, { tipoVoto: null }], 'Sim: 1; Não: 0; Total: 2.'), null);
  assert.equal(secretTally([], 'Sim: 1'), null);
});

test('votação da Câmara leva o projeto e a ementa; sem eles, fica o texto oficial', () => {
  const pl = { siglaTipo: 'PL', numero: 805, ano: 2024, ementa: 'Altera a  Lei nº 8.078.' };
  assert.deepEqual(matterOf([pl]), { code: 'PL 805/2024', summary: 'Altera a Lei nº 8.078.' });
  assert.equal(matterOf([pl, { ...pl, numero: 9 }]).code, 'PL 805/2024 e mais 1');
  assert.equal(matterOf([]), null);
  assert.equal(matterOf(undefined), null);
  const descricao = 'Rejeitado o Requerimento.';
  assert.equal(votingLabel({ descricao, matter: matterOf([pl]) }), 'PL 805/2024: Rejeitado o Requerimento.');
  assert.equal(votingLabel({ descricao, matter: null }), descricao);
  assert.equal(votingLabel({}), 'Votação nominal no Plenário');
});

test('clip corta no fim de uma palavra e só quando precisa', async () => {
  const { clip } = await import('../../src/votes.js');
  assert.equal(clip('Altera a lei', 20), 'Altera a lei');
  assert.equal(clip('Altera a lei, de 2011', 14), 'Altera a lei…');
  assert.equal(clip('processos administrativos', 12), 'processos…');
  assert.equal(clip(null, 10), '');
});
