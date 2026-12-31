import { test, expect, seed, go, chooseSection } from './fixtures.mjs';

const alerts = [
  { id: 'a1', ts: '2026-11-03', kind: 'votacao', politicianId: 'camara-900001', text: 'Deputado Teste votou SIM no projeto de saneamento.', read: true, url: 'https://www.camara.leg.br/x' },
  { id: 'a2', ts: '2026-12-01', kind: 'gasto', politicianId: 'senado-900002', text: 'Senador Teste declarou despesa com passagens aéreas.', read: false },
  { id: 'a3', ts: '2026-12-10', kind: 'plenario', text: 'Câmara — Aprovada a reforma da previdência municipal.', read: false },
];

test.describe('Alertas: busca, guardados e consultas', () => {
  test.beforeEach(async ({ page }) => {
    await seed(page, { alerts });
    await go(page, 'alertas');
    await page.locator('#alert-tools > summary').click();
  });

  test('busca combina texto, pessoa, tipo e datas e encontra alertas já lidos', async ({ page }) => {
    const shown = page.locator('.alert-item:visible');
    await expect(shown).toHaveCount(3);
    await page.getByLabel('Buscar no texto').fill('SANEAMENTO');
    await expect(shown).toHaveCount(1);
    await expect(shown).toContainText('Deputado Teste');
    await expect(page.locator('#alerts-count')).toContainText('1 alerta de 3');
    await page.getByLabel('Buscar no texto').fill('');
    await page.getByLabel('Pessoa').selectOption('senado-900002');
    await expect(shown).toHaveCount(1);
    await page.getByLabel('Pessoa').selectOption('');
    await page.getByLabel('De', { exact: true }).fill('2026-12-02');
    await expect(shown).toHaveCount(1);
    await expect(shown).toContainText('previdência');
    await page.getByLabel('Até', { exact: true }).fill('2026-12-05');
    await expect(shown).toHaveCount(0);
    await expect(page.locator('#alerts-empty-filter')).toBeVisible();
    await page.getByRole('button', { name: 'Limpar filtros' }).click();
    await expect(shown).toHaveCount(3);
    await expect(page.getByText('guarda os 200 alertas mais recentes')).toBeVisible();
  });

  test('guardar para ler depois persiste, aparece na lista e sai no backup', async ({ page }) => {
    await page.getByRole('button', { name: /^Guardar para ler depois: Deputado Teste/ }).click();
    await expect(page.locator('#saved-list li')).toHaveCount(1);
    await expect(page.locator('#saved-list')).toContainText('Deputado Teste votou SIM');
    await expect(page.locator('#saved-list a')).toHaveAttribute('href', 'https://www.camara.leg.br/x');
    await expect(page.getByRole('button', { name: /^Guardar para ler depois: Deputado Teste/ })).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await expect(page.locator('#saved-list li')).toHaveCount(1);
    const exported = await page.evaluate(() => JSON.parse(localStorage.getItem('monitor-cidadao:v1')).saved);
    expect(exported[0].id).toBe('alerta:a1');
    await page.getByRole('button', { name: /^Remover dos guardados/ }).click();
    await expect(page.locator('#saved-list li')).toHaveCount(0);
    await expect(page.locator('#saved-empty')).toBeVisible();
  });

  test('consultas salvas: criar, aplicar, editar pelo mesmo nome e excluir', async ({ page }) => {
    const shown = page.locator('.alert-item:visible');
    await page.getByLabel('Tipo de alerta').selectOption('gasto');
    await page.getByLabel('Nome da consulta').fill('Gastos');
    await page.getByRole('button', { name: 'Salvar filtros atuais' }).click();
    await expect(page.locator('#query-status')).toContainText('Consulta "Gastos" salva');
    await page.getByRole('button', { name: 'Limpar filtros' }).click();
    await expect(shown).toHaveCount(3);
    await page.getByRole('button', { name: 'Aplicar' }).click();
    await expect(shown).toHaveCount(1);
    await expect(page.getByLabel('Tipo de alerta')).toHaveValue('gasto');
    // editar: salvar de novo com o mesmo nome troca os filtros, sem duplicar
    await page.getByLabel('Tipo de alerta').selectOption('plenario');
    await page.getByRole('button', { name: 'Salvar filtros atuais' }).click();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('monitor-cidadao:v1')).queries.length)).toBe(1);
    await page.getByRole('button', { name: 'Excluir' }).click();
    await expect(page.locator('#queries-saved-box')).toBeHidden();
    await page.getByRole('button', { name: 'Salvar filtros atuais' }).click();
    await page.getByLabel('Nome da consulta').fill('');
    await page.getByRole('button', { name: 'Salvar filtros atuais' }).click();
    await expect(page.locator('#query-status')).toContainText('Dê um nome');
  });
});

