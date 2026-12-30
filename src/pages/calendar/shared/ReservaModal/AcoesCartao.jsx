import { Fragment } from 'react';
import { Plus, ChevronDown, Loader2, XCircle, Users, CalendarDays, Check, FileDown, DollarSign, Tag } from 'lucide-react';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { CalendarButton } from '../../../../components/ui/CalendarButton';

export function acoesCartao(c) {
  const { reserva, limpezaBtnInfo, isOvernight, temOpcoes, soVoucher, pernoite, voucherLoading, overnight,
    acoesOpen, setAcoesOpen, setCancelMotivRes, setBalao, saving, onAprovarSolicitacao, setSaving, onApprove,
    onClose, handleVoucherClick } = c;
  return (
    !(reserva.status === 'cancelado' && !limpezaBtnInfo && !isOvernight) && !((temOpcoes || soVoucher || pernoite) && !limpezaBtnInfo) && (
    <div className={[styles.rcActions, styles.rcActionsCenter].join(' ')}>
      {limpezaBtnInfo && (
        <CalendarButton variant="secondary" className={styles.rvBtn} style={{ color: 'var(--brand)', borderColor: 'color-mix(in oklch, var(--brand) 35%, transparent)' }}
          disabled={voucherLoading}
          onClick={() => limpezaBtnInfo.onFinalizar()}
          title={limpezaBtnInfo.responsavel ? tr('Limpeza: {{responsavel}}', { responsavel: limpezaBtnInfo.responsavel }) : undefined}>
          <Check size={14} /> {tr('Finalizar Limpeza')}{limpezaBtnInfo.responsavel ? ` · ${limpezaBtnInfo.responsavel}` : ''}
        </CalendarButton>
      )}
      {isOvernight ? (() => {
        // Menu Ações dirigido por lista — único botão, itens conforme o contexto
        // (pernoite usa os callbacks padrão; reservado/etc. passam overnight.acoes).
        const acoesItems = (overnight.acoes ?? [
          overnight.onAcionarLimpeza      && { label: tr('Acionar Limpeza'),      icon: <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{width:15,height:15}}><path d="M3 21h18"/><path d="M7 21V11l5-4 5 4v10"/><path d="M10 21v-4h4v4"/></svg>, onClick: overnight.onAcionarLimpeza },
          overnight.onGerenciarDiarias    && { label: tr('Editar diárias'),    icon: <CalendarDays size={15}/>, onClick: overnight.onGerenciarDiarias },
          overnight.onAdicionarConsumo    && { label: tr('Adicionar Consumo'),    icon: <Plus size={15}/>,        onClick: overnight.onAdicionarConsumo },
          overnight.onGerenciarPagamentos && { label: tr('Editar pagamentos'), icon: <DollarSign size={15}/>,  onClick: overnight.onGerenciarPagamentos },
          overnight.onGerenciarPreco      && { label: tr('Editar preços'),     icon: <Tag size={15}/>,         onClick: overnight.onGerenciarPreco },
          overnight.onGerenciarPessoas    && { label: tr('Editar pessoas'),    icon: <Users size={15}/>,       onClick: overnight.onGerenciarPessoas },
          overnight.onVoucher             && { label: tr('Voucher'),              icon: <FileDown size={15}/>,    onClick: overnight.onVoucher },
          overnight.onFinalizar           && { label: tr('Finalizar Pernoite'),   icon: <Check size={15}/>,       onClick: overnight.onFinalizar, primary: true, divider: true },
          overnight.onCancelar            && { label: tr('Cancelar Pernoite'),    icon: <XCircle size={14}/>,     onClick: overnight.onCancelar,  danger: true },
        ]).filter(Boolean);
        return (
          <div className={styles.rvAcoesWrap}>
            {acoesOpen && (
              <>
                <div className={styles.rvAcoesBackdrop} onClick={() => setAcoesOpen(false)} />
                <div className={styles.rvAcoesMenu}>
                  <div className={styles.rvAcoesTit}>{tr('Opções')}</div>
                  {acoesItems.map((a, i) => (
                    <Fragment key={i}>
                      {a.divider && <div className={styles.rvAcoesDiv} />}
                      <CalendarButton variant={a.primary ? 'primary' : a.danger ? 'destructive' : 'ghost'}
                        className={[styles.rvAcoesItem, a.primary ? styles.rvAcoesItemPrimary : '', a.danger ? styles.rvAcoesItemDanger : ''].join(' ')}
                        onClick={() => { setAcoesOpen(false); a.onClick(); }}>
                        {a.icon} {a.label}
                      </CalendarButton>
                    </Fragment>
                  ))}
                </div>
              </>
            )}
            <CalendarButton variant="ghost" className={styles.opcoesTxt} onClick={() => setAcoesOpen((v) => !v)}>
              {tr('Opções')} <ChevronDown size={15} className={acoesOpen ? styles.rvAcoesBtnChevronOpen : styles.rvAcoesBtnChevron} />
            </CalendarButton>
          </div>
        );
      })() : pernoite ? null : reserva.status === 'orcamento' ? (
        <>
                        <CalendarButton variant="destructive" className={[styles.rvBtn, styles.rvBtnDanger, styles.rvBtnSm].join(' ')} onClick={(e) => { setCancelMotivRes(''); setBalao({ tipo: 'cancelar', anchor: e.currentTarget }); }}>{tr('Cancelar')}</CalendarButton>
        </>
      ) : reserva.status === 'solicitada' ? (
        <>
          <CalendarButton variant="primary" className={[styles.rvBtn, styles.rvBtnPrimary].join(' ')} disabled={saving} onClick={async () => { if (onAprovarSolicitacao) { onAprovarSolicitacao([reserva], reserva.grupo_id ?? null); return; } setSaving(true); try { await onApprove?.(reserva.id, reserva.quarto); onClose(); } finally { setSaving(false); } }}>
            {saving && <Loader2 size={14} className={styles.spin}/>} {tr('Aprovar')}
          </CalendarButton>
          <CalendarButton variant="destructive" className={[styles.rvBtn, styles.rvBtnDanger, styles.rvBtnSm].join(' ')} disabled={saving} onClick={(e) => setBalao({ tipo: 'rejeitar', anchor: e.currentTarget })}>
            {tr('Rejeitar')}
          </CalendarButton>
        </>
      ) : reserva.status !== 'hospedado' && reserva.status !== 'finalizado' && reserva.status !== 'cancelado' && reserva.status !== 'ausente' ? (
        null
      ) : reserva.status === 'cancelado' ? null : (
        <CalendarButton variant="secondary" aria-busy={voucherLoading} className={[styles.rvBtn, styles.rvBtnGold].join(' ')} disabled={voucherLoading} onClick={handleVoucherClick}>
          {voucherLoading ? <><Loader2 size={14} className={styles.spin}/> {tr('Gerando...')}</> : <><FileDown size={14}/> {tr('Voucher')}</>}
        </CalendarButton>
      )}
    </div>
    )
  );
}
