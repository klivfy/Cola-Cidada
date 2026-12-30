// O app precisa continuar certo nos dias de posse, mesmo antes da próxima atualização dos dados.
import { expect, go, seed, test } from './fixtures.mjs';

async function openPanel(page, day, ...path) {
  await page.clock.setFixedTime(new Date(`${day}T15:00:00Z`));
  await seed(page);
  await go(page, 'painel');
  for (const name of path) await page.locator('#view').getByText(name, { exact: true }).first().click();
  await expect(page.locator('#painel-hint')).not.toBeEmpty();
}

test('véspera: a Presidência ainda mostra a eleição de 2022', async ({ page }) => {
  await openPanel(page, '2027-01-04');
  await expect(page.locator('#painel-hint')).toContainText('Eleição de 2022');
});

test('depois de 5/01: Presidência com a eleição de 2026 e sem "posse prevista"', async ({ page }) => {
  await openPanel(page, '2027-01-05');
  await expect(page.locator('#painel-hint')).toContainText('Eleição de 2026');
  await expect(page.locator('#view')).not.toContainText('posse prevista');
});

test('depois de 1/02: senador com mandato vencido não aparece em exercício', async ({ page }) => {
  await openPanel(page, '2027-02-02', 'Legislativo');
  await expect(page.locator('#painel-hint')).toContainText('Lista anterior à posse de');
  await expect(page.locator('#view')).toContainText('Mandato encerrado em 31/01/2027');
});
