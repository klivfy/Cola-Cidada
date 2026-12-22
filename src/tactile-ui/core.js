// As 10 microinterações core. Cada montagem devolve destroy() e limpa molas, timers e nós temporários.

import { rubberband, velocityFrom } from '../motion.js';
import {
  effects,
  exitDuration,
  finePointer,
  reducedMotion,
  springNamed,
  track,
} from '../lib/motion-tokens.js';

const svgNs = 'http://www.w3.org/2000/svg';

function icon(path, view = '0 0 24 24') {
  const svg = document.createElementNS(svgNs, 'svg');
  svg.setAttribute('viewBox', view);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.classList.add('tu-icon');
  const p = document.createElementNS(svgNs, 'path');
  p.setAttribute('d', path);
  p.setAttribute('fill', 'none');
  p.setAttribute('stroke', 'currentColor');
  p.setAttribute('stroke-width', '1.8');
  p.setAttribute('stroke-linecap', 'round');
  p.setAttribute('stroke-linejoin', 'round');
  svg.append(p);
  return svg;
}

export function mountToggle(button) {
  const life = track();
  const thumb = button.querySelector('.tu-toggle__thumb');
  let on = button.getAttribute('aria-checked') === 'true';
  let x = on ? 1 : 0;
  let vx = 0;
  let spring = null;

  const travel = () => {
    const trackBox = button.getBoundingClientRect();
    const thumbBox = thumb.getBoundingClientRect();
    return Math.max(0, trackBox.width - thumbBox.width - 8);
  };

  const paint = (value, velocity) => {
    x = value;
    vx = velocity;
    const stretch = reducedMotion() ? 1 : Math.min(1.28, 1 + Math.abs(velocity) * 0.012);
    thumb.style.transform = `translateX(${value * travel()}px) scaleX(${stretch})`;
    button.setAttribute('aria-checked', value > 0.5 ? 'true' : 'false');
    button.classList.toggle('is-on', value > 0.5);
  };

  const go = (next) => {
    on = next;
    spring?.stop();
    const started = springNamed('fast', {
      from: x,
      to: next ? 1 : 0,
      velocity: vx,
      onUpdate: paint,
      onComplete: () => paint(next ? 1 : 0, 0),
    });
    spring = life.addSpring(started);
  };

  const onClick = () => go(!on);
  button.addEventListener('click', onClick);

  const onKey = (event) => {
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      go(!on);
    }
  };
  button.addEventListener('keydown', onKey);
  paint(x, 0);

  return {
    destroy() {
      button.removeEventListener('click', onClick);
      button.removeEventListener('keydown', onKey);
      life.destroy();
    },
  };
}

export function mountHold(button, { duration = 1100, onConfirm } = {}) {
  const life = track();
  const fill = button.querySelector('.tu-hold__fill');
  const live = button.parentElement.querySelector('[data-hold-live]');
  let holding = false;
  let start = 0;
  let raf = 0;
  let progress = 0;

  const say = (text) => {
    if (live) live.textContent = text;
  };

  const paint = (value) => {
    progress = value;
    fill.style.transform = `scaleX(${value})`;
  };

  const cancel = () => {
    if (!holding && progress === 0) return;
    holding = false;
    cancelAnimationFrame(raf);
    raf = 0;
    say('Confirmação cancelada.');
    if (reducedMotion()) {
      paint(0);
      return;
    }
    const from = progress;
    const began = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - began) / 220);
      const eased = 1 - (1 - t) ** 3;
      paint(from * (1 - eased));
      if (t < 1) raf = requestAnimationFrame(step);
      else raf = 0;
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
      life.timeout(() => paint(0), 400);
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

  const onDown = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    button.setPointerCapture?.(event.pointerId);
    begin();
  };
  const onUp = () => {
    if (holding) cancel();
  };
  const onKeyDown = (event) => {
    if (event.repeat) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      begin();
    }
  };
  const onKeyUp = (event) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (holding) cancel();
    }
  };

  button.addEventListener('pointerdown', onDown);
  button.addEventListener('pointerup', onUp);
  button.addEventListener('pointerleave', onUp);
  button.addEventListener('pointercancel', onUp);
  button.addEventListener('keydown', onKeyDown);
  button.addEventListener('keyup', onKeyUp);
  paint(0);

  return {
    destroy() {
      cancelAnimationFrame(raf);
      button.removeEventListener('pointerdown', onDown);
      button.removeEventListener('pointerup', onUp);
      button.removeEventListener('pointerleave', onUp);
      button.removeEventListener('pointercancel', onUp);
      button.removeEventListener('keydown', onKeyDown);
      button.removeEventListener('keyup', onKeyUp);
      life.destroy();
    },
  };
}

