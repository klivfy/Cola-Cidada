// Utilitários de UI e domínio.
import { spring, spatialSpring, project, rubberband, velocityFrom, prefersReducedMotion } from './motion.js';
import { partyName, partyFlag, stateFlag, birthplace, isMagistrate } from './simbolos.js';
import { isVitalicioMagistrate, magistrateRoles } from './judiciario.js';
import { safeUrl } from './urls.js';

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const esc = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Títulos que vêm antes do nome ("Pref. Abilio Brunini", "Presidente Lula") não entram nas iniciais.
// Só o que o app mesmo coloca ("Pref.", "Gov.", "Dep.", "Ver.", "Min.", "Presidente") e abreviaturas com ponto:
// um nome que apenas começa com "Cap" ou "Min", sem ponto, continua inteiro.
const TITLE = /^(presidente|(pref|gov|dep|ver|min|sen|sr|sra|dr|dra|prof|profa|cel|cap|sgt|gen|cons)\.)$/i;
export const initials = (n = '') => {
  const words = String(n).split(/\s+/).filter(Boolean);
  const rest = words.filter((w, i) => !(i === 0 && words.length > 1 && TITLE.test(w)));
  return rest.slice(0, 2).map((w) => [...w][0]).join('').toUpperCase();
};

// Fotos oficiais: sempre https (o Senado ainda entrega http, que a CSP e o navegador bloqueiam) e direto na
// URL final, sem os dois redirecionamentos que o endereço antigo faz até chegar ao arquivo.
export function photoUrl(u) {
  if (!u) return '';
  const url = String(u).replace(/^http:\/\//i, 'https://');
  const m = url.match(/^https:\/\/www\.senado\.leg\.br\/senadores\/img\/fotos-oficiais\/senador(\d+)\.jpg$/i);
  return safeUrl(m ? `https://legis.senado.leg.br/senadores/fotos-oficiais/${m[1]}` : url);
}

// Foto que não carrega (rede, bloqueio, arquivo removido) vira as iniciais, em vez do texto alternativo quebrado.
// Ouve a fase de captura porque `error` não borbulha; a CSP não permite onerror inline.
export function initImageFallback(doc = document) {
  doc.addEventListener(
    'error',
    (e) => {
      const img = e.target;
      if (img?.tagName !== 'IMG' || !img.classList.contains('avatar')) return;
      const box = doc.createElement('div');
      box.className = img.className;
      box.setAttribute('aria-hidden', 'true'); // decorativo, como a foto: o nome está escrito ao lado
      box.textContent = initials(img.dataset.name);
      img.replaceWith(box);
    },
    true
  );
}

// Quem foi acompanhado antes de as fotos existirem guarda a ficha sem `photo`: se tem ficha do TSE, a foto está no caminho de sempre
// (se o arquivo não existir, o navegador não carrega e a foto vira as iniciais, como qualquer foto que falha).
const tsePhoto = (p) => (p.tse?.sq && p.tse?.year ? `/fotos/tse/${p.tse.year}/${p.tse.sq}.jpg` : '');

export function avatar(p, cls = '') {
  const photo = photoUrl(p.photo || tsePhoto(p));
  // width/height batem com .avatar / .sm / .xs em styles.css — reserva o box antes da imagem (CLS).
  const size = /\bxs\b/.test(cls) ? 28 : /\bsm\b/.test(cls) ? 38 : 52;
  return photo
    ? `<img class="avatar ${cls}" src="${esc(photo)}" alt="" width="${size}" height="${size}" data-name="${esc(p.name)}" loading="lazy" decoding="async" referrerpolicy="no-referrer">`
    : `<div class="avatar ${cls}" aria-hidden="true">${esc(initials(p.name))}</div>`;
}

// Bandeira pequena ao lado do texto: decorativa (o nome do partido ou do estado está escrito ao lado).
const flagImg = (asset) => (asset ? `<img class="flag" src="${esc(asset.arquivo)}" alt="" width="22" height="16" loading="lazy" decoding="async">` : '');

/**
 * No lugar certo do cartão e da ficha: a bandeira e a sigla do partido; para magistrado, que não tem vínculo partidário,
 * o estado onde nasceu (com a bandeira dele). Sem partido e sem naturalidade conhecida, nada.
 */
export function partyChip(p, cls = '') {
  if (isMagistrate(p)) {
    const b = birthplace(p);
    if (!b) return '';
    return `<span class="chip xs ${cls}" title="Natural de ${esc(b.cidade ? `${b.cidade}, ${b.estado}` : b.estado)}">${flagImg(stateFlag(b.uf))}Natural de ${esc(b.uf)}</span>`;
  }
  const party = partyName(p);
  if (!party) return '';
  return `<span class="chip xs ${cls}">${flagImg(partyFlag(party))}${esc(party)}</span>`;
}

export const ROLES = {
  presidente: { label: 'Presidente', term: 4 },
  ...magistrateRoles(),
  governador: { label: 'Governador(a)', term: 4 },
  prefeito: { label: 'Prefeito(a)', term: 4 },
  senador: { label: 'Senador(a)', term: 8 },
  'dep-federal': { label: 'Deputado(a) Federal', term: 4 },
  'dep-estadual': { label: 'Deputado(a) Estadual', term: 4 },
  vereador: { label: 'Vereador(a)', term: 4 },
};

// Mandatos eleitos em out/2026: posse em 5/jan/2027 (Presidente) e 6/jan/2027 (Governadores), pela EC 111/2021,
// ou 1/fev/2027 (Legislativo federal e estadual, inclusive ALESP) até o fim do ciclo 2031.
// Senadores eleitos em 2026: 1/fev/2027–31/jan/2035 (API do Senado sobrescreve por pessoa;
// a classe de 2022 segue até 31/jan/2031).
// Vereadores/prefeitos eleitos em 2024: 1/jan/2025–31/dez/2028.
export function defaultMandate(role, uf, date = new Date()) {
  void uf;
  const day = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const current = {
    presidente: ['2023-01-01', '2027-01-04'],
    governador: ['2023-01-01', '2027-01-05'],
    'dep-federal': ['2023-02-01', '2027-01-31'],
    'dep-estadual': ['2023-02-01', '2027-01-31'],
  };
  const next = {
    presidente: ['2027-01-05', '2031-01-04'],
    governador: ['2027-01-06', '2031-01-05'],
    'dep-federal': ['2027-02-01', '2031-01-31'],
    'dep-estadual': ['2027-02-01', '2031-01-31'],
    senador: ['2027-02-01', '2035-01-31'],
  };
  if (current[role]) {
    const starts = next[role][0];
    return day < starts ? current[role] : next[role];
  }
  const dates = {
    senador: next.senador,
    vereador: ['2025-01-01', '2028-12-31'],
    prefeito: ['2025-01-01', '2028-12-31'],
  };
  return dates[role];
}

// Cadastros antigos gravaram a data da ALESP (15/03/2023–14/03/2027) para todas as assembleias.
const LEGACY_STATE_MANDATE = '2023-03-15|2027-03-14';

export function mandateProgress(p) {
  const stored = p.mandate && p.mandate.join('|') !== LEGACY_STATE_MANDATE ? p.mandate : null;
  const [start, end] = stored || defaultMandate(p.roleKey, p.uf) || [];
  // Ministros vitalícios (STF, STJ, TST, STM) não têm mandato com fim; TSE tem biênio.
  if (!start) return { pct: 0, label: isVitalicioMagistrate(p) ? 'Cargo vitalício (até os 75 anos)' : '—', open: true };
  const s = new Date(start), e = new Date(end), now = new Date();
  if (now < s) {
    const until = Math.ceil((s - now) / 864e5);
    return {
      pct: 0,
      label: until > 0 ? `Posse prevista em ${fmtDate(start)} · ainda não começou` : 'Mandato ainda não começou',
      end: fmtDate(end),
      start: fmtDate(start),
      pending: true,
      ended: false,
    };
  }
  const pct = Math.max(0, Math.min(100, ((now - s) / (e - s)) * 100));
  const left = Math.ceil((e - now) / 864e5);
  return {
    pct: Math.round(pct),
    label: left > 0 ? `${left} dias restantes` : 'Mandato encerrado',
    end: fmtDate(end),
    ended: left <= 0,
  };
}

const TOAST_ICONS = { success: 'check_circle', error: 'error', info: 'info', delete: 'delete' };

// Snackbar com região live para leitores de tela; `action` adiciona um botão (ex.: Desfazer).
// Toque háptico curto, só onde confirma um ato (remover, desfazer). Silencioso sem suporte (iOS) e com movimento reduzido.
export function buzz(ms = 10) {
  if (!prefersReducedMotion()) navigator.vibrate?.(ms);
}

const liveToasts = () => [...document.querySelectorAll('.toast:not(.leaving)')];

function layoutToasts() {
  const list = liveToasts();
  list.forEach((toastEl, i) => {
    const depth = list.length - 1 - i;
    const stack = `${depth * -10}px`;
    const scale = String(1 - Math.min(depth, 2) * 0.04);
    toastEl.style.setProperty('--toast-stack', stack);
    toastEl.style.setProperty('--toast-scale', scale);
    if (!toastEl.style.transform.includes('translateX')) {
      toastEl.style.transform = `translateY(${stack}) scale(${scale})`;
    }
  });
}

export function toast(msg, icon = 'check_circle', { action, duration } = {}) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.setAttribute('role', 'status');
  t.setAttribute('aria-live', 'polite');
  t.innerHTML = `<span class="mi" aria-hidden="true">${TOAST_ICONS[icon] || icon}</span><span class="toast-msg">${esc(msg)}</span>`;
  let timer;
  const dismiss = () => {
    clearTimeout(timer);
    t.classList.add('leaving');
    t.addEventListener('animationend', () => {
      t.remove();
      layoutToasts();
    }, { once: true });
    setTimeout(() => {
      t.remove();
      layoutToasts();
    }, 400);
  };
  if (action) {
    const b = document.createElement('button');
    b.className = 'toast-action';
    b.textContent = action.label;
    b.onclick = () => {
      buzz(8);
      action.onClick();
      dismiss();
    };
    t.append(b);
  }
  document.body.append(t);
  const stack = liveToasts();
  if (stack.length > 3) stack[0].querySelector('.toast-action')?.click() || stack[0].remove();
  layoutToasts();
  const wait = duration || (action ? 6000 : 3200);
  const arm = () => {
    clearTimeout(timer);
    timer = setTimeout(dismiss, wait);
  };
  arm();
  if (icon === 'delete') buzz(15);
  const pause = () => clearTimeout(timer);
  t.addEventListener('pointerenter', pause);
  t.addEventListener('pointerleave', arm);
  t.addEventListener('focusin', pause);
  t.addEventListener('focusout', arm);
  enableToastSwipe(t, {
    hold: pause, // segurando o aviso, ele não some
    resume: arm,
    dismiss: () => {
      t.remove();
      layoutToasts();
    },
  });
}

