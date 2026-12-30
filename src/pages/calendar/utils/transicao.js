import { flushSync } from 'react-dom';

const nomear = (ligar) => {
  document.querySelectorAll('[data-room]').forEach((el) => { el.style.viewTransitionName = ligar ? `q-${el.dataset.room}` : ''; });
  document.querySelectorAll('[data-categoria]').forEach((el) => { el.style.viewTransitionName = ligar ? `c-${el.dataset.categoria}` : ''; });
};

export const transicao = (mudar) => {
  if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { mudar(); return; }
  nomear(true);
  document.startViewTransition(() => { flushSync(mudar); nomear(true); }).finished.finally(() => nomear(false));
};