export function mountMagnetic(button) {
  const life = track();
  const label = button.querySelector('.tu-magnetic__label') || button;
  let springX = null;
  let springY = null;
  let x = 0;
  let y = 0;
  let vx = 0;
  let vy = 0;

  const paint = () => {
    button.style.transform = `translate(${x}px, ${y}px)`;
    label.style.transform = `translate(${x * 0.5}px, ${y * 0.5}px)`;
  };

  const settle = () => {
    springX?.stop();
    springY?.stop();
    springX = life.addSpring(
      springNamed('expressive', {
        from: x,
        to: 0,
        velocity: vx,
        onUpdate: (value, velocity) => {
          x = value;
          vx = velocity;
          paint();
        },
      })
    );
    springY = life.addSpring(
      springNamed('expressive', {
        from: y,
        to: 0,
        velocity: vy,
        onUpdate: (value, velocity) => {
          y = value;
          vy = velocity;
          paint();
        },
      })
    );
  };

  const onMove = (event) => {
    if (!finePointer() || event.pointerType !== 'mouse' || reducedMotion()) return;
    const box = button.getBoundingClientRect();
    const dx = event.clientX - (box.left + box.width / 2);
    const dy = event.clientY - (box.top + box.height / 2);
    const nx = Math.max(-12, Math.min(12, dx * 0.2));
    const ny = Math.max(-12, Math.min(12, dy * 0.2));
    springX?.stop();
    springY?.stop();
    x = nx;
    y = ny;
    paint();
  };
  const onLeave = () => {
    if (reducedMotion()) {
      x = 0;
      y = 0;
      paint();
      return;
    }
    settle();
  };

  button.addEventListener('pointermove', onMove);
  button.addEventListener('pointerleave', onLeave);

  return {
    destroy() {
      button.removeEventListener('pointermove', onMove);
      button.removeEventListener('pointerleave', onLeave);
      life.destroy();
    },
  };
}

export function mountTabs(list) {
  const life = track();
  const tabs = [...list.querySelectorAll('[role="tab"]')];
  const indicator = list.querySelector('.tu-tabs__pill');
  const panels = tabs.map((tab) => document.getElementById(tab.getAttribute('aria-controls')));
  let index = Math.max(0, tabs.findIndex((tab) => tab.getAttribute('aria-selected') === 'true'));
  let x = 0;
  let w = 1;
  let vx = 0;
  let vw = 0;
  let springX = null;
  let springW = null;
  const base = 100;

  const measure = (tab) => {
    const listBox = list.getBoundingClientRect();
    const box = tab.getBoundingClientRect();
    return { x: box.left - listBox.left, w: box.width };
  };

  const paint = () => {
    indicator.style.transform = `translateX(${x}px) scaleX(${w / base})`;
  };

  const select = (next, focus = true) => {
    index = (next + tabs.length) % tabs.length;
    tabs.forEach((tab, i) => {
      const selected = i === index;
      tab.setAttribute('aria-selected', selected ? 'true' : 'false');
      tab.tabIndex = selected ? 0 : -1;
      panels[i]?.toggleAttribute('hidden', !selected);
    });
    if (focus) tabs[index].focus();
    const target = measure(tabs[index]);
    springX?.stop();
    springW?.stop();
    if (reducedMotion()) {
      x = target.x;
      w = target.w;
      paint();
      return;
    }
    springX = life.addSpring(
      springNamed('default', {
        from: x,
        to: target.x,
        velocity: vx,
        onUpdate: (value, velocity) => {
          x = value;
          vx = velocity;
          paint();
        },
      })
    );
    springW = life.addSpring(
      springNamed('default', {
        from: w,
        to: target.w,
        velocity: vw,
        onUpdate: (value, velocity) => {
          w = value;
          vw = velocity;
          paint();
        },
      })
    );
  };

  const onClick = (event) => {
    const tab = event.target.closest('[role="tab"]');
    if (!tab) return;
    select(tabs.indexOf(tab), false);
  };
  const onKey = (event) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      select(index + 1);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      select(index - 1);
    } else if (event.key === 'Home') {
      event.preventDefault();
      select(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      select(tabs.length - 1);
    }
  };

  list.addEventListener('click', onClick);
  list.addEventListener('keydown', onKey);
  const first = measure(tabs[index]);
  x = first.x;
  w = first.w;
  paint();
  select(index, false);

  return {
    destroy() {
      list.removeEventListener('click', onClick);
      list.removeEventListener('keydown', onKey);
      life.destroy();
    },
  };
}

