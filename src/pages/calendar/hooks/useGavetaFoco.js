import { useEffect, useRef } from 'react';
import modalStyles from '../../../components/ui/Modal.module.css';
import styles from '../BookingCalendar.module.css';

const FOCAVEIS = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

export function useGavetaFoco({ slots, onEscapeLivre }) {
  const origens = useRef(new WeakMap());
  const livre = useRef(onEscapeLivre);
  livre.current = onEscapeLivre;
  const [camada, centro, direita, lista] = slots;

  useEffect(() => {
    const els = [camada, centro, direita, lista].filter(Boolean);
    const topo = () => els.map((s) => s.lastElementChild).find(Boolean) ?? null;
    let atual = null;
    let quadro = 0;
    const rever = () => {
      const novo = topo();
      if (novo === atual) return;
      const antes = atual;
      atual = novo;
      cancelAnimationFrame(quadro);
      const anterior = antes ? origens.current.get(antes) : null;
      if (novo && !origens.current.has(novo)) {
        if (antes && !antes.isConnected) origens.current.set(novo, anterior);
        else {
          const el = document.activeElement;
          const linha = el?.closest('[data-room]');
          origens.current.set(novo, el && el !== document.body
            ? { el, seletor: linha ? `[data-room="${linha.dataset.room}"] [data-quarto]` : '[data-nova-btn]' }
            : null);
        }
      } else if (anterior?.el.isConnected && (!novo || novo.contains(anterior.el))) {
        anterior.el.focus();
      } else if (!novo && anterior?.seletor) {
        document.querySelector(anterior.seletor)?.focus();
      }
      if (!novo) return;
      quadro = requestAnimationFrame(() => {
        novo.setAttribute('role', 'dialog');
        novo.setAttribute('aria-modal', 'true');
        const titulo = novo.querySelector(`.${styles.janelaTit}, .${styles.rcTitle}, .${styles.bkResumoTopo} > b, .${modalStyles.gavetaTit}, h2`);
        if (titulo) {
          titulo.id ||= `gaveta-titulo-${Math.random().toString(36).slice(2, 8)}`;
          novo.setAttribute('aria-labelledby', titulo.id);
        }
        if (!novo.contains(document.activeElement)) {
          novo.tabIndex = -1;
          novo.focus();
        }
      });
    };
    const obs = new MutationObserver(rever);
    els.forEach((el) => obs.observe(el, { childList: true }));
    rever();

    const teclas = (e) => {
      const gaveta = topo();
      if (e.key === 'Tab' && gaveta && gaveta.contains(e.target)) {
        const itens = [...gaveta.querySelectorAll(FOCAVEIS)].filter((x) => x.getClientRects().length);
        if (!itens.length) return;
        const i = itens.indexOf(e.target);
        if (e.shiftKey && i <= 0) { e.preventDefault(); itens[itens.length - 1].focus(); }
        else if (!e.shiftKey && i === itens.length - 1) { e.preventDefault(); itens[0].focus(); }
        return;
      }
      if (e.key === 'Tab' && gaveta && e.target === document.body) {
        const primeiro = [...gaveta.querySelectorAll(FOCAVEIS)].find((x) => x.getClientRects().length);
        if (primeiro) { e.preventDefault(); primeiro.focus(); }
        return;
      }
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector(`.${modalStyles.backdrop}`)) return;
      if (gaveta) {
        const menu = gaveta.querySelector('[data-menu][aria-expanded="true"]');
        if (menu) { menu.click(); menu.focus(); return; }
        const botao = gaveta.querySelector(`[data-fechar], .${styles.rcCloseBtn}, .${styles.janelaVoltar}, .${styles.dlVoltar}`)
          ?? gaveta.querySelector(`.${modalStyles.gavetaFechar}`)
          ?? gaveta.parentElement.querySelector(`.${styles.rcCloseBtn}, .${styles.janelaVoltar}`);
        botao?.click();
        return;
      }
      livre.current?.();
    };
    document.addEventListener('keydown', teclas);
    return () => { obs.disconnect(); cancelAnimationFrame(quadro); document.removeEventListener('keydown', teclas); };
  }, [camada, centro, direita, lista]);
}
