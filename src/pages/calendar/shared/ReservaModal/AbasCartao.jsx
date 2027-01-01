import { CheckCircle2 } from 'lucide-react';
import { describeAdjustment } from '../../../../components/ui/PriceAdjustmentModal';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { periodoDiaria, fmtDiaMes, fmtDataHoraPag, addDaysStr } from '../../utils/dateUtils';
import { rotuloPagamento, fmtBRL, descricaoHospedes } from '../../utils/formatters';
import { normalizaAdultos } from '../../utils/reservaUtils';
import { ResumoSazonalidade, SazAntes } from '../comum';
import { CalendarButton } from '../../../../components/ui/CalendarButton';

export function abaDiarias(c) {
  const { abaAtiva, cardTotal, baseTotal, reserva, effectiveDetalhes, isDiariaAdj, diariaAdjValor, priceAdj } = c;
  return (
    abaAtiva === 'diarias' && (() => {
      const aggDiff    = cardTotal - baseTotal;
      const funcAjuste = reserva.novoPreco?.funcionario?.nome;
      const ocupDe     = (d) => normalizaAdultos(descricaoHospedes(d.descricao)) || '—';
      const mostraOcup = new Set(effectiveDetalhes.map(ocupDe)).size > 1;
      return (
        <div className={[styles.rcSection, styles.vwAba].join(' ')}>
          <div className={styles.dtScroll}>
            <table className={[styles.dtTable, styles.gvTabela].join(' ')}>
              <thead><tr>
                <th>{tr('Nº')}</th><th>{tr('Período')}</th>{mostraOcup && <th>{tr('Ocupação')}</th>}<th className={styles.dtDir}>{tr('Valor')}</th>
              </tr></thead>
              <tbody>
                {effectiveDetalhes.map((d, i) => {
                  const ini   = addDaysStr(reserva.dataInicio, i);
                  const orig  = d.valor_final ?? 0;
                  const valor = isDiariaAdj ? diariaAdjValor : orig;
                  return (
                    <tr key={i}>
                      <td><span className={styles.dtNum}>{String(i + 1).padStart(2, '0')}</span></td>
                      <td>{periodoDiaria(d.descricao) ? periodoDiaria(d.descricao).replace(/(\d{2}\/\d{2})\/\d{4}/g, '$1').replace(/\s*->\s*/, ' → ') : `${fmtDiaMes(ini)} → ${fmtDiaMes(addDaysStr(ini, 1))}`}{!mostraOcup && d.meia_diaria && <span className={styles.dtTag}>{tr('Meia diária')}</span>}</td>
                      {mostraOcup ? (
                        <td className={styles.dtQuebra}>
                          {ocupDe(d)}
                          {d.meia_diaria && <span className={styles.dtTag}>{tr('Meia diária')}</span>}
                        </td>
                      ) : null}
                      <td className={[styles.dtDir, styles.dtValor].join(' ')}>
                        {isDiariaAdj && Math.abs(valor - orig) >= 0.005 ? <span className={styles.rcDiariaOld}>{fmtBRL(orig)}</span> : d.sazonalidade && <SazAntes valor={orig} acr={d.acrescimo_sazonalidade} />}
                        {fmtBRL(valor)}
                      </td>
                    </tr>
                  );
                })}
                {priceAdj && !isDiariaAdj && Math.abs(aggDiff) >= 0.005 && (
                  <tr>
                    <td colSpan={mostraOcup ? 3 : 2}>{describeAdjustment(priceAdj)}{funcAjuste ? tr(' · por {{funcAjuste}}', { funcAjuste }) : ''}</td>
                    <td className={[styles.dtDir, aggDiff < 0 ? styles.dtMenos : styles.dtMais].join(' ')}>
                      {aggDiff > 0 ? '+' : ''}{fmtBRL(aggDiff)}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className={styles.gvTotal}>
            <span>{tr('Total')}</span>
            <b>{fmtBRL(cardTotal)}</b>
          </div>
          <ResumoSazonalidade detalhes={effectiveDetalhes} />
        </div>
      );
    })()
  );
}

export function abaPagamentos(c) {
  const { abaAtiva, pagamentos, setViewPagamento, totalGeral: cardTotal, totalPago, temOpcoes, setAcoesOpen,
    setEditActiveTab, setEditing, setShowPayModal } = c;
  return (
    abaAtiva === 'pagamentos' && (
      <div className={[styles.rcSection, styles.vwAba].join(' ')}>
        {pagamentos.length === 0 ? (
          <div className={styles.pagEmpty}>{tr('Nenhum pagamento registrado.')}</div>
        ) : (
          <div className={styles.gvPagLista}>
            {pagamentos.map((p) => (
              <button key={p.id} type="button" className={[styles.gvPag, p.cancelado ? styles.gvPagCancelado : ''].join(' ')}
                onClick={() => setViewPagamento(p)} title={tr('Ver detalhes')}>
                <span className={styles.gvPagInfo}>
                  <b>{rotuloPagamento(p.formaPagamento, p.descricao)}</b>
                  <span>
                    {fmtDataHoraPag(p.dataRegistro)}
                    {p.descricao && p.formaPagamento && p.descricao !== p.formaPagamento ? ` · ${p.descricao}` : ''}
                    {p.cancelado ? ` · ${tr('Cancelado')}` : ''}
                  </span>
                  {p.nomePagador && <small>{tr('Responsável')}: <b>{p.nomePagador}</b></small>}
                </span>
                <b className={styles.gvPagValor}>{fmtBRL(p.valor)}</b>
              </button>
            ))}
          </div>
        )}
        <div className={styles.gvSaldo}>
          <div><span>{tr('Total da reserva')}</span><span>{fmtBRL(cardTotal)}</span></div>
          <div><span>{tr('Pago')}</span><span>{fmtBRL(totalPago)}</span></div>
          <div className={[styles.gvSaldoFim, cardTotal > 0 && cardTotal - totalPago <= 0.005 ? styles.rfPendOk : ''].join(' ')}><span>{tr('Restante')}</span><b>{fmtBRL(Math.max(0, cardTotal - totalPago))}</b></div>
          {cardTotal > 0 && cardTotal - totalPago <= 0.005 && <p className={styles.rfOk}><CheckCircle2 size={14} /> {tr('Pagamento total efetuado')}</p>}
        </div>
        {temOpcoes && (
          <div className={styles.vwAcaoFim}>
            <CalendarButton variant="secondary" type="button" className={styles.gvAbaLink}
              onClick={() => { setAcoesOpen(false); setEditActiveTab('pagamentos'); setEditing(true); setShowPayModal(true); }}>
              {tr('Adicionar pagamento')}
            </CalendarButton>
          </div>
        )}
      </div>
    )
  );
}
