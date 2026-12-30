import { Loader2, ArrowRight, CheckCircle2 } from 'lucide-react';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { toBrDate, diaSemana } from '../../utils/dateUtils';
import { fmtBRL, rotuloTipo } from '../../utils/formatters';

export function periodoEdicaoCartao(c) {
  const { edicao, dias, reserva, checkinTime, checkoutTime, guestList, headChip } = c;
  return (
    edicao?.valores && (
    <div className={[styles.rcSection, styles.rvPeriodoSecao].join(' ')}>
      <div className={styles.rvPeriodoCard}>
        {edicao?.valores ? (() => {
          const { antes, novo, carregando, pagamento, pago } = edicao.valores;
          const dif = novo - antes;
          if (pagamento) {
            const pend = Math.max(0, novo - (pago ?? 0));
            return (
              <div className={styles.rvPeriodoDatas}>
                <div className={styles.rvPeriodoData}>
                  <span className={styles.rvPeriodoRot}>{tr('Total')}</span>
                  <b className={styles.rvPeriodoDia}>{fmtBRL(novo)}</b>
                  <span className={styles.rvPeriodoSub}>
                    {dias === 1 ? tr('1 diária') : tr('{{n}} diárias', { n: dias })} · {(() => { const n = (reserva.hospedes?.length || 1 + (reserva.quantidadeAcompanhantes ?? 0)); return n === 1 ? tr('1 hóspede') : tr('{{n}} hóspedes', { n }); })()}
                  </span>
                </div>
                <span className={styles.rvPeriodoSeta}><ArrowRight size={16} /></span>
                <div className={[styles.rvPeriodoData, styles.rvPeriodoDataFim].join(' ')}>
                  <span className={styles.rvPeriodoRot}>{tr('Pendente')}</span>
                  <b className={[styles.rvPeriodoDia, pend > 0.005 ? styles.rvValorPend : novo > 0 ? styles.rvValorQuitado : ''].join(' ')}>{fmtBRL(pend)}</b>
                  {pend <= 0.005 && novo > 0
                    ? <span className={[styles.rvPeriodoSub, styles.rvQuitadoMsg].join(' ')}><CheckCircle2 size={14} /> {tr('Pagamento total efetuado')}</span>
                    : <span className={styles.rvPeriodoSub}>{tr('Pago')} {fmtBRL(pago ?? 0)}</span>}
                </div>
              </div>
            );
          }
          return (
            <div className={styles.rvPeriodoDatas}>
              <div className={styles.rvPeriodoData}>
                <span className={styles.rvPeriodoRot}>{tr('Valor atual')}</span>
                <b className={[styles.rvPeriodoDia, styles.rvValorAntes].join(' ')}>{fmtBRL(antes)}</b>
                <span className={styles.rvPeriodoSub}>
                  {dias === 1 ? tr('1 diária') : tr('{{n}} diárias', { n: dias })} · {(() => { const n = (reserva.hospedes?.length || 1 + (reserva.quantidadeAcompanhantes ?? 0)); return n === 1 ? tr('1 hóspede') : tr('{{n}} hóspedes', { n }); })()}
                </span>
              </div>
              <span className={styles.rvPeriodoSeta}><ArrowRight size={16} /></span>
              <div className={[styles.rvPeriodoData, styles.rvPeriodoDataFim].join(' ')}>
                <span className={styles.rvPeriodoRot}>{tr('Novo valor')}</span>
                <b className={styles.rvPeriodoDia}>{carregando ? <Loader2 size={15} className={styles.spin} /> : fmtBRL(novo)}</b>
                <span className={[styles.rvPeriodoSub, dif > 0.005 ? styles.rvValorMais : dif < -0.005 ? styles.rvValorMenos : ''].join(' ')}>
                  {carregando ? ' ' : Math.abs(dif) < 0.005 ? tr('Sem alteração') : `${dif > 0 ? '+' : '−'} ${fmtBRL(Math.abs(dif))}`}
                </span>
              </div>
            </div>
          );
        })() : (
        <div className={styles.rvPeriodoDatas}>
          <div className={styles.rvPeriodoData}>
            <span className={styles.rvPeriodoRot}>{tr('Check-in')}</span>
            <b className={styles.rvPeriodoDia}>{toBrDate(reserva.dataInicio)}</b>
            <span className={styles.rvPeriodoSub}>{diaSemana(reserva.dataInicio)} · {checkinTime}</span>
          </div>
          <span className={styles.rvPeriodoSeta}><ArrowRight size={16} /></span>
          <div className={[styles.rvPeriodoData, styles.rvPeriodoDataFim].join(' ')}>
            <span className={styles.rvPeriodoRot}>{tr('Check-out')}</span>
            <b className={styles.rvPeriodoDia}>{toBrDate(reserva.dataFim)}</b>
            <span className={styles.rvPeriodoSub}>{diaSemana(reserva.dataFim)} · {checkoutTime}</span>
          </div>
        </div>
        )}
        <div className={styles.rvPeriodoInfos}>
          <div className={styles.rvPeriodoInfo}>{tr('Diárias')}: <span>{dias}</span></div>
          <div className={styles.rvPeriodoInfo}>{tr('Hóspedes')}: <span>{guestList.length || 1 + (reserva.quantidadeAcompanhantes ?? 0)}</span></div>
          {(reserva.tipoHospedagem || headChip) && (
            <div className={styles.rvPeriodoInfo}>{tr('Tipo')}: <span>{reserva.tipoHospedagem ? rotuloTipo(reserva.tipoHospedagem) : headChip}</span></div>
          )}
        </div>
      </div>
    </div>
    )
  );
}
