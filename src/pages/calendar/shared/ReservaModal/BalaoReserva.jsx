import { Loader2 } from 'lucide-react';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { Balao, BalaoAcoes } from '../balao';
import { CalendarButton } from '../../../../components/ui/CalendarButton';

export function balaoReserva(c) {
  const { balao, reserva, fecharBalao, onMoverPernoite, onClose, saving, setSaving, onAusente, onReject,
    cancelMotivRes, setCancelMotivRes, onCancel, cancelMotivo, setCancelMotivo, setCancelPagId,
    handleConfirmCancelPagamento, onNotify, discardPendingOps, setEditing, setEditActiveTab, requestVoucher,
    groupInfo, onVoucherGrupo, handleDownloadVoucher, fmtPhone } = c;
  if (!balao?.anchor) return null;
  const b = balao;
  const msg = (c) => <p className={styles.balaoMsg}>{c}</p>;
  let corpo = null;
  if (b.tipo === 'hospedar') corpo = <>
    {msg(<>{tr('Fazer check-in de')} <b>{reserva.titularNome}</b>? {tr('A reserva não poderá mais ser editada por aqui.')}</>)}
    <BalaoAcoes onCancelar={fecharBalao} confirmar={tr('Fazer check-in')}
      onConfirmar={() => { fecharBalao(); onMoverPernoite?.(reserva.id); onClose(); }} />
  </>;
  else if (b.tipo === 'ausente') corpo = <>
    {msg(<>{tr('Marcar a reserva de')} <b>{reserva.titularNome}</b> {tr('como')} <b>{tr('ausente')}</b>?</>)}
    <BalaoAcoes onCancelar={fecharBalao} confirmar={saving ? <Loader2 size={13} className={styles.spin} /> : tr('Confirmar')} perigo disabled={saving}
      onConfirmar={async () => { setSaving(true); try { await onAusente?.(reserva.id); fecharBalao(); onClose(); } finally { setSaving(false); } }} />
  </>;
  else if (b.tipo === 'rejeitar') corpo = <>
    {msg(<>{tr('Rejeitar a solicitação de')} <b>{reserva.titularNome}</b>?</>)}
    <BalaoAcoes onCancelar={fecharBalao} cancelarTxt={tr('Voltar')} confirmar={tr('Rejeitar')} perigo disabled={saving}
      onConfirmar={async () => { fecharBalao(); setSaving(true); try { await onReject?.(reserva.id); onClose(); } finally { setSaving(false); } }} />
  </>;
  else if (b.tipo === 'cancelar') corpo = <>
    {msg(<>{reserva.status === 'orcamento' ? tr('Cancelar o orçamento de') : tr('Cancelar a reserva de')} <b>{reserva.titularNome}</b>? {tr('Esta ação não pode ser desfeita.')}</>)}
    <textarea className={[styles.motivoTextarea, styles.balaoCampo].join(' ')} rows={2} autoFocus
      placeholder={tr('Motivo do cancelamento')} aria-label={tr('Motivo do cancelamento')} value={cancelMotivRes} onChange={(e) => setCancelMotivRes(e.target.value)} />
    <BalaoAcoes onCancelar={fecharBalao} cancelarTxt={tr('Voltar')} confirmar={reserva.status === 'orcamento' ? tr('Cancelar orçamento') : tr('Cancelar reserva')} perigo disabled={!cancelMotivRes.trim()}
      onConfirmar={() => {
        fecharBalao();
        // Para orçamentos, passa o ID do orçamento (não da hospedagem) para o endpoint correto
        const orcId = reserva.status === 'orcamento' ? (reserva.orcamentoInfo?.id ?? null) : null;
        onCancel(reserva.id, cancelMotivRes.trim(), orcId);
        onClose();
      }} />
  </>;
  else if (b.tipo === 'cancelarPag') corpo = <>
    {msg(<>{tr('Cancelar este pagamento? Informe o motivo.')}</>)}
    <textarea className={[styles.motivoTextarea, styles.balaoCampo].join(' ')} rows={2} autoFocus
      placeholder={tr('Motivo do cancelamento')} aria-label={tr('Motivo do cancelamento')} value={cancelMotivo} onChange={(e) => setCancelMotivo(e.target.value)} />
    <BalaoAcoes onCancelar={() => { fecharBalao(); setCancelPagId(null); }} cancelarTxt={tr('Voltar')} confirmar={tr('Confirmar')} perigo
      disabled={!cancelMotivo.trim()} onConfirmar={() => { fecharBalao(); handleConfirmCancelPagamento(); onNotify?.(tr('Pagamento cancelado. Salve para aplicar.')); }} />
  </>;
  else if (b.tipo === 'descartar' || b.tipo === 'descartarFechar') corpo = <>
    {msg(tr('Descartar as alterações não salvas?'))}
    <BalaoAcoes onCancelar={fecharBalao} cancelarTxt={tr('Continuar editando')} confirmar={tr('Descartar')} perigo
      onConfirmar={() => {
        fecharBalao(); discardPendingOps(); onNotify?.(tr('Alterações descartadas.'));
        if (b.tipo === 'descartarFechar') onClose(); else { setEditing(false); setEditActiveTab('dados'); }
      }} />
  </>;
  else if (b.tipo === 'voucherEscopo') corpo = <>
    {msg(tr('Esta reserva faz parte de um grupo. Gerar o voucher só desta reserva ou do grupo inteiro?'))}
    <BalaoAcoes onCancelar={() => { const a = b.anchor; fecharBalao(); requestVoucher(a); }} cancelarTxt={tr('Só esta')}
      confirmar={<>{tr('Grupo')}{groupInfo?.count ? tr(' ({{count}} apt{{v1}})', { count: groupInfo.count, v1: groupInfo.count !== 1 ? 's' : '' }) : ''}</>}
      onConfirmar={async () => {
        fecharBalao();
        try { await onVoucherGrupo?.(); onNotify?.(tr('Voucher do grupo gerado!')); }
        catch (e) { onNotify?.(e?.message ?? tr('Erro ao gerar voucher.'), 'error'); }
      }} />
  </>;
  else if (b.tipo === 'voucherConsumo') corpo = <>
    {msg(tr('Esta hospedagem possui consumos registrados. Incluí-los no voucher?'))}
    <BalaoAcoes onCancelar={() => { fecharBalao(); handleDownloadVoucher(false); }} cancelarTxt={tr('Sem consumos')}
      confirmar={tr('Com consumos')} onConfirmar={() => { fecharBalao(); handleDownloadVoucher(true); }} />
  </>;
  else if (b.tipo === 'contato') {
    const tel = String(b.pessoa.telefone ?? '').replace(/\D/g, '');
    const wa  = tel ? (tel.length <= 11 ? `55${tel}` : tel) : '';
    corpo = <>
      {msg(<>{tr('Falar com')} <b>{b.pessoa.nome}</b> {tr('por:')}</>)}
      <div className={styles.balaoContatos}>
        <span><b>{tr('Telefone')}:</b> {b.pessoa.telefone ? fmtPhone(b.pessoa.telefone) : '—'}</span>
        <span><b>{tr('E-mail')}:</b> {b.pessoa.email || '—'}</span>
      </div>
      <div className={styles.balaoAcoes}>
        <CalendarButton variant="secondary" type="button" className={styles.balaoBtn} disabled={!b.pessoa.email}
          title={b.pessoa.email ? undefined : tr('Sem e-mail')}
          onClick={() => { fecharBalao(); window.location.href = `mailto:${b.pessoa.email}`; }}>
          {tr('E-mail')}
        </CalendarButton>
        <CalendarButton variant="primary" type="button" className={[styles.balaoBtn, styles.balaoBtnOk].join(' ')} disabled={!wa}
          title={wa ? undefined : tr('Sem telefone')}
          onClick={() => { fecharBalao(); window.open(`https://wa.me/${wa}`, '_blank', 'noopener,noreferrer'); }}>
          {tr('WhatsApp')}
        </CalendarButton>
      </div>
    </>;
  }
  return <Balao anchor={b.anchor} onClose={fecharBalao}>{corpo}</Balao>;
}
