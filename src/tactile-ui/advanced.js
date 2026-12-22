// Padrões 11–20: feedback, espaço e APIs nativas. Áudio e háptica ficam desligados até o opt-in.

import { project, rubberband, velocityFrom } from '../motion.js';
import {
  effects,
  exitDuration,
  reducedMotion,
  springNamed,
  track,
} from '../lib/motion-tokens.js';

export function mountOptimistic(root) {
  const life = track();
  const button = root.querySelector('[data-optimistic]');
  const status = root.querySelector('[data-optimistic-status]');
  const retry = root.querySelector('[data-optimistic-retry]');
  let saved = false;
  let failNext = true;

  const paint = () => {
    button.setAttribute('aria-pressed', saved ? 'true' : 'false');
    button.textContent = saved ? 'Guardado neste aparelho' : 'Guardar neste aparelho';
  };

  const run = async () => {
    const snapshot = saved;
    saved = !saved;
    paint();
    status.textContent = 'Atualizado na hora. Aguardando a operação.';
    retry.hidden = true;
    await new Promise((resolve) => life.timeout(resolve, 700));
    if (failNext) {
      failNext = false;
      saved = snapshot;
      paint();
      root.classList.remove('is-nudge');
      void root.offsetWidth;
      if (!reducedMotion()) root.classList.add('is-nudge');
      status.textContent = 'A operação falhou e o estado anterior voltou.';
      retry.hidden = false;
      retry.focus();
      return;
    }
    status.textContent = saved ? 'Guardado.' : 'Removido.';
  };

  const onRetry = () => {
    failNext = false;
    run();
  };

  button.addEventListener('click', run);
  retry.addEventListener('click', onRetry);
  paint();
  retry.hidden = true;

  return {
    destroy() {
      button.removeEventListener('click', run);
      retry.removeEventListener('click', onRetry);
      life.destroy();
    },
  };
}

export function mountValidate(form) {
  const life = track();
  const input = form.querySelector('input');
  const error = form.querySelector('[data-validate-error]');

  const onSubmit = (event) => {
    event.preventDefault();
    const ok = input.value.includes('@');
    input.setAttribute('aria-invalid', ok ? 'false' : 'true');
    error.hidden = ok;
    form.classList.remove('is-nudge');
    if (!ok) {
      void form.offsetWidth;
      if (!reducedMotion()) form.classList.add('is-nudge');
      input.focus();
    }
  };

  form.addEventListener('submit', onSubmit);
  return {
    destroy() {
      form.removeEventListener('submit', onSubmit);
      life.destroy();
    },
  };
}

export function mountTicker(root) {
  const life = track();
  const columns = root.querySelector('.tu-ticker__cols');
  const live = root.querySelector('.tu-sr');
  const button = root.querySelector('[data-ticker-inc]');
  let value = Number(root.dataset.value || '128');

  const render = (next, animate) => {
    const text = String(next);
    live.textContent = text;
    const digits = text.split('');
    columns.replaceChildren();
    digits.forEach((digit, i) => {
      const col = document.createElement('span');
      col.className = 'tu-ticker__col';
      const strip = document.createElement('span');
      strip.className = 'tu-ticker__strip';
      for (let n = 0; n <= 9; n += 1) {
        const cell = document.createElement('span');
        cell.textContent = String(n);
        strip.append(cell);
      }
      const target = Number(digit);
      const previous = String(value).padStart(digits.length, '0')[i];
      const from = animate && previous ? Number(previous) : target;
      strip.style.transform = `translateY(${-from * 2}rem)`;
      col.append(strip);
      columns.append(col);
      if (animate && !reducedMotion()) {
        requestAnimationFrame(() => {
          strip.style.transform = `translateY(${-target * 2}rem)`;
        });
      } else {
        strip.style.transform = `translateY(${-target * 2}rem)`;
      }
    });
    value = next;
  };

  const onClick = () => render(value + 1, true);
  button.addEventListener('click', onClick);
  render(value, false);

  return {
    destroy() {
      button.removeEventListener('click', onClick);
      life.destroy();
    },
  };
}

