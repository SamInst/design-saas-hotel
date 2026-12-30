import { useCallback, useEffect, useRef, useState } from 'react';
import { noiteOcupada, periodoArrastado } from '../utils/arraste';

export function useArrasteCriacao({ reservas, hoje, ativo }) {
  const [arraste, setArraste] = useState(null);
  const ref = useRef(null);
  const definir = useCallback((valor) => { ref.current = valor; setArraste(valor); }, []);
  const cancelar = useCallback(() => definir(null), [definir]);

  const iniciar = (e, quarto, dia) => {
    if (e.button !== 0 || e.target !== e.currentTarget) return;
    if (!ativo || dia < hoje || noiteOcupada(reservas, quarto, dia)) { cancelar(); return; }
    definir({ quarto, origem: dia, periodo: null, solto: false });
  };
  const passar = (quarto, dia) => {
    const a = ref.current;
    if (!a || a.solto || a.quarto !== quarto) return;
    definir({ ...a, periodo: periodoArrastado({ reservas, quarto, origem: a.origem, alvo: dia, hoje }) });
  };
  const marcada = (quarto, dia) => !!arraste?.periodo && arraste.quarto === quarto
    && dia >= arraste.periodo.start && dia <= arraste.periodo.end;

  useEffect(() => {
    const soltar = () => {
      const a = ref.current;
      if (!a || a.solto) return;
      definir(a.periodo ? { ...a, solto: true } : null);
    };
    const esc = (e) => { if (e.key === 'Escape') cancelar(); };
    window.addEventListener('mouseup', soltar);
    window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('mouseup', soltar); window.removeEventListener('keydown', esc); };
  }, [definir, cancelar]);

  return { arraste, iniciar, passar, marcada, cancelar };
}
