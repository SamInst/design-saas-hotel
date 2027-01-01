import { Plus, Pencil, Trash2, ChevronDown, Loader2, Users, FileDown, DollarSign, UserX, Sparkles, Tag } from 'lucide-react';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { fmtDateBR } from '../../utils/dateUtils';
import { acaoPrincipal } from '../../utils/saldo';
import { CalendarButton } from '../../../../components/ui/CalendarButton';

export function rodapeView(c) {
  const { pernoite, pagamentoDeGrupo, setAcoesOpen, setAbaView, setEditActiveTab, setEditing,
    setShowPayModal, acoesOpen, voucherLoading, handleVoucherClick, setaRef, openGerenciarPreco, temOpcoes,
    reserva, setBalao, quitado, folha, setPagInline, abrirEdicaoReserva, setCancelMotivRes, canCheckin,
    soVoucher, pagamentoDeGrupo: deGrupo, estadia, doGrupo, onVerGrupo } = c;
  const acao = acaoPrincipal({ status: reserva.status, podeCheckin: canCheckin, devendo: !quitado && !deGrupo, podeReceberHospedado: folha });
  const receber = () => { setAcoesOpen(false); setAbaView('pagamentos'); if (folha) { setPagInline(true); return; } setEditActiveTab('pagamentos'); setEditing(true); setShowPayModal(true); };
  const rodapeEl = doGrupo ? (
    <div className={[styles.rvRodape, styles.bkRodape].join(' ')}>
      <div className={[styles.rvRodapeMais, styles.bkOpcoes].join(' ')}>
        {acoesOpen && (
          <>
            <div className={styles.rvAcoesBackdrop} onClick={() => setAcoesOpen(false)} />
            <div className={styles.rvRodapeMenu}>
              {estadia && (
                <CalendarButton variant="ghost" className={styles.rvAcoesItem} onClick={() => { setAcoesOpen(false); estadia.consumo(); }}>
                  <Plus size={15}/> {tr('Adicionar consumo')}
                </CalendarButton>
              )}
              <CalendarButton variant="ghost" className={styles.rvAcoesItem} disabled={voucherLoading} onClick={() => { setAcoesOpen(false); handleVoucherClick(setaRef.current); }}>
                <FileDown size={15}/> {tr('Voucher')}
              </CalendarButton>
            </div>
          </>
        )}
        <CalendarButton variant="ghost" ref={setaRef} type="button" className={styles.opcoesTxt} onClick={() => setAcoesOpen((v) => !v)} data-menu="" aria-expanded={acoesOpen}>
          {tr('Opções')} {voucherLoading ? <Loader2 size={15} className={styles.spin}/> : <ChevronDown size={15} className={acoesOpen ? styles.rvAcoesBtnChevronOpen : styles.rvAcoesBtnChevron} />}
        </CalendarButton>
      </div>
      {onVerGrupo && (
        <CalendarButton variant="primary" type="button" className={[styles.bkBtn, styles.bkPrimario].join(' ')} onClick={() => onVerGrupo(reserva.grupo_id)}>
          <Users size={15}/> {tr('Ver grupo')}
        </CalendarButton>
      )}
    </div>
  ) : pernoite ? (
    <div className={styles.rvRodape}>
      <CalendarButton variant="secondary" type="button" className={styles.rvRodapeBtn} disabled={pagamentoDeGrupo}
        title={pagamentoDeGrupo ? tr('Pagamento único do grupo — acerte por "Grupos"') : undefined}
        onClick={() => { setAcoesOpen(false); setAbaView('pagamentos'); setEditActiveTab('pagamentos'); setEditing(true); setShowPayModal(true); }}>
        {tr('Pagamento')}
      </CalendarButton>
      {pernoite.onFinalizar && (
        <CalendarButton variant="primary" type="button" className={[styles.rvRodapeBtn, styles.rvRodapeHospedar].join(' ')}
          onClick={() => { setAcoesOpen(false); pernoite.onFinalizar(); }}>
          {tr('Finalizar')}
        </CalendarButton>
      )}
      <div className={styles.rvRodapeMais}>
        {acoesOpen && (
          <>
            <div className={styles.rvAcoesBackdrop} onClick={() => setAcoesOpen(false)} />
            <div className={styles.rvRodapeMenu}>
              <CalendarButton variant="ghost" className={styles.rvAcoesItem} disabled={voucherLoading}
                onClick={() => { setAcoesOpen(false); handleVoucherClick(setaRef.current); }}>
                <FileDown size={15}/> {tr('Voucher')}
              </CalendarButton>
              <CalendarButton variant="ghost" className={styles.rvAcoesItem} onClick={() => { setAcoesOpen(false); setAbaView('diarias'); setEditActiveTab('dados'); setEditing(true); }}>
                <Pencil size={15}/> {tr('Editar diárias')}
              </CalendarButton>
              <div className={styles.rvAcoesDiv} />
              <CalendarButton variant="ghost" className={styles.rvAcoesItem} onClick={() => { setAcoesOpen(false); setAbaView('hospedes'); setEditActiveTab('pessoas'); setEditing(true); }}>
                <Users size={15}/> {tr('Editar pessoas')}
              </CalendarButton>
              <CalendarButton variant="ghost" className={styles.rvAcoesItem}
                disabled={pagamentoDeGrupo}
                title={pagamentoDeGrupo ? tr('Pagamento único do grupo — acerte por "Grupos"') : undefined}
                onClick={() => { setAcoesOpen(false); setAbaView('pagamentos'); setEditActiveTab('pagamentos'); setEditing(true); }}>
                <DollarSign size={15}/> {tr('Editar pagamentos')}
              </CalendarButton>
              <CalendarButton variant="ghost" className={styles.rvAcoesItem} onClick={() => { setAcoesOpen(false); setAbaView('resumo'); openGerenciarPreco(); }}>
                <Tag size={15}/> {tr('Editar preços')}
              </CalendarButton>
              {(pernoite.onAdicionarConsumo || pernoite.onAcionarLimpeza) && <div className={styles.rvAcoesDiv} />}
              {pernoite.onAdicionarConsumo && (
                <CalendarButton variant="ghost" className={styles.rvAcoesItem} onClick={() => { setAcoesOpen(false); pernoite.onAdicionarConsumo(); }}>
                  <Plus size={15}/> {tr('Adicionar consumo')}
                </CalendarButton>
              )}
              {pernoite.onAcionarLimpeza && (
                <CalendarButton variant="ghost" className={styles.rvAcoesItem} onClick={() => { setAcoesOpen(false); pernoite.onAcionarLimpeza(); }}>
                  <Sparkles size={15}/> {tr('Acionar limpeza')}
                </CalendarButton>
              )}
              {pernoite.onCancelar && (
                <>
                  <div className={styles.rvAcoesDiv} />
                  <CalendarButton variant="destructive" className={[styles.rvAcoesItem, styles.rvAcoesItemDanger].join(' ')}
                    onClick={() => { setAcoesOpen(false); pernoite.onCancelar(); }}>
                    <Trash2 size={14}/> {tr('Cancelar pernoite')}
                  </CalendarButton>
                </>
              )}
            </div>
          </>
        )}
        <CalendarButton variant="ghost" ref={setaRef} type="button" className={styles.opcoesTxt}
          onClick={() => setAcoesOpen((v) => !v)} data-menu="" aria-expanded={acoesOpen}>
          {tr('Opções')} {voucherLoading ? <Loader2 size={15} className={styles.spin}/> : <ChevronDown size={15} className={acoesOpen ? styles.rvAcoesBtnChevronOpen : styles.rvAcoesBtnChevron} />}
        </CalendarButton>
      </div>
    </div>
  ) : temOpcoes ? (
    <div className={[styles.rvRodape, styles.bkRodape].join(' ')}>
      <div className={[styles.rvRodapeMais, styles.bkOpcoes].join(' ')}>
        {acoesOpen && (
          <>
            <div className={styles.rvAcoesBackdrop} onClick={() => setAcoesOpen(false)} />
            <div className={styles.rvRodapeMenu}>
              <CalendarButton variant="ghost" className={styles.rvAcoesItem} disabled={voucherLoading}
                onClick={() => { setAcoesOpen(false); handleVoucherClick(setaRef.current); }}>
                <FileDown size={15}/> {tr('Voucher')}
              </CalendarButton>
              {reserva.status === 'confirmada' && (
              <CalendarButton variant="ghost" className={styles.rvAcoesItem}
                onClick={() => { setAcoesOpen(false); setBalao({ tipo: 'ausente', anchor: setaRef.current }); }}>
                <UserX size={15}/> {tr('Marcar como ausente')}
              </CalendarButton>
              )}
              <div className={styles.rvAcoesDiv} />
              <CalendarButton variant="ghost" className={styles.rvAcoesItem}
                disabled={pagamentoDeGrupo || quitado}
                title={pagamentoDeGrupo ? tr('Pagamento único do grupo — acerte por "Grupos"') : quitado ? tr('Pagamento total efetuado') : undefined}
                onClick={receber}>
                <DollarSign size={15}/> {tr('Receber pagamento')}
              </CalendarButton>
              <CalendarButton variant="ghost" className={styles.rvAcoesItem} onClick={abrirEdicaoReserva}>
                <Pencil size={15}/> {tr('Editar reserva')}
              </CalendarButton>
              <div className={styles.rvAcoesDiv} />
              <CalendarButton variant="destructive" className={[styles.rvAcoesItem, styles.rvAcoesItemDanger].join(' ')}
                onClick={() => { setAcoesOpen(false); setCancelMotivRes(''); setBalao({ tipo: 'cancelar', anchor: setaRef.current }); }}>
                <Trash2 size={14}/> {tr('Cancelar reserva')}
              </CalendarButton>
            </div>
          </>
        )}
        <CalendarButton variant="ghost" ref={setaRef} type="button" className={styles.opcoesTxt}
          onClick={() => setAcoesOpen((v) => !v)} data-menu="" aria-expanded={acoesOpen} >
          {tr('Opções')} {voucherLoading ? <Loader2 size={15} className={styles.spin}/> : <ChevronDown size={15} className={acoesOpen ? styles.rvAcoesBtnChevronOpen : styles.rvAcoesBtnChevron} />}
        </CalendarButton>
      </div>
      {acao === 'receber' ? (
        <CalendarButton variant="primary" type="button" className={[styles.bkBtn, styles.bkPrimario].join(' ')} onClick={receber}>
          {tr('Receber pagamento')}
        </CalendarButton>
      ) : (
        <CalendarButton variant="primary" type="button" className={[styles.bkBtn, styles.bkPrimario].join(' ')}
          disabled={!canCheckin || voucherLoading}
          title={!canCheckin ? tr('Check-in: {{v0}}', { v0: fmtDateBR(reserva.dataInicio) }) : undefined}
          onClick={(e) => { setAcoesOpen(false); setBalao({ tipo: 'hospedar', anchor: e.currentTarget }); }}>
          {canCheckin ? tr('Check-in') : tr('Check-in em {{data}}', { data: fmtDateBR(reserva.dataInicio) })}
        </CalendarButton>
      )}
    </div>
  ) : soVoucher && estadia ? (
    <div className={[styles.rvRodape, styles.bkRodape].join(' ')}>
      <div className={[styles.rvRodapeMais, styles.bkOpcoes].join(' ')}>
        {acoesOpen && (
          <>
            <div className={styles.rvAcoesBackdrop} onClick={() => setAcoesOpen(false)} />
            <div className={styles.rvRodapeMenu}>
              <CalendarButton variant="ghost" className={styles.rvAcoesItem} onClick={() => { setAcoesOpen(false); estadia.consumo(); }}>
                <Plus size={15}/> {tr('Adicionar consumo')}
              </CalendarButton>
              <CalendarButton variant="ghost" className={styles.rvAcoesItem} disabled={pagamentoDeGrupo || quitado} onClick={() => { setAcoesOpen(false); receber(); }}>
                <DollarSign size={15}/> {tr('Receber pagamento')}
              </CalendarButton>
              <CalendarButton variant="ghost" className={styles.rvAcoesItem} onClick={() => { setAcoesOpen(false); abrirEdicaoReserva(); }}>
                <Pencil size={15}/> {tr('Editar reserva')}
              </CalendarButton>
              <CalendarButton variant="ghost" className={styles.rvAcoesItem} onClick={() => { setAcoesOpen(false); estadia.limpeza(); }}>
                <Sparkles size={15}/> {tr('Acionar limpeza')}
              </CalendarButton>
              <CalendarButton variant="ghost" className={styles.rvAcoesItem} onClick={() => { setAcoesOpen(false); handleVoucherClick(setaRef.current); }}>
                <FileDown size={15}/> {tr('Voucher')}
              </CalendarButton>
              <div className={styles.rvAcoesDiv} />
              <CalendarButton variant="destructive" className={[styles.rvAcoesItem, styles.rvAcoesItemDanger].join(' ')} onClick={() => { setAcoesOpen(false); estadia.cancelar(); }}>
                <Trash2 size={14}/> {tr('Cancelar hospedagem')}
              </CalendarButton>
            </div>
          </>
        )}
        <CalendarButton variant="ghost" ref={setaRef} type="button" className={styles.opcoesTxt} onClick={() => setAcoesOpen((v) => !v)} data-menu="" aria-expanded={acoesOpen}>
          {tr('Opções')} {voucherLoading ? <Loader2 size={15} className={styles.spin}/> : <ChevronDown size={15} className={acoesOpen ? styles.rvAcoesBtnChevronOpen : styles.rvAcoesBtnChevron} />}
        </CalendarButton>
      </div>
      <CalendarButton variant="primary" type="button" className={[styles.bkBtn, styles.bkPrimario].join(' ')} onClick={() => { setAcoesOpen(false); estadia.finalizar(); }}>
        {tr('Finalizar')}
      </CalendarButton>
    </div>
  ) : soVoucher ? (
    <div className={styles.rvRodape}>
      <CalendarButton variant="secondary" aria-busy={voucherLoading} type="button" className={[styles.rvRodapeBtn, styles.bkBtn].join(' ')} disabled={voucherLoading} onClick={handleVoucherClick}>
        {voucherLoading ? <Loader2 size={15} className={styles.spin}/> : <FileDown size={15}/>} {voucherLoading ? tr('Gerando...') : tr('Voucher')}
      </CalendarButton>
      {acao === 'receber' && (
        <CalendarButton variant="primary" type="button" className={[styles.bkBtn, styles.bkPrimario].join(' ')} onClick={receber}>
          {tr('Receber pagamento')}
        </CalendarButton>
      )}
    </div>
  ) : null;
  return rodapeEl;
}
