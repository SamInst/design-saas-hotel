import { Loader2, DollarSign } from 'lucide-react';
import { Button } from '../../../../components/ui/Button';
import { Modal } from '../../../../components/ui/Modal';
import { PaymentModal } from '../../../../components/ui/PaymentModal';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { fmtBRL } from '../../utils/formatters';
import { PainelReserva } from '../janelas/janelas';
import { CalendarButton } from '../../../../components/ui/CalendarButton';

export function edicaoEmbutida(c) {
  const { editActiveTab, showPayModal, pagRegistrado, pagConteudo, conteudoEdicao, hasChangedData,
    handleSaveEdit, hasChanges, handleSaveChanges, onNotify, saving, editSaving, pagRodape, unico,
    rodapeUnico, goBackFromEdit, canSave, totalAntes, totalNovo, valPersistidas, editCalcLoading, totalPago,
    showDiscard, setShowDiscard, discardPendingOps, setEditing, setEditActiveTab } = c;
  const conteudoAba = (
    <div className={[styles.rvEdicaoEmbutida, editActiveTab === 'dados' ? styles.rvEdicaoDiarias : ''].join(' ')}>
      {showPayModal ? (
        <div className={styles.rcSection}>
          <div className={styles.rcSectionHead}>
            <span className={styles.rcSectionLabel}>{pagRegistrado ? tr('Pagamento registrado') : tr('Registrar pagamento')}</span>
          </div>
          {pagConteudo}
        </div>
      ) : conteudoEdicao}
    </div>
  );
  const salvarTudo = async () => {
    try {
      if (hasChangedData) await handleSaveEdit();
      if (hasChanges) await handleSaveChanges();
    } catch (e) {
      onNotify?.(e?.message ?? tr('Erro ao salvar alterações.'), 'error');
    }
  };
  const ocupado = saving || editSaving;
  const rodape = showPayModal ? (pagRodape && <div className={styles.footerRight}>{pagRodape}</div>) : unico ? rodapeUnico : (
    <div className={[styles.footerRight, styles.edRodape].join(' ')}>
      <CalendarButton as={Button} variant="outline" baseVariant="secondary" onClick={goBackFromEdit}>{tr('Cancelar')}</CalendarButton>
      <CalendarButton as={Button} variant="primary" baseVariant="primary" disabled={ocupado || !(hasChanges || hasChangedData) || (hasChangedData && !canSave)} onClick={salvarTudo}>
        {ocupado && <Loader2 size={13} className={styles.spin} />} {tr('Salvar alterações')}
      </CalendarButton>
    </div>
  );
  return {
    conteudo: conteudoAba,
    rodape,
    valores: { antes: totalAntes, novo: totalNovo, carregando: !valPersistidas && editCalcLoading, pagamento: showPayModal || editActiveTab === 'pagamentos', pago: totalPago },
    extras: (<>
      <Modal open={showDiscard} onClose={() => setShowDiscard(false)} size="sm" title={tr('Descartar alterações?')}
        footer={<div className={styles.footerRight}><CalendarButton as={Button} variant="outline" baseVariant="secondary" onClick={() => setShowDiscard(false)}>{tr('Continuar editando')}</CalendarButton><CalendarButton as={Button} variant="destructive" baseVariant="danger" onClick={() => { setShowDiscard(false); discardPendingOps(); setEditing(false); setEditActiveTab('dados'); }}>{tr('Descartar')}</CalendarButton></div>}
      ><p style={{ margin: 0, fontSize: 14, color: 'var(--text-2)' }}>{tr('Há alterações não salvas. Deseja descartá-las?')}</p></Modal>
    </>),
  };
}

