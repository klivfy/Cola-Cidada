// Página do iframe de anúncios. Só carrega o Google quando está embutida: abrir /anuncio sozinha não pede nada.
import { ADSENSE_CLIENT, ADSENSE_SLOTS } from './brand.js';

const CLIENT_RE = /^ca-pub-\d{16}$/;
const SLOT_RE = /^\d{6,20}$/;
const SCRIPT_ORIGIN = 'https://pagead2.googlesyndication.com';

function framed() {
  try {
    return window.parent !== window;
  } catch {
    return true;
  }
}

function loadAdsense(client) {
  window.adsbygoogle = window.adsbygoogle || [];
  window.adsbygoogle.requestNonPersonalizedAds = 1;
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.async = true;
    s.crossOrigin = 'anonymous';
    s.src = `${SCRIPT_ORIGIN}/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
    s.onload = resolve;
    s.onerror = () => {
      s.remove();
      reject(new Error('AdSense indisponível'));
    };
    document.head.append(s);
  });
}

// Avisa o app só se o bloco foi preenchido ou não; nenhum dado do anúncio sai daqui.
function report(state) {
  try {
    window.parent.postMessage(`monitor-cidadao:ad-${state}`, '*');
  } catch {
    // sem pai alcançável: nada a avisar
  }
}

function watchStatus(ins) {
  const check = () => {
    const status = ins.dataset.adStatus;
    if (status === 'filled' || status === 'unfilled') {
      obs.disconnect();
      report(status);
    }
  };
  const obs = new MutationObserver(check);
  obs.observe(ins, { attributes: true, attributeFilter: ['data-ad-status'] });
  check();
}

if (framed() && CLIENT_RE.test(ADSENSE_CLIENT) && SLOT_RE.test(ADSENSE_SLOTS.rodape || '')) {
  const ins = document.querySelector('ins.adsbygoogle');
  if (ins) {
    ins.dataset.adClient = ADSENSE_CLIENT;
    ins.dataset.adSlot = ADSENSE_SLOTS.rodape;
    const fail = () => {
      ins.hidden = true;
      report('unfilled');
    };
    loadAdsense(ADSENSE_CLIENT)
      .then(() => {
        try {
          watchStatus(ins);
          (window.adsbygoogle = window.adsbygoogle || []).push({});
        } catch {
          fail();
        }
      })
      .catch(fail);
  }
}
