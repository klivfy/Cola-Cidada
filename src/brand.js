/** Marca e empresa — fonte única para UI, títulos e metadados. */
export const APP_NAME = 'Monitor Cidadão';
export const APP_TAGLINE = 'Consulta pública de mandatos';
export const APP_BLURB = 'Transparência pública';
export const APP_DESCRIPTION =
  'Consulte votações, presença e gastos de agentes públicos no exercício do cargo. Acompanhar é opcional e fica só no seu aparelho.';
export const COMPANY_NAME = 'Klivfy Tecnologia';
export const COMPANY_BLURB =
  'Desenvolvimento de software de alta conformidade e soluções para integridade cívica, inteligência legislativa e auditoria de dados públicos abertos.';
export const COMPANY_EMAIL = 'contato@klivfy.com.br';
export const SITE_ORIGIN = 'https://monitor-cidadao.com.br';
export const FILE_SLUG = 'monitor-cidadao';

export function pageTitle(section) {
  return section ? `${section} · ${APP_NAME}` : APP_NAME;
}
