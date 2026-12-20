import { test, expect, seed, go, chooseSection } from './fixtures.mjs';

test('o acompanhamento não atribui despesas sem dados oficiais', async ({ page }) => {
  await page.route('https://dadosabertos.camara.leg.br/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '{"dados":[]}' }));
  await page.route('https://legis.senado.leg.br/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await seed(page);
  await page.reload();
  await go(page, 'inicio');
  await expect(page.locator('#feed')).toContainText('Sem votações nominais recentes');
  await expect(page.locator('#feed')).not.toContainText('Reembolso de Verba');
  await expect(page.locator('#feed')).not.toContainText('Auditorias CEAP');
  await expect(page.locator('#feed-filters')).toHaveCount(0);
});

test('falha das fontes aparece como indisponibilidade e oferece nova tentativa', async ({ page }) => {
  await page.route('https://dadosabertos.camara.leg.br/**', (route) => route.fulfill({ status: 503, body: 'indisponível' }));
  await page.route('https://legis.senado.leg.br/**', (route) => route.fulfill({ status: 503, body: 'indisponível' }));
  await seed(page);
  await page.reload();
  await go(page, 'inicio');
  await expect(page.locator('#feed')).toContainText('Não foi possível consultar', { timeout: 30_000 });
  await expect(page.locator('#feed')).toContainText('Tentar de novo');
  await expect(page.locator('#feed')).not.toContainText('Sem votações nominais recentes');
  await expect(page.locator('#agenda-list')).toContainText('Não foi possível carregar a agenda');
  await expect(page.locator('#agenda-list')).toContainText('Tentar de novo');
});

test('transição de 2027 não transfere o acompanhamento para outra pessoa no mesmo cargo', async ({ page }) => {
  await seed(page, {
    politicians: [
      {
        id: 'exe-gov-rn',
        source: 'executivo',
        roleKey: 'governador',
        state: 'RN',
        uf: 'RN',
        name: 'Gov. Fátima Bezerra',
        fullName: 'Maria de Fatima Bezerra',
        party: 'PT',
        mandate: ['2023-01-01', '2027-01-05'],
      },
    ],
  });
  await go(page, 'meus-politicos');
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          const { store } = await import('/src/store.js');
          const p = store.get().politicians.find((x) => x.id === 'exe-gov-rn');
          return p ? { id: p.id, name: p.name, fullName: p.fullName, missing: p.rosterMissing === true } : null;
        }),
      { timeout: 15_000 }
    )
    .toEqual({
      id: 'exe-gov-rn',
      name: 'Gov. Fátima Bezerra',
      fullName: 'Maria de Fatima Bezerra',
      missing: true,
    });
  const card = page.locator('.pol-card');
  await expect(card).toContainText('Fora da lista oficial atual');
  await expect(card).toContainText('não foi transferido');
  await expect(card).not.toContainText('Cadu');
});

test('governador reeleito mantém o mandato em exercício até a posse', async ({ page }) => {
  await seed(page, {
    politicians: [
      {
        id: 'exe-gov-ba',
        source: 'executivo',
        roleKey: 'governador',
        state: 'BA',
        uf: 'BA',
        name: 'Gov. Jerônimo Rodrigues',
        fullName: 'Jerônimo Rodrigues Souza',
        party: 'PT',
        mandate: ['2023-01-01', '2027-01-05'],
      },
    ],
  });
  await go(page, 'meus-politicos');
  await expect
    .poll(
      () =>
        page.evaluate(async () => {
          const { store } = await import('/src/store.js');
          const p = store.get().politicians.find((x) => x.id === 'exe-gov-ba');
          return p
            ? { id: p.id, missing: p.rosterMissing === true, mandate: p.mandate, same: /jeronimo rodrigues souza/i.test(p.fullName || '') }
            : null;
        }),
      { timeout: 15_000 }
    )
    .toEqual({
      id: 'exe-gov-ba',
      missing: false,
      mandate: ['2023-01-01', '2027-01-05'],
      same: true,
    });
});

test('backup inválido e falha de gravação preservam os dados atuais', async ({ page }) => {
  await seed(page);
  await go(page, 'perfil');
  // O refresh das fichas roda no ócio e pode marcar rosterMissing; a foto do backup vem depois disso.
  await expect.poll(() => page.evaluate(async () => {
    const { store } = await import('/src/store.js');
    return store.get().politicians.every((p) => p.rosterMissing || p.name !== 'Deputado Teste' || p.id !== 'camara-900001');
  })).toBe(true);
  const outcome = await page.evaluate(async () => {
    const { store } = await import('/src/store.js');
    const original = store.exportJson();
    const exportedVersion = JSON.parse(original).schemaVersion;
    const preview = store.previewImport(original);
    const futureVersion = store.importJson('{"schemaVersion":999,"politicians":[]}');
    const wrongShape = store.importJson('{"politicians":[],"alerts":42,"prefs":null}');
    const unsafeUrl = store.importJson('{"politicians":[{"id":"a","name":"Teste","pageUrl":"javascript:alert(1)"}]}');
    const invalidRead = store.importJson('{"politicians":[],"alerts":[{"id":"a","text":"Teste","read":"sim"}]}');
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = () => { throw new Error('Sem espaço'); };
    let failedWrite = false;
    try { store.set({ theme: 'dark' }); } catch { failedWrite = true; }
    Storage.prototype.setItem = setItem;
    return { exportedVersion, previewVersion: preview.version, futureVersion, wrongShape, unsafeUrl, invalidRead, failedWrite, unchanged: store.exportJson() === original };
  });
  expect(outcome).toEqual({ exportedVersion: 1, previewVersion: 1, futureVersion: false, wrongShape: false, unsafeUrl: false, invalidRead: false, failedWrite: true, unchanged: true });
});