export function mountShared(root) {
  const life = track();
  const card = root.querySelector('[data-shared-card]');
  const detail = root.querySelector('[data-shared-detail]');
  const back = root.querySelector('[data-shared-back]');
  const body = detail.querySelector('.tu-shared__body');

  const swap = (toDetail) => {
    const update = () => {
      card.hidden = toDetail;
      detail.hidden = !toDetail;
      body.classList.toggle('is-ready', toDetail);
    };
    if (!document.startViewTransition || reducedMotion()) {
      if (!toDetail || reducedMotion()) {
        update();
        if (toDetail) back.focus();
        else card.focus();
        return;
      }
      const first = card.getBoundingClientRect();
      update();
      const last = detail.getBoundingClientRect();
      const dx = first.left - last.left;
      const dy = first.top - last.top;
      const sx = first.width / last.width;
      const sy = first.height / last.height;
      detail.animate(
        [
          { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
          { transform: 'none' },
        ],
        { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
      body.classList.remove('is-ready');
      life.timeout(() => body.classList.add('is-ready'), 190);
      back.focus();
      return;
    }
    card.style.viewTransitionName = 'tu-shared';
    detail.style.viewTransitionName = 'tu-shared';
    const vt = document.startViewTransition(update);
    body.classList.remove('is-ready');
    life.timeout(() => body.classList.add('is-ready'), 190);
    vt.finished.finally(() => {
      card.style.viewTransitionName = '';
      detail.style.viewTransitionName = '';
      if (toDetail) back.focus();
      else card.focus();
    });
  };

  const open = () => swap(true);
  const close = () => swap(false);
  card.addEventListener('click', open);
  back.addEventListener('click', close);

  return {
    destroy() {
      card.removeEventListener('click', open);
      back.removeEventListener('click', close);
      life.destroy();
    },
  };
}

export function mountSheet(root) {
  const life = track();
  const openBtn = root.querySelector('[data-sheet-open]');
  const sheet = root.querySelector('.tu-sheet');
  const scrim = root.querySelector('.tu-sheet__scrim');
  const stage = root.querySelector('.tu-sheet__stage');
  const handle = sheet.querySelector('.tu-sheet__handle');
  let open = false;
  let y = 0;
  let vy = 0;
  let spring = null;
  let dragging = false;
  let startY = 0;
  let samples = [];
  let lastFocus = null;

  const height = () => sheet.getBoundingClientRect().height || 280;

  const paint = (value) => {
    y = value;
    sheet.style.transform = `translateY(${value}px)`;
    const progress = Math.min(1, Math.max(0, value / height()));
    stage.style.transform = `scale(${1 - progress * 0.04})`;
    scrim.style.opacity = String(1 - progress);
  };

  const close = () => {
    if (!open) return;
    open = false;
    spring?.stop();
    const target = height();
    if (reducedMotion()) {
      paint(target);
      sheet.hidden = true;
      scrim.hidden = true;
      stage.style.transform = '';
      lastFocus?.focus();
      return;
    }
    spring = life.addSpring(
      springNamed('slow', {
        from: y,
        to: target,
        velocity: vy,
        onUpdate: (value) => paint(value),
        onComplete: () => {
          sheet.hidden = true;
          scrim.hidden = true;
          stage.style.transform = '';
          lastFocus?.focus();
        },
      })
    );
  };

  const show = () => {
    lastFocus = document.activeElement;
    open = true;
    sheet.hidden = false;
    scrim.hidden = false;
    handle.focus();
    const from = height();
    paint(from);
    if (reducedMotion()) {
      paint(0);
      return;
    }
    spring?.stop();
    spring = life.addSpring(
      springNamed('slow', {
        from,
        to: 0,
        onUpdate: (value) => paint(value),
      })
    );
  };

  const onDown = (event) => {
    if (!open) return;
    dragging = true;
    startY = event.clientY - y;
    samples = [{ v: event.clientY, t: performance.now() }];
    handle.setPointerCapture?.(event.pointerId);
    spring?.stop();
  };
  const onMove = (event) => {
    if (!dragging) return;
    let next = event.clientY - startY;
    if (next < 0) next = -rubberband(-next, height());
    samples.push({ v: event.clientY, t: performance.now() });
    if (samples.length > 6) samples.shift();
    vy = velocityFrom(samples);
    paint(next);
  };
  const onUp = () => {
    if (!dragging) return;
    dragging = false;
    const projected = y + project(vy);
    if (y > height() * 0.35 || vy > 500 || projected > height() * 0.35) close();
    else {
      spring = life.addSpring(
        springNamed('slow', {
          from: y,
          to: 0,
          velocity: vy,
          onUpdate: (value) => paint(value),
        })
      );
    }
  };
  const onKey = (event) => {
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      close();
    }
  };

  openBtn.addEventListener('click', show);
  scrim.addEventListener('click', close);
  handle.addEventListener('pointerdown', onDown);
  handle.addEventListener('pointermove', onMove);
  handle.addEventListener('pointerup', onUp);
  handle.addEventListener('pointercancel', onUp);
  document.addEventListener('keydown', onKey);
  sheet.hidden = true;
  scrim.hidden = true;

  return {
    destroy() {
      openBtn.removeEventListener('click', show);
      scrim.removeEventListener('click', close);
      handle.removeEventListener('pointerdown', onDown);
      handle.removeEventListener('pointermove', onMove);
      handle.removeEventListener('pointerup', onUp);
      handle.removeEventListener('pointercancel', onUp);
      document.removeEventListener('keydown', onKey);
      life.destroy();
    },
  };
}

export function mountToasts(root) {
  const life = track();
  const stack = root.querySelector('.tu-toasts');
  const pushBtn = root.querySelector('[data-toast-push]');
  let items = [];
  let expanded = false;
  let seq = 0;

  const layout = () => {
    items.forEach((item, i) => {
      const depth = items.length - 1 - i;
      if (expanded || reducedMotion()) {
        item.node.style.transform = `translateY(${-depth * 64}px) scale(1)`;
        item.node.style.opacity = '1';
      } else {
        item.node.style.transform = `translateY(${-depth * 10}px) scale(${1 - depth * 0.04})`;
        item.node.style.opacity = depth > 2 ? '0' : '1';
      }
    });
  };

  const dismiss = (item) => {
    clearTimeout(item.timer);
    item.node.style.transform = `translateX(120%)`;
    item.node.style.opacity = '0';
    life.timeout(() => {
      item.node.remove();
      items = items.filter((entry) => entry !== item);
      layout();
    }, reducedMotion() ? effects.fast.duration : exitDuration(effects.default.duration));
  };

  const arm = (item) => {
    clearTimeout(item.timer);
    if (expanded) return;
    item.timer = life.timeout(() => dismiss(item), 4200);
  };

  const push = () => {
    seq += 1;
    const node = document.createElement('div');
    node.className = 'tu-toast';
    node.setAttribute('role', 'status');
    node.textContent = `Aviso de demonstração ${seq}`;
    stack.append(node);
    life.temp(node);
    const item = { node, timer: 0, x: 0 };
    let startX = 0;
    let dragging = false;
    node.addEventListener('pointerdown', (event) => {
      dragging = true;
      startX = event.clientX;
      node.setPointerCapture?.(event.pointerId);
      clearTimeout(item.timer);
    });
    node.addEventListener('pointermove', (event) => {
      if (!dragging) return;
      item.x = event.clientX - startX;
      node.style.transform = `translateX(${item.x}px)`;
    });
    node.addEventListener('pointerup', () => {
      dragging = false;
      if (Math.abs(item.x) > 72) dismiss(item);
      else {
        item.x = 0;
        layout();
        arm(item);
      }
    });
    items.push(item);
    if (items.length > 3) dismiss(items[0]);
    layout();
    arm(item);
  };

  const expand = () => {
    expanded = true;
    items.forEach((item) => clearTimeout(item.timer));
    layout();
  };
  const collapse = () => {
    expanded = false;
    layout();
    items.forEach(arm);
  };

  pushBtn.addEventListener('click', push);
  stack.addEventListener('pointerenter', expand);
  stack.addEventListener('pointerleave', collapse);
  stack.addEventListener('focusin', expand);
  stack.addEventListener('focusout', collapse);

  return {
    destroy() {
      pushBtn.removeEventListener('click', push);
      stack.removeEventListener('pointerenter', expand);
      stack.removeEventListener('pointerleave', collapse);
      stack.removeEventListener('focusin', expand);
      stack.removeEventListener('focusout', collapse);
      life.destroy();
    },
  };
}

export function mountDrop(root) {
  const life = track();
  const piece = root.querySelector('[data-drop-piece]');
  const zones = [...root.querySelectorAll('[data-drop-zone]')];
  const status = root.querySelector('[data-drop-status]');
  let grabbed = false;

  const fly = (from, to) =>
    new Promise((resolve) => {
      if (reducedMotion()) {
        resolve();
        return;
      }
      const clone = piece.cloneNode(true);
      clone.classList.add('tu-drop__fly');
      clone.setAttribute('aria-hidden', 'true');
      document.body.append(clone);
      life.temp(clone);
      const a = from.getBoundingClientRect();
      const b = to.getBoundingClientRect();
      const x0 = a.left;
      const y0 = a.top;
      const x1 = b.left + b.width / 2 - a.width / 2;
      const y1 = b.top + b.height / 2 - a.height / 2;
      const anim = clone.animate(
        [
          { transform: `translate(${x0}px, ${y0}px)` },
          { transform: `translate(${(x0 + x1) / 2}px, ${Math.min(y0, y1) - 48}px)` },
          { transform: `translate(${x1}px, ${y1}px)` },
        ],
        { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
      anim.onfinish = () => {
        clone.remove();
        resolve();
      };
    });

  const land = async (zone) => {
    zones.forEach((z) => z.classList.remove('is-hot'));
    await fly(piece, zone);
    zone.classList.add('is-landed');
    status.textContent = `Solto em ${zone.textContent.trim()}.`;
    life.timeout(() => zone.classList.remove('is-landed'), 400);
    grabbed = false;
    piece.setAttribute('aria-grabbed', 'false');
  };

  piece.draggable = true;
  piece.addEventListener('dragstart', (event) => {
    event.dataTransfer.setData('text/plain', 'peca');
    piece.setAttribute('aria-grabbed', 'true');
  });
  zones.forEach((zone) => {
    zone.addEventListener('dragover', (event) => {
      event.preventDefault();
      zone.classList.add('is-hot');
    });
    zone.addEventListener('dragleave', () => zone.classList.remove('is-hot'));
    zone.addEventListener('drop', (event) => {
      event.preventDefault();
      land(zone);
    });
    zone.addEventListener('click', () => {
      if (grabbed) land(zone);
    });
    zone.addEventListener('keydown', (event) => {
      if ((event.key === 'Enter' || event.key === ' ') && grabbed) {
        event.preventDefault();
        land(zone);
      }
    });
  });
  piece.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      grabbed = !grabbed;
      piece.setAttribute('aria-grabbed', grabbed ? 'true' : 'false');
      status.textContent = grabbed
        ? 'Peça pega. Escolha uma zona e pressione Enter.'
        : 'Peça solta sem destino.';
    }
  });

  return {
    destroy() {
      life.destroy();
    },
  };
}

export function mountAnchor(root) {
  const life = track();
  const trigger = root.querySelector('[data-anchor-trigger]');
  const pop = root.querySelector('[data-anchor-pop]');
  let open = false;

  const place = () => {
    const t = trigger.getBoundingClientRect();
    const spaceBelow = window.innerHeight - t.bottom;
    const flip = spaceBelow < 160;
    pop.classList.toggle('is-above', flip);
    pop.style.transformOrigin = flip ? 'bottom left' : 'top left';
    if (CSS.supports('anchor-name: --tu')) {
      trigger.style.anchorName = '--tu-anchor';
      pop.style.positionAnchor = '--tu-anchor';
    } else {
      pop.style.position = 'fixed';
      pop.style.left = `${t.left}px`;
      pop.style.top = flip ? `${t.top - pop.offsetHeight - 8}px` : `${t.bottom + 8}px`;
    }
  };

  const close = () => {
    open = false;
    pop.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    trigger.focus();
  };
  const show = () => {
    open = true;
    pop.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    place();
    pop.classList.add('is-open');
  };
  const onTrigger = () => (open ? close() : show());
  const onKey = (event) => {
    if (event.key === 'Escape' && open) close();
  };
  const onScroll = () => {
    if (open) place();
  };

  trigger.addEventListener('click', onTrigger);
  document.addEventListener('keydown', onKey);
  window.addEventListener('resize', onScroll);
  root.querySelector('.tu-anchor__scroller')?.addEventListener('scroll', onScroll);
  pop.hidden = true;

  return {
    destroy() {
      trigger.removeEventListener('click', onTrigger);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onScroll);
      life.destroy();
    },
  };
}

