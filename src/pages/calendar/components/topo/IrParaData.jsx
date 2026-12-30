import { DatePicker } from '../../../../components/ui/DatePicker';
import { tr } from '../../../../i18n';
import styles from '../../BookingCalendar.module.css';
import { Dica } from '../../shared/comum';
import { formatDate } from '../../utils/dateUtils';

export function IrParaData({ onEscolher }) {
  return (
    <div className={styles.nrRotulo}>
      <span>{tr('Ir para a data')}<Dica texto={tr('Abre a lista de reservas do dia escolhido.')} /></span>
      <div className={styles.dateCompact}>
        <DatePicker sobrio mode="single" value={null} placeholder={tr('Escolher data')}
          onChange={(d) => { if (d) onEscolher(formatDate(d)); }} />
      </div>
    </div>
  );
}