test.describe('Minha região', () => {
  const executivo = {
    governadores: [{ id: 'exe-gov-sp', name: 'Gov. Teste', party: 'PL', role: 'Governador', roleKey: 'governador', source: 'executivo', state: 'SP', house: 'Governo do Estado — São Paulo' }],
    prefeitos: [{ id: 'exe-pref-sp', name: 'Pref. Teste', party: 'PL', role: 'Prefeito', roleKey: 'prefeito', source: 'executivo', state: 'SP', city: 'São Paulo' }],
  };

  test('sem estado escolhido, não assume região', async ({ page }) => {
    await seed(page, { domicile: { state: '', city: '' } });
    await go(page, 'minha-regiao');
    await expect(page.locator('#region-coverage')).toContainText('Escolha um estado');
    await expect(page.locator('#region-results section')).toHaveCount(0);
  });

  test('município coberto mostra prefeito e permite acompanhar; fora da cobertura é dito', async ({ page }) => {
    await page.route('**/src/data/executivo.json', (r) => r.fulfill({ json: { ...executivo, presidente: [] } }));
    await page.route('**/src/data/prefeitos-cidades.json', (r) => r.fulfill({ json: [] }));
    await seed(page, { politicians: [], domicile: { state: 'SP', city: 'São Paulo' } });
    await go(page, 'minha-regiao');
    await expect(page.locator('#region-coverage')).toContainText('código IBGE 3550308');
    await expect(page.locator('#reg-body-governadores')).toContainText('Gov. Teste');
    await expect(page.locator('#reg-body-prefeitos')).toContainText('Pref. Teste');
    await page.getByRole('button', { name: 'Ver ficha de Pref. Teste' }).click();
    await expect(page.locator('.overlay .modal')).toContainText('Pref. Teste');
    await page.locator('#follow-btn').click();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('monitor-cidadao:v1')).politicians.map((p) => p.id))).toEqual(['exe-pref-sp']);
    await page.keyboard.press('Escape');
    await expect(page.locator('.overlay')).toHaveCount(0);
    await page.locator('#region-city').selectOption('outro');
    await expect(page.locator('#region-coverage')).toContainText('Sem cobertura municipal');
    await expect(page.locator('#reg-prefeitos')).toHaveCount(0);
  });

  test('falha ao carregar uma lista vira erro com nova tentativa, não lista vazia', async ({ page }) => {
    await page.route('**/src/data/executivo.json', (r) => r.fulfill({ status: 500, body: 'x' }));
    await seed(page, { politicians: [], domicile: { state: 'SP', city: 'São Paulo' } });
    await go(page, 'minha-regiao');
    await expect(page.locator('#reg-body-governadores [role=alert]')).toContainText('Não foi possível carregar');
    await expect(page.locator('#reg-body-governadores').getByRole('button', { name: 'Tentar de novo' })).toBeVisible();
  });
});

test.describe('Consultas salvas no Painel e no Comparador; guardar na ficha', () => {
  test('Painel: salvar cargo, estado e busca e reaplicar depois', async ({ page }) => {
    await seed(page, { politicians: [] });
    await go(page, 'painel');
    await chooseSection(page, 'governadores');
    await page.locator('#painel-uf').selectOption('SP');
    await expect(page.locator('#painel-count')).toHaveText('1 resultado');
    await page.locator('#sv summary').click();
    await page.getByLabel('Nome da consulta').fill('Governo de SP');
    await page.getByRole('button', { name: 'Salvar filtros atuais' }).click();
    await expect(page.locator('#sv-status')).toContainText('Consulta "Governo de SP" salva');
    await chooseSection(page, 'senado');
    await page.locator('#painel-uf').selectOption('MG');
    await page.getByRole('button', { name: 'Aplicar' }).click();
    await expect(page.locator('#painel-tabs button[aria-selected=true]:visible')).toHaveText('Governadores');
    await expect(page.locator('#painel-uf')).toHaveValue('SP');
    await expect(page.locator('#painel-count')).toHaveText('1 resultado');
    // não aparece na Central de Alertas, que só lista as suas
    await go(page, 'alertas');
    await expect(page.locator('#queries-saved-box')).toBeHidden();
  });

  test('Comparador: salvar casa, tema e busca e reaplicar', async ({ page }) => {
    await seed(page);
    await go(page, 'comparador');
    await page.locator('#house-tabs [data-house="senado"]').click();
    await page.locator('#search-filter').fill('saneamento');
    await page.locator('#sv summary').click();
    await page.getByLabel('Nome da consulta').fill('Senado e saneamento');
    await page.getByRole('button', { name: 'Salvar filtros atuais' }).click();
    await page.locator('#house-tabs [data-house="camara"]').click();
    await page.locator('#search-filter').fill('');
    await page.getByRole('button', { name: 'Aplicar' }).click();
    await expect(page.locator('#search-filter')).toHaveValue('saneamento');
    await expect(page.locator('#house-tabs [data-house="senado"]')).toHaveAttribute('aria-pressed', 'true');
  });

  test('ficha de deputado: guardar um projeto de lei', async ({ page }) => {
    await page.route(/dadosabertos\.camara\.leg\.br\/api\/v2\/proposicoes\?/, (r) =>
      r.fulfill({ json: { dados: [{ id: 99, siglaTipo: 'PL', numero: 12, ano: 2026, ementa: 'Dispõe sobre o saneamento básico.', dataApresentacao: '2026-05-04' }] } })
    );
    await seed(page);
    await go(page, 'meus-politicos');
    await page.locator('[data-details]').first().click();
    await page.locator('#pol-tabs [data-tab=projetos]').click();
    const button = page.getByRole('button', { name: /^Guardar para ler depois: PL 12\/2026/ });
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem('monitor-cidadao:v1')).saved.map((r) => r.id))).toEqual(['proposicao:99']);
  });
});
