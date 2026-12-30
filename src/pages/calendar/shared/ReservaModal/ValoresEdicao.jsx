import { Loader2 } from 'lucide-react';
import { describeAdjustment } from '../../../../components/ui/PriceAdjustmentModal';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { formatDate, periodoDiaria, fmtDiaMes, addDaysStr } from '../../utils/dateUtils';
import { fmtBRL, descricaoHospedes } from '../../utils/formatters';
import { normalizaAdultos, diariaSubs } from '../../utils/reservaUtils';
import { ResumoSazonalidade } from '../comum';
import { CalendarButton } from '../../../../components/ui/CalendarButton';

export function valoresLista(c) {
  const { valQuitado, valRedundante, valPendente, valPersistidas, editCalcLoading, valGrupos, valIsDiariaAdj,
    valAdj, valDiff, totalPago, valTotal } = c;
  const showQuitado = valQuitado && !valRedundante;
  const showTotal   = !valQuitado && !valRedundante;
  const showPend    = !valQuitado && valPendente > 0.005;
  return (
    <>
      {!valPersistidas && editCalcLoading && valGrupos.length === 0 && (
        <div className={styles.rcSectionLabel}>{tr('Calculando…')}</div>
      )}
      {valGrupos.map((g, gi) => (
        <div key={g.key} className={[styles.rcDiariaRow, valQuitado ? styles.rcDiariaPago : ''].join(' ')}>
          <span>
            {g.meia ? tr('Meia diária') : g.qtd > 1 ? tr('Diárias') : tr('Diária')}
            {diariaSubs(g) && <span className={styles.rcDiariaSub}> · {diariaSubs(g)}</span>}
          </span>
          <span className={styles.rcDiariaVal}>
            {/* Selo uma vez só, na última diária, para não repetir em cada linha. */}
            {valQuitado && gi === valGrupos.length - 1 && (
              <span className={styles.rcDiariaTag}>{tr('(pago 100%)')}</span>
            )}
            {valIsDiariaAdj
              ? <span className={styles.rcDiariaOld}>{fmtBRL(g.valorOriginal)}</span>
              : g.anterior !== null && <span className={styles.rcDiariaOld}>{fmtBRL(g.anterior)}</span>}
            {g.qtd > 1 && <span className={styles.rcDiariaMult}>{g.qtd}{tr('x')} </span>}
            {fmtBRL(g.valor)}
          </span>
        </div>
      ))}

      {/* Ajuste sobre o total (desconto/adicional em reais ou %) — uma linha só */}
      {valAdj && !valIsDiariaAdj && Math.abs(valDiff) >= 0.005 && (
        <div className={styles.rcDiariaRow}>
          <span className={styles.rcDiariaSub}>{describeAdjustment(valAdj)}</span>
          <span className={styles.rcDiariaVal} style={{ color: valDiff < 0 ? 'var(--q-ok, #0e6e5c)' : 'var(--q-alerta, #8a5700)' }}>
            {valDiff > 0 ? '+' : ''}{fmtBRL(valDiff)}
          </span>
        </div>
      )}

      {/* Totais — o Total some quando a única diária já repete o valor */}
      {(showQuitado || showTotal || showPend) && (
        <div className={styles.rcResumoList}>
          {showQuitado && (
            <div className={[styles.rcResumoRow, styles.rcResumoGreen].join(' ')}>
              <span>{tr('Total pago')}</span><span>{fmtBRL(totalPago)}</span>
            </div>
          )}
          {showTotal && (
            <div className={styles.rcResumoRow}>
              <span>{tr('Total')}</span><span>{fmtBRL(valTotal)}</span>
            </div>
          )}
          {showPend && (
            <div className={[styles.rcResumoRow, styles.rcResumoDanger].join(' ')}>
              <span>{tr('Pendente')}</span><span>{fmtBRL(valPendente)}</span>
            </div>
          )}
        </div>
      )}
    </>
  );
}

export function comparador(c, linhas) {
  const { totalNovo, totalAntes, valPersistidas, editCalcLoading } = c;
  const dif = totalNovo - totalAntes;
  return (
    <section className={styles.cmp}>
      <div className={[styles.cmpLinha, styles.cmpCab].join(' ')}>
        <span />
        <span>{tr('Atual')}</span>
        <span>{tr('Novo')}{!valPersistidas && editCalcLoading && <Loader2 size={12} className={styles.spin} />}</span>
      </div>
      {linhas.map((l) => (
        <div key={l.rot} className={[styles.cmpLinha, l.mudou ? styles.cmpMudou : '', l.rot === tr('Total') ? styles.cmpTotal : ''].join(' ')}>
          <span className={styles.cmpRot}>{l.rot}</span>
          <span className={styles.cmpAntes}>{l.antes}</span>
          <span className={styles.cmpNovo}>{l.novo}</span>
        </div>
      ))}
      {Math.abs(dif) >= 0.005 && !editCalcLoading && (
        <div className={[styles.cmpDif, dif > 0 ? styles.cmpDifMais : styles.cmpDifMenos].join(' ')}>
          <span>{tr('Diferença')}</span>
          <b>{dif > 0 ? '+' : ''}{fmtBRL(dif)}</b>
        </div>
      )}
    </section>
  );
}