export function edicaoEmJanela(c) {
  const { inline, editActiveTab, naPessoas, saindo, goBackFromEdit, tituloEdicao, unico, rodapeUnico,
    reserva, setShowPayModal, hasChanges, hasChangedData, salvarBtns, semVoltar, conteudoEdicao, renderBalao,
    showPayModal, fecharPag, pagRegistrado, pagRodape, pagConteudo, handleAddPagamento, tiposPagamento,
    pagamentos, totalPago, showDiscard, setShowDiscard, discardPendingOps, setEditing, setEditActiveTab,
    viewPagamento, setViewPagamento } = c;
  return (
    <>
    <PainelReserva inline={inline} acao naView={inline} fecharX={editActiveTab !== 'pagamentos'} pagamentos={editActiveTab === 'pagamentos'} estreito={naPessoas && !inline} diarias={editActiveTab === 'dados'} saindo={saindo} open onClose={goBackFromEdit} size="md"
      hideHeader={!inline} title={inline ? tituloEdicao : undefined}
      bodyStyle={{ padding: 0, gap: 0 }}
      footer={unico ? rodapeUnico : inline && editActiveTab === 'pagamentos' && !['hospedado', 'finalizado', 'cancelado'].includes(reserva.status) ? (
        <div className={styles.footerRight}>
          <CalendarButton variant="primary" type="button" className={[styles.rcBtn, styles.rcBtnPay, styles.rcBtnAuto].join(' ')} onClick={() => setShowPayModal(true)}>
            <DollarSign size={15} /> {tr('Registrar pagamento')}
          </CalendarButton>
          {(hasChanges || hasChangedData) && salvarBtns}
        </div>
      ) : semVoltar ? ((hasChanges || hasChangedData) ? <div className={styles.footerRight}>{salvarBtns}</div> : null) : (
        <div className={styles.footerSpread}>
          <CalendarButton as={Button} variant="outline" baseVariant="secondary" onClick={goBackFromEdit}>{tr('← Voltar')}</CalendarButton>
          {salvarBtns}
        </div>
      )}
    >
      {unico ? <div className={styles.bkConteudo}>{conteudoEdicao}</div> : conteudoEdicao}
    </PainelReserva>

    {!inline && renderBalao()}


    {inline ? (showPayModal && (
      <PainelReserva inline acao pag open onClose={fecharPag}
        title={<><DollarSign size={15} /> {pagRegistrado ? tr('Pagamento registrado') : tr('Registrar pagamento')}</>}
        footer={pagRodape}>
        {pagConteudo}
      </PainelReserva>
    )) : (
      <PaymentModal open={showPayModal} onClose={() => setShowPayModal(false)} onConfirm={handleAddPagamento} tiposPagamento={tiposPagamento} isSubmitting={false} titularNome={reserva.titularNome} lastPayerName={pagamentos.filter(p => !p.cancelado).at(-1)?.nomePagador ?? null} canAplicarDesconto={false} valorTotal={reserva.valorTotal} valorPago={totalPago} />
    )}

    <Modal open={showDiscard} onClose={() => setShowDiscard(false)} size="sm" title={tr('Descartar alterações?')}
      footer={<div className={styles.footerRight}><CalendarButton as={Button} variant="outline" baseVariant="secondary" onClick={() => setShowDiscard(false)}>{tr('Continuar editando')}</CalendarButton><CalendarButton as={Button} variant="destructive" baseVariant="danger" onClick={() => { setShowDiscard(false); discardPendingOps(); setEditing(false); setEditActiveTab('dados'); }}>{tr('Descartar')}</CalendarButton></div>}
    ><p style={{ margin: 0, fontSize: 14, color: 'var(--text-2)' }}>{tr('Há alterações não salvas. Deseja descartá-las?')}</p></Modal>

    <Modal open={!!viewPagamento && !inline} onClose={() => setViewPagamento(null)} size="sm" title={tr('Detalhes do Pagamento')}
      footer={<div className={styles.footerRight}><CalendarButton as={Button} variant="outline" onClick={() => setViewPagamento(null)}>{tr('Fechar')}</CalendarButton></div>}
    >
      {viewPagamento && (
        <div className={styles.kvDetailRoot}>
          <div className={styles.kvSectionDivider}>{tr('Pagamento')}</div>
          <div className={styles.kvList}>
            <div className={styles.kvRow}><span className={styles.kvLabel}>{tr('Forma')}</span><span className={styles.kvVal}>{viewPagamento.formaPagamento || '—'}</span></div>
            <div className={styles.kvRow}><span className={styles.kvLabel}>{tr('Valor')}</span><span className={[styles.kvVal, viewPagamento.cancelado ? styles.pagCardValorCancelado : styles.finPago].join(' ')}>{fmtBRL(viewPagamento.valor)}</span></div>
            <div className={styles.kvRow}><span className={styles.kvLabel}>{tr('Pagador')}</span><span className={styles.kvVal}>{viewPagamento.nomePagador || '—'}</span></div>
            <div className={styles.kvRow}><span className={styles.kvLabel}>{tr('Situação')}</span><span className={viewPagamento.cancelado ? styles.pagCardCanceladoBadge : styles.pagStatusAtivo}>{viewPagamento.cancelado ? tr('Cancelado') : tr('Ativo')}</span></div>
            {viewPagamento.descricao && <div className={[styles.kvRow, styles.kvRowFull].join(' ')}><span className={styles.kvLabel}>{tr('Descrição')}</span><span className={styles.kvVal}>{viewPagamento.descricao}</span></div>}
          </div>
          <div className={styles.kvSectionDivider}>{tr('Registro')}</div>
          <div className={styles.kvList}>
            <div className={styles.kvRow}><span className={styles.kvLabel}>{tr('Registrado por')}</span><span className={styles.kvVal}>{viewPagamento.funcionario || '—'}</span></div>
            <div className={styles.kvRow}><span className={styles.kvLabel}>{tr('Data')}</span><span className={styles.kvVal}>{viewPagamento.dataRegistro || '—'}</span></div>
          </div>
          {viewPagamento.cancelado && (
            <>
              <div className={styles.kvSectionDividerCancel}>{tr('Cancelamento')}</div>
              <div className={styles.kvListCancel}>
                <div className={styles.kvRow}><span className={styles.kvLabel}>{tr('Cancelado por')}</span><span className={styles.kvVal}>{viewPagamento.funcMotivo || '—'}</span></div>
                <div className={styles.kvRow}><span className={styles.kvLabel}>{tr('Data')}</span><span className={styles.kvVal}>{viewPagamento.dataMotivo || '—'}</span></div>
                {viewPagamento.motivoCancelamento && <div className={[styles.kvRow, styles.kvRowFull].join(' ')}><span className={styles.kvLabel}>{tr('Motivo')}</span><span className={styles.kvVal}>{viewPagamento.motivoCancelamento}</span></div>}
              </div>
            </>
          )}
        </div>
      )}
    </Modal>
    </>
  );
}