export function mountSkeleton(root) {
  const life = track();
  const button = root.querySelector('[data-skeleton-run]');
  const skeleton = root.querySelector('.tu-skeleton');
  const content = root.querySelector('.tu-skeleton__content');

  const run = () => {
    button.disabled = true;
    skeleton.hidden = false;
    content.hidden = true;
    content.classList.remove('is-revealed');
    life.timeout(() => {
      content.hidden = false;
      if (reducedMotion()) {
        skeleton.remove();
        content.classList.add('is-revealed');
      } else {
        content.classList.add('is-revealed');
        life.timeout(() => skeleton.remove(), effects.default.duration);
      }
      button.disabled = false;
      button.textContent = 'Conteúdo revelado';
    }, 900);
  };

  button.addEventListener('click', run);
  return {
    destroy() {
      button.removeEventListener('click', run);
      life.destroy();
    },
  };
}

export function mountMorph(button) {
  const life = track();
  const label = button.querySelector('.tu-morph__label');
  const pct = button.querySelector('.tu-morph__pct');
  const check = button.querySelector('.tu-morph__check');
  let state = 'idle';
  let raf = 0;

  const setState = (next) => {
    state = next;
    button.dataset.state = next;
    button.setAttribute('aria-busy', next === 'loading' ? 'true' : 'false');
    button.disabled = next === 'loading';
  };

  const run = () => {
    if (state !== 'idle') return;
    setState('loading');
    label.textContent = 'Enviando';
    const began = performance.now();
    const step = (now) => {
      const value = Math.min(100, Math.round(((now - began) / 1400) * 100));
      pct.textContent = `${value}%`;
      if (value < 100) {
        raf = requestAnimationFrame(step);
        return;
      }
      raf = 0;
      const ok = button.dataset.fail !== 'true';
      setState(ok ? 'success' : 'error');
      label.textContent = ok ? 'Enviado' : 'Falhou';
      pct.textContent = '';
      if (ok && check) {
        check.style.strokeDashoffset = reducedMotion() ? '0' : '24';
        requestAnimationFrame(() => {
          check.style.strokeDashoffset = '0';
        });
      }
      life.timeout(() => {
        setState('idle');
        label.textContent = 'Enviar pedido';
        button.disabled = false;
      }, 1200);
    };
    raf = requestAnimationFrame(step);
  };

  button.addEventListener('click', run);
  setState('idle');

  return {
    destroy() {
      cancelAnimationFrame(raf);
      button.removeEventListener('click', run);
      life.destroy();
    },
  };
}

export function mountPopover(wrap) {
  const life = track();
  const trigger = wrap.querySelector('[data-popover-trigger]');
  const menu = wrap.querySelector('[role="menu"]');
  const items = [...menu.querySelectorAll('[role="menuitem"]')];
  let open = false;

  const originFrom = () => {
    const t = trigger.getBoundingClientRect();
    const m = menu.getBoundingClientRect();
    const below = m.top >= t.bottom - 1;
    const right = m.right >= t.right - 2;
    menu.style.transformOrigin = `${below ? 'top' : 'bottom'} left`;
  };

  const close = (restore = true) => {
    if (!open) return;
    open = false;
    trigger.setAttribute('aria-expanded', 'false');
    menu.classList.remove('is-open');
    menu.classList.add('is-closing');
    const ms = reducedMotion() ? effects.fast.duration : exitDuration(effects.default.duration);
    life.timeout(() => {
      menu.hidden = true;
      menu.classList.remove('is-closing');
    }, ms);
    if (restore) trigger.focus();
  };

  const show = () => {
    open = true;
    menu.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    menu.classList.remove('is-closing');
    originFrom();
    requestAnimationFrame(() => {
      originFrom();
      menu.classList.add('is-open');
    });
    items[0]?.focus();
  };

  const onTrigger = () => (open ? close() : show());
  const onDoc = (event) => {
    if (open && !wrap.contains(event.target)) close(false);
  };
  const onKey = (event) => {
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      close();
    }
  };
  const onMenuKey = (event) => {
    const i = items.indexOf(document.activeElement);
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      items[(i + 1) % items.length]?.focus();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      items[(i - 1 + items.length) % items.length]?.focus();
    }
  };

  trigger.addEventListener('click', onTrigger);
  document.addEventListener('pointerdown', onDoc);
  document.addEventListener('keydown', onKey);
  menu.addEventListener('keydown', onMenuKey);
  menu.hidden = true;

  return {
    destroy() {
      trigger.removeEventListener('click', onTrigger);
      document.removeEventListener('pointerdown', onDoc);
      document.removeEventListener('keydown', onKey);
      menu.removeEventListener('keydown', onMenuKey);
      life.destroy();
    },
  };
}

