// Cancelamento do trabalho vivo da rota (P0 performance sob estresse).
import { test, beforeEach, mock } from 'node:test';
import assert from 'node:assert/strict';

beforeEach(() => {
  mock.reset();
});

test('beginLiveWork aborta o ciclo anterior e isLiveAborted reflete o estado', async () => {
  const api = await import('../../src/api.js');
  const first = api.beginLiveWork();
  assert.equal(first.aborted, false);
  assert.equal(api.isLiveAborted(), false);
  const second = api.beginLiveWork();
  assert.equal(first.aborted, true);
  assert.equal(second.aborted, false);
  assert.equal(api.isLiveAborted(), false);
  api.beginLiveWork();
  assert.equal(second.aborted, true);
});

test('fetch em curso rejeita com aborted quando a rota muda', async () => {
  const api = await import('../../src/api.js');
  api.clearLiveCache();
  api.beginLiveWork();

  let fetchSignal;
  mock.method(globalThis, 'fetch', (_url, opts) => {
    fetchSignal = opts.signal;
    return new Promise((_resolve, reject) => {
      const fail = () => reject(new DOMException('The operation was aborted.', 'AbortError'));
      if (opts.signal?.aborted) return fail();
      opts.signal?.addEventListener('abort', fail, { once: true });
    });
  });

  const pending = api.searchDeputies('teste');
  // troca de rota cancela
  api.beginLiveWork();
  await assert.rejects(pending, (err) => err?.aborted === true || err?.name === 'AbortError');
  assert.equal(fetchSignal?.aborted, true);
});
