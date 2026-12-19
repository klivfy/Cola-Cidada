import { readFileSync } from 'node:fs';
import { test, expect, seed } from './fixtures.mjs';

const BRAND_SOURCE = readFileSync(new URL('../../src/brand.js', import.meta.url), 'utf8');

// O iframe do anúncio tem origem opaca e ainda pode pedir brand.js quando o teste termina.
async function fulfillBrand(page, route, body) {
  try {
    await route.fulfill({
      status: 200,
      contentType: 'text/javascript; charset=utf-8',
      headers: { 'access-control-allow-origin': '*' },
      body,
    });
  } catch (err) {
    if (!page.isClosed()) throw err;
  }
}

function brandForAds({ slot = '1234567890' } = {}) {
  return BRAND_SOURCE
    .replace(/ADSENSE_CLIENT = '[^']*'/, "ADSENSE_CLIENT = 'ca-pub-1234567890123456'")
    .replace(/rodape: '[^']*'/, `rodape: '${slot}'`);
}

// brand.js é trocado em voo para simular um site com AdSense configurado; o Google é sempre simulado.
async function withAds(page, status = null) {
  const googleRequests = [];
  await page.route('http://localhost:4173/src/brand.js', (route) => fulfillBrand(page, route, brandForAds()));
  await page.route(/^https:\/\/pagead2\.googlesyndication\.com\//, async (route) => {
    googleRequests.push(route.request().url());
    await route.fulfill({ contentType: 'text/javascript', body: status ? `window.adsbygoogle = window.adsbygoogle || []; window.adsbygoogle.push = () => document.querySelector('ins.adsbygoogle').setAttribute('data-ad-status', '${status}');` : 'window.__adsLoaded = true;' });
  });
  return googleRequests;
}

test.afterEach(async ({ page }) => {
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test.describe('anúncios', () => {
  // brand.js pode ainda estar em voo quando o teste termina (o iframe do anúncio também o importa)
  test.afterEach(async ({ page }) => page.unrouteAll({ behavior: 'ignoreErrors' }));

  test('sem escolha não chama o Google; "Permitir" carrega o script; "Agora não" some e persiste', async ({ page }) => {
    const google = await withAds(page);
    await seed(page);
    await page.goto('/#/painel');
    const slot = page.locator('aside.ad-slot');
    await expect(slot).toBeVisible();
    await expect(slot).toHaveAccessibleName('Publicidade');
    expect(google).toEqual([]);

    await page.getByRole('button', { name: 'Agora não' }).click();
    await expect(slot).toHaveCount(0);
    await page.reload();
    await page.waitForSelector('#view > *');
    await expect(slot).toHaveCount(0);
    expect(google).toEqual([]);

    await page.evaluate(() => localStorage.removeItem('monitor-cidadao:ads-consent'));
    await page.reload();
    await page.getByRole('button', { name: 'Permitir anúncios' }).click();
    await expect.poll(() => google.length).toBe(1);
    expect(google[0]).toContain('client=ca-pub-1234567890123456');
    const frame = page.frameLocator('iframe.ad-frame');
    await expect(page.locator('iframe.ad-frame')).toHaveAttribute('sandbox', /allow-scripts/);
    expect(await page.locator('iframe.ad-frame').getAttribute('sandbox')).not.toMatch(/allow-same-origin/);
    expect(await frame.locator('body').evaluate(() => window.adsbygoogle.requestNonPersonalizedAds)).toBe(1);
    expect(await page.evaluate(() => window.adsbygoogle)).toBeUndefined();
  });

  for (const [status, visible] of [['unfilled', false], ['filled', true]]) {
    test(`bloco ${status} ${visible ? 'aparece' : 'some sem deixar caixa vazia'}`, async ({ page }) => {
      await withAds(page, status);
      await seed(page);
      await page.goto('/#/painel');
      await page.getByRole('button', { name: 'Permitir anúncios' }).click();
      const slot = page.locator('aside.ad-slot');
      if (visible) await expect(slot).toHaveAttribute('data-ad-state', 'filled');
      await expect(slot).toBeVisible({ visible });
      if (!visible) await expect(slot).toBeHidden();
    });
  }

  test('o bloco não se repete no Perfil nem na Política de Cookies, que já têm a escolha', async ({ page }) => {
    await withAds(page);
    await seed(page);
    await page.goto('/#/painel');
    const slot = page.locator('aside.ad-slot');
    await expect(slot).toBeVisible();
    await expect(slot.getByRole('link', { name: 'Política de Cookies' })).toHaveAttribute('href', '#/cookies');
    for (const route of ['perfil', 'cookies']) {
      await page.goto(`/#/${route}`);
      await page.waitForSelector('#view > *');
      await expect(slot).toBeHidden();
    }
    await page.goto('/#/alertas');
    await expect(slot).toBeVisible();
  });

  test('Perfil permite mudar a escolha; apagar dados locais a limpa', async ({ page }) => {
    await withAds(page);
    await seed(page);
    await page.goto('/#/perfil');
    await page.reload();
    await expect(page.locator('#ads-status')).toHaveText('Você ainda não escolheu.');
    await page.locator('#ads-toggle').click();
    await expect(page.locator('#ads-status')).toHaveText('Anúncios permitidos.');
    expect(await page.evaluate(() => localStorage.getItem('monitor-cidadao:ads-consent'))).toBe('granted');
    page.once('dialog', (d) => d.accept());
    await page.locator('#purge').click();
    expect(await page.evaluate(() => localStorage.getItem('monitor-cidadao:ads-consent'))).toBeNull();
  });

  test('sem ID de bloco nada aparece e o script de anúncios nem é pedido', async ({ page }) => {
    const asked = [];
    page.on('request', (r) => asked.push(r.url()));
    await page.route('http://localhost:4173/src/brand.js', (route) => fulfillBrand(page, route, brandForAds({ slot: '' })));
    await seed(page);
    await page.goto('/#/perfil');
    await page.reload();
    await page.waitForSelector('#view > *');
    await expect(page.locator('aside.ad-slot, #ads-section')).toHaveCount(0);
    expect(asked.filter((u) => /\/src\/ads\.(js|css)|googlesyndication/.test(u))).toEqual([]);
  });
});

test('bloco de consentimento passa no axe nos dois temas', async ({ page }) => {
  const AxeBuilder = (await import('@axe-core/playwright')).default;
  await withAds(page);
  for (const theme of ['light', 'dark']) {
    await seed(page, { theme });
    await page.goto('/#/painel');
    await page.reload();
    await expect(page.locator('aside.ad-slot')).toBeVisible();
    const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
    expect(r.violations.map((v) => v.id)).toEqual([]);
  }
});
