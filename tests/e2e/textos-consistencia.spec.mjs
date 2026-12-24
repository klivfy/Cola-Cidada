import { chooseSection, expect, go, seed, test } from './fixtures.mjs';

const voto = (codigoParlamentar, nomeParlamentar, siglaVotoParlamentar) => ({ codigoParlamentar, nomeParlamentar, siglaVotoParlamentar, siglaPartidoParlamentar: 'PT', siglaUFParlamentar: 'SP' });
const votacao = (n, secreta, votos) => ({ codigoSessaoVotacao: n, identificacao: `PL ${n}/2026`, ementa: 'Matéria de teste', dataSessao: '2026-12-10', votacaoSecreta: secreta, resultadoVotacao: 'A', votos });

test('Confrontar: senadores usam o mesmo formulário e o mesmo resultado dos deputados', async ({ page }) => {
  await page.route(/legis\.senado\.leg\.br\/dadosabertos\/votacao/, (r) =>
    r.fulfill({
      json: [
        votacao(1, 'N', [voto(1, 'Ana Teste', 'Sim'), voto(2, 'Bia Teste', 'Sim')]),
        votacao(2, 'N', [voto(1, 'Ana Teste', 'Sim'), voto(2, 'Bia Teste', 'Não')]),
        votacao(3, 'S', [voto(1, 'Ana Teste', 'Votou'), voto(2, 'Bia Teste', 'Votou')]),
      ],
      headers: { 'access-control-allow-origin': '*' },
    }));
  await seed(page, { politicians: [] });
  await go(page, 'comparador');
  await page.locator('#job-tabs [data-job=confronto]').click();
  await expect(page.locator('#confronto-title')).toHaveText('Como votaram os dois deputados?');
  await page.locator('#house-tabs [data-house=senado]').click();
  await expect(page.locator('#confronto-title')).toHaveText('Como votaram os dois senadores?');
  await expect(page.locator('#confronto-results')).toContainText('50% de votos iguais');
  await expect(page.locator('#confronto-results')).toContainText('Uma votação ficou de fora por ser secreta');
  await expect(page.locator('#confronto-results caption')).toContainText('Fonte: Senado Federal');
});

test('Contratos: sem domicílio, nenhuma cidade vem escolhida', async ({ page }) => {
  await seed(page, { domicile: {} });
  await go(page, 'contratos');
  const city = page.locator('#contratos-city');
  await expect(city.locator('option').first()).toHaveText('Escolha o município');
  await expect(city).toHaveValue('');
  await page.getByRole('button', { name: 'Consultar' }).click();
  await expect(page.locator('#contratos-status')).toHaveText('Escolha um município para consultar.');
});

test('Alertas: o vazio sugere verificar para quem já acompanha alguém', async ({ page }) => {
  await seed(page);
  await go(page, 'alertas');
  await expect(page.locator('#alerts-empty')).toContainText('Verificar agora');
  await seed(page, { politicians: [] });
  await go(page, 'alertas');
  await expect(page.locator('#alerts-empty')).toContainText('acompanhe parlamentares');
});

test('Contas: um só caminho para Gastos por Poder e glossário de contas públicas', async ({ page }) => {
  await seed(page);
  await go(page, 'painel');
  await chooseSection(page, 'orgaos');
  await expect(page.locator('#painel-results a[href="#/poderes"]')).toHaveCount(1);
  await page.locator('#contas-glossary').click();
  await expect(page.locator('#glossary-list b').first()).toHaveText('Autorizado (dotação)');
});

test('Resumo: atividade vem antes de quem você acompanha', async ({ page }) => {
  await seed(page);
  await go(page, 'inicio');
  const titles = await page.locator('.resumo-narrative h2').allTextContents();
  const at = (t) => titles.findIndex((x) => x.startsWith(t));
  expect(at('Atividade recente')).toBeGreaterThanOrEqual(0);
  expect(at('Atividade recente')).toBeLessThan(at('Quem você acompanha'));
  await page.locator('#politicians-container [data-details]').first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
});
