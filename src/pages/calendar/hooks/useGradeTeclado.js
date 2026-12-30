import { useState, useEffect, useRef } from 'react';

export function useGradeTeclado({ gridRef, quartos, daysStr, diasNaTela, shiftDay, onAtivar, onFoco }) {
  const [pos, setPos] = useState({ room: null, idx: 0 });
  const pendente = useRef(false);
  const room = quartos.includes(pos.room) ? pos.room : quartos[0];

  useEffect(() => {
    if (!pendente.current) return;
    pendente.current = false;
    gridRef.current?.querySelector(`[data-cel="${room}|${pos.idx}"]`)?.focus();
    onFoco(room, daysStr[pos.idx]);
  }, [pos]);

  const ir = (r, idx) => { pendente.current = true; setPos({ room: r, idx }); };

  const onKeyDown = (e) => {
    const cel = e.target.dataset?.cel;
    if (!cel || e.ctrlKey || e.metaKey || e.altKey) return;
    const i = Number(cel.slice(cel.lastIndexOf('|') + 1));
    const q = quartos.indexOf(room);
    const mover = (idx) => {
      if (idx < 0) { shiftDay(-1); ir(room, 0); }
      else if (idx >= daysStr.length) { shiftDay(1); ir(room, daysStr.length - 1); }
      else ir(room, idx);
    };
    if (e.key === 'ArrowLeft') mover(i - 1);
    else if (e.key === 'ArrowRight') mover(i + 1);
    else if (e.key === 'ArrowUp') ir(quartos[Math.max(0, q - 1)], i);
    else if (e.key === 'ArrowDown') ir(quartos[Math.min(quartos.length - 1, q + 1)], i);
    else if (e.key === 'Home') ir(room, 0);
    else if (e.key === 'End') ir(room, diasNaTela - 1);
    else if (e.key === 'PageUp') { shiftDay(-diasNaTela); ir(room, i); }
    else if (e.key === 'PageDown') { shiftDay(diasNaTela); ir(room, i); }
    else if (e.key === 'Enter' || e.key === ' ') onAtivar(room, daysStr[i]);
    else return;
    e.preventDefault();
  };

  return {
    onKeyDown,
    celProps: (r, idx) => ({
      'data-cel': `${r}|${idx}`,
      tabIndex: r === room && idx === pos.idx ? 0 : -1,
      onFocus: () => { if (r !== room || idx !== pos.idx) setPos({ room: r, idx }); },
    }),
  };
}
