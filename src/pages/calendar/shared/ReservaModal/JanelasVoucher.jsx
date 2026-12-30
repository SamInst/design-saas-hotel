import { Users, FileDown } from 'lucide-react';
import { Button } from '../../../../components/ui/Button';
import { Modal } from '../../../../components/ui/Modal';
import { tr } from '../../../../i18n';
import { CalendarButton } from '../../../../components/ui/CalendarButton';

export function janelaEscopoVoucher({
  showVoucherScope, setShowVoucherScope, requestVoucher, onVoucherGrupo, groupInfo,
}) {
  return (
    <Modal open={showVoucherScope} onClose={() => setShowVoucherScope(false)} size="sm"
      title={<><FileDown size={14} /> {tr('Gerar Voucher')}</>}
      footer={
        <div style={{ display: 'flex', gap: 8 }}>
          <CalendarButton as={Button} variant="secondary" style={{ flex: 1 }} onClick={() => { setShowVoucherScope(false); requestVoucher(); }}>
            {tr('Apenas esta reserva')}
          </CalendarButton>
          <CalendarButton as={Button} variant="secondary" baseVariant="primary" style={{ flex: 1 }} onClick={() => { setShowVoucherScope(false); onVoucherGrupo?.(); }}>
            <Users size={14} /> {tr('Grupo')}{groupInfo?.count ? tr(' ({{count}} apt{{v1}})', { count: groupInfo.count, v1: groupInfo.count !== 1 ? 's' : '' }) : ''}
          </CalendarButton>
        </div>
      }
    >
      <p style={{ fontSize: 13, color: 'var(--text)', margin: 0 }}>
        {tr('Esta reserva faz parte de um grupo. Deseja gerar o voucher apenas desta reserva ou do grupo inteiro?')}
      </p>
    </Modal>
  );
}

export function janelaConsumoVoucher({ showVoucherChoice, setShowVoucherChoice, handleDownloadVoucher }) {
  return (
    <Modal open={showVoucherChoice} onClose={() => setShowVoucherChoice(false)} size="sm"
      title={<><FileDown size={14} /> {tr('Gerar Voucher')}</>}
      footer={
        <div style={{ display: 'flex', gap: 8 }}>
          <CalendarButton as={Button} variant="secondary" style={{ flex: 1 }} onClick={() => { setShowVoucherChoice(false); handleDownloadVoucher(false); }}>
            {tr('Sem consumos')}
          </CalendarButton>
          <CalendarButton as={Button} variant="secondary" baseVariant="primary" style={{ flex: 1 }} onClick={() => { setShowVoucherChoice(false); handleDownloadVoucher(true); }}>
            {tr('Com consumos')}
          </CalendarButton>
        </div>
      }
    >
      <p style={{ fontSize: 13, color: 'var(--text)', margin: 0 }}>
        {tr('Esta hospedagem possui consumos registrados. Deseja incluí-los no voucher?')}
      </p>
    </Modal>
  );
}
