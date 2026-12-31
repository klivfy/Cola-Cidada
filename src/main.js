import { store } from './store.js';
import { $, $$, initImageFallback, toast } from './ui.js';
import { prefersReducedMotion } from './motion.js';
import { initDynamicStyles } from './dynamic.js';
import {
  ADSENSE_CLIENT,
  ADSENSE_SLOTS,
  APP_BLURB,
  APP_NAME,
  APP_TAGLINE,
  COMPANY_EMAIL,
  COMPANY_NAME,
  pageTitle,
  COMPANY_LEGAL_NAME,
  COMPANY_CNPJ,
  COMPANY_ADDRESS,
  COMPANY_PHONES,
} from './brand.js';
// Painel é a rota padrão: fica no caminho crítico. As demais telas entram sob demanda.
import * as painel from './views/painel.js';
import { refreshFollowed } from './refresh.js';
import { touchVisit } from './visit.js';
import { unreadCount } from './alerts.js';
import { beginLiveWork } from './api.js';

const viewCache = new Map([['painel', painel]]);
const viewLoaders = {
  painel: () => import('./views/painel.js'),
  inicio: () => import('./views/inicio.js'),
  'meus-politicos': () => import('./views/politicos.js'),
  poderes: () => import('./views/poderes.js'),
  comparador: () => import('./views/comparador.js'),
  alertas: () => import('./views/alertas.js'),
  perfil: () => import('./views/perfil.js'),
  'minha-regiao': () => import('./views/regiao.js'),
  cookies: () => import('./views/cookies.js'),
  busca: () => import('./views/busca.js'),
  agenda: () => import('./views/agenda.js'),
  contratos: () => import('./views/contratos.js'),
  pessoa: () => import('./views/pessoa.js'),
  posse: () => import('./views/posse.js'),
};

async function loadView(key) {
  const cached = viewCache.get(key);
  if (cached) return cached;
  const load = viewLoaders[key] || viewLoaders.painel;
  const mod = await load();
  viewCache.set(key, mod);
  return mod;
}

// Só aquece rotas próximas do uso diário — não puxa ficha/Comparador/Alertas todas de uma vez.
function prefetchViews() {
  for (const key of ['inicio', 'perfil']) {
    if (viewCache.has(key)) continue;
    viewLoaders[key]().then((mod) => viewCache.set(key, mod)).catch(() => {});
  }
}

const onStorageError = () => {
  toast('Não foi possível guardar a alteração neste aparelho. Confira o espaço disponível e exporte um backup.', 'error');
};
window.addEventListener('monitor-cidadao:storage-error', onStorageError);
window.addEventListener('cola:storage-error', onStorageError);

// nav: false — a tela existe (links internos levam a ela), mas não ocupa lugar na navegação.
const routes = {
  painel: { icon: 'account_balance', label: 'Painel público', short: 'Painel' },
  inicio: { icon: 'feed', label: 'Resumo', short: 'Resumo' },
  'meus-politicos': { label: 'Quem acompanho', parent: 'inicio', nav: false },
  poderes: { label: 'Gastos por Poder', parent: 'painel', nav: false },
  comparador: { icon: 'compare_arrows', label: 'Comparador', short: 'Votos' },
  alertas: { icon: 'notifications', label: 'Alertas', short: 'Alertas' },
  perfil: { icon: 'person', label: 'Perfil', short: 'Perfil', bar: false },
  'minha-regiao': { label: 'Minha região', parent: 'perfil', nav: false },
  cookies: { label: 'Política de Cookies', parent: 'perfil', nav: false },
  busca: { icon: 'search', label: 'Busca geral', short: 'Busca' },
  agenda: { label: 'Agenda legislativa', parent: 'inicio', nav: false },
  contratos: { label: 'Contratos', parent: 'painel', nav: false },
  posse: { label: 'Quem entra e quem sai', parent: 'painel', nav: false },
  pessoa: { label: 'Ficha', parent: 'painel', nav: false },
};

