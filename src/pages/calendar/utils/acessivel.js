const ITENS = 'button:not(:disabled), a[href], input:not(:disabled), [role="button"][tabindex="0"]';

export const ativarPorTecla = (e) => {
  if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return;
  e.preventDefault();
  e.currentTarget.click();
};

export const comoBotao = { role: 'button', tabIndex: 0, onKeyDown: ativarPorTecla };

export const focarPrimeiro = (caixa) => caixa?.querySelector(ITENS)?.focus({ preventScroll: true });

export const navegarLista = (e, voltar) => {
  if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); voltar(); return; }
  if (!['ArrowDown', 'ArrowUp', 'Tab'].includes(e.key)) return;
  const itens = [...e.currentTarget.querySelectorAll(ITENS)];
  const i = itens.indexOf(e.target);
  const passo = e.key === 'ArrowUp' || (e.key === 'Tab' && e.shiftKey) ? -1 : 1;
  e.preventDefault();
  if (e.key === 'Tab' && (i + passo < 0 || i + passo >= itens.length)) { voltar(); return; }
  itens[(i + passo + itens.length) % itens.length]?.focus();
};