test('falha ao carregar assembleia aparece como erro e a nova tentativa recupera a lista', async ({ page }) => {
  let attempts = 0;
  await page.route('**/src/data/states/sp.json', (route) => {
    attempts++;
    return attempts === 1 ? route.fulfill({ status: 503, body: 'indisponível' }) : route.continue();
  });
  // Sem domicílio o Painel não inventa SP: precisa de UF (seed ou select) para tentar carregar.
  await seed(page, { politicians: [], domicile: { state: 'SP', city: 'São Paulo' } });
  await go(page, 'painel');
  await chooseSection(page, 'assembleias');
  await expect(page.locator('#painel-results')).toContainText('Não foi possível carregar');
  await expect(page.locator('#painel-results')).not.toContainText('Nenhuma pessoa encontrada');
  await page.locator('#painel-retry').click();
  await expect(page.locator('#painel-results .painel-card').first()).toBeVisible();
  expect(attempts).toBe(2);
});

test('leitura dos alertas persiste e atualiza o indicador do cabeçalho', async ({ page }) => {
  await seed(page, { politicians: [], alerts: [
    { id: 'antigo', ts: '2026-01-01', kind: 'plenario', text: 'Registro antigo' },
    { id: 'lido', ts: '2026-01-02', kind: 'votacao', text: 'Registro já lido', read: true },
  ] });
  await go(page, 'alertas');
  await expect(page.locator('#header-alerts')).toHaveAttribute('aria-label', 'Alertas, 1 não lido');
  await page.locator('[data-alert-read="antigo"]').click();
  await expect(page.locator('#header-alerts')).toHaveAttribute('aria-label', 'Alertas, 0 não lidos');
  await expect(page.locator('#header-unread-dot')).toBeHidden();
  await page.reload();
  await expect(page.locator('[data-alert-read="antigo"]')).toContainText('Marcar como não lido');
  await page.locator('[data-alert-read="lido"]').click();
  await expect(page.locator('#header-alerts')).toHaveAttribute('aria-label', 'Alertas, 1 não lido');
  await page.locator('#mark-all-read').click();
  await expect(page.locator('#header-alerts')).toHaveAttribute('aria-label', 'Alertas, 0 não lidos');
  await page.evaluate(async () => {
    const { store } = await import('/src/store.js');
    store.addAlerts([{ id: 'novo', ts: '2026-01-03', kind: 'plenario', text: 'Novo registro' }]);
  });
  await expect(page.locator('#header-alerts')).toHaveAttribute('aria-label', 'Alertas, 1 não lido');
  const backedUp = await page.evaluate(async () => {
    const { store } = await import('/src/store.js');
    const json = store.exportJson();
    return store.importJson(json) && JSON.parse(json).alerts.filter((a) => a.read !== true).length === 1;
  });
  expect(backedUp).toBe(true);
});

test('relatório não trata consulta que falhou como ausência de registros', async ({ page }) => {
  await page.route('https://dadosabertos.camara.leg.br/**', (route) => route.fulfill({ status: 404, body: 'não encontrado' }));
  await seed(page);
  await go(page, 'meus-politicos');
  await page.locator('[data-dossier]').first().click();
  const report = page.locator('#dossier-content');
  await expect(report).toContainText('Consultas indisponíveis nesta emissão', { timeout: 30_000 });
  await expect(report).toContainText('despesas da cota parlamentar (CEAP)');
  await expect(report).toContainText('não significa que não haja registros');
  await expect(report).not.toContainText('Soma da amostra');
});

test('resumo "desde sua última visita" lista só novidades já verificadas depois da visita anterior', async ({ page }) => {
  await seed(page, {
    alerts: [
      { id: 'novo', ts: '2026-12-12T12:00:00Z', seenAt: new Date().toISOString(), kind: 'gasto', politicianId: 'camara-900001', text: 'Gasto novo do Deputado Teste', read: false },
      { id: 'velho', ts: '2020-01-01T12:00:00Z', seenAt: '2020-01-02T12:00:00Z', kind: 'votacao', text: 'Alerta antigo', read: true },
    ],
  });
  // visita anterior há dois dias: o marco "last" é antigo, então esta abertura vira uma nova visita
  const twoDays = new Date(Date.now() - 2 * 86_400_000).toISOString();
  await page.evaluate((iso) => localStorage.setItem('monitor-cidadao:visit', JSON.stringify({ last: iso, previous: null })), twoDays);
  await go(page, 'inicio');
  const card = page.locator('#since-card');
  await expect(card).toContainText('1 novidade');
  await expect(card).toContainText('Gasto novo do Deputado Teste');
  await expect(card).not.toContainText('Alerta antigo');
  await expect(card).toContainText('só consultam o Congresso quando você pede');
});

