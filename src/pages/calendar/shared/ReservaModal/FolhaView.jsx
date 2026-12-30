import { ChevronLeft, Loader2, X, AlertTriangle } from 'lucide-react';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { fmtDiaMes, addDaysStr, diffDays } from '../../utils/dateUtils';
import { situacaoSaldo, acaoPrincipal } from '../../utils/saldo';
import { textoSaldo } from '../../components/grade/PreviaReserva';
import { fmtBRL, fmtCpf, fmtRoom, diariasTxt, rotuloTipo } from '../../utils/formatters';
import { STATUS_LABEL } from '../../constants/calendarConstants';
import { adicionalMenor } from '../../utils/reservaUtils';
import { Dica } from '../comum';
import { PagamentoCardGl, PagamentoGl } from '../pagamento';
import { CalendarButton } from '../../../../components/ui/CalendarButton';

export function cabecalhoFolha(c, ativa, titulo) {
  const { onVoltar, handleClose, abasView, showAdjPreco, setShowAdjPreco, trocaAba, reserva, guestList,
    cardTotal, totalPago, pagamentoDeGrupo, carregandoView } = c;
  const saldo = situacaoSaldo({ status: reserva.status, total: cardTotal, pago: totalPago, grupo: pagamentoDeGrupo });
  return (
    <header className={[styles.bkTopo, styles.bkTopoAbas].join(' ')}>
      {onVoltar && <CalendarButton variant="ghost" type="button" className={styles.bkRedondoP} data-fechar="" onClick={handleClose} aria-label={tr('Voltar')}><ChevronLeft size={16} /></CalendarButton>}
      <div>
        {titulo ? <h2>{titulo}</h2> : (
          <div className={styles.bkAbas} role="group" aria-label={tr('Seções da reserva')}>
            {abasView.map(([k, rotulo]) => <button key={k} type="button" aria-pressed={ativa === k} onClick={() => { if (showAdjPreco) setShowAdjPreco(false); trocaAba(k); }}>{rotulo}</button>)}
          </div>
        )}
        <div className={styles.bkResumoTopo}>
          <b translate="no">{guestList[0]?.nome ?? reserva.titularNome ?? '—'}</b>
          <span>{tr('Apto')} {fmtRoom(reserva.quarto)}{reserva.tipoHospedagem ? ` · ${rotuloTipo(reserva.tipoHospedagem)}` : ''}</span>
          <span className={styles.bkEtiqueta} data-status={reserva.status}>{STATUS_LABEL[reserva.status] ?? tr('Ausente')}</span>
          <div className={styles.bkDatas}>
            <span><small>{tr('Check-in')}</small><b>{fmtDiaMes(reserva.dataInicio)}</b></span>
            <i>{diariasTxt(diffDays(reserva.dataInicio, reserva.dataFim))}</i>
            <span><small>{tr('Check-out')}</small><b>{fmtDiaMes(reserva.dataFim)}</b></span>
          </div>
          {textoSaldo(saldo) && <strong data-saldo={saldo.tipo}>{carregandoView ? '…' : textoSaldo(saldo)}</strong>}
        </div>
      </div>
      {!onVoltar && <CalendarButton variant="ghost" type="button" className={[styles.rcCloseBtn, styles.bkRedondoP].join(' ')} data-fechar="" onClick={handleClose} aria-label={tr('Fechar')}><X size={16} /></CalendarButton>}
    </header>
  );
}

