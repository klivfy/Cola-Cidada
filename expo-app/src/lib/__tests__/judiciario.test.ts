import { SECTIONS } from '../directory';
import { COURT_SOURCES, JUDICIARIO_TAB, tabOf, tabSections } from '../judiciario';

describe('aba Judiciário do Painel', () => {
  it('agrupa todos os órgãos numa aba só, na posição do primeiro', () => {
    const tabs = tabSections(SECTIONS).map((t) => t.key);
    expect(tabs).toEqual(['presidencia', JUDICIARIO_TAB, 'senado', 'camara', 'governadores', 'assembleias', 'prefeitos', 'vereadores', 'orgaos']);
  });

  it('chaves antigas (stf, stj...) continuam caindo na aba Judiciário', () => {
    for (const k of COURT_SOURCES) expect(tabOf(k)).toBe(JUDICIARIO_TAB);
    expect(tabOf('senado')).toBe('senado');
    expect(tabOf('judiciario')).toBe('judiciario');
  });

  it('SECTIONS segue com uma seção por órgão, para consultas salvas', () => {
    for (const k of COURT_SOURCES) expect(SECTIONS.some((s) => s.key === k)).toBe(true);
  });
});