// Arrastar o aviso para o lado o dispensa: acompanha o dedo 1:1, projeta a inércia na soltura e anima
// com mola a partir da velocidade do gesto (volta ao lugar se o arrasto for curto).
function enableToastSwipe(t, { hold, resume, dismiss }) {
  let startX = 0, offset = 0, dragging = false, samples = [], anim = null;
  const apply = (x) => {
    offset = x;
    const stack = t.style.getPropertyValue('--toast-stack') || '0px';
    const scale = t.style.getPropertyValue('--toast-scale') || '1';
    t.style.transform = `translateY(${stack}) translateX(${x}px) scale(${scale})`;
    t.style.opacity = String(Math.max(0, 1 - Math.abs(x) / (t.offsetWidth * 1.2)));
  };
  t.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button') || (e.pointerType === 'mouse' && e.button !== 0)) return;
    t.setPointerCapture(e.pointerId);
    if (anim?.running) apply(anim.stop().value);
    startX = e.clientX - offset;
    samples = [{ v: e.clientX, t: e.timeStamp }];
    dragging = true;
    hold();
  });
  t.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    apply(e.clientX - startX);
    samples.push({ v: e.clientX, t: e.timeStamp });
    if (samples.length > 6) samples.shift();
  });
  const release = () => {
    if (!dragging) return;
    dragging = false;
    const velocity = velocityFrom(samples);
    const w = t.offsetWidth;
    const gone = Math.abs(offset + project(velocity)) > w * 0.4;
    if (prefersReducedMotion()) {
      if (gone) dismiss();
      else { apply(0); resume(); }
      return;
    }
    const dir = Math.sign(offset + project(velocity)) || 1;
    anim = spring({
      from: offset,
      to: gone ? dir * (w + 32) : 0,
      velocity,
      dampingRatio: 1,
      response: gone ? 0.28 : 0.35,
      onUpdate: apply,
      onComplete: gone ? dismiss : resume,
    });
  };
  t.addEventListener('pointerup', release);
  t.addEventListener('pointercancel', release);
}