export function diariasTabela(c) {
  const { valPersistidas, editCalcLoading, valDetalhesComAnterior, mostraOcupEd, editCheckin, reserva,
    valIsDiariaAdj, valDiariaValor, podeCheckinDepois, podeCheckoutAntes, setEditCheckout, somaDia,
    editCheckout, mudaCheckin, valAdj, valDiff, podeCheckoutDepois } = c;
  return (
    <div className={[styles.rcSection, styles.gdDiarias].join(' ')}>
      <div className={styles.rcSectionHead}>
        <span className={styles.rcSectionLabel}>{tr('Diárias')}</span>
        {!valPersistidas && editCalcLoading && <Loader2 size={13} className={styles.spin} />}
      </div>
      {valDetalhesComAnterior.length === 0 ? (
        <div className={styles.pagEmpty}>{editCalcLoading ? tr('Calculando…') : tr('Sem diárias para o período.')}</div>
      ) : (
        <div className={styles.dtScroll}>
          <table className={styles.dtTable}>
            <thead><tr>
              <th>{tr('Nº')}</th><th>{tr('Período')}</th>{mostraOcupEd && <th>{tr('Ocupação')}</th>}<th className={styles.dtDir}>{tr('Valor')}</th><th />
            </tr></thead>
            <tbody>
              {valDetalhesComAnterior.map((d, i, arr) => {
                const ini    = addDaysStr(editCheckin ? formatDate(editCheckin) : reserva.dataInicio, i);
                const orig   = d.valor_final ?? 0;
                const valor  = valIsDiariaAdj ? valDiariaValor : orig;
                const antes  = valIsDiariaAdj ? orig : d._valorAnterior;
                const mudou  = antes != null && Math.abs(antes - valor) >= 0.005;
                const per    = periodoDiaria(d.descricao);
                // Só dá para tirar diária das pontas: a primeira adia o check-in, a última antecipa o check-out.
                const primeira = i === 0 && arr.length > 1 && podeCheckinDepois;
                const ultima   = i === arr.length - 1 && arr.length > 1 && podeCheckoutAntes;
                return (
                  <tr key={i} className={mudou ? styles.dtMudou : undefined}>
                    <td><span className={styles.dtNum}>{String(i + 1).padStart(2, '0')}</span></td>
                    <td>{per ? per.replace(/(\d{2}\/\d{2})\/\d{4}/g, '$1').replace(/\s*->\s*/, ' → ') : `${fmtDiaMes(ini)} → ${fmtDiaMes(addDaysStr(ini, 1))}`}{!mostraOcupEd && d.meia_diaria && <span className={styles.dtTag}>{tr('Meia diária')}</span>}</td>
                    {mostraOcupEd && <td className={styles.dtQuebra}>
                      {normalizaAdultos(descricaoHospedes(d.descricao)) || '—'}
                      {d.meia_diaria && <span className={styles.dtTag}>{tr('Meia diária')}</span>}
                    </td>}
                    <td className={[styles.dtDir, styles.dtValor].join(' ')}>
                      {mudou && <span className={styles.rcDiariaOld}>{fmtBRL(antes)}</span>}
                      {fmtBRL(valor)}
                    </td>
                    <td className={styles.gdAcaoCel}>
                      {(primeira || ultima) && (
                        <CalendarButton variant="destructive" type="button" className={[styles.rvSecBtn, styles.rvSecBtnPerigo].join(' ')} title={tr('Remover diária')}
                          onClick={() => (ultima ? setEditCheckout(somaDia(editCheckout, -1)) : mudaCheckin(somaDia(editCheckin, 1)))}>
                          {tr('Remover')}
                        </CalendarButton>
                      )}
                    </td>
                  </tr>
                );
              })}
              {valAdj && !valIsDiariaAdj && Math.abs(valDiff) >= 0.005 && (
                <tr>
                  <td colSpan={mostraOcupEd ? 3 : 2}>{describeAdjustment(valAdj)}</td>
                  <td className={[styles.dtDir, valDiff < 0 ? styles.dtMenos : styles.dtMais].join(' ')}>{valDiff > 0 ? '+' : ''}{fmtBRL(valDiff)}</td>
                  <td />
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      <ResumoSazonalidade detalhes={valDetalhesComAnterior} />
      <div className={styles.gdAdicionar}>
        <CalendarButton variant="secondary" type="button" className={styles.rvSecBtn} disabled={!podeCheckoutDepois}
          title={!podeCheckoutDepois ? tr('O quarto não está livre no dia seguinte') : undefined}
          onClick={() => setEditCheckout(somaDia(editCheckout, 1))}>
          {tr('+ Adicionar diária')}
        </CalendarButton>
      </div>
    </div>
  );
}
