import {
  mountHeart,
  mountHold,
  mountMagnetic,
  mountMorph,
  mountPopover,
  mountSearch,
  mountSkeleton,
  mountSlider,
  mountTabs,
  mountToggle,
} from './core.js';
import {
  mountAi,
  mountAnchor,
  mountDrop,
  mountOptimistic,
  mountShared,
  mountSheet,
  mountTicker,
  mountToasts,
  mountValidate,
  mountViews,
} from './advanced.js';

const mounted = [];

function themeFromSystem() {
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const button = document.querySelector('[data-lab-theme]');
  if (button) button.textContent = theme === 'dark' ? 'Tema claro' : 'Tema escuro';
}

applyTheme(themeFromSystem());

document.querySelector('[data-lab-theme]')?.addEventListener('click', () => {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  applyTheme(next);
});

const motionNote = document.querySelector('[data-lab-motion]');
const syncMotion = () => {
  if (!motionNote) return;
  motionNote.textContent = matchMedia('(prefers-reduced-motion: reduce)').matches
    ? 'Movimento reduzido: deformações, inclinação e ondas ficam desligadas; o estado continua visível.'
    : 'Movimento completo. Ative redução de movimento no sistema para ver o retorno só por cor e texto.';
};
syncMotion();
matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', syncMotion);

document.querySelectorAll('[data-tu="toggle"]').forEach((el) => mounted.push(mountToggle(el)));
document.querySelectorAll('[data-tu="hold"]').forEach((el) => mounted.push(mountHold(el)));
document.querySelectorAll('[data-tu="magnetic"]').forEach((el) => mounted.push(mountMagnetic(el)));
document.querySelectorAll('[data-tu="tabs"]').forEach((el) => mounted.push(mountTabs(el)));
document.querySelectorAll('[data-tu="skeleton"]').forEach((el) => mounted.push(mountSkeleton(el)));
document.querySelectorAll('[data-tu="morph"]').forEach((el) => mounted.push(mountMorph(el)));
document.querySelectorAll('[data-tu="popover"]').forEach((el) => mounted.push(mountPopover(el)));
document.querySelectorAll('[data-tu="search"]').forEach((el) => mounted.push(mountSearch(el)));
document.querySelectorAll('[data-tu="slider"]').forEach((el) => mounted.push(mountSlider(el)));
document.querySelectorAll('[data-tu="heart"]').forEach((el) => mounted.push(mountHeart(el)));
document.querySelectorAll('[data-tu="optimistic"]').forEach((el) => mounted.push(mountOptimistic(el)));
document.querySelectorAll('[data-tu="validate"]').forEach((el) => mounted.push(mountValidate(el)));
document.querySelectorAll('[data-tu="ticker"]').forEach((el) => mounted.push(mountTicker(el)));
document.querySelectorAll('[data-tu="shared"]').forEach((el) => mounted.push(mountShared(el)));
document.querySelectorAll('[data-tu="sheet"]').forEach((el) => mounted.push(mountSheet(el)));
document.querySelectorAll('[data-tu="toasts"]').forEach((el) => mounted.push(mountToasts(el)));
document.querySelectorAll('[data-tu="drop"]').forEach((el) => mounted.push(mountDrop(el)));
document.querySelectorAll('[data-tu="anchor"]').forEach((el) => mounted.push(mountAnchor(el)));
document.querySelectorAll('[data-tu="views"]').forEach((el) => mounted.push(mountViews(el)));
document.querySelectorAll('[data-tu="ai"]').forEach((el) => mounted.push(mountAi(el)));

window.addEventListener('pagehide', () => {
  mounted.forEach((item) => item.destroy());
});