// Fonte que não respondeu: diz o que faltou, sem o texto técnico do navegador ("Failed to fetch"), e deixa tentar de novo.
export function showSourceError(box, text, retry) {
  box.innerHTML = `<div class="card empty" role="status"><span class="mi" aria-hidden="true">cloud_off</span>
    <p class="muted">${esc(text)}</p>
    <button type="button" class="btn outlined sm" data-retry>Tentar de novo</button></div>`;
  box.querySelector('[data-retry]').onclick = () => {
    box.innerHTML = '<p class="muted" role="status">Consultando de novo…</p>';
    // o botão sumiu: o foco fica na área que vai receber a resposta
    if (!box.hasAttribute('tabindex')) box.tabIndex = -1;
    box.focus({ preventScroll: true });
    retry();
  };
}

let scrollLocks = 0;
// Só o que o Tab alcança: abas inativas (tabindex=-1, ver tablist) ficam de fora, senão o ciclo nunca fecha.
const FOCUSABLE = ':is(a[href], button:not([disabled]), input:not([disabled]), select, textarea, summary, [tabindex]):not([tabindex="-1"])';

// O conteúdo de um <details> fechado mantém offsetParent, mas o Tab não chega nele.
const isReachable = (x) => (x.checkVisibility ? x.checkVisibility() : x.offsetParent !== null);

