import { Button } from '../../../../components/ui/Button';
import { Modal } from '../../../../components/ui/Modal';
import { PaymentModal } from '../../../../components/ui/PaymentModal';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { fmtBRL } from '../../utils/formatters';
import { PainelReserva } from '../janelas/janelas';
import { DetalhePagamento } from '../../components/grupos/grupos';
import { CalendarButton } from '../../../../components/ui/CalendarButton';

export function janelaPagamento({
  editing, showPayModal, setShowPayModal, handleAddPagamento, tiposPagamento, reserva, pagamentos, totalPago,
}) {
  return (
    <PaymentModal
      open={!editing && showPayModal}
      onClose={() => setShowPayModal(false)}
      onConfirm={handleAddPagamento}
      tiposPagamento={tiposPagamento}
      isSubmitting={false}
      titularNome={reserva.titularNome}
      lastPayerName={pagamentos.filter(p => !p.cancelado).at(-1)?.nomePagador ?? null}
      canAplicarDesconto={false}
      valorTotal={reserva.valorTotal}
      valorPago={totalPago}
    />
  );
}

export function janelaDetalhePagamento({ inline, viewPagamento, setViewPagamento, editing }) {
  return (
    inline ? (viewPagamento && (
      <PainelReserva inline acao pag sobre open onClose={() => setViewPagamento(null)}>
        <DetalhePagamento key={viewPagamento.id} p={viewPagamento} onVoltar={() => setViewPagamento(null)} />
      </PainelReserva>
    )) : (
    <Modal open={!editing && !!viewPagamento} onClose={() => setViewPagamento(null)} size="sm"
      title={tr('Detalhes do Pagamento')}
      footer={<div className={styles.footerRight}><CalendarButton as={Button} variant="outline" onClick={() => setViewPagamento(null)}>{tr('Fechar')}</CalendarButton></div>}
    >
      {viewPagamento && (
        <div className={styles.kvDetailRoot}>

          {/* ── Pagamento ── */}
          <div className={styles.kvSectionDivider}>{tr('Pagamento')}</div>
          <div className={styles.kvList}>
            <div className={styles.kvRow}>
              <span className={styles.kvLabel}>{tr('Forma de Pagamento')}</span>
              <span className={styles.kvVal}>{viewPagamento.formaPagamento || '—'}</span>
            </div>
            <div className={styles.kvRow}>
              <span className={styles.kvLabel}>{tr('Valor')}</span>
              <span className={[styles.kvVal, viewPagamento.cancelado ? styles.pagCardValorCancelado : styles.finPago].join(' ')}>
                {fmtBRL(viewPagamento.valor)}
              </span>
            </div>
            <div className={styles.kvRow}>
              <span className={styles.kvLabel}>{tr('Pagador')}</span>
              <span className={styles.kvVal}>{viewPagamento.nomePagador || '—'}</span>
            </div>
            <div className={styles.kvRow}>
              <span className={styles.kvLabel}>{tr('Situação')}</span>
              <span className={viewPagamento.cancelado ? styles.pagCardCanceladoBadge : styles.pagStatusAtivo}>
                {viewPagamento.cancelado ? tr('Cancelado') : tr('Ativo')}
              </span>
            </div>
            {viewPagamento.descricao && (
              <div className={[styles.kvRow, styles.kvRowFull].join(' ')}>
                <span className={styles.kvLabel}>{tr('Descrição')}</span>
                <span className={styles.kvVal}>{viewPagamento.descricao}</span>
              </div>
            )}
          </div>

          {/* ── Registro ── */}
          <div className={styles.kvSectionDivider}>{tr('Registro')}</div>
          <div className={styles.kvList}>
            <div className={styles.kvRow}>
              <span className={styles.kvLabel}>{tr('Registrado por')}</span>
              <span className={styles.kvVal}>{viewPagamento.funcionario || '—'}</span>
            </div>
            <div className={styles.kvRow}>
              <span className={styles.kvLabel}>{tr('Data')}</span>
              <span className={styles.kvVal}>{viewPagamento.dataRegistro || '—'}</span>
            </div>
          </div>

          {/* ── Cancelamento ── */}
          {viewPagamento.cancelado && (
            <>
              <div className={styles.kvSectionDividerCancel}>{tr('Cancelamento')}</div>
              <div className={styles.kvListCancel}>
                <div className={styles.kvRow}>
                  <span className={styles.kvLabel}>{tr('Cancelado por')}</span>
                  <span className={styles.kvVal}>{viewPagamento.funcMotivo || '—'}</span>
                </div>
                <div className={styles.kvRow}>
                  <span className={styles.kvLabel}>{tr('Data')}</span>
                  <span className={styles.kvVal}>{viewPagamento.dataMotivo || '—'}</span>
                </div>
                {viewPagamento.motivoCancelamento && (
                  <div className={[styles.kvRow, styles.kvRowFull].join(' ')}>
                    <span className={styles.kvLabel}>{tr('Motivo')}</span>
                    <span className={styles.kvVal}>{viewPagamento.motivoCancelamento}</span>
                  </div>
                )}
              </div>
            </>
          )}

        </div>
      )}
    </Modal>
    )
  );
}
