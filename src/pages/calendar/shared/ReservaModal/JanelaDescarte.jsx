import { Button } from '../../../../components/ui/Button';
import { Modal } from '../../../../components/ui/Modal';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { CalendarButton } from '../../../../components/ui/CalendarButton';

export function janelaDescarte({ editing, showDiscard, setShowDiscard, handleDiscard }) {
  return (
    <Modal open={!editing && showDiscard} onClose={() => setShowDiscard(false)} size="sm"
      title={tr('Descartar alterações?')}
      footer={
        <div className={styles.footerRight}>
          <CalendarButton as={Button} variant="outline" baseVariant="secondary" onClick={() => setShowDiscard(false)}>{tr('Continuar editando')}</CalendarButton>
          <CalendarButton as={Button} variant="destructive" baseVariant="danger" onClick={handleDiscard}>{tr('Descartar')}</CalendarButton>
        </div>
      }
    >
      <p style={{ margin: 0, fontSize: 14, color: 'var(--text-2)' }}>
        {tr('Há alterações não salvas em pessoas ou pagamentos. Deseja descartá-las?')}
      </p>
    </Modal>
  );
}
