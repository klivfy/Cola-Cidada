import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';

test('sincronização Expo preserva dados e fotos se uma origem estiver ausente', (t) => {
  const repo = mkdtempSync(join(tmpdir(), 'cola-cópia Expo-'));
  t.after(() => rmSync(repo, { recursive: true, force: true }));
  const sync = join(repo, 'expo-app', 'scripts', 'sync-data.mjs');
  mkdirSync(dirname(sync), { recursive: true });
  copyFileSync(new URL('../../expo-app/scripts/sync-data.mjs', import.meta.url), sync);

  const files = {
    'package.json': '{"type":"module"}',
    'src/data/federation.js': 'export const FEDERATION_UNITS = [];',
    'src/data/simbolos.js': 'export const PARTIDOS = {}, BANDEIRAS = {};',
    'src/data/executivo.json': '[]',
    'expo-app/src/data/executivo.json': '[{"id":"anterior"}]',
    'expo-app/assets/fotos/anterior.jpg': 'foto anterior',
  };
  for (const [relativePath, content] of Object.entries(files)) {
    const path = join(repo, relativePath);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
  }

  const result = spawnSync(process.execPath, [sync], { encoding: 'utf8' });
  assert.ifError(result.error);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /ENOENT.*stf\.json/);
  for (const relativePath of ['expo-app/src/data/executivo.json', 'expo-app/assets/fotos/anterior.jpg']) {
    assert.equal(readFileSync(join(repo, relativePath), 'utf8'), files[relativePath]);
  }
  assert.deepEqual(readdirSync(join(repo, 'expo-app')).sort(), ['assets', 'scripts', 'src']);
});
