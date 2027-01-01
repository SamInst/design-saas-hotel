import { useState, useEffect } from 'react';
import { X, Search } from 'lucide-react';
import { hospedagemApi } from '../../../../services/api';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { fmtRoom } from '../../utils/formatters';
import { normalizeReserva } from '../../utils/reservaUtils';
import { STATUS_FILTER_OPTIONS, STATUS_PAGE_SIZE } from '../../constants/calendarConstants';
import { Esqueleto } from '../../shared/comum';
import { Janela } from '../../shared/janelas/janelas';
import { LbTopo, LbLinhaDia, Paginacao } from './listas';
import { CalendarButton } from '../../../../components/ui/CalendarButton';

export function BuscaFechar({ onLimpar }) {
  return (
    <CalendarButton variant="ghost" type="button" className="busca-x" aria-label={tr('Fechar busca')}
      onMouseDown={(e) => e.preventDefault()} onClick={() => { onLimpar(); document.activeElement?.blur(); }}>
      <X size={16} />
    </CalendarButton>
  );
}

export function StatusFilterModal({ status: statusInicial, label: rotuloInicial, onClose, onSelectReserva, busca = '' }) {
  const [status, setStatus] = useState(statusInicial);
  const [texto, setTexto] = useState(busca);
  const label = STATUS_FILTER_OPTIONS.find(([k]) => k === status)?.[1] ?? rotuloInicial;
  const [page,    setPage]    = useState(1);
  const [list,    setList]    = useState([]);
  const [loading, setLoading] = useState(true);

  const API_STATUS = {
    confirmada:         'RESERVA_ATIVA',
    hospedado:          'PERNOITE_ATIVO',
    finalizado:         'PERNOITE_FINALIZADO',
    cancelado:          'RESERVA_CANCELADA',
    ausente:            'RESERVA_AUSENTE',
    pernoite_cancelado: 'PERNOITE_CANCELADO',
    pagamento_pendente: 'PERNOITE_FINALIZADO_PAGAMENTO_PENDENTE',
  };
  const digitado = texto.trim();
  const porApto = /^\d+$/.test(digitado);
  const termo = porApto ? '' : digitado;
  useEffect(() => {
    let vivo = true;
    setLoading(true);
    setPage(1);
    const t = setTimeout(() => hospedagemApi.buscar({ status: API_STATUS[status] ?? status.toUpperCase(), nomeTitular: termo || undefined })
      .then((data) => {
        if (!vivo) return;
        const flat = Array.isArray(data) ? data : [];
        const seen = new Set();
        const deduped = [];
        for (const r of flat) {
          if (!seen.has(r.id)) { seen.add(r.id); deduped.push(normalizeReserva(r)); }
        }
        setList(deduped.filter((r) => r.dataInicio));
      })
      .catch(() => { if (vivo) setList([]); })
      .finally(() => { if (vivo) setLoading(false); }), termo ? 300 : 0);
    return () => { vivo = false; clearTimeout(t); };
  }, [status, termo]); // eslint-disable-line

  const visiveis = porApto ? list.filter((r) => String(fmtRoom(r.quarto)).includes(digitado)) : list;
  const total = visiveis.length;
  const pages = Math.max(1, Math.ceil(total / STATUS_PAGE_SIZE));
  const safePage = Math.min(page, pages);
  const slice = visiveis.slice((safePage - 1) * STATUS_PAGE_SIZE, safePage * STATUS_PAGE_SIZE);

  const paginacao = !loading && pages > 1 && (
    <Paginacao pagina={safePage - 1} total={pages} onIr={(p) => setPage(p + 1)} />
  );

  return (
    <Janela open onClose={onClose} hideHeader>
      <LbTopo titulo={tr('Reservas por status')} sub={loading ? '…' : `${total} ${total === 1 ? tr('reserva') : tr('reservas')}`} onClose={onClose} />
      <div className={styles.nrSegmentos} role="group" aria-label={tr('Status')} style={{ flexWrap: 'wrap' }}>
        {STATUS_FILTER_OPTIONS.map(([k, rot]) => (
          <button key={k} type="button" aria-pressed={status === k} onClick={() => setStatus(k)}>{rot}</button>
        ))}
      </div>
      <div className="busca-linha busca-cheia" data-texto={texto ? '' : undefined}>
      <div className={styles.glBuscaCheia} data-busca="">
        <Search size={18} aria-hidden="true" />
        <input type="search" value={texto} placeholder={tr('Buscar nome ou apto')} aria-label={tr('Buscar nome ou apto')}
          onChange={(e) => { setTexto(e.target.value); setPage(1); }} />
        <BuscaFechar onLimpar={() => { setTexto(''); setPage(1); }} />
      </div>
      </div>
      <div className={styles.glRola}>
        {loading ? <Esqueleto linhas={6} /> : total === 0 ? (
          <p className={styles.sideVazio}>{tr('Nenhuma reserva com status "{{label}}".', { label })}</p>
        ) : (
          <div className={styles.glGrupo}>
            {slice.map((r) => <LbLinhaDia key={r.id} r={r} onClick={() => onSelectReserva(r)} />)}
          </div>
        )}
        {paginacao}
      </div>
    </Janela>
  );
}