// Enquanto houver diálogo aberto, o resto do app sai da árvore de acessibilidade e não recebe foco nem cliques.
function setBackgroundInert(on) {
  document.documentElement.classList.toggle('modal-open', on);
  document.querySelector('.app-wrapper')?.toggleAttribute('inert', on);
}

// Voltar (botão do Android, gesto do iOS, navegador) fecha o diálogo em vez de trocar de tela.
// Cada diálogo ocupa uma entrada no histórico com o mesmo endereço; `state.dialogs` diz quais estão abertos nela.
const openDialogs = new Map(); // id → { close, pushed }
let dialogSeq = 0;
let backPending = false; // history.back() é assíncrono: um diálogo aberto nesse intervalo espera a vez

const dialogsInState = (state) => (Array.isArray(state?.dialogs) ? state.dialogs : []);

function pushDialog(id) {
  const entry = openDialogs.get(id);
  if (!entry || entry.pushed) return;
  entry.pushed = true;
  history.pushState({ dialogs: [...dialogsInState(history.state), id] }, '');
}

function trackDialog(id, close) {
  openDialogs.set(id, { close, pushed: false });
  if (!backPending) pushDialog(id);
}

// Fechado pela interface: a entrada dele sai do histórico, se ainda for a atual (um link pode ter navegado antes).
function untrackDialog(id) {
  if (!openDialogs.delete(id)) return;
  if (dialogsInState(history.state).at(-1) !== id) return;
  backPending = true;
  history.back();
}

globalThis.addEventListener?.('popstate', (e) => {
  backPending = false;
  const alive = dialogsInState(e.state);
  for (const [id, entry] of [...openDialogs].reverse()) {
    if (!entry.pushed) pushDialog(id);
    else if (!alive.includes(id)) {
      openDialogs.delete(id);
      entry.close();
    }
  }
});

