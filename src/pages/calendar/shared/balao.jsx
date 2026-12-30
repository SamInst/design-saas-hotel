import { useState, useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import styles from '../BookingCalendar.module.css';
import { tr } from '../../../i18n';
import { CalendarButton } from '../../../components/ui/CalendarButton';

export function Balao({ anchor, onClose, children }) {
  const [pos, setPos] = useState(null);
  const balaoRef = useRef(null);

  useEffect(() => {
    const place = () => {
      const r = anchor.getBoundingClientRect();
      const right = Math.max(8, window.innerWidth - r.right);
      setPos(r.top < 220
        ? { right, top: r.bottom + 8, abaixo: true }
        : { right, bottom: window.innerHeight - r.top + 8, abaixo: false });
    };
    const fora = (e) => {
      if (anchor.contains(e.target) || balaoRef.current?.contains(e.target)) return;
      onClose();
    };
    const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    document.addEventListener('mousedown', fora);
    document.addEventListener('keydown', esc, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
      document.removeEventListener('mousedown', fora);
      document.removeEventListener('keydown', esc, true);
    };
  }, [anchor, onClose]);

  if (!pos) return null;
  return createPortal(
    <div ref={balaoRef} role="dialog" className={[styles.balao, pos.abaixo ? styles.balaoAbaixo : ''].join(' ')}
      style={{ right: pos.right, top: pos.top, bottom: pos.bottom }}>
      {children}
    </div>,
    document.body,
  );
}

// Balão informativo preso a uma célula (sem fechar ao clicar fora): centralizado acima dela,
// ou abaixo quando não há espaço em cima. Acompanha a rolagem da grade.
// Seleção múltipla: escurece a tela toda menos o calendário e bloqueia cliques fora dele.
export function VeuSelecao({ alvos, rolagem }) {
  const [r, setR] = useState(null);
  useEffect(() => {
    const els = alvos.filter(Boolean);
    if (!els.length) return undefined;
    const medir = () => {
      const rs = els.map((e) => e.getBoundingClientRect()).filter((x) => x.width && x.height);
      if (!rs.length) return;
      setR({ l: Math.min(...rs.map((x) => x.left)), t: Math.min(...rs.map((x) => x.top)), rr: Math.max(...rs.map((x) => x.right)), b: Math.max(...rs.map((x) => x.bottom)) });
    };
    medir();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(medir) : null;
    els.forEach((e) => ro?.observe(e));
    window.addEventListener('resize', medir);
    window.addEventListener('scroll', medir, true);
    return () => { ro?.disconnect(); window.removeEventListener('resize', medir); window.removeEventListener('scroll', medir, true); };
  }, [alvos[0], alvos[1]]);
  if (!r) return null;
  const t = Math.floor(r.t), b = Math.ceil(r.b), l = Math.floor(r.l), d = Math.ceil(r.rr);
  const faixas = [
    { bottom: 'auto', height: Math.max(0, t) },
    { top: b },
    { top: t, bottom: 'auto', height: b - t, right: 'auto', width: Math.max(0, l) },
    { top: t, bottom: 'auto', height: b - t, left: d },
  ];
  const rolar = (e) => rolagem?.current?.scrollBy(e.shiftKey && !e.deltaX ? { left: e.deltaY } : { left: e.deltaX, top: e.deltaY });
  return createPortal(
    faixas.map((estilo, i) => (
      <div key={i} className={styles.veuSelecao} style={estilo} aria-hidden="true" onWheel={rolar}
        onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }} onClick={(e) => e.stopPropagation()} />
    )),
    document.body,
  );
}

export function BalaoCelula({ anchor, children, interativo = false }) {
  const [pos, setPos] = useState(null);
  useEffect(() => {
    if (!anchor) return undefined;
    const place = () => {
      const r = anchor.getBoundingClientRect();
      const cx = Math.min(Math.max(r.left + r.width / 2, 130), window.innerWidth - 130);
      setPos(r.top < 120 ? { left: cx, top: r.bottom + 8, abaixo: true } : { left: cx, bottom: window.innerHeight - r.top + 8, abaixo: false });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
  }, [anchor]);
  if (!anchor || !pos) return null;
  return createPortal(
    <div role={interativo ? 'dialog' : 'status'} className={[styles.balao, styles.balaoCelula, interativo ? styles.balaoCelulaAcao : '', pos.abaixo ? styles.balaoAbaixo : ''].join(' ')}
      style={{ left: pos.left, top: pos.top, bottom: pos.bottom }}>
      {children}
    </div>,
    document.body,
  );
}

// Botões do pé do balão: "Cancelar" fecha, o outro confirma.
export function BalaoAcoes({ onCancelar, confirmar, perigo = false, disabled = false, onConfirmar, cancelarTxt }) {
  return (
    <div className={styles.balaoAcoes}>
      <CalendarButton variant="outline" type="button" className={styles.balaoBtn} onClick={onCancelar}>{cancelarTxt ?? tr('Cancelar')}</CalendarButton>
      <CalendarButton variant={perigo ? 'destructive' : 'primary'} type="button" className={[styles.balaoBtn, perigo ? styles.balaoBtnPerigo : styles.balaoBtnOk].join(' ')}
        disabled={disabled} onClick={onConfirmar}>
        {confirmar}
      </CalendarButton>
    </div>
  );
}

// Botão de decisão com confirmação num balão logo acima dele — sem modal.
export function BalaoConfirma({ label, mensagem, confirmar, perigo = false, className, onConfirm }) {
  const [anchor, setAnchor] = useState(null);
  const fechar = useCallback(() => setAnchor(null), []);
  return (
    <>
      <button type="button" className={className} aria-expanded={!!anchor}
        onClick={(e) => { const el = e.currentTarget; setAnchor((a) => (a ? null : el)); }}>
        {label}
      </button>
      {anchor && (
        <Balao anchor={anchor} onClose={fechar}>
          <p className={styles.balaoMsg}>{mensagem}</p>
          <BalaoAcoes onCancelar={fechar} confirmar={confirmar} perigo={perigo}
            onConfirmar={() => { fechar(); onConfirm(); }} />
        </Balao>
      )}
    </>
  );
}
