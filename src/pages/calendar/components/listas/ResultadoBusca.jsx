import { tr } from '../../../../i18n';
import styles from '../../BookingCalendar.module.css';
import { STATUS_LABEL } from '../../constants/calendarConstants';
import { TIPO_POR_PESSOAS } from '../../constants/calendarConstants';
import { diffDays, fmtDateBR } from '../../utils/dateUtils';
import { fmtRoom, diariasTxt, rotuloTipo } from '../../utils/formatters';

export function ResultadoBusca({ r, onClick }) {
  const pessoas = r.hospedes?.length ?? (1 + (r.quantidadeAcompanhantes ?? 0));
  const tipo = rotuloTipo(r.tipoHospedagem || TIPO_POR_PESSOAS[Math.min(Math.max(pessoas, 1), TIPO_POR_PESSOAS.length - 1)]);
  return (
    <button type="button" className={styles.qAchado} data-status={r.status} onClick={onClick}>
      <span className={styles.qAchadoApto}><small>{tr('Apt.')}</small>{fmtRoom(r.quarto)}</span>
      <span className={styles.qAchadoInfo}>
        <b>{r.titularNome}</b>
        <span>{fmtDateBR(r.dataInicio)} → {fmtDateBR(r.dataFim)}</span>
        <small>{tipo} · {diariasTxt(diffDays(r.dataInicio, r.dataFim))}</small>
      </span>
      <span className={styles.qAchadoSit}>{STATUS_LABEL[r.status] ?? r.status}</span>
    </button>
  );
}
