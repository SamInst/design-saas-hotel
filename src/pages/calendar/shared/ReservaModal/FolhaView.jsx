import { ChevronLeft, Loader2, X, AlertTriangle, BedDouble, CalendarCheck, Inbox, FileText, CheckCheck, XCircle, UserX, Plus } from 'lucide-react';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { fmtDiaMes, addDaysStr, fmtDataHoraPag } from '../../utils/dateUtils';
import { fmtBRL, fmtCpf, fmtRoom, rotuloTipo } from '../../utils/formatters';
import { STATUS_LABEL } from '../../constants/calendarConstants';
import { adicionalMenor } from '../../utils/reservaUtils';
import { Dica } from '../comum';
import { resumoConsumo } from '../../utils/consumo';
import { PagamentoGl } from '../pagamento';
import { CalendarButton } from '../../../../components/ui/CalendarButton';

const ICONE_STATUS = { hospedado: BedDouble, confirmada: CalendarCheck, solicitada: Inbox, orcamento: FileText, finalizado: CheckCheck, cancelado: XCircle };

export function cabecalhoFolha(c, ativa, titulo) {
  const { onVoltar, handleClose, abasView, showAdjPreco, setShowAdjPreco, trocaAba, reserva, guestList,
    catNome, travado } = c;
  const Icone = ICONE_STATUS[reserva.status] ?? UserX;
  return (
    <header className={[styles.bkTopo, styles.bkTopoAbas].join(' ')}>
      {onVoltar && <CalendarButton variant="ghost" type="button" className={styles.bkRedondoP} disabled={travado} data-fechar="" onClick={handleClose} aria-label={tr('Voltar')}><ChevronLeft size={16} /></CalendarButton>}
      <div>
        {titulo ? <h2>{titulo}</h2> : (
          <div className={styles.bkAbas} role="group" aria-label={tr('Seções da reserva')}>
            {abasView.map(([k, rotulo]) => <button key={k} type="button" aria-pressed={ativa === k} disabled={travado && ativa !== k} onClick={() => { if (showAdjPreco) setShowAdjPreco(false); trocaAba(k); }}>{rotulo}</button>)}
          </div>
        )}
        <div className={styles.bkResumoTopo}>
          <b translate="no">{guestList[0]?.nome ?? reserva.titularNome ?? '—'}</b>
          <span>{[`${tr('Apto')} ${fmtRoom(reserva.quarto)}`, catNome, reserva.tipoHospedagem && rotuloTipo(reserva.tipoHospedagem)].filter(Boolean).join(' · ')}</span>
        </div>
      </div>
      <span className={styles.bkSit} data-status={reserva.status}><Icone size={18} aria-hidden="true" />{STATUS_LABEL[reserva.status] ?? tr('Ausente')}</span>
      {!onVoltar && <CalendarButton variant="ghost" type="button" className={[styles.rcCloseBtn, styles.bkRedondoP].join(' ')} data-fechar="" disabled={travado} onClick={handleClose} aria-label={tr('Fechar')}><X size={16} /></CalendarButton>}
    </header>
  );
}

export function folhaPessoas(c) {
  const { abaVista, guestList, rotuloTitular, reserva } = c;
  if (abaVista !== 'hospedes') return null;
  const idades = reserva.idadesCriancas ?? [];
  const linha = (chave, nome, detalhe, papel) => {
    const partes = String(nome ?? '').trim().split(/\s+/);
    return (
      <li key={chave}>
        <i aria-hidden="true">{[partes[0]?.[0], partes.length > 1 ? partes.at(-1)[0] : ''].join('').toUpperCase()}</i>
        <div><b>{nome}</b><small>{detalhe}</small></div>
        {papel}
      </li>
    );
  };
  return (
    <ul className={styles.qPessoas}>
      {guestList.map((h, i) => linha(h.id ?? h.nome, h.nome, h.cpf ? `CPF ${fmtCpf(h.cpf)}` : tr('CPF não informado'),
        i === 0
          ? <em data-titular="">{rotuloTitular}<Dica texto={tr('Responsável pela reserva. O titular não pode ser removido; para trocar, marque outra pessoa como titular.')} /></em>
          : <em>{tr('Acompanhante')}</em>))}
      {idades.map((idade, i) => linha(`c${i}`, tr('Criança {{n}}', { n: i + 1 }), idade === 0 ? tr('Menos de 1 ano') : `${idade} ${idade === 1 ? tr('ano') : tr('anos')}`,
        <em>{tr('Criança')}<Dica texto={tr('Idades informadas na reserva, sem cadastro. Não alteram o valor.')} /></em>))}
    </ul>
  );
}

