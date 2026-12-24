// Votações com o projeto votado e fontes fora do ar sem texto técnico, com nova tentativa.
import { test, expect, seed, go } from './fixtures.mjs';

const VOTINGS = /dadosabertos\.camara\.leg\.br\/api\/v2\/votacoes\?/;

async function mockVoting(page) {
  await page.route(VOTINGS, (r) =>
    r.fulfill({ json: { dados: /pagina=1(&|$)/.test(r.request().url()) ? [{ id: '9-1', descricao: 'Rejeitado o Requerimento. Sim: 1; Não: 2; Total: 3.', data: '2026-09-01', siglaOrgao: 'PLEN', aprovacao: 0 }] : [] } })
  );
  await page.route(/votacoes\/9-1$/, (r) =>
    r.fulfill({ json: { dados: { proposicoesAfetadas: [{ siglaTipo: 'PL', numero: 805, ano: 2024, ementa: 'Altera o Código de Defesa do Consumidor.' }] } } })
  );
  await page.route(/votacoes\/9-1\/votos/, (r) =>
    r.fulfill({ json: { dados: [{ deputado_: { id: 1, nome: 'Ana Lima', siglaPartido: 'PT', siglaUf: 'SP' }, tipoVoto: 'Sim' }] } })
  );
}

test('Comparador: o cartão mostra o projeto, a ementa e o que foi votado; a busca acha pelo projeto', async ({ page }) => {
  await mockVoting(page);
  await seed(page, { politicians: [] });
  await go(page, 'comparador');
  const card = page.locator('#camara-list article');
  await expect(card.locator('h2')).toHaveText('PL 805/2024: Altera o Código de Defesa do Consumidor.');
  await expect(card).toContainText('O que foi votado: Rejeitado o Requerimento.');
  await page.locator('#search-filter').fill('805/2024');
  await expect(card).toBeVisible();
});

test('Comparador: Câmara fora do ar oferece nova tentativa, que recupera a lista', async ({ page }) => {
  test.slow();
  await seed(page, { politicians: [] });
  await go(page, 'comparador');
  const list = page.locator('#camara-list');
  await expect(list).toContainText('Não foi possível consultar as votações da Câmara agora.', { timeout: 20_000 });
  await mockVoting(page);
  await list.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(list.locator('article')).toHaveCount(1);
  await expect(page.locator('#confronto-form')).not.toContainText('não há o que comparar');
});

test('ficha: gastos fora do ar não mostram texto técnico e a nova tentativa funciona', async ({ page }) => {
  test.slow();
  await seed(page);
  await go(page, 'painel');
  await page.evaluate(async () => {
    const { openPoliticianDetails } = await import('/src/views/politicos.js');
    openPoliticianDetails({ id: 'camara-1', camaraId: 1, name: 'Ana Lima', party: 'PT', uf: 'SP', roleKey: 'dep-federal', source: 'camara' });
  });
  const pane = page.locator('#tab-gastos');
  await expect(pane).toContainText('Não foi possível consultar os gastos da cota agora.', { timeout: 20_000 });
  await expect(pane).not.toContainText(/failed to fetch|HTTP|https?:/i);
  await page.route(/deputados\/1\/despesas/, (r) =>
    r.fulfill({ json: { dados: [{ ano: 2026, mes: 9, tipoDespesa: 'TELEFONIA', nomeFornecedor: 'Operadora', dataDocumento: '2026-09-01', valorDocumento: 120, valorLiquido: 120 }] } })
  );
  await pane.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(pane).toContainText('Operadora');
});
