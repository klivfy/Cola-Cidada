// A ficha abre com os dados; ferramentas e limites ficam no fim, e valor alto não vira alerta.
import { test, expect, seed, go } from './fixtures.mjs';

const open = (page, person) =>
  page.evaluate(async (p) => (await import('/src/views/politicos.js')).openPoliticianDetails(p), person);
const deputy = { id: 'camara-1', camaraId: 1, name: 'Ana Lima', party: 'PT', uf: 'SP', roleKey: 'dep-federal', source: 'camara' };

test('gastos: sem destaque por valor, sem rolagem interna e com Mostrar mais', async ({ page }) => {
  const dados = Array.from({ length: 25 }, (_, i) => ({
    ano: 2026, mes: 9, tipoDespesa: 'TELEFONIA', nomeFornecedor: `Fornecedor ${i + 1}`, dataDocumento: '2026-09-01', valorDocumento: 9000, valorLiquido: 9000,
  }));
  await page.route(/deputados\/1\/despesas/, (r) => r.fulfill({ json: { dados } }));
  await seed(page);
  await go(page, 'painel');
  await open(page, deputy);
  const items = page.locator('#ceap-list [data-expense]');
  await expect(items).toHaveCount(10);
  await expect(page.locator('#ceap-list .warn')).toHaveCount(0);
  expect(await page.locator('#ceap-list').evaluate((e) => getComputedStyle(e).overflowY)).toBe('visible');
  const more = page.locator('#ceap-more');
  await expect(more).toHaveText('Mostrar mais (10 de 25)');
  await more.click();
  await expect(items).toHaveCount(20);
  await expect(items.nth(10)).toBeFocused();
  await more.click();
  await expect(items).toHaveCount(25);
  await expect(more).toBeHidden();
});

test('ferramentas ficam recolhidas depois dos dados e o limite fala só do cargo da pessoa', async ({ page }) => {
  await seed(page);
  await go(page, 'painel');
  await open(page, deputy);
  const tools = page.locator('#ficha-tools');
  await expect(page.locator('#btn-link')).toBeHidden();
  expect(await page.evaluate(() => !!(document.querySelector('#pol-tabs').compareDocumentPosition(document.querySelector('#ficha-tools')) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  await tools.locator('summary').click();
  await expect(page.locator('#btn-link')).toBeVisible();
  await expect(page.locator('#ficha-limit')).not.toContainText('vereador');
  await page.keyboard.press('Escape');
  await expect(page.locator('.overlay')).toHaveCount(0);
  await open(page, { id: 'sp-1', name: 'Bruno Reis', party: 'PL', uf: 'SP', roleKey: 'dep-estadual', source: 'alesp' });
  await expect(page.locator('#ficha-limit')).toContainText('de deputado estadual ainda não estão neste app');
});