// Diálogo modal: entra e sai pelo mesmo caminho, fecha com Esc, prende o foco e devolve-o ao gatilho.
// Em telas estreitas vira folha inferior, movida por mola do começo ao fim: pode ser agarrada
// (pela alça, em qualquer momento) e arrastada para baixo para fechar.
export function modal(html) {
  const opener = document.activeElement;
  const o = document.createElement('div');
  o.className = 'overlay';
  o.innerHTML = `<div class="modal" role="dialog" aria-modal="true" tabindex="-1"><div class="sheet-grabber" aria-hidden="true"></div>${html}</div>`;
  const m = o.lastChild;
  const heading = m.querySelector('h1, h2, h3, h4');
  if (heading) {
    heading.id ||= `dlg-${Math.random().toString(36).slice(2, 8)}`;
    m.setAttribute('aria-labelledby', heading.id);
  }

  // Teclado virtual: o diálogo acompanha a área realmente visível (o iOS não encolhe a viewport de layout),
  // então a folha encosta no teclado em vez de ficar escondida atrás dele.
  const vv = window.visualViewport;
  const fit = () => {
    const zoomed = vv.scale > 1.01;
    o.style.top = zoomed ? '' : `${vv.offsetTop}px`;
    o.style.height = zoomed ? '' : `${vv.height}px`;
    o.style.setProperty('--vv-h', zoomed ? '100dvh' : `${vv.height}px`);
  };
  const reveal = (e) => {
    // com o teclado abrindo, o campo focado vai para o meio da área visível
    if (!e.target.matches('input, textarea, select')) return;
    setTimeout(() => e.target.scrollIntoView({ block: 'center', behavior: prefersReducedMotion() ? 'auto' : 'smooth' }), 300);
  };
  if (vv) {
    vv.addEventListener('resize', fit);
    vv.addEventListener('scroll', fit);
    fit();
  }
  o.addEventListener('focusin', reveal);

  const dialogId = `${Date.now()}-${++dialogSeq}`; // único também depois de recarregar a página
  let closed = false;
  let sheet = null;
  const finish = () => {
    if (!o.isConnected) return;
    if (vv) {
      vv.removeEventListener('resize', fit);
      vv.removeEventListener('scroll', fit);
    }
    o.remove();
    document.querySelector('.app-wrapper')?.classList.remove('sheet-behind');
    untrackDialog(dialogId);
    document.removeEventListener('keydown', onKey, true);
    if (--scrollLocks === 0) setBackgroundInert(false);
    const nothingFocused = !document.activeElement || document.activeElement === document.body;
    if (nothingFocused && opener?.isConnected) opener.focus({ preventScroll: true });
  };
  const close = ({ animate = true } = {}) => {
    if (closed) return;
    closed = true;
    if (!animate) return finish();
    if (sheet?.springs()) return sheet.close(finish);
    o.classList.add('closing');
    o.addEventListener('animationend', (e) => e.target === m && finish());
    setTimeout(finish, 450);
  };

  const onKey = (e) => {
    const top = [...document.querySelectorAll('.overlay:not(.closing)')].pop();
    if (top !== o) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'Tab') {
      const items = [...m.querySelectorAll(FOCUSABLE)].filter(isReachable);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === m)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  o.addEventListener('mousedown', (e) => { if (e.target === o) close(); });
  o.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', onKey, true);
  if (scrollLocks++ === 0) setBackgroundInert(true);
  sheet = createSheet(o, m, {
    dismiss: () => { closed = true; finish(); },
    reopen: () => { closed = false; }, // agarrou a folha que estava fechando
  });
  document.body.append(o);
  trackDialog(dialogId, close);
  m.focus({ preventScroll: true });
  sheet.enter();
  return { el: m, close };
}

const isNarrow = () => matchMedia('(max-width: 600px)').matches;

