import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useEscFecha } from './useEscFecha';
import { ChevronUp, ChevronDown, Clock } from 'lucide-react';
import styles from './TimePicker.module.css';
import { tr } from '../../i18n';

const HOURS   = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 60 }, (_, i) => i);
const ITEM_H  = 34;
const VISIVEIS = 3; // itens visíveis na roda (ímpar: o do meio é o selecionado)
const DROP_H  = ITEM_H * VISIVEIS + 124; // altura aproximada do popup, com os botões de passo

/** Coluna em roda, no estilo do seletor de horas do iPhone. */
function Roda({ itens, valor, onPick, bloqueado = null }) {
  const ref = useRef(null);
  const [top, setTop] = useState(valor * ITEM_H);
  const timer = useRef(null);

  useEffect(() => {
    if (ref.current) ref.current.scrollTop = valor * ITEM_H;
    // só na abertura; depois quem manda é a rolagem
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Valor mudado por fora (botões de passo): a roda gira até ele.
  useEffect(() => {
    const el = ref.current;
    if (el && Math.round(el.scrollTop / ITEM_H) !== valor) el.scrollTo({ top: valor * ITEM_H, behavior: 'smooth' });
  }, [valor]);

  const onScroll = () => {
    const st = ref.current.scrollTop;
    setTop(st);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const idx = Math.min(itens.length - 1, Math.max(0, Math.round(st / ITEM_H)));
      if (idx !== valor) onPick(idx);
    }, 120);
  };

  const irPara = (i) => ref.current?.scrollTo({ top: i * ITEM_H, behavior: 'smooth' });

  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    let ultimo = 0;
    const roda = (e) => {
      e.preventDefault();
      const agora = Date.now();
      if (agora - ultimo < 90 || !e.deltaY) return;
      ultimo = agora;
      const atual = Math.round(el.scrollTop / ITEM_H);
      const alvo = Math.min(itens.length - 1, Math.max(0, atual + (e.deltaY > 0 ? 1 : -1)));
      el.scrollTo({ top: alvo * ITEM_H, behavior: 'smooth' });
    };
    el.addEventListener('wheel', roda, { passive: false });
    return () => el.removeEventListener('wheel', roda);
  }, [itens.length]);

  return (
    <div className={styles.roda}>
      <div ref={ref} className={styles.rodaScroll} onScroll={onScroll}>
        <div style={{ height: ITEM_H * ((VISIVEIS - 1) / 2) }} />
        {itens.map((n, i) => {
          const dist = (i * ITEM_H - top) / ITEM_H;
          const abs  = Math.min(Math.abs(dist), 3);
          return (
            <button key={n} type="button" onClick={() => irPara(i)}
              className={[styles.rodaItem, Math.round(dist) === 0 ? styles.rodaItemSel : ''].join(' ')}
              style={{
                transform: `rotateX(${Math.max(-60, Math.min(60, -dist * 22))}deg)`,
                opacity: (1 - abs * 0.28) * (bloqueado?.(n) ? 0.3 : 1),
              }}>
              {String(n).padStart(2, '0')}
            </button>
          );
        })}
        <div style={{ height: ITEM_H * ((VISIVEIS - 1) / 2) }} />
      </div>
    </div>
  );
}

const paraMin = (v) => { if (!v) return null; const [a, b] = String(v).split(':'); return (parseInt(a, 10) || 0) * 60 + (parseInt(b, 10) || 0); };

