/** Marca e empresa — fonte única para UI, títulos e metadados. */
export const APP_NAME = 'Monitor Cidadão';
export const APP_TAGLINE = 'Acompanhe seu mandato';
export const APP_BLURB = 'Transparência pública';
export const APP_DESCRIPTION =
  'Acompanhe votações, presença e gastos dos representantes que você elegeu.';
export const COMPANY_NAME = 'Klivfy Tecnologia';
export const COMPANY_BLURB =
  'Desenvolvimento de software de alta conformidade e soluções para integridade cívica, inteligência legislativa e auditoria de dados públicos abertos.';
export const COMPANY_EMAIL = 'contato@klivfy.com.br';
export const SITE_ORIGIN = 'https://monitor-cidadao.com.br';
export const FILE_SLUG = 'monitor-cidadao';

export function pageTitle(section) {
  return section ? `${section} · ${APP_NAME}` : APP_NAME;
}