const routeKeys = Object.keys(routes);
const routeOf = () => {
  const k = (location.hash.replace(/^#\/?/, '') || 'painel').split(/[/?]/)[0];
  // Só rotas próprias: "#/__proto__" ou "#/constructor" achariam o protótipo e travariam a tela em "Carregando…".
  return Object.hasOwn(routes, k) ? k : 'painel';
};

const app = $('#app');
let deferredPrompt = null;

function shell() {
  const unreadAlerts = unreadCount(store.get().alerts);

  app.innerHTML = `
    <div class="app-wrapper">
      <a href="#view" class="skip-link">Pular para o conteúdo</a>
      <!-- 1. Top Global Header (Conforme Stitch) -->
      <header class="top-header" role="banner">
        <div class="header-brand">
          <a href="#/painel" aria-label="${APP_NAME}, Painel público" class="u-d-flex u-ai-center u-gap-10 u-c-inherit">
            <img class="header-mark" src="/icon.svg" alt="" width="36" height="36">
            <div class="brand-badge">
              <span class="brand-title">${APP_NAME}</span>
              <span class="brand-subtitle">${APP_TAGLINE}</span>
            </div>
          </a>
        </div>

        <a class="btn ghost header-following" href="#/meus-politicos">
          <span class="mi" aria-hidden="true">bookmark_added</span>Quem acompanho
        </a>
        <div class="header-actions">
          <a href="#/alertas" class="btn icon ghost u-position-relative" id="header-alerts" title="Central de Alertas" aria-label="Alertas, ${unreadAlerts} ${unreadAlerts === 1 ? 'não lido' : 'não lidos'}">
            <span class="mi" aria-hidden="true">notifications</span>
            <span id="header-unread-dot" class="u-position-absolute u-top-4 u-right-4 u-width-8 u-height-8 u-br-50pct u-bg-primary-c" ${unreadAlerts ? '' : 'hidden'}></span>
          </a>

          <a href="#/perfil" data-route="perfil" class="header-user-btn" title="Perfil do Cidadão">
            <div class="user-avatar">
              <span class="mi u-fs-18" aria-hidden="true">person</span>
            </div>
            <div class="user-text">
              <b class="u-fs-13">Meu Perfil</b>
              <span class="xs muted">Dados neste aparelho</span>
            </div>
          </a>
        </div>
      </header>

      <!-- 3. Shell Principal (Sidebar + Content) -->
      <div class="shell">
        <aside class="side" aria-label="Menu lateral">
          <div class="side-main">
            <a class="side-brand" href="#/painel" aria-label="${APP_NAME}, Painel público">
              <img src="/icon.svg" alt="" width="40" height="40">
              <span><b>${APP_NAME}</b><small>${APP_BLURB}</small></span>
            </a>
          <nav class="nav" aria-label="Navegação principal">
            ${Object.entries(routes)
              .filter(([, r]) => r.nav !== false)
              .map(
                ([k, r]) => `
              <a href="#/${k}" data-route="${k}">
                <span class="mi" aria-hidden="true">${r.icon}</span>
                <span>${r.label}</span>
              </a>`
              )
              .join('')}
          </nav>
          </div>

          <div class="side-foot">
            <button class="btn outlined sm u-width-100pct u-jc-flex-start" id="pwa-install" hidden>
              <span class="mi" aria-hidden="true">install_mobile</span>
              <span>Instalar Aplicativo</span>
            </button>
          </div>
        </aside>

        <div class="main-col">
          <main class="content" id="view" role="main"></main>
        </div>
      </div>

      <!-- 4. Mobile Bottom Navigation Bar (Material You MD3) -->
      <nav class="mobile-nav no-print" aria-label="Navegação Inferior Mobile">
        ${Object.entries(routes)
          .filter(([, r]) => r.nav !== false && r.bar !== false)
          .map(
            ([k, r]) => `
          <a href="#/${k}" data-route="${k}"${k === 'alertas' && unreadAlerts ? ` aria-label="Alertas, ${unreadAlerts} ${unreadAlerts === 1 ? 'não lido' : 'não lidos'}"` : ''}>
            <div class="nav-pill u-position-relative">
              <span class="mi" aria-hidden="true">${r.icon}</span>
              ${k === 'alertas' ? `<span id="nav-unread-dot" class="u-position-absolute u-top-4 u-right-4 u-width-8 u-height-8 u-br-50pct u-bg-primary-c" ${unreadAlerts ? '' : 'hidden'}></span>` : ''}
            </div>
            <span>${r.short}</span>
          </a>`
          )
          .join('')}
      </nav>

      <!-- 5. Publicidade (só existe com AdSense configurado e consentimento; fora de <main>, longe dos dados) -->
      <div id="ad-root" class="no-print"></div>

      <!-- 6. Rodapé curto — detalhes de LGPD ficam no Perfil -->
      <footer class="footer-corporate no-print" role="contentinfo">
        <div class="footer-inner u-maxw-1400 u-m-0-auto">
          <div class="footer-bottom u-border-none u-pt-0">
            <div class="u-fs-13">© ${new Date().getFullYear()} ${APP_NAME} · ${COMPANY_NAME}</div>
            <div class="footer-badges">
              <a class="footer-email" href="#/cookies">Política de Cookies</a>
              <a class="footer-email" href="mailto:${COMPANY_EMAIL}">${COMPANY_EMAIL}</a>
              <span class="footer-badge-item">
                <span class="mi u-fs-14 u-c-primary" aria-hidden="true">lock</span>
                Dados só neste aparelho
              </span>
            </div>
          </div>
          <address class="footer-company">
            <span><b>${COMPANY_LEGAL_NAME}</b> · CNPJ ${COMPANY_CNPJ}</span>
            <span>${COMPANY_ADDRESS}</span>
            <span class="footer-phones">${COMPANY_PHONES.map((p) => `<a class="footer-email" href="tel:${p.tel}">${p.label}</a>`).join('')}</span>
          </address>
        </div>
      </footer>

    </div>`;


  // O roteamento usa o hash, então o link de pulo move o foco em vez de navegar.
  $('.skip-link').onclick = (e) => {
    e.preventDefault();
    focusViewHeading({ scroll: true });
  };

  const installBtn = $('#pwa-install');
  if (installBtn) {
    installBtn.onclick = async () => {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        installBtn.hidden = true;
      }
      deferredPrompt = null;
    };
  }
}

// Ouvinte de instalação PWA
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredPrompt = e;
  const btn = $('#pwa-install');
  if (btn) btn.hidden = false;
});

