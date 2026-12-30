import { tr } from '../../../../i18n';
import styles from '../../BookingCalendar.module.css';
import { STATUS_LABEL } from '../../constants/calendarConstants';
import { diffDays, fmtDateBR } from '../../utils/dateUtils';
import { fmtRoom, diariasTxt } from '../../utils/formatters';

export function ResultadoBusca({ r, onClick }) {
  const dias = diffDays(r.dataInicio, r.dataFim);
  const nPessoas = r.hospedes?.length ?? (1 + (r.quantidadeAcompanhantes ?? 0));
  return (
    <button type="button" className={styles.searchDropItem} onClick={onClick}>
      <div className={styles.searchDropRoomCircle}>{fmtRoom(r.quarto)}</div>
      <div className={styles.searchDropInfo}>
        <div className={styles.searchDropName}>{r.titularNome}</div>
        <div className={styles.searchDropDates}>{fmtDateBR(r.dataInicio)} → {fmtDateBR(r.dataFim)}</div>
        <div className={styles.searchDropMeta}>{diariasTxt(dias)} · {nPessoas} {tr('pessoa')}{nPessoas !== 1 ? 's' : ''}</div>
      </div>
      <span className={styles.bkEtiqueta} data-status={r.status}>{STATUS_LABEL[r.status] ?? r.status}</span>
    </button>
  );
}
