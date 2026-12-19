// Publicidade (Google AdSense), só com consentimento explícito. Sem ID configurado em brand.js, nada aqui roda.
// O script do Google vive em /anuncio, dentro de um iframe com sandbox: o anúncio não lê o localStorage do app.
import { ADSENSE_CLIENT, ADSENSE_SLOTS } from './brand.js';

export const CONSENT_KEY = 'monitor-cidadao:ads-consent';
const CLIENT_RE = /^ca-pub-\d{16}$/;
const SLOT_RE = /^\d{6,20}$/;

export function adsConfigured(client = ADSENSE_CLIENT, slots = ADSENSE_SLOTS) {
  return CLIENT_RE.test(client) && SLOT_RE.test(slots?.rodape || '');
}

/** @returns {'granted'|'denied'|null} null = ainda não escolheu */
export function getConsent() {
  try {
    const v = localStorage.getItem(CONSENT_KEY);
    return v === 'granted' || v === 'denied' ? v : null;
  } catch {
    return null;
  }
}

export function setConsent(value) {
  try {
    if (value === null) localStorage.removeItem(CONSENT_KEY);
    else localStorage.setItem(CONSENT_KEY, value);
  } catch {
    // sem armazenamento: a escolha vale só nesta página
  }
  window.dispatchEvent(new CustomEvent('monitor-cidadao:ads-consent', { detail: value }));
}

function loadStyles() {
  if (document.querySelector('link[data-ads-css]')) return;
  const l = document.createElement('link');
  l.rel = 'stylesheet';
  l.href = '/src/ads.css';
  l.dataset.adsCss = '';
  document.head.append(l);
}

function el(tag, props = {}, ...children) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

const READY_TIMEOUT_MS = 10000;

// O iframe avisa (postMessage, sem dados) se o Google preencheu o bloco. Sem aviso a tempo, ou "unfilled"
// (site ainda não aprovado, sem anúncio disponível, bloqueador), o bloco inteiro some: nada de caixa vazia.
function watchFrame(box, frame) {
  let done = false;
  const finish = (filled) => {
    if (done) return;
    done = true;
    clearTimeout(timer);
    window.removeEventListener('message', onMessage);
    if (filled) box.dataset.adState = 'filled';
    else box.hidden = true;
  };
  const onMessage = (e) => {
    if (e.source !== frame.contentWindow) return;
    if (e.data === 'monitor-cidadao:ad-filled') finish(true);
    else if (e.data === 'monitor-cidadao:ad-unfilled') finish(false);
  };
  const timer = setTimeout(() => finish(false), READY_TIMEOUT_MS);
  window.addEventListener('message', onMessage);
}

function paint(root) {
  root.replaceChildren();
  const consent = getConsent();
  if (consent === 'denied') return;
  const box = el('aside', { className: 'ad-slot' });
  box.setAttribute('aria-label', 'Publicidade');
  root.append(box);
  box.append(el('p', { className: 'ad-label' }, 'Publicidade'));
  if (consent === 'granted') {
    const body = el('div', { className: 'ad-body' });
    const frame = el('iframe', {
      className: 'ad-frame',
      title: 'Anúncio',
      src: '/anuncio',
      referrerPolicy: 'no-referrer',
    });
    // Origem opaca: o documento do anúncio não alcança o armazenamento do app.
    frame.setAttribute('sandbox', 'allow-scripts allow-popups allow-popups-to-escape-sandbox');
    body.append(frame);
    box.append(body);
    watchFrame(box, frame);
    return;
  }
  const allow = el('button', { type: 'button', className: 'btn outlined' }, 'Permitir anúncios');
  const deny = el('button', { type: 'button', className: 'btn outlined' }, 'Agora não');
  allow.onclick = () => setConsent('granted');
  deny.onclick = () => setConsent('denied');
  const policy = el('a', { href: '#/cookies' }, 'Política de Cookies');
  box.append(
    el('p', { className: 'ad-ask' },
      'Anúncios não personalizados do Google ajudam a manter o app. Se você permitir, o Google carrega scripts e pode gravar cookies neste aparelho, sem usar o que você acompanha ou consulta. Detalhes na ',
      policy,
      '; você pode mudar de ideia no Perfil.'),
    el('div', { className: 'row ad-actions' }, allow, deny)
  );
}

// Telas que já têm a escolha e a explicação (Perfil › Anúncios, Política de Cookies): o bloco não se repete nelas.
export const ROUTES_WITHOUT_AD = new Set(['perfil', 'cookies']);
const currentRoute = () => location.hash.replace(/^#\/?/, '').split(/[/?]/)[0] || 'painel';

/** Monta o bloco de publicidade em `root` e o repinta quando o consentimento muda. */
export function mountAds(root) {
  if (!root || !adsConfigured()) return;
  loadStyles();
  paint(root);
  window.addEventListener('monitor-cidadao:ads-consent', () => paint(root));
  // Esconde (sem repintar): trocar de tela não recarrega o iframe do anúncio.
  const syncRoute = () => {
    root.hidden = ROUTES_WITHOUT_AD.has(currentRoute());
  };
  syncRoute();
  window.addEventListener('hashchange', syncRoute);
}
