// Publicidade (Google AdSense), só com consentimento explícito. Sem ID configurado em brand.js, nada aqui roda.
// O script do Google só é inserido depois do "Permitir"; antes e depois de "Agora não" não há pedido a Google.
import { ADSENSE_CLIENT, ADSENSE_SLOTS } from './brand.js';

export const CONSENT_KEY = 'monitor-cidadao:ads-consent';
const CLIENT_RE = /^ca-pub-\d{16}$/;
const SLOT_RE = /^\d{6,20}$/;
const SCRIPT_ORIGIN = 'https://pagead2.googlesyndication.com';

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

let scriptPromise;
/** Insere adsbygoogle.js uma única vez. Anúncios sempre não personalizados. */
export function loadAdsense(client = ADSENSE_CLIENT) {
  if (!CLIENT_RE.test(client)) return Promise.reject(new Error('ID AdSense inválido'));
  if (scriptPromise) return scriptPromise;
  window.adsbygoogle = window.adsbygoogle || [];
  window.adsbygoogle.requestNonPersonalizedAds = 1;
  scriptPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.async = true;
    s.crossOrigin = 'anonymous';
    s.src = `${SCRIPT_ORIGIN}/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
    s.onload = resolve;
    s.onerror = () => { scriptPromise = undefined; s.remove(); reject(new Error('AdSense indisponível')); };
    document.head.append(s);
  });
  return scriptPromise;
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
    const ins = el('ins', { className: 'adsbygoogle' });
    ins.dataset.adClient = ADSENSE_CLIENT;
    ins.dataset.adSlot = ADSENSE_SLOTS.rodape;
    ins.dataset.adFormat = 'auto';
    ins.dataset.fullWidthResponsive = 'false';
    body.append(ins);
    box.append(body);
    loadAdsense().then(() => {
      try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch { box.hidden = true; }
    }).catch(() => { box.hidden = true; });
    return;
  }
  const allow = el('button', { type: 'button', className: 'btn outlined' }, 'Permitir anúncios');
  const deny = el('button', { type: 'button', className: 'btn outlined' }, 'Agora não');
  allow.onclick = () => setConsent('granted');
  deny.onclick = () => setConsent('denied');
  box.append(
    el('p', { className: 'ad-ask' },
      'O Monitor Cidadão pode mostrar anúncios não personalizados do Google para se manter. Se você permitir, o Google carrega scripts e pode usar cookies neste aparelho. Os anúncios não usam o que você acompanha nem o que consulta aqui, e você pode mudar de ideia no Perfil.'),
    el('div', { className: 'row ad-actions' }, allow, deny)
  );
}

/** Monta o bloco de publicidade em `root` e o repinta quando o consentimento muda. */
export function mountAds(root) {
  if (!root || !adsConfigured()) return;
  loadStyles();
  paint(root);
  window.addEventListener('monitor-cidadao:ads-consent', () => paint(root));
}