export function folhaPessoas(c) {
  const { abaVista, guestList, rotuloTitular, reserva } = c;
  return (
    abaVista === 'hospedes' && <div>
      {guestList.length > 0 && <h3 className={styles.glCab}>{rotuloTitular}<Dica texto={tr('Responsável pela reserva. O titular não pode ser removido; para trocar, marque outra pessoa como titular.')} /></h3>}
      {guestList.slice(0, 1).map((h) => (
        <div key={h.id ?? h.nome} className={styles.glDatas}>
          <div className={styles.nrRotulo}><span>{h.nome}</span><small>{h.cpf ? fmtCpf(h.cpf) : '—'}</small></div>
        </div>
      ))}
      {guestList.length > 1 && <h3 className={styles.glCab}>{guestList.length > 2 ? tr('Acompanhantes') : tr('Acompanhante')}</h3>}
      {guestList.length > 1 && (
        <div className={styles.glDatas}>
          {guestList.slice(1).map((h) => (
            <div key={h.id ?? h.nome} className={styles.nrRotulo}>
              <span>{h.nome}</span>
              <small>{h.cpf ? fmtCpf(h.cpf) : '—'}</small>
            </div>
          ))}
        </div>
      )}
      {(reserva.idadesCriancas?.length ?? 0) > 0 && <h3 className={styles.glCab}>{reserva.idadesCriancas.length > 1 ? tr('Crianças') : tr('Criança')}<Dica texto={tr('Idades informadas na reserva, sem cadastro. Não alteram o valor.')} /></h3>}
      {(reserva.idadesCriancas?.length ?? 0) > 0 && (
        <div className={styles.glDatas}>
          {reserva.idadesCriancas.map((idade, i) => (
            <div key={i} className={styles.nrRotulo}>
              <span>{tr('Criança {{n}}', { n: i + 1 })}</span>
              <small>{idade === 0 ? tr('Menos de 1 ano') : `${idade} ${idade === 1 ? tr('ano') : tr('anos')}`}</small>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function folhaValores(c) {
  const { abaVista, effectiveDetalhes, reserva, isDiariaAdj, diariaAdjValor, resumoFinEl } = c;
  return (
    abaVista === 'diarias' && <>
      <div className={styles.glDatas}>
        {effectiveDetalhes.map((d, i) => {
          const ini = addDaysStr(reserva.dataInicio, i);
          return (
            <div key={i} className={styles.nrRotulo}>
              <span>
                {tr('{{n}}ª Diária', { n: i + 1 })} · {fmtDiaMes(ini)} → {fmtDiaMes(addDaysStr(ini, 1))}{d.meia_diaria ? ` · ${tr('Meia diária')}` : ''}
                {d.sazonalidade?.descricao && <small style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 7, color: 'var(--q-alerta, #b45309)', fontSize: 12 }}><AlertTriangle size={13} aria-hidden="true" />{d.sazonalidade.descricao}<Dica texto={tr('Sazonalidade é um acréscimo ou desconto automático na diária em datas especiais, como feriados, fins de semana e alta temporada. Ela é configurada nos preços de cada categoria.')} /></small>}
              </span>
              {!isDiariaAdj && d.sazonalidade && Math.abs(d.acrescimo_sazonalidade ?? 0) >= 0.005
                ? <b><s style={{ color: 'var(--soft)', fontWeight: 400, marginRight: 6 }}>{fmtBRL((d.valor_final ?? 0) - adicionalMenor(d) - d.acrescimo_sazonalidade)}</s><span style={{ color: 'var(--q-alerta, #b45309)' }}>{fmtBRL((d.valor_final ?? 0) - adicionalMenor(d))}</span></b>
                : <b>{fmtBRL(isDiariaAdj ? diariaAdjValor : (d.valor_final ?? 0) - adicionalMenor(d))}</b>}
            </div>
          );
        })}
      </div>
      {resumoFinEl && <div className={styles.bkCartao}>{resumoFinEl}</div>}
    </>
  );
}

export function folhaPagamentos(c) {
  const { abaVista, totalPago, cardTotal, pagInline, quitado, setPagInline, salvarPagamento, saving,
    tiposPagamento, reserva, pagamentos, setViewPagamento, temOpcoes, canCheckin } = c;
  const rodapeRecebe = acaoPrincipal({ status: reserva.status, podeCheckin: canCheckin, devendo: !quitado }) === 'receber';
  return (
    abaVista === 'pagamentos' && <div className={styles.bkPags}>
      <div className={styles.glDatas}>
        <div className={styles.glPar}>
          <div className={styles.nrRotulo}><span>{tr('Pago')}</span><b>{fmtBRL(totalPago)}</b></div>
          <div className={styles.nrRotulo}><span style={{ color: 'var(--q-alerta, #b45309)' }}>{tr('Pendente')}</span><b style={{ color: 'var(--q-alerta, #b45309)' }}>{fmtBRL(Math.max(0, cardTotal - totalPago))}</b></div>
        </div>
      </div>
      {pagInline && !quitado ? (
        <PagamentoGl onClose={() => setPagInline(false)} onConfirm={salvarPagamento} isSubmitting={saving} tiposPagamento={tiposPagamento}
          titularNome={reserva.titularNome} lastPayerName={pagamentos.filter((p) => !p.cancelado).at(-1)?.nomePagador ?? null} valorTotal={cardTotal} valorPago={totalPago} />
      ) : (<>
        {pagamentos.map((p) => <PagamentoCardGl key={p.id} p={p} onDetalhes={setViewPagamento} recolhivel={pagamentos.length > 1} />)}
        {pagamentos.length === 0 && <p className={styles.bkVazio}>{tr('Nenhum pagamento registrado.')}</p>}
        {temOpcoes && !rodapeRecebe && <div className={styles.bkAcao}><CalendarButton variant="secondary" type="button" className={styles.bkBtn} disabled={quitado} title={quitado ? tr('Pagamento total efetuado') : undefined} onClick={() => setPagInline(true)}>{tr('Receber pagamento')}</CalendarButton></div>}
      </>)}
    </div>
  );
}

export function folhaReserva(c) {
  const { edicao, editActiveTab, abaAtiva, abaEdicao, cabFolha, resumoViewEl, reserva, temOpcoes, obsEl } = c;
    const mostraEd = !!edicao && (editActiveTab === 'reserva' || abaAtiva === abaEdicao);
    const abaVista = mostraEd ? null : abaAtiva;
    const vEd = edicao?.valores;
    return (
    <>
      {cabFolha(abaVista, mostraEd && editActiveTab === 'reserva' ? tr('Editar reserva') : null)}
      <div className={styles.bkMiolo}>
        <div className={styles.bkConteudo}>
          {mostraEd && vEd && (
            <div className={styles.glDatas}>
              {vEd.pagamento ? (
                <>
                  <div className={styles.nrRotulo}><span>{tr('Total')}</span><b>{fmtBRL(vEd.novo)}</b></div>
                  <div className={styles.nrRotulo}><span>{tr('Pago')}</span><b>{fmtBRL(vEd.pago ?? 0)}</b></div>
                  <div className={styles.nrRotulo}><span style={{ color: 'var(--q-alerta, #b45309)' }}>{tr('Pendente')}<Dica texto={tr('Total da reserva menos o que já foi pago.')} /></span><b style={{ color: 'var(--q-alerta, #b45309)' }}>{fmtBRL(Math.max(0, vEd.novo - (vEd.pago ?? 0)))}</b></div>
                </>
              ) : (
                <>
                  <div className={styles.nrRotulo}><span>{tr('Valor atual')}</span><b>{fmtBRL(vEd.antes)}</b></div>
                  <div className={styles.nrRotulo}><span style={{ color: 'var(--q-alerta, #b45309)' }}>{tr('Novo valor')}</span><b style={{ color: 'var(--q-alerta, #b45309)' }}>{vEd.carregando ? <Loader2 size={15} className={styles.spin} /> : fmtBRL(vEd.novo)}</b></div>
                </>
              )}
            </div>
          )}
          {mostraEd && edicao.conteudo}
          {abaVista === 'resumo' && <>
            {resumoViewEl()}
            {reserva.status === 'cancelado' && reserva.motivoCancelamento
              ? <div className={styles.bkCartao}><small>{tr('Motivo do cancelamento')}</small><div>{reserva.motivoCancelamento}</div></div>
              : (reserva.observacao || temOpcoes) && obsEl}
          </>}
          {folhaPessoas({ ...c, abaVista })}
          {folhaValores({ ...c, abaVista })}
          {folhaPagamentos({ ...c, abaVista })}
        </div>
      </div>
    </>
  );
}
