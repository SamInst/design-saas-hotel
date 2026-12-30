import { createPortal } from 'react-dom';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { diffDays, fmtDiaMes } from '../../utils/dateUtils';
import { diariasTxt, fmtBRL, fmtRoom } from '../../utils/formatters';
import { STATUS_LABEL } from '../../constants/calendarConstants';
import { saldoReserva } from '../../utils/saldo';

export const PREVIA_ID = 'previa-reserva';

export const textoSaldo = ({ tipo, valor }) => (
  tipo === 'devendo' ? tr('Falta {{valor}}', { valor: fmtBRL(valor) })
    : tipo === 'quitado' ? tr('Quitado')
      : tipo === 'grupo' ? tr('Pagamento pelo grupo') : null
);

export function PreviaReserva({ previa, onEntrar, onSair }) {
  if (!previa) return null;
  const { reserva: r, alvo } = previa;
  if (!alvo.isConnected) return null;
  const caixa = alvo.getBoundingClientRect();
  const abaixo = caixa.top < 170;
  const left = Math.min(Math.max(Math.max(caixa.left, 0) + 120, 128), window.innerWidth - 128);
  const saldo = saldoReserva(r);
  return createPortal(
    <div id={PREVIA_ID} role="tooltip" className={styles.qPrevia} onMouseEnter={onEntrar} onMouseLeave={onSair}
      style={abaixo ? { left, top: caixa.bottom + 8 } : { left, bottom: window.innerHeight - caixa.top + 8 }}>
      <b translate="no">{r.titularNome}</b>
      <span>{tr('Apartamento')} {fmtRoom(r.quarto)} · {STATUS_LABEL[r.status] ?? r.status}</span>
      <span>{fmtDiaMes(r.dataInicio)} → {fmtDiaMes(r.dataFim)} · {diariasTxt(diffDays(r.dataInicio, r.dataFim))}</span>
      {textoSaldo(saldo) && <strong data-saldo={saldo.tipo}>{textoSaldo(saldo)}</strong>}
    </div>,
    document.body,
  );
}