// 'system' (padrão) segue a preferência do aparelho até o usuário escolher um tema.
const darkQuery = matchMedia('(prefers-color-scheme: dark)');
function resolvedTheme() {
  const t = store.get().theme;
  return t === 'dark' || t === 'light' ? t : darkQuery.matches ? 'dark' : 'light';
}

function paintTheme() {
  const t = resolvedTheme();
  document.documentElement.dataset.theme = t;
  const themeSelect = $('#theme-select');
  if (themeSelect) {
    const saved = store.get().theme;
    themeSelect.value = saved === 'light' || saved === 'dark' ? saved : 'system';
  }
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = getComputedStyle(document.documentElement).getPropertyValue('--md-sys-color-surface').trim();
}

// Troca de tema com crossfade suave (evita o salto brusco de brilho); instantânea com movimento reduzido.
function applyTheme({ animate = false } = {}) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (animate && !reduce && document.startViewTransition) {
    // A second theme change or a resize can interrupt the transition. The
    // browser reports that interruption through a rejected `finished` promise;
    // it is expected and must not become an uncaught page error.
    const transition = document.startViewTransition(paintTheme);
    transition.ready.catch(() => {});
    transition.updateCallbackDone.catch(() => {});
    transition.finished.catch(() => {});
  } else paintTheme();
}

darkQuery.addEventListener('change', () => {
  if (store.get().theme === 'system') applyTheme({ animate: true });
});