export function folhaValores(c) {
  const { abaVista, effectiveDetalhes, reserva, isDiariaAdj, diariaAdjValor, resumoFinEl } = c;
  return (
    abaVista === 'diarias' && <>
      <ul className={styles.qDiarias}>
        {effectiveDetalhes.map((d, i) => {
          const ini = addDaysStr(reserva.dataInicio, i);
          const sazonal = !isDiariaAdj && d.sazonalidade && Math.abs(d.acrescimo_sazonalidade ?? 0) >= 0.005;
          const valor = isDiariaAdj ? diariaAdjValor : (d.valor_final ?? 0) - adicionalMenor(d);
          return (
            <li key={i}>
              <div>
                <b>{tr('{{n}}ª Diária', { n: i + 1 })}{d.meia_diaria ? ` · ${tr('Meia diária')}` : ''}</b>
                <small>{fmtDiaMes(ini)} → {fmtDiaMes(addDaysStr(ini, 1))}</small>
                {d.sazonalidade?.descricao && <span><AlertTriangle size={13} aria-hidden="true" />{d.sazonalidade.descricao}<Dica texto={tr('Sazonalidade é um acréscimo ou desconto automático na diária em datas especiais, como feriados, fins de semana e alta temporada. Ela é configurada nos preços de cada categoria.')} /></span>}
              </div>
              <p>
                {sazonal && <s>{fmtBRL((d.valor_final ?? 0) - adicionalMenor(d) - d.acrescimo_sazonalidade)}</s>}
                <strong data-sazonal={sazonal ? '' : undefined}>{fmtBRL(valor)}</strong>
              </p>
            </li>
          );
        })}
      </ul>
      {resumoFinEl && <div className={styles.qTotais}>{resumoFinEl}</div>}
    </>
  );
}

export function folhaPagamentos(c) {
  const { abaVista, totalPago, totalGeral, quitado, setPagInline,
    reserva, pagamentos, temOpcoes } = c;
  return (
    abaVista === 'pagamentos' && <div className={styles.bkPags}>
      <dl className={styles.qSaldos}>
        <div><dt>{tr('Total')}</dt><dd>{fmtBRL(totalGeral)}</dd></div>
        <div><dt>{tr('Pago')}</dt><dd>{fmtBRL(totalPago)}</dd></div>
        {totalGeral - totalPago > 0.005
          ? <div data-situacao="pendente"><dt>{tr('Pendente')}</dt><dd>{fmtBRL(totalGeral - totalPago)}</dd></div>
          : <div data-situacao="quitado"><dt>{tr('Pendente')}</dt><dd>{tr('Quitado')}</dd></div>}
      </dl>
      <>
        {(temOpcoes || reserva.status === 'hospedado') && !quitado && <CalendarButton variant="primary" type="button" className={styles.qNovoPagBtn} onClick={() => setPagInline(true)}><Plus size={18} aria-hidden="true" />{tr('Receber pagamento')}</CalendarButton>}
        {pagamentos.length > 0 && (
          <ul className={styles.qPagos}>
            {pagamentos.map((p) => {
              const [desc, local] = String(p.descricao || '').split(' · ');
              const nomes = String(p.funcionario || '').trim().split(/\s+/);
              const registrador = nomes.length > 1 ? `${nomes[0]} ${nomes.at(-1)}` : nomes[0];
              return (
                <li key={p.id} data-cancelado={p.cancelado ? '' : undefined}>
                  <b>{[p.formaPagamento || '—', desc, p.cancelado && tr('Cancelado')].filter(Boolean).join(' · ')}</b>
                  <strong>{fmtBRL(p.valor)}</strong>
                  <small>{[fmtDataHoraPag(p.dataRegistro), local].filter(Boolean).join(' · ')}</small>
                  <small>{[p.nomePagador && `${tr('Pagador')}: ${p.nomePagador}`, registrador && `${tr('Registrado por')}: ${registrador}`].filter(Boolean).join(' · ')}</small>
                </li>
              );
            })}
          </ul>
        )}
        {pagamentos.length === 0 && <p className={styles.bkVazio}>{tr('Nenhum pagamento registrado.')}</p>}
      </>
    </div>
  );
}

