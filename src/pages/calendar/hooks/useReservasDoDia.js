import { useState, useEffect, useRef } from 'react';
import { hospedagemApi } from '../../../services/api';
import { toBrDate } from '../utils/dateUtils';
import { normalizeReserva } from '../utils/reservaUtils';

// ─── Day Modal ────────────────────────────────────────────────────────────────
export function useReservasDoDia(dateStr, refreshKey) {
  const [lista,   setLista]   = useState([]);
  const [loading, setLoading] = useState(true);
  const dataCarregada = useRef(null);

  useEffect(() => {
    if (!dateStr) return;
    let vivo = true;
    if (dataCarregada.current !== dateStr) setLoading(true);
    hospedagemApi.buscar({ status: ['RESERVA_ATIVA', 'PERNOITE_ATIVO', 'PERNOITE_FINALIZADO'], data: toBrDate(dateStr) })
      .then((data) => {
        if (!vivo) return;
        const flat = Array.isArray(data) ? data : [];
        const seen = new Set();
        const out = [];
        for (const r of flat) {
          if (!seen.has(r.id)) { seen.add(r.id); out.push(normalizeReserva(r)); }
        }
        setLista(out.filter((r) => r.dataInicio).sort((a, b) => a.quarto - b.quarto));
        dataCarregada.current = dateStr;
      })
      .catch(() => { if (vivo) setLista([]); })
      .finally(() => { if (vivo) setLoading(false); });
    return () => { vivo = false; };
  }, [dateStr, refreshKey]);

  return { lista, loading };
}