test('primeira visita não mostra o resumo', async ({ page }) => {
  await seed(page);
  await page.evaluate(() => localStorage.removeItem('monitor-cidadao:visit'));
  await go(page, 'inicio');
  await expect(page.locator('#since-card')).toHaveCount(0);
});

test('apagar dados locais remove também o marco da última visita', async ({ page }) => {
  await seed(page);
  await go(page, 'perfil');
  expect(await page.evaluate(() => localStorage.getItem('monitor-cidadao:visit'))).not.toBeNull();
  await page.locator('#purge').hover();
  await page.mouse.down();
  await page.waitForTimeout(1300);
  await page.mouse.up();
  await expect(page.locator('body')).toContainText('Dados locais apagados');
  expect(await page.evaluate(() => localStorage.getItem('monitor-cidadao:visit'))).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('monitor-cidadao:v1'))).toBeNull();
});

test('gastos CEAP mostram soma parcial, período, consulta e valor ausente sem virar zero', async ({ page }) => {
  const dados = Array.from({ length: 80 }, (_, i) => ({
    ano: 2027, mes: 3, tipoDespesa: i % 2 ? 'COMBUSTÍVEIS E LUBRIFICANTES.' : 'PASSAGEM AÉREA',
    nomeFornecedor: `Fornecedor ${i}`, dataDocumento: `2027-03-${String((i % 28) + 1).padStart(2, '0')}`,
    valorLiquido: i === 0 ? null : 10, urlDocumento: null,
  }));
  await page.route('https://dadosabertos.camara.leg.br/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ dados: route.request().url().includes('/despesas') ? dados : [] }) })
  );
  await seed(page);
  await go(page, 'meus-politicos');
  await page.locator('[data-details]').first().click();
  const pane = page.locator('#tab-gastos');
  await expect(pane).toContainText('Soma parcial dos reembolsos consultados');
  await expect(pane).toContainText('R$ 790,00');
  await expect(page.locator('#ceap-sample')).toHaveText(
    'Soma parcial dos 80 reembolsos mais recentes, de 01/03/2027 a 28/03/2027; 1 sem valor informado (fora da soma). Não é o total da legislatura.'
  );
  await expect(pane).toContainText('consultado em');
  await expect(pane.locator('a[href^="https://www.camara.leg.br/"]')).toHaveCount(1);
  await expect(pane).toContainText('valor não informado');
});

test('código do relatório é o SHA-256 do JSON exibido, com fonte e período por seção', async ({ page }) => {
  const despesas = Array.from({ length: 80 }, (_, i) => ({
    ano: 2027, mes: 3, tipoDespesa: 'PASSAGEM AÉREA', nomeFornecedor: `Fornecedor ${i}`,
    dataDocumento: `2027-03-${String((i % 28) + 1).padStart(2, '0')}`, valorLiquido: 10, urlDocumento: null,
  }));
  await page.route('https://dadosabertos.camara.leg.br/**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ dados: route.request().url().includes('/despesas') ? despesas : [] }) })
  );
  await seed(page);
  await go(page, 'meus-politicos');
  await page.locator('[data-dossier]').first().click();
  const report = page.locator('#dossier-content');
  await expect(report).toContainText('Soma da amostra', { timeout: 30_000 });
  await expect(report).toContainText('Soma parcial dos 80 reembolsos mais recentes, de 01/03/2027 a 28/03/2027');
  await expect(report).toContainText('Fonte: Câmara dos Deputados (cota parlamentar), consultado em');
  await expect(report).toContainText('Não certifica a origem nem a exatidão dos dados');
  const { shown, json, ok } = await page.evaluate(async () => {
    const shown = document.querySelector('#dossier-sha').textContent.trim();
    const json = document.querySelector('#dossier-json').textContent;
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(json));
    const hex = Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
    return { shown, json, ok: hex === shown };
  });
  expect(ok).toBe(true);
  const data = JSON.parse(json);
  expect(data.secoes.ceap).toMatchObject({ amostra: 80, somaParcial: true, somaDaAmostra: 800, periodo: { de: '2027-03-01', ate: '2027-03-28' } });
  expect(data.secoes.emendas).toMatchObject({ encontrado: false, ligacao: 'nome parlamentar' });
  expect(data.secoes.orgao).toMatchObject({ chave: 'camara', orgao: 'Câmara dos Deputados' });
  expect(typeof data.secoes.orgao.pago).toBe('number');
  expect(data.formato).toBe('monitor-cidadao-consulta/1');
  expect(data.aviso).toContain('não é documento do órgão público');
  await page.locator('#btn-verify-dossier').click();
  await expect(page.locator('#dossier-verify')).toContainText('O código confere com o JSON exibido');
  await expect(page.locator('#dossier-verify')).toContainText('não certifica a origem');
});
