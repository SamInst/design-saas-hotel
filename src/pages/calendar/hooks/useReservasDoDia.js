import { useState, useEffect, useRef } from 'react';
import { hospedagemApi } from '../../../services/api';
import { toBrDate } from '../utils/dateUtils';
import { normalizeReserva } from '../utils/reservaUtils';

// ─── Day Modal ────────────────────────────────────────────────────────────────
export function useReservasDoDia(dateStr, refreshKey) {
  const [lista,   setLista]   = useState([]);
  const [loading, setLoading] = useState(true);
  const dataCarregada = useRef(null);
  const [erro, setErro] = useState(false);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    if (!dateStr) return;
    let vivo = true;
    if (dataCarregada.current !== dateStr) { setLoading(true); setErro(false); }
    hospedagemApi.buscar({ status: ['RESERVA_ATIVA', 'PERNOITE_ATIVO', 'PERNOITE_FINALIZADO'], data: toBrDate(dateStr) })
      .then((data) => {
        if (!vivo) return;
        const flat = Array.isArray(data) ? data : [];
        const seen = new Set();
        const out = [];
        for (const r of flat) {
          if (!seen.has(r.id)) { seen.add(r.id); out.push(normalizeReserva(r)); }
        }
        setErro(false);
        setLista(out.filter((r) => r.dataInicio).sort((a, b) => a.quarto - b.quarto));
        dataCarregada.current = dateStr;
      })
      .catch(() => { if (vivo) { dataCarregada.current = null; setLista([]); setErro(true); } })
      .finally(() => { if (vivo) setLoading(false); });
    return () => { vivo = false; };
  }, [dateStr, refreshKey, tentativa]);

  return { lista, loading, erro, recarregar: () => { setLoading(true); setErro(false); setTentativa((t) => t + 1); } };
}
