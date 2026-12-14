// Atualização de fichas acompanhadas (M13): preserva id e não inventa suplente.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { camaraKey, mergeOfficial, senadoKey } from '../../src/refresh.js';

test('camaraKey e senadoKey unificam number e string', () => {
  assert.equal(camaraKey(123), 123);
  assert.equal(camaraKey('123'), 123);
  assert.equal(camaraKey('123'), camaraKey(123));
  assert.equal(senadoKey('99'), 99);
  assert.equal(senadoKey(99), senadoKey('99'));
});

test('mergeOfficial atualiza partido e foto sem mudar o id local', () => {
  const local = {
    id: 'camara-123',
    source: 'camara',
    camaraId: 123,
    name: 'Antigo',
    party: 'XYZ',
    uf: 'SP',
    photo: '/old.jpg',
  };
  const fresh = {
    name: 'Novo Nome',
    party: 'PT',
    uf: 'RJ',
    photo: '/new.jpg',
    camaraId: 123,
    roleKey: 'dep-federal',
    mandate: ['2023-02-01', '2027-01-31'],
  };
  const next = mergeOfficial(local, fresh, { found: true });
  assert.equal(next.id, 'camara-123');
  assert.equal(next.name, 'Novo Nome');
  assert.equal(next.party, 'PT');
  assert.equal(next.uf, 'RJ');
  assert.equal(next.photo, '/new.jpg');
  assert.equal(next.rosterMissing, undefined);
  assert.ok(next.refreshedAt);
});

test('mergeOfficial marca rosterMissing quando a pessoa não está no roster atual', () => {
  const local = { id: 'camara-9', source: 'camara', camaraId: 9, name: 'Saiu', party: 'PL', uf: 'BA' };
  const next = mergeOfficial(local, null, { found: false });
  assert.equal(next.id, 'camara-9');
  assert.equal(next.name, 'Saiu');
  assert.equal(next.rosterMissing, true);
  assert.ok(next.refreshedAt);
});

test('mergeOfficial não apaga campos locais quando o oficial omite o valor', () => {
  const local = { id: 'senado-1', email: 'a@senado.leg.br', name: 'Ana', party: 'MDB' };
  const fresh = { name: 'Ana Silva', party: 'MDB', uf: 'RS' };
  const next = mergeOfficial(local, fresh, { found: true });
  assert.equal(next.email, 'a@senado.leg.br');
  assert.equal(next.name, 'Ana Silva');
});
