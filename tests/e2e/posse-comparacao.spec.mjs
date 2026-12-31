import { expect, go, seed, test } from './fixtures.mjs';

test('o Painel leva à comparação, e sem estado mostra o país', async ({ page }) => {
  await seed(page, { domicile: { state: '', city: '' } });
  await go(page, 'painel');
  await page.getByRole('link', { name: 'Posses de 2027: quem entra e quem sai' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Quem entra e quem sai');
  await expect(page.locator('#posse-uf')).toHaveValue('');
  await expect(page.locator('section[aria-labelledby=posse-governador]')).toContainText('posse em 06/01/2027');
  await expect(page.locator('section[aria-labelledby=posse-camara]')).toContainText('Escolha o estado para ver os nomes.');
});

test('com o estado do domicílio, mostra os nomes por casa', async ({ page }) => {
  await seed(page, { domicile: { state: 'SP', city: 'São Paulo' } });
  await go(page, 'posse');
  await expect(page.locator('#posse-uf')).toHaveValue('SP');
  const senate = page.locator('section[aria-labelledby=posse-senado]');
  await expect(senate.locator('[data-group=entra] li')).toHaveCount(2);
  const house = page.locator('section[aria-labelledby=posse-camara] [data-group=entra]');
  await expect(house).not.toHaveAttribute('open', '');
  await house.locator('summary').click();
  await expect(house.locator('li').first()).toBeVisible();
  await page.locator('#posse-uf').selectOption('AC');
  await expect(page.locator('section[aria-labelledby=posse-assembleia]')).toContainText('eleitos de 2022');
});

test('falha ao carregar não parece lista vazia', async ({ page }) => {
  await page.route('**/data/eleitos/posse.json', (r) => r.fulfill({ status: 500 }));
  await seed(page);
  await go(page, 'posse');
  await expect(page.getByRole('alert')).toContainText('Não foi possível carregar');
  await expect(page.getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
});