export function folhaConsumo(c) {
  const { abaVista, reserva, estadia, quitado } = c;
  if (abaVista !== 'consumo') return null;
  const consumos = reserva.consumos ?? [];
  const { grupos, pago, pendente, total } = resumoConsumo(consumos, quitado);
  const secoes = [['pendente', tr('A pagar'), pendente], ['pago', tr('Pago'), pago], ['pessoal', tr('Despesa pessoal'), null]];
  return (
    <div className={styles.bkPags}>
      <dl className={styles.qSaldos}>
        <div><dt>{tr('Total consumido')}</dt><dd>{fmtBRL(total)}</dd></div>
        <div data-situacao="quitado"><dt>{tr('Pago')}</dt><dd>{fmtBRL(pago)}</dd></div>
        <div data-situacao={pendente > 0.005 ? 'pendente' : undefined}><dt>{tr('A pagar')}</dt><dd>{fmtBRL(pendente)}</dd></div>
      </dl>
      {estadia && <CalendarButton variant="primary" type="button" className={styles.qNovoPagBtn} onClick={estadia.consumo}><Plus size={18} aria-hidden="true" />{tr('Adicionar consumo')}</CalendarButton>}
      {consumos.length === 0 && <p className={styles.bkVazio}>{tr('Nenhum consumo registrado.')}</p>}
      {secoes.map(([situacao, rotulo, soma]) => grupos[situacao].length > 0 && (
        <section key={situacao} className={styles.qCons} data-situacao={situacao}>
          <h3>{rotulo} ({grupos[situacao].length}){soma != null && <b>{fmtBRL(soma)}</b>}</h3>
          {situacao === 'pendente' && estadia && (
            <CalendarButton variant="primary" type="button" className={styles.qNovoPagBtn} onClick={estadia.pagarConsumo}>{tr('Pagar {{v}}', { v: fmtBRL(soma) })}</CalendarButton>
          )}
          <ul className={styles.qPagos}>
            {grupos[situacao].map((x) => (
              <li key={x.id}>
                <b>{x.descricao}</b>
                <strong>{fmtBRL(x.valorTotal)}</strong>
                <small>{[`${x.quantidade} × ${fmtBRL(x.valorUnitario)}`, x.data && fmtDataHoraPag(x.data)].filter(Boolean).join(' · ')}</small>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

export function janelaNovoPagamento(c) {
  const { setPagInline, salvarPagamento, saving, tiposPagamento, reserva, pagamentos, totalGeral, totalPago } = c;
  const fechar = () => { if (!saving) setPagInline(false); };
  return (
    <div className={styles.qPagFundo} onKeyDown={(e) => { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); fechar(); } }}>
      <div className={styles.qPagModal} role="dialog" aria-modal="true" aria-label={tr('Novo pagamento')} tabIndex={-1}
        ref={(el) => { if (el && !el.contains(document.activeElement)) el.focus(); }}>
        <header>
          <h3>{tr('Novo pagamento')}</h3>
          <CalendarButton variant="ghost" type="button" disabled={saving} onClick={fechar} aria-label={tr('Fechar')}><X size={16} /></CalendarButton>
        </header>
        <div className={styles.qPagCorpo}>
          <dl className={styles.qSaldos}>
            <div><dt>{tr('Total')}</dt><dd>{fmtBRL(totalGeral)}</dd></div>
            <div><dt>{tr('Pago')}</dt><dd>{fmtBRL(totalPago)}</dd></div>
            <div data-situacao="pendente"><dt>{tr('Pendente')}</dt><dd>{fmtBRL(Math.max(0, totalGeral - totalPago))}</dd></div>
          </dl>
          <PagamentoGl onClose={fechar} onConfirm={salvarPagamento} isSubmitting={saving} tiposPagamento={tiposPagamento}
            titularNome={reserva.titularNome} lastPayerName={pagamentos.filter((p) => !p.cancelado).at(-1)?.nomePagador ?? null} valorTotal={totalGeral} valorPago={totalPago} />
        </div>
      </div>
    </div>
  );
}

export function folhaReserva(c) {
  const { travado, edicao, editActiveTab, abaAtiva, abaEdicao, cabFolha, resumoViewEl, reserva, temOpcoes, obsEl } = c;
    const mostraEd = !!edicao && (editActiveTab === 'reserva' || abaAtiva === abaEdicao);
    const abaVista = mostraEd ? null : abaAtiva;
    const vEd = edicao?.valores;
    return (
    <>
      {cabFolha(abaVista, mostraEd && editActiveTab === 'reserva' ? tr('Editar reserva') : null)}
      <div className={styles.bkMiolo} inert={travado ? '' : undefined}>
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
          {folhaConsumo({ ...c, abaVista })}
        </div>
      </div>
    </>
  );
}