export function mountSearch(root) {
  const life = track();
  const openBtn = root.querySelector('[data-search-open]');
  const input = root.querySelector('input');
  const clear = root.querySelector('[data-search-clear]');

  const sync = () => {
    clear.hidden = input.value.length === 0;
  };
  const expand = () => {
    root.classList.add('is-open');
    openBtn.setAttribute('aria-expanded', 'true');
    input.tabIndex = 0;
    input.focus();
  };
  const collapse = () => {
    if (input.value) return;
    root.classList.remove('is-open');
    openBtn.setAttribute('aria-expanded', 'false');
    input.tabIndex = -1;
  };
  const onOpen = () => expand();
  const onBlur = () => {
    life.timeout(() => {
      if (!root.contains(document.activeElement)) collapse();
    }, 0);
  };
  const onClear = () => {
    input.value = '';
    sync();
    input.focus();
  };

  input.tabIndex = -1;
  openBtn.addEventListener('click', onOpen);
  input.addEventListener('input', sync);
  input.addEventListener('blur', onBlur);
  clear.addEventListener('click', onClear);
  clear.addEventListener('blur', onBlur);
  sync();

  return {
    destroy() {
      openBtn.removeEventListener('click', onOpen);
      input.removeEventListener('input', sync);
      input.removeEventListener('blur', onBlur);
      clear.removeEventListener('click', onClear);
      clear.removeEventListener('blur', onBlur);
      life.destroy();
    },
    expand,
  };
}

export function mountSlider(root) {
  const life = track();
  const input = root.querySelector('input[type="range"]');
  const tip = root.querySelector('.tu-slider__tip');
  const samples = [];
  let tilt = 0;
  let spring = null;

  const place = () => {
    const min = Number(input.min);
    const max = Number(input.max);
    const ratio = (Number(input.value) - min) / (max - min);
    const width = input.getBoundingClientRect().width;
    tip.style.transform = `translateX(${ratio * width}px) rotate(${tilt}deg)`;
    tip.textContent = input.value;
  };

  const settle = () => {
    spring?.stop();
    spring = life.addSpring(
      springNamed('expressive', {
        from: tilt,
        to: 0,
        onUpdate: (value) => {
          tilt = reducedMotion() ? 0 : value;
          place();
        },
      })
    );
  };

  const onInput = () => {
    const now = performance.now();
    samples.push({ v: Number(input.value), t: now });
    if (samples.length > 6) samples.shift();
    const velocity = velocityFrom(samples.map((s) => ({ v: s.v, t: s.t })));
    tilt = reducedMotion() ? 0 : Math.max(-22, Math.min(22, -velocity * 0.04));
    place();
  };
  const onEnd = () => settle();

  input.addEventListener('input', onInput);
  input.addEventListener('pointerup', onEnd);
  input.addEventListener('change', onEnd);
  place();

  return {
    destroy() {
      input.removeEventListener('input', onInput);
      input.removeEventListener('pointerup', onEnd);
      input.removeEventListener('change', onEnd);
      life.destroy();
    },
  };
}

export function mountHeart(button) {
  const life = track();
  const wave = button.querySelector('.tu-heart__wave');
  const outline = button.querySelector('.tu-heart__outline');
  let on = button.getAttribute('aria-pressed') === 'true';
  let raf = 0;

  const setFill = (filled) => {
    on = filled;
    button.setAttribute('aria-pressed', filled ? 'true' : 'false');
    button.classList.toggle('is-on', filled);
  };

  const animate = (filled) => {
    cancelAnimationFrame(raf);
    if (reducedMotion() || !filled) {
      wave.style.transform = filled ? 'translate(0px, -28px)' : 'translate(0px, 72px)';
      setFill(filled);
      return;
    }
    const began = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - began) / 520);
      const y = 72 + (-28 - 72) * (1 - (1 - t) ** 3);
      const amp = (1 - t) * 10;
      const x = Math.sin(t * Math.PI * 6) * amp;
      wave.style.transform = `translate(${x}px, ${y}px)`;
      if (t < 1) raf = requestAnimationFrame(step);
      else {
        raf = 0;
        wave.style.transform = 'translate(0px, -28px)';
      }
    };
    raf = requestAnimationFrame(step);
    outline.animate(
      [
        { transform: 'scale(1)' },
        { transform: 'scale(0.88)' },
        { transform: 'scale(1.08)' },
        { transform: 'scale(1)' },
      ],
      { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    );
    setFill(true);
  };

  const onClick = () => {
    if (on) {
      cancelAnimationFrame(raf);
      wave.style.transform = 'translate(0px, 72px)';
      setFill(false);
      return;
    }
    animate(true);
  };

  button.addEventListener('click', onClick);
  wave.style.transform = on ? 'translate(0px, -28px)' : 'translate(0px, 72px)';

  return {
    destroy() {
      cancelAnimationFrame(raf);
      button.removeEventListener('click', onClick);
      life.destroy();
    },
  };
}

export { icon };
