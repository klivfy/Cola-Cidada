import { test, expect, seed, go, ROUTES } from './fixtures.mjs';

// Reflow em 320 px (WCAG 1.4.10) já é coberto em a11y.spec.mjs. Aqui: texto ampliado (1.4.4), espaçamento de texto
// (1.4.12) e percurso só pelo teclado (2.1.1, 2.4.3, 2.4.7).

// Texto cortado: elemento com texto próprio e overflow oculto cujo conteúdo é maior que a caixa. Ícones da fonte
// (.mi), iniciais decorativas e textos só para leitor de tela cortam de propósito.
async function clippedText(page) {
  return page.evaluate(() => {
    const out = [];
    document.querySelectorAll('body *').forEach((el) => {
      if (el.closest('.mi, .avatar, .sr-only, .skip-link, script, style, [aria-hidden=true], [hidden]')) return;
      if (!([...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()))) return;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') return;
      const clipsX = ['hidden', 'clip'].includes(cs.overflowX);
      const clipsY = ['hidden', 'clip'].includes(cs.overflowY);
      const lostX = clipsX && el.scrollWidth > el.clientWidth + 1;
      const lostY = clipsY && el.scrollHeight > el.clientHeight + 1;
      if (lostX || lostY) out.push(`${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]} "${el.textContent.trim().slice(0, 28)}" ${lostX ? 'largura' : 'altura'}`);
    });
    return out;
  });
}

test.describe('texto ampliado e espaçamento de texto', () => {
  test('texto a 200% não corta conteúdo nem estoura a tela (WCAG 1.4.4)', async ({ page }) => {
    await seed(page);
    for (const r of ROUTES) {
      await go(page, r);
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
      await page.waitForTimeout(150);
      expect(await clippedText(page), `${r}: texto cortado a 200%`).toEqual([]);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow, `${r}: rolagem horizontal a 200%`).toBeLessThanOrEqual(0);
    }
  });

  test('espaçamento de texto do WCAG 1.4.12 não corta conteúdo', async ({ page }) => {
    await seed(page);
    for (const r of ROUTES) {
      await go(page, r);
      await page.addStyleTag({
        content: '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }',
      });
      await page.waitForTimeout(150);
      expect(await clippedText(page), `${r}: texto cortado com o espaçamento aumentado`).toEqual([]);
    }
  });
});

test.describe('percurso só pelo teclado', () => {
  // Tab percorre cada tela sem armadilha, todo foco é visível e Shift+Tab volta pelo mesmo caminho.
  for (const r of ROUTES) {
    test(`${r}: Tab e Shift+Tab, foco sempre visível e sem armadilha`, async ({ page }) => {
      await seed(page);
      await go(page, r);
      await page.evaluate(() => document.activeElement?.blur());
      const describe = () => page.evaluate(() => {
        const el = document.activeElement;
        if (!el || el === document.body) return null;
        const cs = getComputedStyle(el);
        const b = el.getBoundingClientRect();
        const visibleRing = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== 'none';
        return { id: el.id || `${el.tagName.toLowerCase()}.${String(el.className).split(' ')[0]}|${(el.textContent || el.getAttribute('aria-label') || '').trim().slice(0, 20)}`, visibleRing, onScreen: b.width > 0 && b.height > 0 };
      });
      const forward = [];
      const max = 60;
      for (let i = 0; i < max; i++) {
        await page.keyboard.press('Tab');
        const d = await describe();
        if (!d) break; // saiu da página: o foco deixou o documento, então não há armadilha
        expect(d.onScreen, `${r}: foco em elemento sem caixa (${d.id})`).toBe(true);
        expect(d.visibleRing, `${r}: foco sem indicador visível (${d.id})`).toBe(true);
        forward.push(d.id);
      }
      expect(forward.length, `${r}: nada focável`).toBeGreaterThan(2);
      expect(new Set(forward).size, `${r}: o foco ficou preso num ciclo curto`).toBeGreaterThan(Math.min(forward.length, max) / 2);
      // volta o mesmo número de passos: termina no início do percurso
      const back = [];
      for (let i = 0; i < forward.length; i++) { // o 1º Shift+Tab volta ao documento pelo último foco
        await page.keyboard.press('Shift+Tab');
        const d = await describe();
        if (d) back.push(d.id);
      }
      expect(back[back.length - 1], `${r}: Shift+Tab não volta ao primeiro foco`).toBe(forward[0]);
    });
  }
});