// Física da folha inferior. Um só estado (`offset`, em px abaixo da posição de repouso) é movido
// pelo dedo (1:1, com resistência para cima), pela entrada e pela saída (molas). Qualquer gesto
// agarra a folha onde ela estiver: a mola em curso é parada e o arrasto continua do valor apresentado.
//  - Alça (Pointer Events + captura): sempre arrasta, com o conteúdo rolado ou não, com dedo, caneta ou mouse.
//  - Corpo (eventos de toque): arrasta quando o conteúdo está no topo; senão rola normalmente. O toque
//    precisa de preventDefault no touchmove, que Pointer Events não permite, então o corpo segue em touch.
function createSheet(o, m, { dismiss, reopen }) {
  const grabber = m.querySelector('.sheet-grabber');
  let offset = 0, startY = 0, startX = 0, decided = false, dragging = false, closing = false;
  let samples = [];
  let anim = null;

  // Mola só quando a tela é estreita e o usuário não pediu menos movimento.
  const springs = () => isNarrow() && !prefersReducedMotion();

  const apply = (y) => {
    offset = y;
    m.style.transform = y ? `translateY(${y}px)` : '';
    const h = m.offsetHeight || 1;
    o.style.setProperty('--scrim', String(Math.max(0, 1 - Math.max(0, y) / h)));
  };

  const animateTo = (to, velocity, response, onComplete) => {
    if (anim?.running) anim.stop();
    anim = spring({ from: offset, to, velocity, dampingRatio: 1, response, onUpdate: apply, onComplete });
  };

  const grab = (y, t) => {
    samples = [{ v: y, t }];
    if (anim?.running) {
      const { value } = anim.stop();
      if (closing) { closing = false; reopen(); }
      apply(value);
      startY = y - value;
      decided = dragging = true;
      return true;
    }
    startY = y;
    return false;
  };

  const move = (y, t) => {
    const raw = y - startY;
    apply(raw >= 0 ? raw : -rubberband(-raw, m.offsetHeight));
    samples.push({ v: y, t });
    if (samples.length > 6) samples.shift();
  };

  const release = () => {
    if (!dragging) return;
    dragging = false;
    const velocity = velocityFrom(samples);
    const h = m.offsetHeight;
    const shouldDismiss = offset + project(velocity) > h * 0.5;
    if (prefersReducedMotion()) {
      if (shouldDismiss) dismiss();
      else apply(0);
      return;
    }
    if (shouldDismiss) closing = true;
    animateTo(shouldDismiss ? h + 24 : 0, velocity, shouldDismiss ? 0.28 : 0.35, shouldDismiss ? dismiss : undefined);
  };

  // --- alça: Pointer Events com captura ---
  grabber.addEventListener('pointerdown', (e) => {
    if (!isNarrow() || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    grabber.setPointerCapture(e.pointerId);
    grab(e.clientY, e.timeStamp);
    dragging = true;
    decided = true;
  });
  grabber.addEventListener('pointermove', (e) => {
    if (dragging && grabber.hasPointerCapture(e.pointerId)) move(e.clientY, e.timeStamp);
  });
  grabber.addEventListener('pointerup', release);
  grabber.addEventListener('pointercancel', release);

  // --- corpo: toque, só com o conteúdo no topo ---
  m.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1 || e.target.closest('.sheet-grabber')) return;
    const t = e.touches[0];
    startX = t.clientX;
    if (!grab(t.clientY, e.timeStamp)) decided = dragging = false;
  }, { passive: true });

  m.addEventListener('touchmove', (e) => {
    if (e.target.closest('.sheet-grabber')) return;
    const t = e.touches[0];
    if (!decided) {
      const dx = t.clientX - startX, dy = t.clientY - startY;
      if (Math.hypot(dx, dy) < 10) return; // histerese antes de escolher a direção
      decided = true;
      const blocked = e.target.closest('input, textarea, select, .tabs, [data-no-drag]');
      dragging = isNarrow() && dy > 0 && Math.abs(dy) > Math.abs(dx) && m.scrollTop <= 0 && !blocked;
      if (!dragging) return;
      startY = t.clientY;
    }
    if (!dragging) return;
    e.preventDefault();
    move(t.clientY, e.timeStamp);
  }, { passive: false });
  m.addEventListener('touchend', (e) => { if (!e.target.closest('.sheet-grabber')) release(); });
  m.addEventListener('touchcancel', (e) => { if (!e.target.closest('.sheet-grabber')) release(); });

  return {
    springs,
    // Entrada: sobe da borda por mola, a partir de fora da tela. Pode ser agarrada desde o primeiro quadro.
    enter() {
      if (!springs()) return;
      o.classList.add('sheet-mode');
      if (!prefersReducedMotion()) document.querySelector('.app-wrapper')?.classList.add('sheet-behind');
      apply(m.offsetHeight);
      animateTo(0, 0, 0.32);
    },
    // Saída por botão, Esc ou toque no fundo: desce pelo mesmo caminho, a partir de onde a folha estiver.
    close(done) {
      closing = true;
      dragging = false;
      o.classList.add('sheet-mode');
      animateTo(m.offsetHeight + 24, 0, 0.28, done);
    },
  };
}

// Anuncia o fim de uma carga a leitores de tela. O esqueleto (role="status") some junto com a lista, então a conclusão
// precisa de uma região viva que continue no DOM. Uma região por tela, fora das listas.
export function announce(root, text) {
  let el = root.querySelector('[data-announcer]');
  if (!el) {
    el = document.createElement('p');
    el.className = 'sr-only';
    el.setAttribute('role', 'status');
    el.dataset.announcer = '';
    root.prepend(el);
  }
  el.textContent = '';
  requestAnimationFrame(() => { el.textContent = text; });
}

