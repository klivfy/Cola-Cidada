// Tokens de física: molas espaciais (podem ter overshoot) e curvas de efeito (criticamente amortecidas).
// Constantes canônicas — não duplicar stiffness/damping nos componentes.

import { prefersReducedMotion } from '../motion.js';

export const spatial = {
  fast: { stiffness: 500, damping: 38, mass: 1 },
  default: { stiffness: 380, damping: 32, mass: 1 },
  slow: { stiffness: 220, damping: 26, mass: 1 },
  expressive: { stiffness: 320, damping: 24, mass: 1 },
};

export const effects = {
  fast: { duration: 120, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
  default: { duration: 200, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
  slow: { duration: 300, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
};

export const exitEasing = 'cubic-bezier(0.4, 0, 1, 1)';

export function exitDuration(enterMs) {
  return Math.round(enterMs * 0.75);
}

export function dampingRatio({ stiffness, damping, mass = 1 }) {
  return damping / (2 * Math.sqrt(stiffness * mass));
}

export function reducedMotion() {
  return prefersReducedMotion();
}

export function finePointer() {
  return matchMedia('(hover: hover) and (pointer: fine)').matches;
}

// Integra a mola a cada quadro. Retarget parte do valor e da velocidade atuais.
export function physicalSpring({
  from,
  to,
  velocity = 0,
  stiffness,
  damping,
  mass = 1,
  onUpdate,
  onComplete,
}) {
  if (reducedMotion()) {
    onUpdate(to, 0);
    onComplete?.();
    return {
      stop() {
        return { value: to, velocity: 0 };
      },
      get running() {
        return false;
      },
    };
  }

  let x = from;
  let v = velocity;
  let last = performance.now();
  let raf = 0;
  let done = false;
  const span = Math.max(1, Math.abs(to - from));
  const restDelta = Math.max(0.001, span * 0.001);
  const restVel = Math.max(0.02, span * 0.02);

  const step = (now) => {
    let dt = Math.min((now - last) / 1000, 1 / 30);
    last = now;
    while (dt > 0) {
      const h = Math.min(dt, 1 / 240);
      const a = (-stiffness * (x - to) - damping * v) / mass;
      v += a * h;
      x += v * h;
      dt -= h;
    }
    if (Math.abs(x - to) <= restDelta && Math.abs(v) <= restVel) {
      x = to;
      v = 0;
      done = true;
      onUpdate(x, v);
      onComplete?.();
      return;
    }
    onUpdate(x, v);
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);

  return {
    stop() {
      if (!done) cancelAnimationFrame(raf);
      done = true;
      return { value: x, velocity: v };
    },
    get running() {
      return !done;
    },
  };
}

export function springNamed(name, options) {
  const token = spatial[name];
  if (!token) throw new Error(`Token espacial desconhecido: ${name}`);
  return physicalSpring({ ...token, ...options });
}

export function track(controller) {
  const bag = {
    springs: new Set(),
    timers: new Set(),
    rafs: new Set(),
    nodes: new Set(),
    addSpring(spring) {
      bag.springs.add(spring);
      return spring;
    },
    timeout(fn, ms) {
      const id = setTimeout(() => {
        bag.timers.delete(id);
        fn();
      }, ms);
      bag.timers.add(id);
      return id;
    },
    raf(fn) {
      const id = requestAnimationFrame((t) => {
        bag.rafs.delete(id);
        fn(t);
      });
      bag.rafs.add(id);
      return id;
    },
    temp(node) {
      bag.nodes.add(node);
      return node;
    },
    destroy() {
      for (const spring of bag.springs) spring.stop();
      bag.springs.clear();
      for (const id of bag.timers) clearTimeout(id);
      bag.timers.clear();
      for (const id of bag.rafs) cancelAnimationFrame(id);
      bag.rafs.clear();
      for (const node of bag.nodes) node.remove();
      bag.nodes.clear();
      controller?.abort();
    },
  };
  return bag;
}
