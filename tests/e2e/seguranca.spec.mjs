import { test, expect, seed, go, POLITICIANS } from './fixtures.mjs';

// Um backup vem de fora (arquivo compartilhado): nenhum campo dele pode virar marcação na página.
const PAYLOAD = `x" data-pwn="1'><img src=/pwn.png data-pwn=1>`;

test('campos de um backup hostil aparecem como texto no card de quem acompanho', async ({ page }) => {
  const requested = [];
  page.on('request', (r) => { if (r.url().includes('/pwn.png')) requested.push(r.url()); });
  await seed(page, {
    politicians: [
      { ...POLITICIANS[0], id: `camara-900001${PAYLOAD}` },
      { ...POLITICIANS[2], id: `mg-1${PAYLOAD}`, house: `${PAYLOAD} (ALMG)` },
      { id: `cm-1${PAYLOAD}`, source: 'cm-sp', name: 'Vereador Teste', party: 'PT', uf: 'SP', roleKey: 'vereador', house: PAYLOAD, mandate: ['2025-01-01', '2028-12-31'] },
    ],
  });
  await go(page, 'meus-politicos');
  await expect(page.locator('.pol-card')).toHaveCount(3);
  await expect(page.locator('[data-pwn]')).toHaveCount(0);
  expect(requested).toEqual([]);
  // O id continua o mesmo para os botões do card.
  await expect(page.locator('.pol-card [data-details]').first()).toHaveAttribute('data-details', `camara-900001${PAYLOAD}`);
});

for (const hash of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
  test(`rota #/${hash} cai no Painel em vez de travar`, async ({ page }) => {
    await seed(page);
    await page.goto(`/#/${hash}`);
    await page.reload();
    await expect(page.locator('#view h1')).toBeVisible();
    await expect(page.locator('#view')).not.toContainText('Carregando…');
  });
}
