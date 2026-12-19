/** Marca e empresa — fonte única para UI, títulos e metadados. */
export const APP_NAME = 'Monitor Cidadão';
export const APP_TAGLINE = 'Consulta pública de mandatos';
export const APP_BLURB = 'Transparência pública';
export const APP_DESCRIPTION =
  'Consulte votações, presença e gastos de agentes públicos no exercício do cargo. Acompanhar é opcional e fica só no seu aparelho.';
export const COMPANY_NAME = 'Klivfy Tecnologia';
export const COMPANY_BLURB =
  'Software cívico para consulta a dados abertos de mandatos — Câmara, Senado, TSE e Tesouro — com acompanhamento opcional só no aparelho.';
export const COMPANY_EMAIL = 'contato@klivfy.com.br';
export const PRIVACY_EMAIL = 'privacidade@klivfy.com';
export const SITE_ORIGIN = 'https://monitor-cidadao.com.br';
export const FILE_SLUG = 'monitor-cidadao';

/**
 * Google AdSense. Sem ID de bloco (slot) válido = bloco desligado: nenhuma interface, nenhum pedido ao Google.
 * Preencha com os IDs do painel AdSense (formato `ca-pub-` + 16 dígitos; slot só dígitos) e
 * publique `ads.txt` com a mesma conta. Passo a passo em docs/anuncios.md.
 */
export const ADSENSE_CLIENT = 'ca-pub-8952189998878016';
export const ADSENSE_SLOTS = { rodape: '5886664067' };

export function pageTitle(section) {
  return section ? `${section} · ${APP_NAME}` : APP_NAME;
}