// Espaço reservado com a forma do conteúdo que vai chegar (evita o salto de layout) e a legenda do que está
// acontecendo, anunciada como status. Larguras e brilho ficam no CSS (.sk-*), sem atributo de estilo.
export function skeleton(label, rows = 2) {
  const card = '<div class="sk-card"><i class="sk-line"></i><i class="sk-line"></i><i class="sk-line"></i></div>';
  return `<div class="skeleton" role="status" aria-live="polite"><p class="xs muted">${esc(label)}</p>${card.repeat(rows)}</div>`;
}

// Troca o esqueleto pelo conteúdo sem salto: a altura já estava reservada e o texto entra com opacidade curta.
export function reveal(el, html) {
  if (!el) return;
  const hadSkeleton = Boolean(el.querySelector(':scope > .skeleton, :scope .skeleton'));
  el.innerHTML = html;
  if (!hadSkeleton || prefersReducedMotion()) return;
  el.classList.remove('content-reveal');
  void el.offsetWidth;
  el.classList.add('content-reveal');
}

// Ação destrutiva: o toque ou a tecla precisam permanecer até o preenchimento terminar. Soltar antes cancela.
export function holdToConfirm(button, { duration = 1100, onConfirm, live } = {}) {
  const fill = button.querySelector('.hold-fill');
  let holding = false;
  let start = 0;
  let raf = 0;
  let progress = 0;
  const say = (text) => {
    if (live) live.textContent = text;
  };
  const paint = (value) => {
    progress = value;
    if (fill) fill.style.transform = `scaleX(${value})`;
  };
  const cancel = () => {
    if (!holding) return;
    holding = false;
    cancelAnimationFrame(raf);
    raf = 0;
    say('Ação cancelada.');
    if (prefersReducedMotion()) {
      paint(0);
      return;
    }
    const from = progress;
    const began = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - began) / 220);
      paint(from * (1 - (1 - t) ** 3));
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };
  const tick = (now) => {
    if (!holding) return;
    const value = Math.min(1, (now - start) / duration);
    paint(value);
    if (value >= 1) {
      holding = false;
      raf = 0;
      say('Ação confirmada.');
      onConfirm?.();
      paint(0);
      return;
    }
    raf = requestAnimationFrame(tick);
  };
  const begin = () => {
    if (holding) return;
    holding = true;
    cancelAnimationFrame(raf);
    start = performance.now();
    say('Segure até o fim para confirmar.');
    raf = requestAnimationFrame(tick);
  };
  button.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    button.setPointerCapture?.(event.pointerId);
    begin();
  });
  button.addEventListener('pointerup', cancel);
  button.addEventListener('pointerleave', cancel);
  button.addEventListener('pointercancel', cancel);
  button.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      begin();
    }
  });
  button.addEventListener('keyup', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      cancel();
    }
  });
  button.addEventListener('click', (event) => event.preventDefault());
}

export const VOTE_CLASS = { Sim: 'sim', Não: 'nao' };
export function fmtDate(value) {
  if (!value) return '';
  const date = new Date(value);
  // Datas sem hora representam um dia do calendário, independentemente do fuso da pessoa.
  const options = /^\d{4}-\d{2}-\d{2}$/.test(value) ? { timeZone: 'UTC' } : undefined;
  return date.toLocaleDateString('pt-BR', options);
}
export const brl = (n) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