// Divisória do cabeçalho só aparece quando há conteúdo rolando por baixo dele.
let scrollTicking = false;
window.addEventListener(
  'scroll',
  () => {
    if (scrollTicking) return;
    scrollTicking = true;
    requestAnimationFrame(() => {
      $('.top-header')?.classList.toggle('scrolled', window.scrollY > 4);
      scrollTicking = false;
    });
  },
  { passive: true }
);

// Leva o foco ao título da tela, para o leitor de tela anunciar onde o usuário chegou.
function focusViewHeading({ scroll = false } = {}) {
  const target = $('#view h1') || $('#view');
  target.setAttribute('tabindex', '-1');
  target.classList.add('focus-target');
  target.focus({ preventScroll: !scroll });
}

let cleanup;
let renderId = 0;
async function render({ moveFocus = false } = {}) {
  const myRender = ++renderId;
  const key = routeOf();
  const route = routes[key];
  // cancela fetches do Congresso da rota anterior antes de montar a nova
  beginLiveWork();

  // Atualiza active na sidebar e no mobile nav
  $$('.nav a, .mobile-nav a').forEach((a) => {
    const active = a.dataset.route === (route.parent || key);
    a.classList.toggle('active', active);
    if (active) a.setAttribute('aria-current', route.parent ? 'location' : 'page');
    else a.removeAttribute('aria-current');
  });
  // No celular o Perfil só está no topo: é ele que marca a seção.
  const profile = $('.header-user-btn');
  if (key === 'perfil' || route.parent === 'perfil') profile?.setAttribute('aria-current', route.parent ? 'location' : 'page');
  else profile?.removeAttribute('aria-current');

  const root = $('#view');
  if (typeof cleanup === 'function') cleanup();
  cleanup = undefined;
  document.title = pageTitle(route.label);
  if (!viewCache.has(key)) {
    root.innerHTML = `<div class="card" aria-busy="true" aria-live="polite"><p class="muted">Carregando…</p></div>`;
  }
  const view = await loadView(key);
  // uma renderização mais nova começou enquanto esta esperava: o que ela montou é que vale
  if (myRender !== renderId) return;
  const next = await view.render(root);
  if (myRender !== renderId) return typeof next === 'function' && next();
  cleanup = next;
  if (moveFocus && !document.querySelector('.overlay')) focusViewHeading();
}

// Registro do Service Worker (Offline & PWA)
if (window.parent === window && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then((reg) => console.log('Service Worker ativo:', reg.scope))
      .catch((err) => console.warn('Erro ao registrar Service Worker:', err));
  });
}

initImageFallback();
// Se a fonte de ícones não carregar, o ícone some (o rótulo ao lado basta) em vez de mostrar o nome da ligadura cortado.
document.fonts?.load('24px "Material Symbols Outlined"', 'home').then(
  (f) => !f.length && document.documentElement.classList.add('no-icon-font'),
  () => document.documentElement.classList.add('no-icon-font')
);
shell();
initDynamicStyles();
applyTheme();
// Anúncios: nada é baixado sem AdSense configurado; depois do primeiro render, para não competir com o conteúdo.
if (ADSENSE_CLIENT && ADSENSE_SLOTS.rodape) {
  const start = () => import('./ads.js').then((m) => m.mountAds($('#ad-root'))).catch(() => {});
  if ('requestIdleCallback' in window) requestIdleCallback(start, { timeout: 4000 });
  else setTimeout(start, 1500);
}
let lastTheme = store.get().theme;

store.subscribe((s) => {
  const unread = unreadCount(s.alerts);
  const alertsLink = $('#header-alerts');
  if (alertsLink) alertsLink.setAttribute('aria-label', `Alertas, ${unread} ${unread === 1 ? 'não lido' : 'não lidos'}`);
  for (const dot of $$('#header-unread-dot, #nav-unread-dot')) dot.hidden = unread === 0;
  // O ponto é só visual: o nome do link diz quantos faltam ler.
  $('.mobile-nav [data-route=alertas]')?.setAttribute('aria-label', unread ? `Alertas, ${unread} ${unread === 1 ? 'não lido' : 'não lidos'}` : 'Alertas');
  if (s.theme !== lastTheme) {
    lastTheme = s.theme;
    applyTheme({ animate: true });
    return;
  }
  // telas que sabem se atualizar no lugar não são remontadas (o usuário não perde busca, rolagem nem foco)
  const view = viewCache.get(routeOf());
  if (view?.onStore) return view.onStore($('#view'), s);
  render();
});

