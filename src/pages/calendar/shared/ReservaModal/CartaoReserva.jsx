import { ChevronLeft, X, XCircle } from 'lucide-react';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { PainelReserva } from '../janelas/janelas';
import { CalendarButton } from '../../../../components/ui/CalendarButton';
import { periodoEdicaoCartao } from './PeriodoEdicao';
import { abaDiarias, abaPagamentos } from './AbasCartao';
import { acoesCartao } from './AcoesCartao';

export function cartaoReserva(c) {
  const { showAdjPreco, inline, folha, saindo, onVoltar, handleClose, edicao, rodapeEl, carregandoView,
    overnight, reserva, guestList, abasView, abaAtiva, trocaAba, abaEdicao, resumoViewEl, pessoaLinha,
    rotuloTitular, contatoTitular, temOpcoes, obsEl } = c;
  return (
    !(showAdjPreco && inline) && !folha && (
    <PainelReserva inline={inline} saindo={saindo} sobreGrupo={!!onVoltar} open onClose={handleClose} size="lg" hideHeader closeOnBackdrop
      footer={edicao ? edicao.rodape : (rodapeEl && carregandoView ? <div className={styles.rvBloqueado} aria-busy="true">{rodapeEl}</div> : rodapeEl)} lateral={edicao?.lateral ?? null}
      bodyStyle={{ padding: '14px 16px 16px', gap: 12 }}
      containerStyle={{ maxWidth: overnight ? 'min(466px, 96vw)' : 'min(565px, 96vw)' }}
    >
      <div className={[styles.rcCard, reserva.status === 'cancelado' ? styles.rvCancelado : '', carregandoView ? styles.rvCarregando : ''].join(' ')}>

        {/* ── Apartamento ── */}
        <div className={[styles.rcHead, styles.bkHead].join(' ')}>
          {onVoltar && (
            <CalendarButton variant="ghost" type="button" className={styles.janelaVoltar} onClick={handleClose}
              title={tr('Voltar')} aria-label={tr('Voltar')}>
              <ChevronLeft size={17} />
            </CalendarButton>
          )}
          <div className={styles.rcHeadLeft}>
            <span className={styles.rcTitle}>{guestList[0]?.nome ?? reserva.titularNome ?? '—'}</span>
          </div>
          {!onVoltar && (
            <CalendarButton variant="ghost" type="button" className={styles.rcCloseBtn} onClick={handleClose} aria-label={tr('Fechar')}>
              <X size={17} />
            </CalendarButton>
          )}
        </div>

        {/* ── Período — acima dos hóspedes, em linha cheia ── */}
        {periodoEdicaoCartao(c)}

        <div className={styles.rvTabs} role="group">
          {abasView.map(([k, label]) => (
            <button aria-pressed={abaAtiva === k} key={k} type="button"
              className={[styles.rvTab, abaAtiva === k ? styles.rvTabAtiva : ''].join(' ')}
              onClick={() => trocaAba(k)}>
              {label}
            </button>
          ))}
        </div>

        {edicao && abaAtiva === abaEdicao ? edicao.conteudo : (<>
        {abaAtiva === 'resumo' && resumoViewEl()}

        {/* ── Hóspedes ── */}
        {abaAtiva === 'hospedes' && (
        <div className={[styles.rcSection, styles.vwAba].join(' ')}>
          {guestList.length === 0 ? (
            <div className={styles.pagEmpty}>{tr('Sem hóspedes vinculados')}</div>
          ) : (
            <div className={styles.vwPessoas}>
              {guestList.map((h, i) => pessoaLinha(h, i === 0 ? rotuloTitular : tr('Acompanhante'), i === 0 ? contatoTitular : null))}
            </div>
          )}
        </div>
        )}
        {/* ── Diárias — tabela no desenho do histórico de hospedagem ── */}
        {abaDiarias(c)}

        {/* ── Pagamentos ── */}
        {abaPagamentos(c)}

        {/* ── Cancelamento / Observação ── */}
        {abaAtiva === 'resumo' && (reserva.status === 'cancelado' && reserva.motivoCancelamento ? (
          <div className={[styles.rcSection, styles.rvCancelSection].join(' ')}>
            <div className={styles.rcSectionHead}>
              <span className={[styles.rcSectionLabel, styles.rvCancelLabel].join(' ')}>
                <XCircle size={12} style={{ flexShrink: 0 }} /> {tr('Motivo do cancelamento')}
              </span>
            </div>
            <div className={styles.rvObsText}>{reserva.motivoCancelamento}</div>
            {(reserva.funcMotivo || reserva.dataMotivo) && (
              <div className={styles.rvCancelMeta}>
                {[reserva.funcMotivo && `por ${reserva.funcMotivo}`, reserva.dataMotivo]
                  .filter(Boolean).join(' · ')}
              </div>
            )}
          </div>
        ) : (reserva.observacao || temOpcoes) ? (
          obsEl
        ) : null)}
        </>)}

      </div>

      {/* ── Ações — fora do card, no rodapé do modal. Cancelada não tem ação
             própria: sem voucher e sem limpeza a faixa nem aparece. ── */}
      {acoesCartao(c)}
    </PainelReserva>
    )
  );
}
