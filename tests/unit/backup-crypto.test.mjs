import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decryptBackup, encryptBackup, isEncryptedBackup } from '../../src/backup-crypto.js';

test('backup cifrado volta ao JSON original com a senha certa', async () => {
  const plain = JSON.stringify({ schemaVersion: 1, politicians: [{ id: 'a', name: 'Ana' }] });
  const packed = await encryptBackup(plain, 'senha-forte');
  assert.equal(isEncryptedBackup(packed), true);
  assert.equal(isEncryptedBackup(plain), false);
  assert.equal(JSON.parse(packed).encrypted, true);
  assert.equal(await decryptBackup(packed, 'senha-forte'), plain);
});

test('senha curta, senha errada e arquivo em claro', async () => {
  await assert.rejects(() => encryptBackup('{}', 'curta'), /8 caracteres/);
  const packed = await encryptBackup('{"ok":true}', 'senha-forte');
  await assert.rejects(() => decryptBackup(packed, 'outra-senha'), /Senha incorreta/);
  assert.equal(await decryptBackup('{"ok":true}', ''), '{"ok":true}');
});