export function mountViews(root) {
  const life = track();
  const a = root.querySelector('[data-view="a"]');
  const b = root.querySelector('[data-view="b"]');
  const swapBtn = root.querySelector('[data-view-swap]');

  const swap = () => {
    const showB = a.hidden;
    const update = () => {
      a.hidden = showB;
      b.hidden = !showB;
    };
    if (!document.startViewTransition || reducedMotion()) update();
    else document.startViewTransition(update);
  };

  swapBtn.addEventListener('click', swap);
  return {
    destroy() {
      swapBtn.removeEventListener('click', swap);
      life.destroy();
    },
  };
}

export function mountAi(root) {
  const life = track();
  const log = root.querySelector('.tu-ai__log');
  const start = root.querySelector('[data-ai-start]');
  const sound = root.querySelector('[data-ai-sound]');
  const haptic = root.querySelector('[data-ai-haptic]');
  let stick = true;
  let audio = null;

  log.addEventListener('scroll', () => {
    stick = log.scrollHeight - log.scrollTop - log.clientHeight < 48;
  });

  const beep = () => {
    if (!sound.checked) return;
    audio ??= new AudioContext();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.value = 660;
    gain.gain.value = 0.03;
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + 0.06);
  };

  const buzz = () => {
    if (haptic.checked) navigator.vibrate?.(12);
  };

  const run = async () => {
    start.disabled = true;
    log.replaceChildren();
    root.classList.add('is-thinking');
    const lines = [
      'Lendo o pedido de demonstração.',
      'Separando o que é estado e o que é efeito.',
      'Montando a resposta em partes.',
      'Pronto. Role para cima se quiser ler com calma.',
    ];
    for (const line of lines) {
      await new Promise((resolve) => life.timeout(resolve, 480));
      const p = document.createElement('p');
      p.textContent = line;
      log.append(p);
      if (stick) log.scrollTop = log.scrollHeight;
    }
    root.classList.remove('is-thinking');
    beep();
    buzz();
    start.disabled = false;
  };

  start.addEventListener('click', run);
  return {
    destroy() {
      start.removeEventListener('click', run);
      audio?.close();
      life.destroy();
    },
  };
}
