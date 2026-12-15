// Categoria temática de votações: evita falso positivo por substring "ia".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getThematicCategory } from '../../src/votes.js';

test('não classifica como tecnologia só porque o texto contém a substring "ia"', () => {
  assert.notEqual(getThematicCategory('Participação cidadã na reforma administrativa'), 'tecnologia');
  assert.notEqual(getThematicCategory('Justiça e cidadania'), 'tecnologia');
  assert.notEqual(getThematicCategory('Família e assistência social'), 'tecnologia');
});

test('reconhece tecnologia por termos explícitos, inclusive IA como palavra', () => {
  assert.equal(getThematicCategory('Regulação de inteligência artificial no serviço público'), 'tecnologia');
  assert.equal(getThematicCategory('Marco de IA generativa'), 'tecnologia');
  assert.equal(getThematicCategory('Software livre na administração'), 'tecnologia');
  assert.equal(getThematicCategory('Transformação digital do Estado'), 'tecnologia');
});

test('economia e meio ambiente continuam estáveis', () => {
  assert.equal(getThematicCategory('Alteração da LOA e tributos federais'), 'economia');
  assert.equal(getThematicCategory('Proteção de florestas e clima'), 'meio-ambiente');
});