// Grupo de abas acessível (padrão WAI-ARIA): papéis tablist/tab/tabpanel, um só ponto de Tab no grupo
// e setas, Home e End para trocar de aba. A troca de conteúdo continua no onclick de cada view;
// aqui só se espelha a seleção no ARIA e o teclado aciona o clique.
export function tablist(container, panelFor) {
  if (!container) return;
  const tabs = [...container.querySelectorAll(':scope > button')];
  container.setAttribute('role', 'tablist');

  // Indicador que desliza de uma aba à outra: um traço sob o rótulo, o único sinal de seleção além do peso.
  // Posição e largura vão só por transform (translate + scaleX de uma base de 1px), pelo CSSOM, que a CSP permite.
  // Só nos grupos com o visual de pílula (.tabs); outros estilos de abas ficam como estão.
  const pill = container.classList.contains('tabs');
  const ind = document.createElement('i');
  ind.className = 'tab-ind';
  ind.setAttribute('aria-hidden', 'true');
  if (pill) {
    container.prepend(ind);
    container.classList.add('has-ind');
  }
  let indX = 0;
  let indW = 1;
  let indY = 0;
  let springX = null;
  let springW = null;
  const paintInd = () => {
    ind.style.transform = `translate(${indX}px, ${indY}px) scaleX(${indW})`;
  };
  const measureInd = (t) => {
    // o traço mede o rótulo, não o botão (abas esticadas no Painel ficariam com um traço de meia tela)
    const range = document.createRange();
    range.selectNodeContents(t);
    const text = range.getBoundingClientRect();
    const box = t.getBoundingClientRect();
    return {
      left: t.offsetLeft + (text.width ? text.left - box.left : 0),
      width: Math.max(text.width || t.offsetWidth, 8),
      bottom: t.offsetTop + t.offsetHeight - (parseFloat(getComputedStyle(t).paddingBottom) || 0) + 3,
    };
  };
  // `instant`: reposicionamento por redimensionamento/fonte não anima; só a troca de aba desliza
  const place = (instant = false) => {
    if (!pill) return;
    const t = tabs.find((x) => x.getAttribute('aria-selected') === 'true');
    if (!t || !t.offsetWidth) return; // contêiner ainda escondido: o ResizeObserver chama de novo ao aparecer
    const target = measureInd(t);
    indY = target.bottom;
    springX?.stop();
    springW?.stop();
    const snap = instant === true || prefersReducedMotion() || !ind.classList.contains('ready');
    if (snap) {
      indX = target.left;
      indW = target.width;
      paintInd();
      return;
    }
    ind.classList.add('sprung');
    springX = spatialSpring('default', {
      from: indX,
      to: target.left,
      onUpdate: (value) => {
        indX = value;
        paintInd();
      },
    });
    springW = spatialSpring('default', {
      from: indW,
      to: target.width,
      onUpdate: (value) => {
        indW = value;
        paintInd();
      },
    });
  };
  // só anima depois da primeira posição, para o indicador não "voar" ao aparecer
  if (pill) {
    requestAnimationFrame(() => requestAnimationFrame(() => ind.classList.add('ready')));
    if (typeof ResizeObserver === 'function') new ResizeObserver(() => place(true)).observe(container);
    document.fonts?.ready.then(() => place(true));
    // abas mostradas/ocultas (filtro por poder) deslocam as demais sem mudar o contêiner
    new MutationObserver(() => place(true)).observe(container, { attributes: true, attributeFilter: ['hidden'], subtree: true });
  }

  const visible = () => tabs.filter((t) => !t.hidden);
  const select = (tab) => {
    tabs.forEach((t) => {
      t.setAttribute('aria-selected', String(t === tab));
      t.tabIndex = t === tab ? 0 : -1;
    });
    place();
  };
  tabs.forEach((t, i) => {
    t.setAttribute('role', 'tab');
    t.id ||= `${container.id || 'tabs'}-tab-${i}`;
    const panel = panelFor(t);
    if (panel) {
      t.setAttribute('aria-controls', panel.id);
      panel.setAttribute('role', 'tabpanel');
      panel.setAttribute('aria-labelledby', t.id);
    }
    t.addEventListener('click', () => {
      select(t);
      // o painel aparece com um esmaecimento curto (a view já o mostrou neste mesmo clique)
      if (panel && !panel.classList.contains('tab-enter')) {
        panel.classList.add('tab-enter');
        panel.addEventListener('animationend', () => panel.classList.remove('tab-enter'), { once: true });
      }
    });
  });
  select(
    tabs.find((t) => !t.hidden && (t.classList.contains('on') || t.classList.contains('active'))) ||
      visible()[0] ||
      tabs[0]
  );
  container.addEventListener('keydown', (e) => {
    const shown = visible();
    const i = shown.indexOf(document.activeElement);
    if (i < 0) return;
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: shown.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const tab = shown[(next + shown.length) % shown.length];
    tab.focus();
    tab.click();
  });
}
