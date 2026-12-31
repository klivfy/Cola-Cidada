import { test as base, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { contentSecurityPolicy } from '../../scripts/csp-from-headers.mjs';

// Os testes não dependem das APIs públicas nem de terceiros: tudo fora do servidor local é bloqueado (fontes e ícones
// vêm do próprio app), então as telas são exercitadas também nos estados de erro/vazio.
export const POLITICIANS = [
  { id: 'camara-900001', source: 'camara', camaraId: 900001, name: 'Deputado Teste', party: 'PL', uf: 'SP', roleKey: 'dep-federal', mandate: ['2027-02-01', '2031-01-31'] },
  { id: 'senado-900002', source: 'senado', senadoId: '900002', name: 'Senador Teste', party: 'MDB', uf: 'SE', roleKey: 'senador', mandate: ['2027-02-01', '2035-01-31'] },
  { id: 'mg-1', source: 'al-mg', name: 'Dep. Estadual Teste', party: 'PT', uf: 'MG', roleKey: 'dep-estadual', house: 'Assembleia Legislativa de Minas Gerais (ALMG)', mandate: ['2023-03-15', '2027-03-14'] },
];

export const ROUTES = ['painel', 'inicio', 'meus-politicos', 'comparador', 'alertas', 'perfil', 'poderes', 'minha-regiao', 'cookies', 'posse'];

export const CSP = contentSecurityPolicy();
export const ICONS = new Set(readFileSync(new URL('../../fonts/icon-names.txt', import.meta.url), 'utf8').split(/\r?\n/).filter(Boolean));

export const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', (e) => {
      // O Playwright bloqueia service worker lendo navigator.serviceWorker; no iframe com sandbox isso vira erro, sem efeito no app.
      if (/sandboxed and lacks the 'allow-same-origin' flag/.test(e.message)) return;
      errors.push(e.message);
    });
    await page.route(/^https?:\/\/(?!localhost)/, (r) => r.abort());
    await use(page);
    expect(errors, 'erros de JavaScript na página').toEqual([]);
  },
});

export async function seed(page, state = {}) {
  await page.goto('/');
  await page.evaluate((s) => localStorage.setItem('monitor-cidadao:v1', JSON.stringify(s)), {
    theme: 'light', politicians: POLITICIANS, prefs: {}, alerts: [], domicile: { state: 'SP', city: 'São Paulo' }, onboardingDone: true, ...state,
  });
}

export async function go(page, route) {
  await page.goto(`/#/${route}`);
  await page.reload();
  await page.waitForSelector('#view > *');
}

const SECTION_POWER = {
  presidencia: 'executivo',
  governadores: 'executivo',
  prefeitos: 'executivo',
  senado: 'legislativo',
  camara: 'legislativo',
  assembleias: 'legislativo',
  vereadores: 'legislativo',
  stf: 'judiciario',
  stj: 'judiciario',
  tst: 'judiciario',
  tse: 'judiciario',
  stm: 'judiciario',
  cnj: 'judiciario',
  orgaos: 'contas',
};

export async function chooseSection(page, section) {
  const picker = page.locator('#painel-section');
  await picker.waitFor({ state: 'attached' });
  await page.evaluate(() => document.fonts.ready);
  // O Painel inicia no poder da seção atual; troca o filtro antes de escolher outro cargo.
  const power = SECTION_POWER[section];
  if (power) {
    await page.locator(`#painel-power [data-power="${power}"]`).click();
  }
  // Tribunais e conselhos ficam numa aba só ("judiciario"); o órgão é escolhido dentro dela.
  const tab = SECTION_POWER[section] === 'judiciario' ? 'judiciario' : section;
  // Poder com uma aba só (Judiciário, Contas): a barra some e o clique no poder já escolheu a aba.
  const tabBtn = page.locator(`#painel-tabs [data-section="${tab}"]`);
  if (await picker.isVisible()) await picker.selectOption(tab);
  else if (await tabBtn.isVisible()) await tabBtn.click();
  await expect(picker).toHaveValue(tab);
  if (tab !== section) {
    await page.locator('#painel-court').selectOption(section);
    await expect(page.locator('#painel-court')).toHaveValue(section);
  }
}

export { expect };

// "Mais ações" do cartão de quem você acompanha: PDF, compartilhar e deixar de acompanhar ficam aí.
export const openMore = (page) => page.locator('.pol-more').first().evaluate((el) => { el.open = true; });