// --- Navegação entre telas: continuidade espacial e lugar guardado ---
// O navegador não restaura a rolagem de uma tela que é remontada; guardamos por rota.
// Clicar num link do app abre a tela do topo; Voltar/Avançar devolve ao ponto onde o usuário estava.
history.scrollRestoration = 'manual';
let currentKey = routeOf();
const scrollByRoute = new Map();
let freshNav = false;
document.addEventListener('click', (e) => {
  if (!e.target.closest('a[href^="#/"]')) return;
  freshNav = true;
  setTimeout(() => { freshNav = false; }, 300); // o hashchange sai logo após o clique; sem ele a marca expira
}, true);

// A tela volta a crescer quando os dados chegam: reaplica a posição até ela caber ou o usuário rolar.
function restoreScroll(y) {
  window.scrollTo(0, y);
  if (!y) return () => {};
  const ro = new ResizeObserver(() => window.scrollTo(0, y));
  const stop = () => {
    ro.disconnect();
    for (const t of ['wheel', 'touchstart', 'keydown']) removeEventListener(t, stop);
  };
  ro.observe($('#view'));
  for (const t of ['wheel', 'touchstart', 'keydown']) addEventListener(t, stop, { once: true, passive: true });
  setTimeout(stop, 1500);
  return stop;
}

// Cada navegação tem uma marca: se outra começa antes de esta terminar, esta para de mexer na página.
let navToken = 0;
let stopRestore = () => {};

window.addEventListener('hashchange', () => {
  stopRestore();
  const token = ++navToken;
  const prev = currentKey;
  const key = routeOf();
  scrollByRoute.set(prev, window.scrollY);
  const target = freshNav ? 0 : scrollByRoute.get(key) ?? 0;
  freshNav = false;
  currentKey = key;

  const update = async () => {
    if (token !== navToken) return;
    window.scrollTo(0, 0);
    // a tela nova entra assim que o HTML inicial existe; dados lentos não seguram a transição
    await Promise.race([render({ moveFocus: true }), new Promise((r) => setTimeout(r, 250))]);
    if (token === navToken) stopRestore = restoreScroll(target);
  };
  const dir = routeKeys.indexOf(key) - routeKeys.indexOf(prev);
  if (dir && document.startViewTransition && !prefersReducedMotion()) {
    const root = document.documentElement;
    root.dataset.navDir = dir > 0 ? 'fwd' : 'back';
    // Navigation can be superseded by another click or a viewport resize.
    // Treat that interruption as a normal cancellation, while always clearing
    // the direction marker used by the transition CSS.
    const transition = document.startViewTransition(update);
    transition.ready.catch(() => {});
    transition.updateCallbackDone.catch(() => {});
    transition.finished
      .catch(() => {})
      .finally(() => delete root.dataset.navDir);
  } else {
    update();
  }
});

// Nada a escolher no primeiro acesso: o Painel abre direto, com tudo público.
// Refresh de fichas roda em segundo plano: APIs oficiais não devem segurar a primeira tela
// (e os e2e bloqueiam a rede externa — um await aqui travava #view).
// store.set no refresh já notifica os assinantes (onStore no lugar, ou render); não remontar de novo.
touchVisit();
render();

// Refresh e prefetch esperam o ócio: a primeira tela não disputa rede com a atualização das fichas.
const afterFirstPaint = () => {
  refreshFollowed().catch(() => {});
  prefetchViews();
};
if (typeof requestIdleCallback === 'function') requestIdleCallback(afterFirstPaint, { timeout: 6000 });
else setTimeout(afterFirstPaint, 2500);
