import { expect, go, seed, test } from './fixtures.mjs';

// Uma votação com o resultado do Plenário e o voto de duas pessoas, mais avisos avulsos para paginar.
const voting = [
  { id: 'camara:9-1:1', ts: '2026-12-20', kind: 'votacao', politicianId: 'camara-1', text: 'Ana (PT/SP) votou SIM na Câmara. PL 9/2026: saneamento', read: false },
  { id: 'camara:9-1:2', ts: '2026-12-20', kind: 'votacao', politicianId: 'camara-2', text: 'Beto (PL/RJ) votou NÃO na Câmara. PL 9/2026: saneamento', read: false },
  { id: 'plen-camara:9-1', ts: '2026-12-20', kind: 'plenario', text: 'Câmara: PL 9/2026: saneamento', read: false },
];
const extras = Array.from({ length: 30 }, (_, i) => ({ id: `gasto-${i}`, ts: '2026-12-01', kind: 'gasto', text: `Despesa ${i}`, read: true }));

test.beforeEach(async ({ page }) => {
  await seed(page, { alerts: [...voting, ...extras] });
  await go(page, 'alertas');
});

test('a lista vem antes dos filtros, que começam recolhidos', async ({ page }) => {
  await expect(page.locator('#alert-tools')).not.toHaveAttribute('open', '');
  await expect(page.locator('.alert-item').first()).toBeVisible();
  await expect(page.locator('#alert-text')).toBeHidden();
});

test('alertas da mesma votação ficam sob um título só', async ({ page }) => {
  const group = page.locator('section[data-unit]');
  await expect(group).toHaveCount(1);
  await expect(group.locator('h3')).toHaveText('PL 9/2026: saneamento');
  await expect(group.locator('.alert-item')).toHaveCount(3);
  await expect(group.locator('.alert-item p').first()).toHaveText('Ana (PT/SP) votou SIM na Câmara');
});

test('mostra 20 por vez, e o filtro ligado aparece no resumo', async ({ page }) => {
  const units = page.locator('[data-unit]:visible');
  await expect(units).toHaveCount(20);
  await page.locator('#alerts-more').click();
  await expect(units).toHaveCount(31);
  await expect(page.locator('#alerts-more')).toBeHidden();
  await page.locator('#alert-tools > summary').click();
  await page.locator('#alert-text').fill('saneamento');
  await expect(units).toHaveCount(1);
  await expect(page.locator('#alert-tools-label')).toHaveText('Buscar e filtrar (1 ligado)');
});

test('cada atalho aparece uma vez no celular', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'a barra inferior só existe em tela estreita');
  await expect(page.locator('.mobile-nav a')).toHaveCount(5);
  await expect(page.locator('#header-alerts')).toBeHidden();
  await expect(page.locator('.mobile-nav [data-route=alertas]')).toHaveAttribute('aria-label', 'Alertas, 3 não lidos');
  await go(page, 'perfil');
  await expect(page.locator('.header-user-btn')).toHaveAttribute('aria-current', 'page');
});
