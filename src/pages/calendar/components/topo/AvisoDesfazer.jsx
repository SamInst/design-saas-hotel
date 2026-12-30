import { X } from 'lucide-react';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { fmtDiaMes } from '../../utils/dateUtils';
import { fmtRoom } from '../../utils/formatters';

export function AvisoDesfazer({ aviso, onDesfazer, onFechar, onPausar }) {
  const { depois, fase, erro } = aviso ?? {};
  const falhou = fase === 'falhou' || fase === 'parcial';
  const texto = !aviso ? null : falhou ? erro : fase === 'desfeito' ? tr('Movimento desfeito.') : (
    <>{tr('Movida para Apto {{apto}}', { apto: fmtRoom(depois.quarto) })} · {fmtDiaMes(depois.dataInicio)} → {fmtDiaMes(depois.dataFim)}</>
  );
  return (
    <>
    <span className={styles.qLeitor} role="status">{!falhou && texto}</span>
    <span className={styles.qLeitor} role="alert">{falhou && texto}</span>
    {aviso && <div className={[styles.qDesfazer, falhou ? styles.qDesfazerErro : ''].join(' ')}
      onMouseEnter={() => onPausar(true)} onMouseLeave={() => onPausar(false)} onFocus={() => onPausar(true)} onBlur={() => onPausar(false)}>
      <span>{texto}</span>
      {(fase === 'pronto' || fase === 'desfazendo' || fase === 'falhou') && (
        <button type="button" className={styles.qBtn} disabled={fase === 'desfazendo'} onClick={onDesfazer}>
          {fase === 'desfazendo' ? tr('Desfazendo…') : fase === 'falhou' ? tr('Tentar novamente') : tr('Desfazer')}
        </button>
      )}
      <button type="button" className={[styles.qBtn, styles.qBtnTexto, styles.qBtnIco].join(' ')} aria-label={tr('Fechar')} onClick={onFechar}>
        <X size={16} aria-hidden="true" />
      </button>
    </div>}
    </>
  );
}
