// Voltar fecha o diálogo, a ficha abre sobre a Busca e a tela por baixo continua inteira.
import { test, expect, seed, go } from './fixtures.mjs';

const ficha = (page) => page.locator('.overlay .modal').first();

async function search(page, term) {
  await page.locator('#busca-q').fill(term);
  await page.locator('#busca-form').getByRole('button', { name: 'Buscar' }).click();
  await expect(page.locator('#busca-results li').first()).toBeVisible();
}

test('Busca: a ficha abre por cima, Voltar a fecha e termo, lista e foco ficam', async ({ page }) => {
  await seed(page);
  await go(page, 'busca');
  await search(page, 'governador');
  await expect(page).toHaveURL(/#\/busca\?q=governador$/);
  const total = await page.locator('#busca-results li').count();
  const open = page.locator('#busca-results [data-row]').nth(1);
  await open.click();
  await expect(ficha(page)).toBeVisible();

  await page.goBack();
  await expect(page.locator('.overlay')).toHaveCount(0);
  await expect(page).toHaveURL(/#\/busca\?q=governador$/);
  await expect(page.locator('#busca-q')).toHaveValue('governador');
  await expect(page.locator('#busca-results li')).toHaveCount(total);
  await expect(open).toBeFocused();
});

test('fechar pelo botão não deixa entrada sobrando: o Voltar seguinte sai da tela', async ({ page }) => {
  await seed(page);
  await go(page, 'perfil');
  await page.evaluate(() => { location.hash = '#/busca'; });
  await search(page, 'governador');
  await page.locator('#busca-results [data-row]').first().click();
  await ficha(page).getByRole('button', { name: 'Fechar' }).click();
  await expect(page.locator('.overlay')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => history.state?.dialogs?.length || 0)).toBe(0);
  await page.goBack();
  await expect(page).toHaveURL(/#\/perfil$/);
});

test('diálogo sobre diálogo: cada Voltar fecha só o de cima', async ({ page }) => {
  await seed(page);
  await go(page, 'painel');
  const states = await page.evaluate(async () => {
    const { modal } = await import('/src/ui.js');
    modal('<h2>Um</h2><button data-close>Fechar</button>');
    modal('<h2>Dois</h2><button data-close>Fechar</button>');
    return history.state.dialogs.length;
  });
  expect(states).toBe(2);
  await page.goBack();
  await expect(page.locator('.overlay')).toHaveCount(1);
  await expect(page.locator('.overlay h2')).toHaveText('Um');
  await page.goBack();
  await expect(page.locator('.overlay')).toHaveCount(0);
  await expect(page).toHaveURL(/#\/painel$/);
});

test('link que navega de dentro do diálogo fecha o diálogo', async ({ page }) => {
  await seed(page);
  await go(page, 'painel');
  await page.evaluate(async () => {
    const { modal } = await import('/src/ui.js');
    modal('<h2>Um</h2><a href="#/perfil">Perfil</a>');
  });
  await page.locator('.overlay a').click();
  await expect(page).toHaveURL(/#\/perfil$/);
  await expect(page.locator('.overlay')).toHaveCount(0);
  await expect(page.locator('#view h1')).toBeVisible();
});

test('link direto da ficha: ao fechar, a tela oferece reabrir e recebe o foco', async ({ page }) => {
  await seed(page);
  await go(page, 'busca');
  await search(page, 'governador');
  const id = await page.evaluate(async () => (await (await import('/src/busca.js')).searchAll('governador')).rows[0].id);
  await go(page, `pessoa/${encodeURIComponent(id)}`);
  await expect(ficha(page)).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.overlay')).toHaveCount(0);
  await expect(page.locator('#pessoa-open')).toBeFocused();
  await page.locator('#pessoa-open').click();
  await expect(ficha(page)).toBeVisible();
});

test('Copiar link leva ao endereço da ficha', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await seed(page);
  await go(page, 'busca');
  await search(page, 'governador');
  await page.locator('#busca-results [data-row]').first().click();
  await page.locator('#ficha-tools summary').click();
  await page.locator('#btn-link').click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toMatch(/#\/pessoa\/.+/);
});

test('Busca: "Mostrar mais" só aparece quando há mais resultados', async ({ page }) => {
  await seed(page);
  await go(page, 'busca');
  const more = page.locator('#busca-more');
  await expect(more).toBeHidden();
  await search(page, 'silva');
  await expect(page.locator('#busca-results li')).toHaveCount(40);
  await more.click();
  await expect(page.locator('#busca-results li')).toHaveCount(80);
  await search(page, 'governador');
  await expect(more).toBeHidden();
});

test('Busca avisa quando uma fonte não respondeu', async ({ page }) => {
  await seed(page);
  await page.route('**/src/data/states/rj.json', (r) => r.abort());
  await go(page, 'busca');
  await search(page, 'governador');
  await expect(page.locator('#busca-status')).toContainText('A busca está incompleta');
  await expect(page.locator('#busca-status')).toContainText('deputados estaduais (RJ)');
});

test('Painel sem resultado leva à busca em todos os cargos com o termo', async ({ page }) => {
  await seed(page);
  await go(page, 'painel');
  await page.locator('#painel-q').fill('zzzz');
  await page.getByRole('link', { name: 'Buscar em todos os cargos' }).click();
  await expect(page).toHaveURL(/#\/busca\?q=zzzz$/);
  await expect(page.locator('#busca-q')).toHaveValue('zzzz');
  await expect(page.locator('#busca-status')).toContainText('Nenhuma pessoa encontrada');
});
