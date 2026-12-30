import { Trash2, Loader2, AlertTriangle } from 'lucide-react';
import { DatePicker } from '../../../../components/ui/DatePicker';
import { TimePicker } from '../../../../components/ui/TimePicker';
import { maskBRL } from '../../../recepcao/shared/helpers';
import { describeAdjustment } from '../../../../components/ui/PriceAdjustmentModal';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { formatDate, fmtDateBR, periodoDiaria, fmtDiaMes, addDaysStr } from '../../utils/dateUtils';
import { fmtBRL, descricaoHospedes } from '../../utils/formatters';
import { adicionalMenor, somaMin, caretNoFim } from '../../utils/reservaUtils';
import { linhasMenores, Dica } from '../comum';
import { AptosMulti } from '../pickers/pickers';
import { CalendarButton } from '../../../../components/ui/CalendarButton';

export function dadosEdicao(c) {
  const { unico, movendo, comparacaoMover, editActiveTab, inline, diasNovos, valPersistidas, editCalcLoading,
    editCheckin, mudaCheckin, pernoite, checkinBloqueados, editCheckout, setEditCheckout, maxCheckout,
    editMeia, meiaBloqueada, setEditMeia, setEditHoraMeia, editHoraMeia, editCatCheckout, editQuarto,
    setEditQuarto, editAvailableRooms, categorias, editAvailLoading, temMeiaEdit, pessoasEd,
    valDetalhesComAnterior, reserva, valIsDiariaAdj, valDiariaValor, podeCheckinDepois, podeCheckoutAntes,
    somaDia, valDetalhes, valAdj, valDiff, totalNovo, ajOn, setAjOn, setAjValor, ajSinal, ajModo, setAjSinal,
    setAjModo, ajValor, editObs, setEditObs } = c;
  return (
    unico && movendo ? comparacaoMover() : (unico || (editActiveTab === 'dados' && inline)) && (
      <div className={styles.edAba}>
        {unico ? <h3 className={styles.glCab}>{tr('Hospedagem')}</h3> : (
          <div className={styles.gvAbaHead}>
            <h2>{tr('Editar diárias')}</h2>
            <span>{diasNovos}</span>
            {!valPersistidas && editCalcLoading && <Loader2 size={13} className={styles.spin} />}
          </div>
        )}
        <div className={styles.glDatas}>
          <div className={styles.nrRotulo}>
            <span>{tr('Entrada')}<Dica texto={tr('Mudar as datas recalcula as diárias e os valores da reserva.')} /></span>
            <div className={styles.dateCompact}>
              <DatePicker mode="single" value={editCheckin} sobrio onChange={mudaCheckin} readOnly={!!pernoite}
                minDate={new Date()} disabledDates={checkinBloqueados} placeholder={tr('Data de check-in')} />
            </div>
          </div>
          <div className={styles.nrRotulo}>
            <span>{tr('Saída')}</span>
            <div className={styles.dateCompact}>
              <DatePicker mode="single" value={editCheckout} sobrio onChange={setEditCheckout}
                minDate={editCheckin ?? undefined} maxDate={maxCheckout ?? undefined} placeholder={tr('Data de check-out')} />
            </div>
          </div>
          {editCheckout && (
            <label className={styles.nrRotulo}>
              <span>{tr('Meia diária')}<Dica texto={tr('Cobra metade da diária do dia da saída quando o hóspede sai depois do horário normal de check-out.')} /></span>
              <input type="checkbox" checked={editMeia} disabled={meiaBloqueada && !editMeia}
                onChange={(e) => { setEditMeia(e.target.checked); if (!e.target.checked) setEditHoraMeia(''); }} />
            </label>
          )}
          {editMeia && (
            <div className={styles.nrRotulo}>
              <span>{tr('Hora de saída')}<Dica texto={tr('Precisa ser depois do horário de check-out da categoria do quarto.')} /></span>
              <div className={styles.glHora}><TimePicker value={editHoraMeia} onChange={setEditHoraMeia} min={somaMin(editCatCheckout, 1)} max={somaMin(editCatCheckout, 720)} /></div>
            </div>
          )}
          <div className={styles.nrRotulo}>
            <span>{tr('Quarto da estadia')}<Dica texto={tr('Só aparecem como livres os quartos sem reserva em todo o período. Trocar de quarto recalcula as diárias.')} /></span>
            <AptosMulti value={editQuarto} onChange={(v) => { if (v.length) setEditQuarto([v[v.length - 1]]); }}
              availableRooms={editAvailableRooms} categorias={categorias} loading={editAvailLoading} />
          </div>
        </div>
        {editMeia && (
          <small className={temMeiaEdit ? styles.meiaDiariaAviso : styles.meiaDiariaHint} style={{ padding: '0 6px' }}>
            {meiaBloqueada
              ? tr('O quarto tem entrada na tarde de {{v0}}', { v0: fmtDateBR(formatDate(editCheckout)) })
              : temMeiaEdit
                ? tr('Meio valor da diária de {{v0}}', { v0: fmtDateBR(formatDate(editCheckout)) })
                : tr('Informe uma hora após o checkout da categoria ({{checkoutCatHora}})', { checkoutCatHora: editCatCheckout })}
          </small>
        )}

        {unico && (
          <>
            <h3 className={styles.glCab}>{tr('Hóspedes')}</h3>
            {pessoasEd()}
            <h3 className={styles.glCab}>{tr('Diárias')}{editCalcLoading && <Loader2 size={13} className={styles.spin} />}</h3>
          </>
        )}

        {valDetalhesComAnterior.length === 0 ? (
          <div className={styles.pagEmpty}>{editCalcLoading ? tr('Calculando…') : tr('Sem diárias para o período.')}</div>
        ) : (
          <div className={styles.glDatas}>
            {valDetalhesComAnterior.map((d, i, arr) => {
              const ini   = addDaysStr(editCheckin ? formatDate(editCheckin) : reserva.dataInicio, i);
              const orig  = d.valor_final ?? 0;
              const menor = valIsDiariaAdj ? 0 : adicionalMenor(d);
              const valor = valIsDiariaAdj ? valDiariaValor : orig - menor;
              const antes = valIsDiariaAdj ? orig : d._valorAnterior != null ? d._valorAnterior - menor : d._valorAnterior;
              const mudou = antes != null && Math.abs(antes - valor) >= 0.005;
              const per   = periodoDiaria(d.descricao);
              const primeira = i === 0 && arr.length > 1 && podeCheckinDepois;
              const ultima   = i === arr.length - 1 && arr.length > 1 && podeCheckoutAntes;
              const periodo = per ? per.replace(/(\d{2}\/\d{2})\/\d{4}/g, '$1').replace(/\s*->\s*/, ' → ') : `${fmtDiaMes(ini)} → ${fmtDiaMes(addDaysStr(ini, 1))}`;
              return (
                <div key={i} className={styles.nrRotulo}>
                  <span>
                    {String(i + 1).padStart(2, '0')} · {periodo}{d.meia_diaria ? ` · ${tr('Meia diária')}` : ''}
                    {(() => { const o = descricaoHospedes(d.descricao); return o ? <small style={{ display: 'block', marginTop: 3, color: 'var(--soft)', fontSize: 12 }}>{o}</small> : null; })()}
                    {d.sazonalidade?.descricao && <small style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 7, color: 'var(--q-alerta, #b45309)', fontSize: 12 }}><AlertTriangle size={13} aria-hidden="true" />{d.sazonalidade.descricao}<Dica texto={tr('Sazonalidade é um acréscimo ou desconto automático na diária em datas especiais, como feriados, fins de semana e alta temporada. Ela é configurada nos preços de cada categoria.')} /></small>}
                  </span>
                  <b>{mudou && <s style={{ color: 'var(--soft)', fontWeight: 400, marginRight: 6 }}>{fmtBRL(antes)}</s>}{fmtBRL(valor)}</b>
                  {(primeira || ultima) ? (
                    <CalendarButton variant="ghost" type="button" className={styles.nrLixo} title={tr('Remover diária')} aria-label={tr('Remover diária')}
                      onClick={() => (ultima ? setEditCheckout(somaDia(editCheckout, -1)) : mudaCheckin(somaDia(editCheckin, 1)))}>
                      <Trash2 size={16} />
                    </CalendarButton>
                  ) : (arr.length > 1 && (podeCheckinDepois || podeCheckoutAntes)) ? <span style={{ width: 44, flex: 'none' }} /> : null}
                </div>
              );
            })}
            {!valIsDiariaAdj && linhasMenores(valDetalhes).map((m) => <div key={m.k} className={styles.nrRotulo}><span>{m.rotulo}</span><b style={{ whiteSpace: 'nowrap' }}>{m.valor}</b></div>)}
            {valAdj && !valIsDiariaAdj && Math.abs(valDiff) >= 0.005 && (
              <div className={styles.nrRotulo}>
                <span>{describeAdjustment(valAdj)}</span>
                <b>{valDiff > 0 ? '+' : ''}{fmtBRL(valDiff)}</b>
                {valDetalhesComAnterior.length > 1 && (podeCheckinDepois || podeCheckoutAntes) && <span style={{ width: 44, flex: 'none' }} />}
              </div>
            )}
            <div className={styles.nrRotulo}><span>{tr('Total')}</span><b>{fmtBRL(totalNovo)}</b>{valDetalhesComAnterior.length > 1 && (podeCheckinDepois || podeCheckoutAntes) && <span style={{ width: 44, flex: 'none' }} />}</div>
          </div>
        )}

        {unico && (
          <>
            <div className={styles.glDatas}>
              <label className={styles.nrRotulo}>
                <span>{tr('Alterar valor')}</span>
                <input type="checkbox" checked={ajOn} onChange={(e) => { setAjOn(e.target.checked); if (!e.target.checked) setAjValor(''); }} />
              </label>
              {ajOn && (
                <>
                  <div className={styles.nrRotulo}><span>{tr('Tipo')}</span>
                    <select aria-label={tr('Tipo')} value={ajSinal} disabled={ajModo === 'diaria'} onChange={(e) => setAjSinal(e.target.value)}>
                      <option value="desconto">{tr('Desconto (−)')}</option>
                      <option value="adicional">{tr('Adicional (+)')}</option>
                    </select>
                  </div>
                  <div className={styles.nrRotulo}><span>{tr('Forma')}</span>
                    <select aria-label={tr('Forma')} value={ajModo} onChange={(e) => { setAjModo(e.target.value); setAjValor(''); }}>
                      <option value="desconto">{tr('Valor (R$)')}</option>
                      <option value="porcentagem">{tr('Porcentagem (%)')}</option>
                      <option value="diaria">{tr('Novo valor da diária (R$)')}</option>
                    </select>
                  </div>
                  <div className={styles.nrRotulo}><span>{ajModo === 'porcentagem' ? tr('Porcentagem (%)') : tr('Valor')}</span>
                    {ajModo === 'porcentagem'
                      ? <input className={styles.glCampo} type="number" min="0" step="1" placeholder={tr('Ex.: 10')} value={ajValor} aria-label={tr('Valor')} onChange={(e) => setAjValor(e.target.value)} />
                      : <input className={styles.glCampo} inputMode="numeric" placeholder={tr('R$ 0,00')} value={ajValor} aria-label={tr('Valor')} onFocus={caretNoFim} onClick={caretNoFim} onChange={(e) => setAjValor(maskBRL(e.target.value))} />}
                  </div>
                </>
              )}
            </div>
            <h3 className={styles.glCab}>{tr('Observação')}</h3>
            <div className={styles.bkObsBloco}>
              <label className={styles.bkObs}>
                <textarea rows={3} data-busca="" aria-label={tr('Observação')} placeholder={tr('Observação sobre a reserva')} value={editObs} onChange={(e) => setEditObs(e.target.value)} />
              </label>
            </div>
          </>
        )}
      </div>
    )
  );
}
