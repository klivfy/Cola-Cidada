// Ficha e Comparador em tela estreita: abas inteiras, foto redonda e palavras sem quebra no meio.
import { expect, go, seed, test } from './fixtures.mjs';

const LONG = { id: 'camara-900001', source: 'camara', camaraId: 900001, name: 'Maria Aparecida dos Santos Albuquerque de Vasconcelos', party: 'REPUBLICANOS', uf: 'SP', roleKey: 'dep-federal', mandate: ['2023-02-01', '2027-01-31'] };

for (const width of [320, 390]) {
  test(`ficha a ${width}px: foto não achata e a aba escolhida aparece inteira`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await seed(page, { politicians: [LONG] });
    await go(page, 'meus-politicos');
    await page.evaluate(async (p) => (await import('/src/views/politicos.js')).openPoliticianDetails(p), LONG);
    const photo = await page.locator('.modal .avatar').first().boundingBox();
    expect(Math.round(photo.width)).toBe(52);
    expect(Math.round(photo.height)).toBe(52);
    const strip = page.locator('#pol-tabs');
    for (const tab of await strip.getByRole('tab').all()) {
      await tab.evaluate((el) => el.click()); // sem a rolagem automática do Playwright
      const [t, s] = [await tab.boundingBox(), await strip.boundingBox()];
      expect(t.x).toBeGreaterThanOrEqual(s.x - 1);
      expect(t.x + t.width).toBeLessThanOrEqual(s.x + s.width + 1);
    }
  });
}

for (const [width, zoom] of [[320, '100%'], [390, '200%']]) {
  test(`Comparador a ${width}px com letra a ${zoom}: título e Glossário em uma linha cada`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await seed(page);
    await go(page, 'comparador');
    await page.evaluate((z) => document.documentElement.style.setProperty('font-size', z), zoom);
    const lines = await page.evaluate(() =>
      ['.comparador-top h1', '#btn-glossary'].map((sel) => {
        const range = document.createRange();
        const text = [...document.querySelector(sel).childNodes].findLast((n) => n.nodeType === Node.TEXT_NODE);
        range.selectNodeContents(text);
        return range.getClientRects().length;
      })
    );
    expect(lines).toEqual([1, 1]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
}
