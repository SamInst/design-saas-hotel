import { ChevronRight, Plus, X, Check, DollarSign } from 'lucide-react';
import { Button } from '../../../../components/ui/Button';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { fmtDataHoraPag } from '../../utils/dateUtils';
import { rotuloPagamento, fmtBRL } from '../../utils/formatters';
import { iconePagamento } from '../comum';
import { comoBotao } from '../../utils/acessivel';
import { PagamentoCardGl, PagamentoGl } from '../pagamento';
import { CalendarButton } from '../../../../components/ui/CalendarButton';

export function pagamentosEdicao(c) {
  const { editActiveTab, reserva, inline, pagamentos, setViewPagamento, totalNovo, totalPago,
    setShowPayModal, renderComparador, linhasValores, goBackFromEdit, renderValoresLista } = c;
  return (
    editActiveTab === 'pagamentos' && (() => {
      const editavel = reserva.status !== 'hospedado' && reserva.status !== 'finalizado' && reserva.status !== 'cancelado';
      if (inline) {
        return (
          <div className={styles.edAba}>
            <div className={styles.gvAbaHead}>
              <h2>{tr('Editar pagamentos')}</h2>
              <span>{pagamentos.length}</span>
            </div>
            {pagamentos.length === 0 ? (
              <div className={styles.pagEmpty}>{tr('Nenhum pagamento registrado.')}</div>
            ) : (
              <div className={styles.bkPags}>{pagamentos.map((p) => <PagamentoCardGl key={p.id} p={p} onDetalhes={setViewPagamento} recolhivel={pagamentos.length > 1} />)}</div>
            )}
            {editavel && (
              <CalendarButton variant="secondary" type="button" className={[styles.glAdd, styles.glAddPeq].join(' ')} disabled={totalNovo > 0 && totalNovo - totalPago <= 0.005}
                title={totalNovo > 0 && totalNovo - totalPago <= 0.005 ? tr('Pagamento total efetuado') : undefined} onClick={() => setShowPayModal(true)}>
                <Plus size={15} strokeWidth={2.5} /> {tr('Adicionar pagamento')}
              </CalendarButton>
            )}
          </div>
        );
      }
      return (
        <div className={styles.rcCard}>
          {renderComparador(linhasValores(true))}
          <div className={[styles.rcSection, styles.rcSectionNoLine].join(' ')}>
            <div className={styles.rcSectionHead}>
              <span className={styles.rcSectionLabel}>{tr('Pagamentos')}</span>
              {inline && editavel && (
                <CalendarButton variant="secondary" type="button" className={styles.rvSecBtn} onClick={() => setShowPayModal(true)}>
                  {tr('+ Adicionar pagamento')}
                </CalendarButton>
              )}
              {!inline && (
                <CalendarButton variant="ghost" type="button" className={styles.rcCloseBtn} onClick={goBackFromEdit} aria-label={tr('Fechar')}>
                  <X size={17} />
                </CalendarButton>
              )}
            </div>
            {inline ? (
              <div className={styles.dtScroll}>
                <table className={styles.dtTable}>
                  <thead><tr>
                    <th>{tr('Forma de pagamento & data hora')}</th><th>{tr('Pagador')}</th><th className={styles.dtDir}>{tr('Valor')}</th><th />
                  </tr></thead>
                  <tbody>
                    {pagamentos.length === 0 ? (
                      <tr><td colSpan={4} className={styles.dtVazio}>{tr('Nenhum pagamento registrado.')}</td></tr>
                    ) : pagamentos.map((p) => (
                      <tr key={p.id} className={p.cancelado ? styles.dtCancelado : ''}>
                        <td>
                          <span className={styles.dtForma}>
                            <span className={[styles.finPgIcon, p.cancelado ? styles.finPgIconOff : ''].join(' ')}>{iconePagamento(p.formaPagamento)}</span>
                            <span>
                              <span className={styles.dtCelTit}>{rotuloPagamento(p.formaPagamento, p.descricao)}</span>
                              <span className={styles.dtCelSub}>{fmtDataHoraPag(p.dataRegistro)}{p.cancelado ? ` · ${tr('Cancelado')}` : ''}</span>
                            </span>
                          </span>
                        </td>
                        <td className={[styles.dtQuebra, styles.dtPagador].join(' ')}>{p.nomePagador || '—'}</td>
                        <td className={[styles.dtDir, styles.dtValor].join(' ')}>{fmtBRL(p.valor)}</td>
                        <td className={styles.dtSetaCel}>
                          <CalendarButton variant="ghost" type="button" className={styles.dtSeta} onClick={() => setViewPagamento(p)} title={tr('Ver detalhes')} aria-label={tr('Ver detalhes')}>
                            <ChevronRight size={16} />
                          </CalendarButton>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : pagamentos.length === 0 && <div className={styles.pagEmpty}>{tr('Nenhum pagamento registrado.')}</div>}
            {!inline && pagamentos.map((p) => (
              <div key={p.id} {...comoBotao}
                className={[styles.step3PagRow, styles.pagCardClickable, p.cancelado ? styles.rvPayItemCancelado : ''].join(' ')}
                onClick={() => setViewPagamento(p)}>
                <div className={styles.step3PagRowTop}>
                  <span className={styles.step3PagDesc}>{p.descricao || p.formaPagamento || tr('Pagamento')}</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 'auto', flexShrink: 0 }}>
                    <span className={p.cancelado ? styles.pagCardValorCancelado : styles.step3PagVal}>{fmtBRL(p.valor)}</span>
                  </div>
                </div>
                {(p.dataRegistro || p.formaPagamento) && (
                  <div className={styles.step3PagMeta}>{[p.dataRegistro, p.formaPagamento].filter(Boolean).join(' · ')}</div>
                )}
                {p.nomePagador && <div className={styles.step3PagMeta}>{p.nomePagador}</div>}
                {p.funcionario && <div className={styles.step3PagMeta}>{tr('registrado por')} {p.funcionario}</div>}
                {p.cancelado && <span className={styles.pagCardCanceladoBadge}>{tr('Cancelado')}</span>}
              </div>
            ))}

            {!inline && renderValoresLista()}
          </div>

          {editavel && !inline && (
            <div className={styles.rcActions}>
              <CalendarButton variant="primary" type="button" className={[styles.rcBtn, styles.rcBtnPay].join(' ')}
                onClick={() => setShowPayModal(true)}>
                <DollarSign size={15} /> {tr('Registrar pagamento')}
              </CalendarButton>
            </div>
          )}
        </div>
      );
    })()
  );
}

export function pagamentoConteudo(c) {
  const { pagRegistrado, fecharPag, handleAddPagamento, tiposPagamento, reserva, pagamentos, totalPago } = c;
  return (
    <>
        {pagRegistrado ? (
          <div className={styles.pagRecibo}>
            <span className={styles.pagReciboOk}><Check size={22} /></span>
            <p className={styles.pagReciboValor}>{fmtBRL(pagRegistrado.valor)}</p>
            <div className={styles.pagReciboLista}>
              <div><span>{tr('Forma')}</span><b className={styles.pagReciboForma}><span className={styles.finPgIcon}>{iconePagamento(pagRegistrado.formaPagamento)}</span>{pagRegistrado.formaPagamento || '—'}</b></div>
              <div><span>{tr('Pagador')}</span><b>{pagRegistrado.nomePagador || '—'}</b></div>
              {pagRegistrado.descricao && <div><span>{tr('Descrição')}</span><b>{pagRegistrado.descricao}</b></div>}
              <div><span>{tr('Data')}</span><b>{pagRegistrado.dataRegistro}</b></div>
            </div>
            <p className={styles.pagReciboAviso}>{tr('O pagamento entra na reserva ao clicar em Salvar.')}</p>
          </div>
        ) : (
          <PagamentoGl onClose={fecharPag} onConfirm={handleAddPagamento} tiposPagamento={tiposPagamento} titularNome={reserva.titularNome} lastPayerName={pagamentos.filter(p => !p.cancelado).at(-1)?.nomePagador ?? null} valorTotal={reserva.valorTotal} valorPago={totalPago} />
        )}
    </>
  );
}

export function pagamentoRodape(c) {
  const { pagRegistrado, setPagRegistrado, fecharPag } = c;
  const pagRodape = pagRegistrado ? (
    <>
      <CalendarButton as={Button} variant="outline" className={styles.btnSolid} onClick={() => setPagRegistrado(null)}>{tr('Registrar outro')}</CalendarButton>
      <CalendarButton as={Button} variant="primary" baseVariant="primary" className={[styles.btnSolid, styles.btnPrimary].join(' ')} onClick={fecharPag}>{tr('Concluir')}</CalendarButton>
    </>
  ) : null;
  return pagRodape;
}