export function TimePicker({ value, onChange, disabled = false, min = null, max = null, label = tr('Hora') }) {
  const lo = paraMin(min) ?? 0;
  const hi = paraMin(max) ?? 1439;
  const [open, setOpen] = useState(false);
  const [pos,  setPos]  = useState({ top: 0, left: 0 });
  const [text, setText] = useState(value || '');
  const inputRef = useRef(null);
  const dropRef  = useRef(null);

  const parse = (v) => {
    const parts = (v || '00:00').split(':');
    const h = Math.min(23, Math.max(0, parseInt(parts[0], 10) || 0));
    const m = Math.min(59, Math.max(0, parseInt(parts[1], 10) || 0));
    return { h, m };
  };
  const { h, m } = parse(value);
  useEscFecha(open, () => setOpen(false));
  const atual = useRef(value);
  atual.current = value;

  useEffect(() => { setText(value || ''); }, [value]);

  const openDrop = () => {
    if (inputRef.current) {
      const r = inputRef.current.getBoundingClientRect();
      // sem espaço embaixo, abre para cima
      const cima = window.innerHeight - r.bottom < DROP_H + 8 && r.top > DROP_H + 8;
      setPos({ top: cima ? r.top - DROP_H - 4 : r.bottom + 4, left: r.left });
    }
    setOpen(true);
  };

  useEffect(() => {
    const handler = (e) => {
      if (
        inputRef.current && !inputRef.current.contains(e.target) &&
        dropRef.current  && !dropRef.current.contains(e.target)
      ) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const emit = (hh0, mm0) => {
    const t = Math.min(hi, Math.max(lo, hh0 * 60 + mm0));
    const hh = Math.floor(t / 60), mm = t % 60;
    const v = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    onChange(v);
    setText(v);
  };

  // Máscara HH:MM: só dígitos, os dois-pontos entram sozinhos depois da hora.
  const handleText = (e) => {
    const dig = e.target.value.replace(/\D/g, '').slice(0, 4);
    const v = dig.length > 2 ? `${dig.slice(0, 2)}:${dig.slice(2)}` : dig;
    setText(v);
    if (dig.length === 4) {
      const hh = Number(dig.slice(0, 2)); const mm = Number(dig.slice(2));
      if (hh <= 23 && mm <= 59) emit(hh, mm);
    }
  };
  // Ao sair do campo: completa o que dá (ex.: "9" → 09:00, "153" → 15:30) ou volta ao valor anterior.
  const handleBlur = () => {
    const dig = text.replace(/\D/g, '');
    if (!dig) { setText(value || ''); return; }
    const hh = Number(dig.length <= 2 ? dig : dig.slice(0, 2));
    const mm = Number((dig.slice(2) + '00').slice(0, 2));
    if (hh <= 23 && mm <= 59) emit(hh, mm); else setText(value || '');
  };

  return (
    <div className={styles.timeWrap}>
      <Clock className={styles.ico} aria-hidden="true" />
      <input
        ref={inputRef}
        aria-label={label}
        className={styles.timeInput}
        value={text}
        onChange={handleText}
        onBlur={handleBlur}
        onClick={disabled ? undefined : openDrop}
        disabled={disabled}
        inputMode="numeric"
        placeholder="HH:MM"
        maxLength={5}
      />
      {open && createPortal(
        <div ref={dropRef} className={styles.timeDrop} style={{ top: pos.top, left: pos.left }}>
          <div className={styles.passos}>
            <button type="button" className={styles.passo} onClick={() => emit((h + 23) % 24, m)} aria-label={tr('Menos uma hora')}><ChevronUp size={16} /></button>
            <span />
            <button type="button" className={styles.passo} onClick={() => emit(h, (m + 59) % 60)} aria-label={tr('Menos um minuto')}><ChevronUp size={16} /></button>
          </div>
          <div className={styles.rodas} style={{ height: ITEM_H * VISIVEIS }}>
            <div className={styles.faixa} style={{ height: ITEM_H, top: ITEM_H * ((VISIVEIS - 1) / 2) }} />
            <Roda itens={HOURS}   valor={h} bloqueado={(n) => n * 60 + 59 < lo || n * 60 > hi} onPick={(hh) => emit(hh, parse(atual.current).m)} />
            <span className={styles.timeSep}>:</span>
            <Roda itens={MINUTES} valor={m} bloqueado={(n) => h * 60 + n < lo || h * 60 + n > hi} onPick={(mm) => emit(parse(atual.current).h, mm)} />
          </div>
          <div className={styles.passos}>
            <button type="button" className={styles.passo} onClick={() => emit((h + 1) % 24, m)} aria-label={tr('Mais uma hora')}><ChevronDown size={16} /></button>
            <span />
            <button type="button" className={styles.passo} onClick={() => emit(h, (m + 1) % 60)} aria-label={tr('Mais um minuto')}><ChevronDown size={16} /></button>
          </div>
          <button type="button" className={styles.timeOk} onClick={() => setOpen(false)}>{tr('OK')}</button>
        </div>,
        document.body,
      )}
    </div>
  );
}
