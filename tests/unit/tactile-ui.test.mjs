import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dampingRatio, effects, exitDuration, spatial } from '../../src/lib/motion-tokens.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

const files = [
  'src/lib/motion-tokens.js',
  'src/tactile-ui/core.js',
  'src/tactile-ui/advanced.js',
  'src/tactile-ui/lab.js',
  'src/styles/motion.css',
  'src/styles/tactile-lab.css',
  'tactile-lab.html',
];

test('tokens espaciais e de efeito batem com a tabela canônica', () => {
  assert.deepEqual(spatial.fast, { stiffness: 500, damping: 38, mass: 1 });
  assert.deepEqual(spatial.default, { stiffness: 380, damping: 32, mass: 1 });
  assert.deepEqual(spatial.slow, { stiffness: 220, damping: 26, mass: 1 });
  assert.deepEqual(spatial.expressive, { stiffness: 320, damping: 24, mass: 1 });
  assert.equal(effects.fast.duration, 120);
  assert.equal(effects.default.duration, 200);
  assert.equal(effects.slow.duration, 300);
  assert.equal(effects.default.easing, 'cubic-bezier(0.22, 1, 0.36, 1)');
  assert.equal(exitDuration(200), 150);
  for (const name of ['fast', 'default', 'slow']) {
    const ratio = dampingRatio(spatial[name]);
    assert.ok(ratio >= 0.68 && ratio <= 0.9, `${name} dampingRatio ${ratio}`);
  }
});

test('módulos do laboratório têm sintaxe válida', () => {
  for (const file of files.filter((f) => f.endsWith('.js'))) {
    execFileSync(process.execPath, ['--check', join(root, file)]);
  }
});

test('laboratório evita transition all, ease-in de entrada e estilo inline', () => {
  for (const file of files) {
    const text = read(file);
    assert.doesNotMatch(text, /transition:\s*all\s*;/);
    assert.doesNotMatch(text, /(?<![\w-])ease-in(?!-out)/);
    assert.doesNotMatch(text, /\sstyle=["']/);
    assert.doesNotMatch(text, /<style/);
  }
  assert.match(read('src/styles/tactile-lab.css'), /prefers-reduced-motion:\s*reduce/);
  assert.match(read('src/styles/motion.css'), /prefers-reduced-motion:\s*reduce/);
  assert.match(read('src/tactile-ui/core.js'), /pointerType !== 'mouse'/);
  assert.match(read('src/lib/motion-tokens.js'), /hover: hover/);
  assert.match(read('tactile-lab.html'), /não vêm de fonte oficial/);
});

test('primitivas novas não entram no shell do aplicativo', () => {
  const sw = read('sw.js');
  assert.equal(sw.includes('tactile-ui'), false);
  assert.equal(sw.includes('tactile-lab'), false);
  assert.equal(read('src/main.js').includes('tactile-ui'), false);
  assert.equal(readdirSync(join(root, 'src/tactile-ui')).includes('lab.js'), true);
  assert.match(read('scripts/build-public.mjs'), /unpublishedDirs/);
});
