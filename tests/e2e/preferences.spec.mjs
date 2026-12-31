import { test, expect, seed, go } from './fixtures.mjs';

const backup = {
  name: 'backup.json',
  mimeType: 'application/json',
  buffer: Buffer.from(JSON.stringify({
    schemaVersion: 1,
    politicians: [{ id: '1', name: 'Pessoa de teste' }],
    alerts: [{ id: '1', text: 'Alerta de teste' }],
    domicile: { state: 'PE', city: 'Recife' },
    theme: 'dark',
  })),
};

const saved = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('monitor-cidadao:v1')));
const blockWrites = (page) => page.evaluate(() => {
  Storage.prototype.setItem = () => { throw new Error('Sem espaço'); };
});

test('perfil: o domicílio em edição e o foco sobrevivem à atualização do resumo', async ({ page }) => {
  await seed(page, { politicians: [] });
  await go(page, 'perfil');
  await expect(page.locator('#view h1')).toHaveText('Perfil e dados');
  await expect(page.locator('#view').getByRole('link', { name: 'Quem acompanho' })).toHaveAttribute('href', '#/meus-politicos');
  const city = page.getByLabel('Município', { exact: true });
  const save = page.locator('#btn-save-domicile');
  await expect(save).toBeDisabled();
  await page.locator('#dom-state').selectOption('SP');
  await city.selectOption('__outro__');
  const other = page.getByLabel('Outro município');
  await other.fill('Santos');
  await page.evaluate(async () => {
    const { store } = await import('/src/store.js');
    store.addAlerts([{ id: '1', text: 'Teste' }]);
  });
  await expect(other).toBeFocused();
  await expect(other).toHaveValue('Santos');
  await expect(page.locator('#local-summary')).toContainText('1 alerta');
  await save.press('Enter');
  await expect(save).toBeFocused();
  expect((await saved(page)).domicile.city).toBe('Santos');
});

test('backup: Tab, Enter e Espaço; cancelar e confirmar a prévia devolvem o foco', async ({ page }) => {
  await seed(page, { politicians: [] });
  await go(page, 'perfil');
  const original = await saved(page);
  const restore = page.getByRole('button', { name: 'Restaurar backup' });
  await page.getByRole('button', { name: 'Exportar backup' }).focus();
  await page.keyboard.press('Tab');
  await expect(restore).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('#purge')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  const open = async (key) => {
    const chooser = page.waitForEvent('filechooser');
    await expect(restore).toBeFocused();
    await restore.press(key);
    return chooser;
  };
  const first = await open('Enter');
  await first.element().dispatchEvent('cancel');
  await expect(restore).toBeFocused();
  expect(await saved(page)).toEqual(original);
  for (const confirm of [false, true]) {
    const chooser = await open('Space');
    const preview = page.waitForEvent('dialog');
    const selection = chooser.setFiles(backup);
    const dialog = await preview;
    const message = dialog.message();
    if (confirm) await dialog.accept();
    else await dialog.dismiss();
    await selection;
    expect(message).toContain('Recife - PE');
    expect(message).toContain('substituirá');
    await expect(restore).toBeFocused();
    if (!confirm) expect(await saved(page)).toEqual(original);
  }
  await expect(page.locator('#local-summary')).toHaveText('1 pessoa acompanhada · 1 alerta');
  await expect(page.locator('#dom-city')).toHaveValue('Recife');
  expect((await saved(page)).theme).toBe('dark');
});

test('backup: erros de arquivo e de gravação ficam junto à ação e preservam dados', async ({ page }) => {
  await seed(page, { politicians: [] });
  await go(page, 'perfil');
  const original = await saved(page);
  const input = page.locator('#import-file');
  const error = page.locator('#backup-error');
  await input.setInputFiles({ ...backup, buffer: Buffer.alloc(5_000_001) });
  await expect(error).toContainText('5 MB');
  await input.setInputFiles({ ...backup, buffer: Buffer.from('{}') });
  await expect(error).toContainText('inválido');
  await blockWrites(page);
  page.once('dialog', (dialog) => dialog.accept());
  await input.setInputFiles(backup);
  await expect(error).toContainText('Não foi possível restaurar');
  await expect(page.locator('#restore')).toBeFocused();
  expect(await saved(page)).toEqual(original);
});

test('alertas: linha e Espaço mudam o switch sem perder foco, filtro ou valor salvo', async ({ page }) => {
  await seed(page, { politicians: [], alerts: [{ id: '1', text: 'Voto antigo' }] });
  await go(page, 'alertas');
  await page.locator('#alert-tools > summary').click();
  const filter = page.getByRole('combobox', { name: 'Tipo de alerta' });
  await filter.selectOption('votacao');
  const read = page.locator('[data-alert-read="1"]');
  await read.press('Enter');
  await expect(read).toBeFocused();
  await expect(read).toHaveText('Marcar como não lido');
  const prefs = page.locator('#view .preference-row');
  await expect(prefs).toHaveCount(5);
  expect(await prefs.evaluateAll((rows) => rows.every((row) => row.getBoundingClientRect().height >= 48))).toBe(true);
  const toggle = page.getByRole('switch', { name: 'Votações do Plenário' });
  await prefs.first().getByText('Votações do Plenário').click();
  await expect(toggle).not.toBeChecked();
  expect((await saved(page)).prefs.plenario).toBe(false);
  await toggle.press('Space');
  await expect(toggle).toBeFocused();
  await expect(toggle).toBeChecked();
  await blockWrites(page);
  await page.keyboard.press('Space');
  await expect(toggle).toBeFocused();
  await expect(toggle).toBeChecked();
  await expect(page.locator('#preference-error')).toContainText('Não foi possível salvar');
  expect((await saved(page)).prefs.plenario).toBe(true);
  await expect(filter).toHaveValue('votacao');
  await expect(read).toBeVisible();
});

test('alertas: consulta só ao pedir e sem gravar resultados após sair da tela', async ({ page }) => {
  let requested = false;
  let release;
  const wait = new Promise((resolve) => { release = resolve; });
  await page.route('https://dadosabertos.camara.leg.br/**', (route) => route.fulfill({ json: { dados: [] } }));
  await page.route('https://legis.senado.leg.br/**', async (route) => {
    requested = true;
    await wait;
    await route.fulfill({ json: [{ codigoSessaoVotacao: '1', identificacao: 'PL de teste', votos: [{ siglaVotoParlamentar: 'Sim' }] }] });
  });
  await seed(page, { politicians: [] });
  await go(page, 'alertas');
  const check = page.getByRole('button', { name: 'Verificar agora' });
  const original = await check.elementHandle();
  expect(requested).toBe(false);
  await check.press('Enter');
  await expect.poll(() => requested).toBe(true);
  await expect(check).toBeFocused();
  await page.locator('a[data-route=perfil]:visible').first().click();
  await expect(page.locator('#view h1')).toHaveText('Perfil e dados');
  release();
  await expect.poll(() => original.getAttribute('aria-busy')).toBeNull();
  await expect(page.locator('#view h1')).toHaveText('Perfil e dados');
  expect((await saved(page)).alerts).toHaveLength(0);
});
