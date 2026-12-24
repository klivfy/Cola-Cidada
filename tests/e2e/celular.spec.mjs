import { expect, go, seed, test } from './fixtures.mjs';

// Etapa "celular" da auditoria de 23/12/2026: nada de palavra ou cifra partida em telas estreitas.
test.describe('telas estreitas', () => {
  test.skip(({ isMobile }) => !isMobile, 'só a barra inferior e as tabelas do celular');

  for (const width of [320, 412]) {
    test(`barra inferior em ${width}px: cada rótulo cabe em uma linha`, async ({ page }) => {
      await page.setViewportSize({ width, height: 740 });
      await seed(page);
      for (const route of ['painel', 'inicio', 'comparador']) {
        await go(page, route);
        const broken = await page.locator('.mobile-nav a > span').evaluateAll((els) =>
          els.filter((el) => {
            const range = document.createRange();
            range.selectNodeContents(el);
            return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1 || el.scrollWidth > el.parentElement.clientWidth;
          }).map((el) => el.textContent));
        expect(broken, `rótulos partidos em ${route}`).toEqual([]);
      }
    });
  }

  test('Gastos por Poder: cifra e porcentagem ficam em uma linha na comparação', async ({ page }) => {
    await seed(page);
    await go(page, 'poderes');
    await page.locator('[data-tab="comparar"]').click();
    const cells = page.locator('.party-table tbody td:nth-of-type(-n+2):not([colspan])');
    await expect(cells.first()).toBeVisible();
    const broken = await cells.evaluateAll((els) =>
      els.filter((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1;
      }).map((el) => el.textContent));
    expect(broken).toEqual([]);
  });
});

test('ícone da tela de início do iPhone é um PNG publicado', async ({ page, request }) => {
  await seed(page);
  await go(page, 'painel');
  const href = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href');
  const res = await request.get(href);
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toBe('image/png');
});
