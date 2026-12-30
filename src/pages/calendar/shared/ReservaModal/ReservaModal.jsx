import { Fragment } from 'react';
import { createPortal } from 'react-dom';
import { Star, ChevronLeft, ChevronRight, Plus, Pencil, Trash2, ChevronDown, Loader2, X, XCircle, Users, Search, CalendarDays, Check, FileDown, DollarSign, UserX, Sparkles, Tag, AlertTriangle, ArrowRight, CheckCircle2, Phone, MessageCircle, Mail } from 'lucide-react';
import { Button } from '../../../../components/ui/Button';
import { Modal } from '../../../../components/ui/Modal';
import { Select } from '../../../../components/ui/Input';
import { DatePicker } from '../../../../components/ui/DatePicker';
import { TimePicker } from '../../../../components/ui/TimePicker';
import { PaymentModal } from '../../../../components/ui/PaymentModal';
import { maskBRL } from '../../../recepcao/shared/helpers';
import { PriceAdjustmentModal, computeAdjustedTotal, describeAdjustment, novoPrecoToState } from '../../../../components/ui/PriceAdjustmentModal';
import { addDaysStr } from '../../calendarMocks';
import { gerarVoucherReserva } from '../gerarVoucherReserva';
import { reservaApi, userStorage, hospedagemApi } from '../../../../services/api';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { toBrDate, diaSemana, formatDate, diffDays, fmtDateBR, calcAge, idadeEm, periodoDiaria, fmtDiaMes, fmtDataHoraPag } from '../../utils/dateUtils';
import { rotuloPagamento, fmtBRL, fmtRoom, fmtCpf, descricaoHospedes, rotuloTipo } from '../../utils/formatters';
import { isPagamentoPendente, normalizeReserva, detalhesDasDiarias, meiaPorUltimo, groupDiarias, sazTexto, normalizaAdultos, diariaSubs, adicionalMenor, somaMin, caretNoFim, tiposDoQuarto, opcoesTipo, alvoDe } from '../../utils/reservaUtils';
import { STATUS_LABEL } from '../../constants/calendarConstants';
import { useReservaModal } from './useReservaModal';
import { ResumoSazonalidade, HospedesResumo, iconePagamento, SazAntes, linhasMenores, EsqueletoValores, Esqueleto, Dica } from '../comum';
import { Balao, BalaoAcoes, BalaoConfirma } from '../balao';
import { PainelReserva, CabFolhaCtx, PainelFolhaAcao } from '../janelas/janelas';
import { PagamentoCardGl, PagamentoGl } from '../pagamento';
import { DetalhePagamento } from '../../components/grupos/grupos';
import { BuscaFechar } from '../../components/listas/StatusFilterModal';
import { AptosMulti, RoomCombobox } from '../pickers/pickers';
import { CalendarButton } from '../../../../components/ui/CalendarButton';

export function ReservaModal({ reserva, onClose, onCancel, onActivate, onMoverPernoite, onUpdate, onSync, onNotify, categorias, tiposPagamento, roomDescMap = {}, dragValues = null, onApprove, onReject, onAusente, reservas = [], overnight = null, limpeza = null, allowHospedarAnytime = false, groupInfo = null, onVoucherGrupo = null, inline = false, saindo = false, onVoltar = null, carregarDetalhes = false, onAprovarSolicitacao = null, pernoite = null }) {
  const {
    isOvernight, limpezaBtnInfo, editing, setEditing, editQuarto, setEditQuarto, editCheckin,
    editCheckout, setEditCheckout, pendingOps, setPendingOps, editTipo, editActiveTab, setEditActiveTab,
    movendo, editIdades, setEditIdades, editObs, setEditObs, ajOn, setAjOn, ajSinal, setAjSinal, ajModo,
    setAjModo, ajValor, setAjValor, editAdj, pagRegistrado, setPagRegistrado, hasChanges, setHasChanges,
    showDiscard, setShowDiscard, saving, setSaving, handleClose, handleDiscard, pessoas, setPessoas,
    sincronizando, pessoaQuery, setPessoaQuery, pessoaResults, setPessoaResults, pessoaSearching,
    pendingPessoa, setPendingPessoa, pagamentos, setPagamentos, showPayModal, setShowPayModal,
    setCancelPagId, cancelMotivo, setCancelMotivo, viewPagamento, setViewPagamento, balao, setBalao,
    fecharBalao, setaRef, cancelMotivRes, setCancelMotivRes, confirmRemovePessoa, setConfirmRemovePessoa,
    pessoaWrapRef, pessoaDropRef, pessoaDropStyle, voucherLoading, setVoucherLoading, showVoucherChoice,
    setShowVoucherChoice, showVoucherScope, setShowVoucherScope, acoesOpen, setAcoesOpen, abaView,
    setAbaView, showAdjPreco, setShowAdjPreco, adjCalc, infoCalc, setInfoCalc, infoCarregando, totalPago,
    dias, cat, temConsumos, emGrupo, openGerenciarPreco, fmtPhone, handlePessoaQuery,
    handlePessoaResultClick, togglePendingAcomp, confirmAddPessoas, showPessoaDrop, handleSetTitular,
    handleRemovePessoa, handleAddPagamento, fecharPag, pagInline, setPagInline,
    handleConfirmCancelPagamento, discardPendingOps, handleSetTipo, handleSaveChanges, editCalc,
    editCalcLoading, origCalc, editAvailLoading, editAvailableRooms, maxCheckout, mudaCheckin,
    checkinBloqueados, editMeia, setEditMeia, editHoraMeia, setEditHoraMeia, editCatCheckout,
    meiaBloqueada, temMeiaEdit, meiaMudou, idadesDaEdicao, editSaving, obsAberta, setObsAberta, obsTexto,
    setObsTexto, obsSaving, handleSaveObs, handleSaveEdit, canSave, hasChangedDatesOrRoom,
    hasChangedData, abrirEdicaoReserva, goBackFromEdit,
  } = useReservaModal({ reserva, onClose, onUpdate, onSync, onNotify, categorias, tiposPagamento, dragValues, reservas, overnight, limpeza, groupInfo, onVoucherGrupo, inline, carregarDetalhes });

  // ── Voucher download ───────────────────────────────────────────────────────
  const handleDownloadVoucher = async (incluirConsumos = false) => {
    if (voucherLoading) return;
    setVoucherLoading(true);
    try {
      await buildVoucher(incluirConsumos);
      onNotify?.(tr('Voucher gerado!'));
    } catch (e) {
      onNotify?.(e?.message ?? tr('Erro ao gerar voucher.'), 'error');
    } finally {
      setVoucherLoading(false);
    }
  };

  const buildVoucher = async (incluirConsumos) => {
    const _u = userStorage.get();
    const displayPeriodos = [{
      checkin: reserva.dataInicio,
      checkout: reserva.dataFim,
      rooms: [String(reserva.quarto)],
      roomHospedes: { [String(reserva.quarto)]: pessoas },
    }];
    // Busca as diárias reais para incluir as meias diárias no ticket (linha própria, valor pela
    // metade) — como uma diária extra cobrada por meia.
    let detalhesTicket = (effectiveDetalhes ?? []).map((d) => ({ ...d }));
    let sazTicket = [
      ...new Map(
        (effectiveDetalhes ?? [])
          .map((d) => d.sazonalidade)
          .filter(Boolean)
          .map((s) => [s.descricao, s]),
      ).values(),
    ];
    try {
      const h = await hospedagemApi.buscarPorId(reserva.id);
      if (h?.diarias?.length) {
        detalhesTicket = h.diarias.map((d, i) => {
          const ci = (d.checkin || '').split(' ')[0];
          const co = (d.checkout || '').split(' ')[0];
          const meia = !!d.meia_diaria;
          return {
            descricao: meia
              ? tr('Diária {{n}} (meia diária) · {{ci}}', { n: d.numero ?? i + 1, ci })
              : tr('Diária {{n}} · {{ci}} → {{co}}', { n: d.numero ?? i + 1, ci, co }),
            valor_final: d.valor ?? 0,
          };
        });
      }
    } catch { /* mantém os detalhes do card */ }
    const precosCalc = {
      [`${reserva.quarto}_0`]: {
        valor_total: reserva.valorTotal ?? 0,
        detalhes: detalhesTicket,
        sazonalidades_aplicadas: sazTicket,
      },
    };
    const solicitanteData = { nome: reserva.titularNome ?? '', cpf: pessoas[0]?.cpf ?? '' };
    const pagsAtivos = pagamentos.filter((p) => !p.cancelado);
    gerarVoucherReserva({
      tipo: 'individual',
      periodoMode: 'unico',
      displayPeriodos,
      precosCalc,
      quartosObs: {},
      roomDescMap,
      userName: _u?.pessoa?.nome ?? _u?.nome ?? '',
      solicitante: solicitanteData,
      pagamentos: pagsAtivos,
      titulo: reserva.status === 'hospedado' ? tr('Voucher de Hospedagem') : tr('Voucher de Reserva'),
      consumos: incluirConsumos ? (reserva.consumos ?? []) : [],
    });
  };
  const requestVoucher = (origem) => {
    const anchor = alvoDe(origem);
    if (temConsumos) { if (anchor) setBalao({ tipo: 'voucherConsumo', anchor }); else setShowVoucherChoice(true); }
    else handleDownloadVoucher(false);
  };
  const handleVoucherClick = (origem) => {
    const anchor = alvoDe(origem);
    if (emGrupo) { if (anchor) setBalao({ tipo: 'voucherEscopo', anchor }); else setShowVoucherScope(true); }
    else requestVoucher(anchor);
  };
  const salvarPagamento = async (payment) => {
    const pendente = Math.max(0, cardTotal - totalPago);
    if (!(payment.valor > 0) || payment.valor > pendente + 0.005) {
      onNotify?.(tr('O valor precisa ser maior que zero e não pode passar do pendente.'), 'error');
      return;
    }
    setSaving(true);
    try {
      await hospedagemApi.adicionarPagamentos(reserva.id, { pagamentos: [payment] },
        { quartoId: reserva.quarto, status: reserva.status === 'hospedado' ? 'PERNOITE_ATIVO' : 'RESERVA_ATIVA' });
      setPagInline(false);
      onNotify?.(tr('Pagamento registrado!'));
      const atual = normalizeReserva(await hospedagemApi.buscarPorId(reserva.id));
      onSync?.(atual);
      setPagamentos(atual.pagamentos ?? []);
    } catch (e) {
      onNotify?.(e?.message ?? tr('Erro ao salvar alterações.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const contatoTitular = (h) => (h.telefone || h.email) ? (
    <CalendarButton variant="secondary" type="button" className={styles.rvSecBtn}
      onClick={(e) => setBalao({ tipo: 'contato', anchor: e.currentTarget, pessoa: h })}>
      {tr('Contatar')}
    </CalendarButton>
  ) : null;

  const abreEdicaoPessoas = () => { setAcoesOpen(false); setAbaView('hospedes'); setEditActiveTab('pessoas'); setEditing(true); };
  const acoesPessoa = (h) => (
    <div className={styles.rvAcompAcoes}>
      <BalaoConfirma className={styles.rvSecBtn} label={tr('Tornar titular')} confirmar={tr('Tornar titular')}
        mensagem={<>{tr('Tornar')} <b>{h.nome}</b> {tr('o titular da reserva?')}</>}
        onConfirm={() => { abreEdicaoPessoas(); handleSetTitular(h.id); onNotify?.(tr('Titular alterado. Salve para aplicar.')); }} />
      <BalaoConfirma className={[styles.rvSecBtn, styles.rvSecBtnPerigo].join(' ')} label={tr('Remover')} confirmar={tr('Remover')} perigo
        mensagem={<>{tr('Remover')} <b>{h.nome}</b> {tr('desta reserva?')}</>}
        onConfirm={() => { abreEdicaoPessoas(); handleRemovePessoa(h.id); onNotify?.(tr('Pessoa removida. Salve para aplicar.')); }} />
    </div>
  );

  const renderBalao = () => {
    if (!balao?.anchor) return null;
    const b = balao;
    const msg = (c) => <p className={styles.balaoMsg}>{c}</p>;
    let corpo = null;
    if (b.tipo === 'hospedar') corpo = <>
      {msg(<>{tr('Mover a reserva de')} <b>{reserva.titularNome}</b> {tr('para')} <b>{tr('Hospedado')}</b>{tr('? Ela não poderá mais ser editada por aqui.')}</>)}
      <BalaoAcoes onCancelar={fecharBalao} confirmar={tr('Hospedar')}
        onConfirmar={() => { fecharBalao(); onMoverPernoite?.(reserva.id); onClose(); }} />
    </>;
    else if (b.tipo === 'ausente') corpo = <>
      {msg(<>{tr('Marcar a reserva de')} <b>{reserva.titularNome}</b> {tr('como')} <b>{tr('ausente')}</b>?</>)}
      <BalaoAcoes onCancelar={fecharBalao} confirmar={saving ? <Loader2 size={13} className={styles.spin} /> : tr('Confirmar')} perigo disabled={saving}
        onConfirmar={async () => { setSaving(true); try { await onAusente?.(reserva.id); fecharBalao(); onClose(); } finally { setSaving(false); } }} />
    </>;
    else if (b.tipo === 'cancelar') corpo = <>
      {msg(<>{reserva.status === 'orcamento' ? tr('Cancelar o orçamento de') : tr('Cancelar a reserva de')} <b>{reserva.titularNome}</b>? {tr('Esta ação não pode ser desfeita.')}</>)}
      <textarea className={[styles.motivoTextarea, styles.balaoCampo].join(' ')} rows={2} autoFocus
        placeholder={tr('Motivo do cancelamento')} value={cancelMotivRes} onChange={(e) => setCancelMotivRes(e.target.value)} />
      <BalaoAcoes onCancelar={fecharBalao} cancelarTxt={tr('Voltar')} confirmar={reserva.status === 'orcamento' ? tr('Cancelar orçamento') : tr('Cancelar reserva')} perigo disabled={!cancelMotivRes.trim()}
        onConfirmar={() => {
          fecharBalao();
          // Para orçamentos, passa o ID do orçamento (não da hospedagem) para o endpoint correto
          const orcId = reserva.status === 'orcamento' ? (reserva.orcamentoInfo?.id ?? null) : null;
          onCancel(reserva.id, cancelMotivRes.trim(), orcId);
          onClose();
        }} />
    </>;
    else if (b.tipo === 'cancelarPag') corpo = <>
      {msg(<>{tr('Cancelar este pagamento? Informe o motivo.')}</>)}
      <textarea className={[styles.motivoTextarea, styles.balaoCampo].join(' ')} rows={2} autoFocus
        placeholder={tr('Motivo do cancelamento')} value={cancelMotivo} onChange={(e) => setCancelMotivo(e.target.value)} />
      <BalaoAcoes onCancelar={() => { fecharBalao(); setCancelPagId(null); }} cancelarTxt={tr('Voltar')} confirmar={tr('Confirmar')} perigo
        disabled={!cancelMotivo.trim()} onConfirmar={() => { fecharBalao(); handleConfirmCancelPagamento(); onNotify?.(tr('Pagamento cancelado. Salve para aplicar.')); }} />
    </>;
    else if (b.tipo === 'descartar' || b.tipo === 'descartarFechar') corpo = <>
      {msg(tr('Descartar as alterações não salvas?'))}
      <BalaoAcoes onCancelar={fecharBalao} cancelarTxt={tr('Continuar editando')} confirmar={tr('Descartar')} perigo
        onConfirmar={() => {
          fecharBalao(); discardPendingOps(); onNotify?.(tr('Alterações descartadas.'));
          if (b.tipo === 'descartarFechar') onClose(); else { setEditing(false); setEditActiveTab('dados'); }
        }} />
    </>;
    else if (b.tipo === 'voucherEscopo') corpo = <>
      {msg(tr('Esta reserva faz parte de um grupo. Gerar o voucher só desta reserva ou do grupo inteiro?'))}
      <BalaoAcoes onCancelar={() => { const a = b.anchor; fecharBalao(); requestVoucher(a); }} cancelarTxt={tr('Só esta')}
        confirmar={<>{tr('Grupo')}{groupInfo?.count ? tr(' ({{count}} apt{{v1}})', { count: groupInfo.count, v1: groupInfo.count !== 1 ? 's' : '' }) : ''}</>}
        onConfirmar={async () => {
          fecharBalao();
          try { await onVoucherGrupo?.(); onNotify?.(tr('Voucher do grupo gerado!')); }
          catch (e) { onNotify?.(e?.message ?? tr('Erro ao gerar voucher.'), 'error'); }
        }} />
    </>;
    else if (b.tipo === 'voucherConsumo') corpo = <>
      {msg(tr('Esta hospedagem possui consumos registrados. Incluí-los no voucher?'))}
      <BalaoAcoes onCancelar={() => { fecharBalao(); handleDownloadVoucher(false); }} cancelarTxt={tr('Sem consumos')}
        confirmar={tr('Com consumos')} onConfirmar={() => { fecharBalao(); handleDownloadVoucher(true); }} />
    </>;
    else if (b.tipo === 'contato') {
      const tel = String(b.pessoa.telefone ?? '').replace(/\D/g, '');
      const wa  = tel ? (tel.length <= 11 ? `55${tel}` : tel) : '';
      corpo = <>
        {msg(<>{tr('Falar com')} <b>{b.pessoa.nome}</b> {tr('por:')}</>)}
        <div className={styles.balaoContatos}>
          <span><b>{tr('Telefone')}:</b> {b.pessoa.telefone ? fmtPhone(b.pessoa.telefone) : '—'}</span>
          <span><b>{tr('E-mail')}:</b> {b.pessoa.email || '—'}</span>
        </div>
        <div className={styles.balaoAcoes}>
          <CalendarButton variant="secondary" type="button" className={styles.balaoBtn} disabled={!b.pessoa.email}
            title={b.pessoa.email ? undefined : tr('Sem e-mail')}
            onClick={() => { fecharBalao(); window.location.href = `mailto:${b.pessoa.email}`; }}>
            {tr('E-mail')}
          </CalendarButton>
          <CalendarButton variant="primary" type="button" className={[styles.balaoBtn, styles.balaoBtnOk].join(' ')} disabled={!wa}
            title={wa ? undefined : tr('Sem telefone')}
            onClick={() => { fecharBalao(); window.open(`https://wa.me/${wa}`, '_blank', 'noopener,noreferrer'); }}>
            {tr('WhatsApp')}
          </CalendarButton>
        </div>
      </>;
    }
    return <Balao anchor={b.anchor} onClose={fecharBalao}>{corpo}</Balao>;
  };

  // ── Edit mode render ───────────────────────────────────────────────────────
  // No painel a edição abre ao lado da view, que continua visível à esquerda.
  // embutido: devolve as partes para a edição abrir dentro da aba da view.
  const renderEdicao = (embutido = false) => {
    // Botões de um dia a mais / a menos, nos mesmos limites dos calendários.
    const somaDia = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
    const podeCheckinDepois  = !!editCheckin && (!editCheckout || somaDia(editCheckin, 1) < editCheckout);
    const podeCheckoutAntes  = !!editCheckout && (!editCheckin || somaDia(editCheckout, -1) > editCheckin);
    const podeCheckoutDepois = !!editCheckout && (!maxCheckout || somaDia(editCheckout, 1) <= maxCheckout);

    // ── Valores (diárias + totais) — mesma lista da view e do passo "Resumo &
    //    Pagamento", compartilhada pelas abas Pessoas e Pagamentos.
    //    O /calcular-preco devolve o preço de tabela, então o ajuste manual salvo
    //    ("Gerenciar Preços") é reaplicado por cima.
    // Sem mudar quarto/datas, valem as diárias gravadas — as mesmas da tabela da view.
    const valGravadas    = (editActiveTab === 'pagamentos' && !hasChangedDatesOrRoom && !meiaMudou)
      ? detalhesDasDiarias(reserva.diarias, pessoas, reserva.dataInicio)
      : [];
    const valPersistidas = valGravadas.length > 0;
    const valDetalhes    = meiaPorUltimo(valPersistidas ? valGravadas : (editCalc?.detalhes ?? []));
    const unico          = editActiveTab === 'reserva';
    const valAdj         = unico ? editAdj : reserva.novoPreco ? novoPrecoToState(reserva.novoPreco) : null;
    const valBaseDiarias = valDetalhes.map((d) => ({ valor: d.valor_final ?? 0 }));
    const valBaseTotal   = valBaseDiarias.reduce((acc, d) => acc + d.valor, 0);
    const valAdjResult   = (valAdj && !(valAdj.mode === 'diaria' && valPersistidas))
      ? computeAdjustedTotal({ baseTotal: valBaseTotal, baseDiarias: valBaseDiarias, ...valAdj })
      : null;
    const valIsDiariaAdj = valAdj?.mode === 'diaria' && !valPersistidas;
    const valDiariaValor = valIsDiariaAdj ? (valAdjResult?.diarias?.[0]?.valor ?? 0) : null;
    const valTotal       = valDetalhes.length > 0
      ? (valAdjResult ? valAdjResult.valorTotal : valBaseTotal)
      : (reserva.valorTotal ?? 0);
    const valDiff        = valTotal - valBaseTotal;
    const valPendente    = Math.max(0, valTotal - totalPago);
    const valQuitado     = valTotal > 0 && totalPago >= valTotal - 0.005;
    // Uma diária só que já vale o total: a linha da diária repete o valor e o "Total" some.
    const valUnico       = valDetalhes.length === 1
      ? (valIsDiariaAdj ? valDiariaValor : (valDetalhes[0].valor_final ?? 0))
      : null;
    const valRedundante  = valUnico !== null && Math.abs(valTotal - valUnico) < 0.005;
    // Valor de cada diária antes desta edição — origCalc é buscado uma só vez ao
    // entrar no modo de edição, então não acompanha o que está sendo alterado.
    // O casamento é pela noite (data da descrição), para seguir correto quando a
    // edição muda o período; sem descrição (pernoite), cai na posição.
    const valOrigDetalhes = valPersistidas ? [] : (origCalc?.detalhes ?? []);
    const valOrigPorNoite = new Map();
    valOrigDetalhes.forEach((d, i) => {
      valOrigPorNoite.set(periodoDiaria(d.descricao) || `#${i}`, d.valor_final ?? 0);
    });
    const valDetalhesComAnterior = valDetalhes.map((d, i) => {
      const ant = valOrigPorNoite.get(periodoDiaria(d.descricao) || `#${i}`);
      return (ant != null && Math.abs(ant - (d.valor_final ?? 0)) >= 0.005)
        ? { ...d, _valorAnterior: ant }
        : d;
    });
    const valGrupos      = groupDiarias(valDetalhesComAnterior, valIsDiariaAdj ? () => valDiariaValor : null);
    const mostraOcupEd   = new Set(valDetalhesComAnterior.map((d) => normalizaAdultos(descricaoHospedes(d.descricao)) || '—')).size > 1;

    const renderValoresLista = () => {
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
              <span className={styles.rcDiariaVal} style={{ color: valDiff < 0 ? 'var(--emerald)' : '#f97316' }}>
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
    };

    // Pessoas ou período alterados recalculam as diárias: compara com o total gravado.
    const pessoasMudaram = pendingOps.some((o) => o.type === 'addPessoa' || o.type === 'removePessoa');
    const periodoMudou   = editActiveTab === 'dados' && (hasChangedDatesOrRoom || meiaMudou);
    const totalAntes     = reserva.valorTotal ?? 0;
    const difPessoas     = valTotal - totalAntes;
    const mostraDif      = (pessoasMudaram || periodoMudou) && !editCalcLoading && valDetalhes.length > 0 && Math.abs(difPessoas) >= 0.005;

    const pagoAntes  = (reserva.pagamentos ?? []).filter((p) => !p.cancelado && !isPagamentoPendente(p.formaPagamento)).reduce((s, p) => s + (p.valor ?? 0), 0);
    const totalNovo  = valDetalhes.length > 0 ? valTotal : totalAntes;
    const nAddPes    = pendingOps.filter((o) => o.type === 'addPessoa').length;
    const nRemPes    = pendingOps.filter((o) => o.type === 'removePessoa').length;
    const diasNovos  = editCheckin && editCheckout ? diffDays(formatDate(editCheckin), formatDate(editCheckout)) : 0;
    const linhaCmp   = (rot, antes, novo, mudou = antes !== novo) => ({ rot, antes, novo, mudou });
    const linhasValores = (comPago) => [
      linhaCmp(tr('Total'), fmtBRL(totalAntes), fmtBRL(totalNovo)),
      ...(comPago ? [linhaCmp(tr('Pago'), fmtBRL(pagoAntes), fmtBRL(totalPago))] : []),
      linhaCmp(tr('Pendente'), fmtBRL(Math.max(0, totalAntes - pagoAntes)), fmtBRL(Math.max(0, totalNovo - totalPago))),
    ];

    const renderComparador = (linhas) => {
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
    };

    const renderValoresResumo = ({ titulo = tr('Valores'), semDiarias = false, fechar = true } = {}) => (
      <aside className={[styles.finResumo, styles.finResumoView, styles.finResumoAcao].join(' ')}>
        <div className={[styles.finCab, styles.finCabAcao].join(' ')}>
          <h4 className={styles.finTit}>{titulo}</h4>
          {fechar && (
            <CalendarButton variant="ghost" type="button" className={styles.finCabFechar} onClick={goBackFromEdit} aria-label={tr('Fechar')}>
              <X size={16} />
            </CalendarButton>
          )}
        </div>
        {!valPersistidas && editCalcLoading && valGrupos.length === 0 && (
          <div className={styles.finSub}>{tr('Calculando…')}</div>
        )}
        {mostraDif && (
          <div className={[styles.finMudanca, difPessoas > 0 ? styles.finMudancaMais : styles.finMudancaMenos].join(' ')}>
            <span>{periodoMudou ? tr('O valor mudou com o novo período') : tr('As diárias mudaram com as pessoas')}</span>
            <b>{fmtBRL(totalAntes)} → {fmtBRL(valTotal)} ({difPessoas > 0 ? '+' : ''}{fmtBRL(difPessoas)})</b>
          </div>
        )}
        {!semDiarias && valGrupos.map((g) => {
          const hospedes = diariaSubs({ ...g, saz: null });
          const anterior = valIsDiariaAdj ? g.valorOriginal : g.anterior;
          const mudou    = !valIsDiariaAdj && anterior != null && Math.abs(anterior - g.valor) >= 0.005;
          return (
            <div key={g.key} className={[styles.finLinha, mudou ? styles.finLinhaMudou : ''].join(' ')}>
              <span className={styles.finLinhaTxt}>
                {g.qtd > 1
                  ? tr('{{qtd}} diárias × {{valor}}', { qtd: g.qtd, valor: fmtBRL(g.valor) })
                  : g.meia ? tr('Meia diária') : valGrupos.length > 1 ? tr('{{n}}ª Diária', { n: g.numeros[0] }) : tr('Diária')}
                {hospedes && <small className={styles.finSub}>{hospedes}</small>}
                {g.saz && <small className={styles.finSub}>{sazTexto(g.saz, g.valorOriginal, g.acr, g.qtd)}</small>}
                {mudou && (
                  <small className={g.valor > anterior ? styles.finDifMais : styles.finDifMenos}>
                    {tr('{{v}} por diária', { v: `${g.valor > anterior ? '+' : ''}${fmtBRL(g.valor - anterior)}` })}
                  </small>
                )}
              </span>
              <b>
                {anterior != null ? <span className={styles.rcDiariaOld}>{fmtBRL(anterior * g.qtd)}</span> : g.saz && <SazAntes valor={g.valorOriginal} acr={g.acr} qtd={g.qtd} />}
                {fmtBRL(g.valor * g.qtd)}
              </b>
            </div>
          );
        })}
        {!semDiarias && valAdj && !valIsDiariaAdj && Math.abs(valDiff) >= 0.005 && (
          <div className={styles.finLinha}><span>{describeAdjustment(valAdj)}</span><b>{valDiff > 0 ? '+' : ''}{fmtBRL(valDiff)}</b></div>
        )}
        {!semDiarias && <hr className={styles.finSep} />}
        <div className={[styles.finLinha, styles.finTotal].join(' ')}><span>{tr('Total')}</span><b>{fmtBRL(valTotal)}</b></div>
        {totalPago > 0.005 && (
          <div className={[styles.finLinha, styles.finPago].join(' ')}><span>{tr('Pago')}</span><b>{fmtBRL(totalPago)}</b></div>
        )}
        {valQuitado ? (
          <p className={styles.finQuitado}><Check size={15} /> {tr('Pago integralmente')}</p>
        ) : valPendente > 0.005 && (
          <div className={styles.finPendGrande}><span>{tr('Pendente')}</span><b>{fmtBRL(valPendente)}</b></div>
        )}
      </aside>
    );

    // Gerenciar diárias: uma linha por diária; o valor anterior aparece riscado quando muda.
    const renderDiariasTabela = () => (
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

    const salvarBtns = (
      <div style={{ display: 'flex', gap: 8 }}>
        {hasChanges && (
          <CalendarButton as={Button} variant="primary" baseVariant="primary" disabled={saving} onClick={handleSaveChanges}>
            {saving && <Loader2 size={13} className={styles.spin} />} {tr('Salvar alterações')}
          </CalendarButton>
        )}
        {hasChangedData && (
          <CalendarButton as={Button} variant="primary" baseVariant="primary" disabled={!canSave || editSaving} onClick={handleSaveEdit}>
            {editSaving && <Loader2 size={13} className={styles.spin} />} {tr('Salvar Dados')}
          </CalendarButton>
        )}
      </div>
    );
    // Gerenciar pessoas fecha pelo X do topo: o rodapé só aparece para salvar.
    const naPessoas = editActiveTab === 'pessoas';
    const semVoltar = naPessoas || editActiveTab === 'dados' || inline;
    // Experimental: no painel a edição abre dentro da própria view, e o resumo
    // financeiro fica na janela flutuante à esquerda, acompanhando cada alteração.
    const tituloEdicao = editActiveTab === 'pessoas' ? tr('Editar pessoas')
      : editActiveTab === 'pagamentos' ? tr('Editar pagamentos') : unico ? tr('Editar reserva') : tr('Editar diárias');

    const pessoasEd = () => {
          const editavel = reserva.status !== 'hospedado' && reserva.status !== 'finalizado' && reserva.status !== 'orcamento' && reserva.status !== 'cancelado';
          const orcPessoas = reserva.status === 'orcamento' ? (reserva.pessoasOrcamento ?? []) : [];
          const lista = orcPessoas.length > 0 ? orcPessoas : pessoas;

          // Resultados em caixa flutuante, como no picker do assistente.
          const dropdown = showPessoaDrop && createPortal(
            <div ref={pessoaDropRef} className={styles.searchResultsList}
              style={{ ...pessoaDropStyle, boxShadow: '0 8px 24px rgba(0,0,0,0.18)', display: 'flex', flexDirection: 'column', overflowY: 'hidden' }}>
              {pendingPessoa ? (
                <>
                  <div className={styles.companionHeader}>
                    <CalendarButton variant="outline" className={styles.companionBack} onClick={() => setPendingPessoa(null)}><ChevronLeft size={12} /> {tr('Voltar')}</CalendarButton>
                  </div>
                  <div style={{ overflowY: 'auto', flex: 1 }}>
                    <div className={styles.companionRow}>
                      <div className={[styles.companionCheck, styles.companionChecked].join(' ')}><Check size={11} /></div>
                      <div className={styles.companionInfo}>
                        <span className={styles.companionName}>{pendingPessoa.titular.nome}</span>
                        {pendingPessoa.titular.cpf && <span className={styles.companionMeta}>{fmtCpf(pendingPessoa.titular.cpf)}</span>}
                      </div>
                      <span className={styles.titularChip}>{tr('Titular')}</span>
                    </div>
                    {pendingPessoa.titular.acompanhantes.map((a) => (
                      <div key={a.id}
                        className={[styles.companionRow, a.bloqueado ? styles.searchResultBlocked : styles.companionRowClickable].join(' ')}
                        onClick={() => !a.bloqueado && togglePendingAcomp(a.id)}>
                        <div className={[styles.companionCheck, pendingPessoa.selected.has(a.id) ? styles.companionChecked : ''].join(' ')}>
                          {pendingPessoa.selected.has(a.id) && <Check size={11} />}
                        </div>
                        <div className={styles.companionInfo}>
                          <span className={styles.companionName}>{a.nome}</span>
                          {a.cpf && <span className={styles.companionMeta}>{fmtCpf(a.cpf)}{a.idade ? tr(' · {{idade}} anos', { idade: a.idade }) : ''}</span>}
                        </div>
                        {a.bloqueado && <span className={styles.blockedChip}>{tr('Bloqueado')}</span>}
                      </div>
                    ))}
                  </div>
                  <div className={styles.companionActions}>
                    <CalendarButton variant="outline" className={styles.companionBtnSecondary} onClick={() => confirmAddPessoas(false)}>{tr('Só o titular')}</CalendarButton>
                    <CalendarButton variant="primary" className={styles.companionBtnPrimary} onClick={() => confirmAddPessoas(true)}>{tr('Adicionar →')}</CalendarButton>
                  </div>
                </>
              ) : (
                <div style={{ overflowY: 'auto', flex: 1 }}>
                  {pessoaResults.map((p) => (
                    <div key={p.id}
                      className={[styles.searchResultItem, p.bloqueado ? styles.searchResultBlocked : ''].join(' ')}
                      onClick={() => !p.bloqueado && handlePessoaResultClick(p)}>
                      <div className={styles.searchResultName}>{p.nome}</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        {p.cpf && <div className={styles.hospedeCpf}>{fmtCpf(p.cpf)}</div>}
                        {p.acompanhantes?.length > 0 && !p.bloqueado && <span className={styles.companionCountChip}>{p.acompanhantes.length} {tr('acomp.')}</span>}
                        {p.bloqueado && <span className={styles.blockedChip}>{tr('Bloqueado')}</span>}
                      </div>
                      <ChevronRight size={13} className={styles.addIcon} />
                    </div>
                  ))}
                </div>
              )}
            </div>,
            document.body
          );

          const buscaPessoa = editavel && (
            <div className={styles.gpBusca}>
              <div ref={pessoaWrapRef} className={styles.hospSearchWrap}>
                {pessoaSearching
                  ? <Loader2 size={13} className={[styles.hospSearchIcon, styles.spin].join(' ')} />
                  : <Search size={13} className={styles.hospSearchIcon} />}
                <div className={styles.hospInputInner}>
                  <input className={styles.hospInlineInput} placeholder={tr('Buscar hóspede...')}
                    value={pessoaQuery} onChange={(e) => handlePessoaQuery(e.target.value)} />
                </div>
                {pessoaQuery && (
                  <CalendarButton variant="ghost" type="button" className={styles.gpSearchClear} aria-label={tr('Fechar')}
                    onClick={() => { setPessoaQuery(''); setPessoaResults([]); setPendingPessoa(null); }}>
                    <X size={13} />
                  </CalendarButton>
                )}
              </div>
            </div>
          );

          if (inline || unico) {
            const busca = editavel && (
              <div className="busca-linha busca-cheia" data-texto={pessoaQuery ? '' : undefined}>
                <div ref={pessoaWrapRef} className={styles.glBuscaCheia} data-busca="">
                  {pessoaSearching
                    ? <Loader2 size={18} className={styles.spin} aria-hidden="true" />
                    : <Search size={18} aria-hidden="true" />}
                  <input type="search" autoFocus={!unico} value={pessoaQuery} placeholder={tr('Buscar hóspede...')} aria-label={tr('Buscar hóspede...')}
                    onChange={(e) => handlePessoaQuery(e.target.value)} />
                  <BuscaFechar onLimpar={() => { setPessoaQuery(''); setPessoaResults([]); setPendingPessoa(null); }} />
                </div>
              </div>
            );
            const temTitular = lista.some((h) => h.titular === true);
            const podeMexer  = editavel && orcPessoas.length === 0;
            return (
              <div className={styles.edAba}>
                {busca}
                {editavel && (
                  <div className={styles.glDatas}>
                    <div className={styles.nrRotulo}>
                      <span>{tr('Tipo de hospedagem')}<Dica texto={tr('O tipo de hospedagem vale só para os adultos. As crianças são calculadas à parte, pelas regras da categoria do quarto.')} /></span>
                      <select aria-label={tr('Tipo de hospedagem')} value={editTipo} onChange={(e) => handleSetTipo(e.target.value)}>
                        <option value="">{tr('Selecione...')}</option>
                        {opcoesTipo(tiposDoQuarto(categorias, unico ? Number(editQuarto[0]) : reserva.quarto), editTipo).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    </div>
                    {unico && (
                      <div className={styles.nrRotulo}>
                        <span>{tr('Menores de idade')}<Dica texto={tr('Calculados à parte do tipo de hospedagem, pelas regras de criança da categoria do quarto. Informe a idade de cada um.')} /></span>
                        <div className={styles.glStep}>
                          <CalendarButton variant="ghost" type="button" disabled={!editIdades.length} onClick={() => setEditIdades((l) => l.slice(0, -1))} aria-label={tr('Diminuir')}>−</CalendarButton>
                          <b>{editIdades.length}</b>
                          <CalendarButton variant="ghost" type="button" disabled={editIdades.length >= 20} onClick={() => setEditIdades((l) => [...l, 0])} aria-label={tr('Aumentar')}>+</CalendarButton>
                        </div>
                      </div>
                    )}
                    {unico && editIdades.map((idade, i) => (
                      <div key={i} className={styles.nrRotulo}>
                        <span>{tr('Idade da criança {{n}}', { n: i + 1 })}</span>
                        <select aria-label={tr('Idade da criança {{n}}', { n: i + 1 })} value={idade}
                          onChange={(e) => setEditIdades((l) => l.map((x, k) => (k === i ? Number(e.target.value) : x)))}>
                          {Array.from({ length: 18 }, (_, a) => (
                            <option key={a} value={a}>{a === 0 ? tr('Menos de 1 ano') : `${a} ${a === 1 ? tr('ano') : tr('anos')}`}</option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                )}
                {lista.length === 0 ? (
                  <div className={styles.pagEmpty}>{tr('Sem hóspedes vinculados')}</div>
                ) : (
                  (() => {
                    const linhaP = (h, i) => {
                      const tit  = h.titular === true || (!temTitular && i === 0);
                      return (
                        <div key={h.id ?? i} className={styles.nrRotulo}>
                          <span>{h.nome}</span>
                          <small>{h.cpf ? fmtCpf(h.cpf) : '—'}</small>
                          {tit || !podeMexer ? (
                            <span className={[styles.nrEstrela, tit ? styles.nrEstrelaOn : ''].join(' ')} title={tit ? tr('Titular') : undefined} role="img" aria-label={tit ? tr('Titular') : ''}>
                              <Star size={18} fill={tit ? 'currentColor' : 'none'} />
                            </span>
                          ) : (
                            <BalaoConfirma className={[styles.nrEstrela, styles.nrEstrelaApagada].join(' ')} label={<Star size={18} />} confirmar={tr('Trocar titular')}
                              mensagem={<>{tr('Tornar')} <b>{h.nome}</b> {tr('o titular da reserva?')}</>}
                              onConfirm={() => handleSetTitular(h.id)} />
                          )}
                          {!tit && podeMexer ? (
                            <BalaoConfirma className={styles.nrLixo} label={<Trash2 size={16} />} confirmar={tr('Remover')} perigo
                              mensagem={<>{tr('Remover')} <b>{h.nome}</b> {tr('desta reserva?')}</>}
                              onConfirm={() => handleRemovePessoa(h.id)} />
                          ) : null}
                        </div>
                      );
                    };
                    const idxTit = Math.max(0, lista.findIndex((h) => h.titular === true));
                    const titP = lista[idxTit];
                    const acompP = lista.filter((_, i) => i !== idxTit);
                    return (
                      <>
                        <div className={styles.glDatas}>{linhaP(titP, idxTit)}</div>
                        {acompP.length > 0 && <h3 className={styles.glCab}>{acompP.length > 1 ? tr('Acompanhantes') : tr('Acompanhante')}</h3>}
                        {acompP.length > 0 && <div className={styles.glDatas}>{acompP.map((h) => linhaP(h, lista.indexOf(h)))}</div>}
                      </>
                    );
                  })()
                )}
                {dropdown}
              </div>
            );
          }

          return (
          <div className={styles.detailBody}>
            {/* Valores — adicionar ou remover pessoa recalcula as diárias */}
            {renderComparador([
              linhaCmp(tr('Hóspedes'), String(pessoas.length - nAddPes + nRemPes), String(pessoas.length)),
              ...linhasValores(false),
            ])}

            {/* Hóspedes — mesma lista do modal de visualização */}
            <div className={styles.rcCard}>
              <div className={styles.rcSection}>
                <div className={styles.rcSectionHead}>
                  <span className={styles.rcSectionLabel}>{tr('Hóspedes')}</span>
                </div>
                {/* Busca — campo do assistente, resultados flutuantes */}
                {buscaPessoa}
                {lista.length === 0 ? (
                  <div className={styles.pagEmpty}>{tr('Sem hóspedes vinculados')}</div>
                ) : <HospedesResumo lista={lista} acoesTitular={contatoTitular} acoesAcomp={editavel && orcPessoas.length === 0 ? acoesPessoa : null}
                      rotuloTitular={reserva.status === 'solicitacao' ? tr('Solicitante') : tr('Titular')} />}
              </div>
              {editavel && (
                <div className={[styles.rcSection, styles.rcSectionNoLine, styles.criarTipoHosp].join(' ')}>
                  <span className={styles.rcSectionLabel}>{tr('Tipo de hospedagem')}</span>
                  <Select value={editTipo} className={!editTipo ? styles.criarTipoVazio : ''} onChange={(e) => handleSetTipo(e.target.value)}>
                    <option value="">{tr('Selecione...')}</option>
                    {opcoesTipo(tiposDoQuarto(categorias, reserva.quarto), editTipo).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                  </Select>
                </div>
              )}
            </div>

            {dropdown}
          </div>
          );
    };

    const salvarReserva = async () => {
      setSaving(true);
      try {
        const idsDe = (tipo) => pendingOps.filter((o) => o.type === tipo).map((o) => o.pessoaId);
        if (idsDe('addPessoa').length) await hospedagemApi.adicionarPessoas(reserva.id, idsDe('addPessoa'));
        if (idsDe('removePessoa').length) await hospedagemApi.removerPessoas(reserva.id, idsDe('removePessoa'));
        const titularOp = [...pendingOps].reverse().find((o) => o.type === 'setTitular');
        if (titularOp) await hospedagemApi.definirTitular(reserva.id, titularOp.pessoaId);

        const catEd   = categorias.find((c) => (c.quartos || []).map(String).includes(String(editQuarto[0])));
        const chegada = (reserva.chegadaPrevista || '').split(' ')[1]?.slice(0, 5) || catEd?.checkin || '14:00';
        const entrada = formatDate(editCheckin);
        await reservaApi.editar(reserva.id, {
          quarto_id:          parseInt(editQuarto[0]),
          status:             'RESERVA_ATIVA',
          data_hora_checkin:  `${toBrDate(entrada)} ${chegada}`,
          data_hora_checkout: `${toBrDate(formatDate(editCheckout))} ${catEd?.checkout || '12:00'}`,
          observacao:         editObs.trim(),
          hora_saida_meia_diaria: temMeiaEdit ? editHoraMeia : null,
          idades_criancas:    idadesDaEdicao(entrada),
          valor_total:        totalNovo,
          ...(editTipo ? { tipo_hospedagem: editTipo } : {}),
        });

        let atual = normalizeReserva(await hospedagemApi.buscarPorId(reserva.id));
        // As diárias são recalculadas no preço de tabela: o ajuste vai por cima das novas.
        const novas = (atual.diarias ?? []).filter((d) => d.id != null).map((d) => ({ id: d.id, valor: d.valor ?? 0 }));
        if (novas.length && (editAdj || reserva.novoPreco)) {
          const base = novas.reduce((t, d) => t + d.valor, 0);
          const res  = computeAdjustedTotal({ baseTotal: base, baseDiarias: novas, ...(editAdj ?? {}) });
          await hospedagemApi.gerenciarPreco(reserva.id, { ...res.requestFields, valor_total: res.valorTotal, diarias: res.diarias ?? undefined });
          atual = normalizeReserva(await hospedagemApi.buscarPorId(reserva.id));
        }
        onSync?.(atual);
        setPessoas(atual.hospedes ?? []);
        setPagamentos(atual.pagamentos ?? []);
        setPendingOps([]);
        setHasChanges(false);
        setInfoCalc(null);
        setEditing(false);
        setEditActiveTab('dados');
        onNotify?.(tr('Reserva atualizada!'));
      } catch (e) {
        onNotify?.(e?.message ?? tr('Erro ao salvar alterações.'), 'error');
      } finally {
        setSaving(false);
      }
    };

    const rodapeUnico = (
      <div className={[styles.footerRight, styles.edRodape].join(' ')}>
        <CalendarButton as={Button} variant="outline" baseVariant="secondary" onClick={goBackFromEdit}>{tr('Cancelar')}</CalendarButton>
        <CalendarButton as={Button} variant="primary" baseVariant="primary" disabled={saving || sincronizando || !hasChanges || !canSave || editCalcLoading} onClick={salvarReserva}>
          {saving && <Loader2 size={13} className={styles.spin} />} {tr('Salvar alterações')}
        </CalendarButton>
      </div>
    );

    const comparacaoMover = () => {
      const gravadas = meiaPorUltimo(detalhesDasDiarias(reserva.diarias, reserva.hospedes ?? [], reserva.dataInicio));
      const antigas  = gravadas.length > 0 ? gravadas : (origCalc?.detalhes ?? []);
      const entrada  = editCheckin ? formatDate(editCheckin) : reserva.dataInicio;
      const saida    = editCheckout ? formatDate(editCheckout) : reserva.dataFim;
      const periodo  = (d, inicio, i) => {
        const per = periodoDiaria(d.descricao);
        if (per) return per.replace(/(\d{2}\/\d{2})\/\d{4}/g, '$1').replace(/\s*->\s*/, ' → ');
        const dia = addDaysStr(inicio, i);
        return `${fmtDiaMes(dia)} → ${fmtDiaMes(addDaysStr(dia, 1))}`;
      };
      const antes  = antigas.map((d, i) => ({ periodo: periodo(d, reserva.dataInicio, i), valor: d.valor_final ?? 0 }));
      const depois = valDetalhes.map((d, i) => ({ periodo: periodo(d, entrada, i), valor: valIsDiariaAdj ? valDiariaValor : (d.valor_final ?? 0) }));
      const ajuste = (lista, total) => (lista.length > 0 ? total - lista.reduce((t, d) => t + d.valor, 0) : 0);
      const ajAntes  = ajuste(antes, totalAntes);
      const ajDepois = ajuste(depois, totalNovo);
      const linha = (chave, rotulo, a, b, mudou) => (
        <div key={chave} className={[styles.nrRotulo, styles.mvLinha].join(' ')} data-mudou={mudou || undefined}>
          <span>{rotulo}</span><div>{a}</div><div>{b}</div>
        </div>
      );
      const cabecalho = (
        <div className={[styles.nrRotulo, styles.mvLinha, styles.mvCab].join(' ')}>
          <span /><div>{tr('Antes')}</div><div>{tr('Depois')}</div>
        </div>
      );
      const celula = (d) => (d ? <><b>{fmtBRL(d.valor)}</b><small>{d.periodo}</small></> : <b>—</b>);
      return (
        <div className={styles.edAba}>
          <h3 className={styles.glCab}>{tr('Hospedagem')}</h3>
          <div className={styles.glDatas}>
            {cabecalho}
            {linha('in', tr('Check-in'), <b>{toBrDate(reserva.dataInicio)}</b>, <b>{toBrDate(entrada)}</b>, entrada !== reserva.dataInicio)}
            {linha('out', tr('Check-out'), <b>{toBrDate(reserva.dataFim)}</b>, <b>{toBrDate(saida)}</b>, saida !== reserva.dataFim)}
            {linha('apto', tr('Apartamento'), <b>{fmtRoom(reserva.quarto)}</b>, <b>{fmtRoom(editQuarto[0])}</b>, editQuarto[0] !== String(reserva.quarto))}
          </div>
          <h3 className={styles.glCab}>{tr('Diárias')}{editCalcLoading && <Loader2 size={13} className={styles.spin} />}</h3>
          <div className={styles.glDatas}>
            {cabecalho}
            {Array.from({ length: Math.max(antes.length, depois.length) }, (_, i) => linha(
              i, tr('{{n}}ª Diária', { n: i + 1 }), celula(antes[i]), editCalcLoading ? <b>…</b> : celula(depois[i]),
              !editCalcLoading && (antes[i]?.periodo !== depois[i]?.periodo || Math.abs((antes[i]?.valor ?? 0) - (depois[i]?.valor ?? 0)) >= 0.005),
            ))}
            {!editCalcLoading && (Math.abs(ajAntes) >= 0.005 || Math.abs(ajDepois) >= 0.005) && linha('aj', tr('Ajuste'), <b>{fmtBRL(ajAntes)}</b>, <b>{fmtBRL(ajDepois)}</b>, Math.abs(ajAntes - ajDepois) >= 0.005)}
            {linha('total', tr('Total'), <b>{fmtBRL(totalAntes)}</b>, <b>{editCalcLoading ? '…' : fmtBRL(totalNovo)}</b>, !editCalcLoading && Math.abs(totalAntes - totalNovo) >= 0.005)}
          </div>
        </div>
      );
    };

    const conteudoEdicao = (
        <div className={[styles.detailTabContent, editActiveTab !== 'dados' ? styles.detailTabContentAuto : ''].join(' ')}>
        {unico && movendo ? comparacaoMover() : (unico || (editActiveTab === 'dados' && inline)) && (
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
                        {d.sazonalidade?.descricao && <small style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 7, color: '#b45309', fontSize: 12 }}><AlertTriangle size={13} aria-hidden="true" />{d.sazonalidade.descricao}<Dica texto={tr('Sazonalidade é um acréscimo ou desconto automático na diária em datas especiais, como feriados, fins de semana e alta temporada. Ela é configurada nos preços de cada categoria.')} /></small>}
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
                          ? <input className={styles.glCampo} type="number" min="0" step="1" placeholder={tr('Ex.: 10')} value={ajValor} onChange={(e) => setAjValor(e.target.value)} />
                          : <input className={styles.glCampo} inputMode="numeric" placeholder={tr('R$ 0,00')} value={ajValor} onFocus={caretNoFim} onClick={caretNoFim} onChange={(e) => setAjValor(maskBRL(e.target.value))} />}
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
        )}
        {editActiveTab === 'dados' && !inline && (
          <div className={styles.editDadosRoot}>
            <div className={styles.editDados}>
              <div className={[styles.editDadosForm, styles.gdLinha].join(' ')}>
                {renderComparador([
                  linhaCmp(tr('Apartamento'), fmtRoom(reserva.quarto), (
                    <div className={styles.editFieldCap}>
                      <RoomCombobox
                        value={editQuarto} onChange={setEditQuarto}
                        availableRooms={editAvailableRooms} categorias={categorias} roomDescMap={roomDescMap} singleSelect
                        loading={editAvailLoading}
                      />
                    </div>
                  ), editQuarto[0] !== String(reserva.quarto)),
                  linhaCmp(tr('Check-in'), fmtDateBR(reserva.dataInicio), (
                    <div className={styles.dateCompact}>
                      <DatePicker mode="single" value={editCheckin} sobrio
                        onChange={mudaCheckin} readOnly={!!pernoite}
                        minDate={new Date()}
                        disabledDates={checkinBloqueados}
                        placeholder={tr('Data de check-in')} />
                    </div>
                  ), (editCheckin ? formatDate(editCheckin) : '') !== reserva.dataInicio),
                  linhaCmp(tr('Check-out'), fmtDateBR(reserva.dataFim), (
                    <div className={styles.dateCompact}>
                      <DatePicker mode="single" value={editCheckout} sobrio
                        onChange={setEditCheckout}
                        minDate={editCheckin ?? undefined}
                        maxDate={maxCheckout ?? undefined}
                        placeholder={tr('Data de check-out')} />
                    </div>
                  ), (editCheckout ? formatDate(editCheckout) : '') !== reserva.dataFim),
                  linhaCmp(tr('Diárias'), String(dias), String(diasNovos)),
                  ...linhasValores(false),
                ])}

                <div className={styles.editDatesGrid}>
                  {editCheckout && (
                    <div className={styles.meiaDiariaBox}>
                      <label className={styles.empresaModeToggle}>
                        <input type="checkbox" checked={editMeia} disabled={meiaBloqueada && !editMeia}
                          onChange={(e) => {
                            setEditMeia(e.target.checked);
                            if (!e.target.checked) setEditHoraMeia('');
                          }} />
                        <span>{tr('Meia diária')}</span>
                      </label>
                      {editMeia && (
                        <div className={styles.meiaDiariaRow}>
                          <span className={styles.meiaDiariaLabel}>{tr('Hora de saída')}</span>
                          <div className={styles.meiaDiariaInput}>
                            <TimePicker value={editHoraMeia} onChange={setEditHoraMeia} min={somaMin(editCatCheckout, 1)} max={somaMin(editCatCheckout, 720)} />
                          </div>
                          <span className={temMeiaEdit ? styles.meiaDiariaAviso : styles.meiaDiariaHint}>
                            {meiaBloqueada
                              ? tr('O quarto tem entrada na tarde de {{v0}}', { v0: fmtDateBR(formatDate(editCheckout)) })
                              : temMeiaEdit
                                ? tr('Meio valor da diária de {{v0}}', { v0: fmtDateBR(formatDate(editCheckout)) })
                                : tr('Informe uma hora após o checkout da categoria ({{checkoutCatHora}})', { checkoutCatHora: editCatCheckout })}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {renderDiariasTabela()}
          </div>
        )}

        {editActiveTab === 'pessoas' && pessoasEd()}

        {/* ── Pagamentos — mesmo desenho do card da view e do passo "Resumo & Pagamento" ── */}
        {editActiveTab === 'pagamentos' && (() => {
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
                  <div key={p.id}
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
        })()}
        </div>
    );
    const pagConteudo = (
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
    const pagRodape = pagRegistrado ? (
      <>
        <CalendarButton as={Button} variant="outline" className={styles.btnSolid} onClick={() => setPagRegistrado(null)}>{tr('Registrar outro')}</CalendarButton>
        <CalendarButton as={Button} variant="primary" baseVariant="primary" className={[styles.btnSolid, styles.btnPrimary].join(' ')} onClick={fecharPag}>{tr('Concluir')}</CalendarButton>
      </>
    ) : null;

    if (embutido) {
      // Dentro da aba: o registro de pagamento ocupa a aba Pagamentos, e o resumo
      // financeiro fica do lado de fora, acompanhando cada alteração.
      const conteudoAba = (
        <div className={[styles.rvEdicaoEmbutida, editActiveTab === 'dados' ? styles.rvEdicaoDiarias : ''].join(' ')}>
          {showPayModal ? (
            <div className={styles.rcSection}>
              <div className={styles.rcSectionHead}>
                <span className={styles.rcSectionLabel}>{pagRegistrado ? tr('Pagamento registrado') : tr('Registrar pagamento')}</span>
              </div>
              {pagConteudo}
            </div>
          ) : conteudoEdicao}
        </div>
      );
      const salvarTudo = async () => {
        try {
          if (hasChangedData) await handleSaveEdit();
          if (hasChanges) await handleSaveChanges();
        } catch (e) {
          onNotify?.(e?.message ?? tr('Erro ao salvar alterações.'), 'error');
        }
      };
      const ocupado = saving || editSaving;
      const rodape = showPayModal ? (pagRodape && <div className={styles.footerRight}>{pagRodape}</div>) : unico ? rodapeUnico : (
        <div className={[styles.footerRight, styles.edRodape].join(' ')}>
          <CalendarButton as={Button} variant="outline" baseVariant="secondary" onClick={goBackFromEdit}>{tr('Cancelar')}</CalendarButton>
          <CalendarButton as={Button} variant="primary" baseVariant="primary" disabled={ocupado || !(hasChanges || hasChangedData) || (hasChangedData && !canSave)} onClick={salvarTudo}>
            {ocupado && <Loader2 size={13} className={styles.spin} />} {tr('Salvar alterações')}
          </CalendarButton>
        </div>
      );
      return {
        conteudo: conteudoAba,
        rodape,
        valores: { antes: totalAntes, novo: totalNovo, carregando: !valPersistidas && editCalcLoading, pagamento: showPayModal || editActiveTab === 'pagamentos', pago: totalPago },
        extras: (<>
          <Modal open={!!confirmRemovePessoa} onClose={() => setConfirmRemovePessoa(null)} size="sm" title={tr('Remover pessoa')}
            footer={<div style={{ display: 'flex', gap: 8 }}><CalendarButton as={Button} variant="outline" style={{ flex: 1 }} onClick={() => setConfirmRemovePessoa(null)}>{tr('Cancelar')}</CalendarButton><CalendarButton as={Button} variant="destructive" baseVariant="danger" style={{ flex: 1 }} onClick={() => { handleRemovePessoa(confirmRemovePessoa.id); setConfirmRemovePessoa(null); }}>{tr('Remover')}</CalendarButton></div>}
          ><p style={{ fontSize: 13, color: 'var(--text)', margin: 0 }}>{tr('Tem certeza que deseja remover')} <b>{confirmRemovePessoa?.nome}</b> {tr('desta reserva?')}</p></Modal>
          <Modal open={showDiscard} onClose={() => setShowDiscard(false)} size="sm" title={tr('Descartar alterações?')}
            footer={<div className={styles.footerRight}><CalendarButton as={Button} variant="outline" baseVariant="secondary" onClick={() => setShowDiscard(false)}>{tr('Continuar editando')}</CalendarButton><CalendarButton as={Button} variant="destructive" baseVariant="danger" onClick={() => { setShowDiscard(false); discardPendingOps(); setEditing(false); setEditActiveTab('dados'); }}>{tr('Descartar')}</CalendarButton></div>}
          ><p style={{ margin: 0, fontSize: 14, color: 'var(--text-2)' }}>{tr('Há alterações não salvas. Deseja descartá-las?')}</p></Modal>
        </>),
      };
    }

    return (
      <>
      <PainelReserva inline={inline} acao naView={inline} fecharX={editActiveTab !== 'pagamentos'} pagamentos={editActiveTab === 'pagamentos'} estreito={naPessoas && !inline} diarias={editActiveTab === 'dados'} saindo={saindo} open onClose={goBackFromEdit} size="md"
        hideHeader={!inline} title={inline ? tituloEdicao : undefined}
        bodyStyle={{ padding: 0, gap: 0 }}
        footer={unico ? rodapeUnico : inline && editActiveTab === 'pagamentos' && !['hospedado', 'finalizado', 'cancelado'].includes(reserva.status) ? (
          <div className={styles.footerRight}>
            <CalendarButton variant="primary" type="button" className={[styles.rcBtn, styles.rcBtnPay, styles.rcBtnAuto].join(' ')} onClick={() => setShowPayModal(true)}>
              <DollarSign size={15} /> {tr('Registrar pagamento')}
            </CalendarButton>
            {(hasChanges || hasChangedData) && salvarBtns}
          </div>
        ) : semVoltar ? ((hasChanges || hasChangedData) ? <div className={styles.footerRight}>{salvarBtns}</div> : null) : (
          <div className={styles.footerSpread}>
            <CalendarButton as={Button} variant="outline" baseVariant="secondary" onClick={goBackFromEdit}>{tr('← Voltar')}</CalendarButton>
            {salvarBtns}
          </div>
        )}
      >
        {unico ? <div className={styles.bkConteudo}>{conteudoEdicao}</div> : conteudoEdicao}
      </PainelReserva>

      {!inline && renderBalao()}

      <Modal open={!!confirmRemovePessoa} onClose={() => setConfirmRemovePessoa(null)} size="sm" title={tr('Remover pessoa')}
        footer={<div style={{ display: 'flex', gap: 8 }}><CalendarButton as={Button} variant="outline" style={{ flex: 1 }} onClick={() => setConfirmRemovePessoa(null)}>{tr('Cancelar')}</CalendarButton><CalendarButton as={Button} variant="destructive" baseVariant="danger" style={{ flex: 1 }} onClick={() => { handleRemovePessoa(confirmRemovePessoa.id); setConfirmRemovePessoa(null); }}>{tr('Remover')}</CalendarButton></div>}
      ><p style={{ fontSize: 13, color: 'var(--text)', margin: 0 }}>{tr('Tem certeza que deseja remover')} <b>{confirmRemovePessoa?.nome}</b> {tr('desta reserva?')}</p></Modal>

      {inline ? (showPayModal && (
        <PainelReserva inline acao pag open onClose={fecharPag}
          title={<><DollarSign size={15} /> {pagRegistrado ? tr('Pagamento registrado') : tr('Registrar pagamento')}</>}
          footer={pagRodape}>
          {pagConteudo}
        </PainelReserva>
      )) : (
        <PaymentModal open={showPayModal} onClose={() => setShowPayModal(false)} onConfirm={handleAddPagamento} tiposPagamento={tiposPagamento} isSubmitting={false} titularNome={reserva.titularNome} lastPayerName={pagamentos.filter(p => !p.cancelado).at(-1)?.nomePagador ?? null} canAplicarDesconto={false} valorTotal={reserva.valorTotal} valorPago={totalPago} />
      )}

      <Modal open={showDiscard} onClose={() => setShowDiscard(false)} size="sm" title={tr('Descartar alterações?')}
        footer={<div className={styles.footerRight}><CalendarButton as={Button} variant="outline" baseVariant="secondary" onClick={() => setShowDiscard(false)}>{tr('Continuar editando')}</CalendarButton><CalendarButton as={Button} variant="destructive" baseVariant="danger" onClick={() => { setShowDiscard(false); discardPendingOps(); setEditing(false); setEditActiveTab('dados'); }}>{tr('Descartar')}</CalendarButton></div>}
      ><p style={{ margin: 0, fontSize: 14, color: 'var(--text-2)' }}>{tr('Há alterações não salvas. Deseja descartá-las?')}</p></Modal>

      <Modal open={!!viewPagamento && !inline} onClose={() => setViewPagamento(null)} size="sm" title={tr('Detalhes do Pagamento')}
        footer={<div className={styles.footerRight}><CalendarButton as={Button} variant="outline" onClick={() => setViewPagamento(null)}>{tr('Fechar')}</CalendarButton></div>}
      >
        {viewPagamento && (
          <div className={styles.kvDetailRoot}>
            <div className={styles.kvSectionDivider}>{tr('Pagamento')}</div>
            <div className={styles.kvList}>
              <div className={styles.kvRow}><span className={styles.kvLabel}>{tr('Forma')}</span><span className={styles.kvVal}>{viewPagamento.formaPagamento || '—'}</span></div>
              <div className={styles.kvRow}><span className={styles.kvLabel}>{tr('Valor')}</span><span className={[styles.kvVal, viewPagamento.cancelado ? styles.pagCardValorCancelado : styles.finPago].join(' ')}>{fmtBRL(viewPagamento.valor)}</span></div>
              <div className={styles.kvRow}><span className={styles.kvLabel}>{tr('Pagador')}</span><span className={styles.kvVal}>{viewPagamento.nomePagador || '—'}</span></div>
              <div className={styles.kvRow}><span className={styles.kvLabel}>{tr('Situação')}</span><span className={viewPagamento.cancelado ? styles.pagCardCanceladoBadge : styles.pagStatusAtivo}>{viewPagamento.cancelado ? tr('Cancelado') : tr('Ativo')}</span></div>
              {viewPagamento.descricao && <div className={[styles.kvRow, styles.kvRowFull].join(' ')}><span className={styles.kvLabel}>{tr('Descrição')}</span><span className={styles.kvVal}>{viewPagamento.descricao}</span></div>}
            </div>
            <div className={styles.kvSectionDivider}>{tr('Registro')}</div>
            <div className={styles.kvList}>
              <div className={styles.kvRow}><span className={styles.kvLabel}>{tr('Registrado por')}</span><span className={styles.kvVal}>{viewPagamento.funcionario || '—'}</span></div>
              <div className={styles.kvRow}><span className={styles.kvLabel}>{tr('Data')}</span><span className={styles.kvVal}>{viewPagamento.dataRegistro || '—'}</span></div>
            </div>
            {viewPagamento.cancelado && (
              <>
                <div className={styles.kvSectionDividerCancel}>{tr('Cancelamento')}</div>
                <div className={styles.kvListCancel}>
                  <div className={styles.kvRow}><span className={styles.kvLabel}>{tr('Cancelado por')}</span><span className={styles.kvVal}>{viewPagamento.funcMotivo || '—'}</span></div>
                  <div className={styles.kvRow}><span className={styles.kvLabel}>{tr('Data')}</span><span className={styles.kvVal}>{viewPagamento.dataMotivo || '—'}</span></div>
                  {viewPagamento.motivoCancelamento && <div className={[styles.kvRow, styles.kvRowFull].join(' ')}><span className={styles.kvLabel}>{tr('Motivo')}</span><span className={styles.kvVal}>{viewPagamento.motivoCancelamento}</span></div>}
                </div>
              </>
            )}
          </div>
        )}
      </Modal>
      </>
    );
  };
  if (editing && !inline) return renderEdicao();

  // ── View mode render ───────────────────────────────────────────────────────
  const todayStr = formatDate(new Date());
  // Pode hospedar quando o check-in é hoje ou já passou (inclui reservas com checkout vencido).
  // Nunca quando o check-in é no futuro — salvo allowHospedarAnytime (Recepção: hóspede no balcão).
  const canCheckin = allowHospedarAnytime || reserva.dataInicio <= todayStr;
  const roomDesc = roomDescMap[reserva.quarto] || roomDescMap[String(reserva.quarto)] || '';
  const catNome = cat?.nome || reserva.categoria || '';
  const displayTotal = reserva.valorTotal;
  const displayPendente = Math.max(0, displayTotal - totalPago);
  const checkinTime = reserva.chegadaPrevista?.split(' ')[1]?.slice(0, 5) || '12:00';
  const checkoutTime = reserva.saidaPrevista?.split(' ')[1]?.slice(0, 5) || '12:00';

  // Diárias do card de preço: no pernoite vêm prontas da Recepção; na reserva, das diárias
  // gravadas. O /calcular-preco só aparece aqui como fallback de registro sem diárias.
  const diariasDaReserva = detalhesDasDiarias(reserva.diarias, pessoas, reserva.dataInicio);
  const effectiveDetalhes = meiaPorUltimo(isOvernight
    ? (overnight.diariasDetalhes ?? [])
    : (diariasDaReserva.length > 0 ? diariasDaReserva : (infoCalc?.detalhes ?? [])));

  // Diárias vindas do banco já trazem o ajuste "por diária" embutido — nesse modo o back-end
  // sobrescreve diaria.valor. Aplicá-lo de novo aqui cobraria o desconto duas vezes. Só quando
  // os valores vêm do /calcular-preco (preço base, sem ajuste) é que ele precisa ser somado.
  const detalhesPersistidos = isOvernight || diariasDaReserva.length > 0;

  // Ajuste manual persistido ("Gerenciar Preços"). No modo "Por diária" o desconto/adicional
  // aparece em cada diária; nos demais, em uma linha única. O total resultante vai para o box "Total".
  const priceAdj    = reserva.novoPreco ? novoPrecoToState(reserva.novoPreco) : null;
  const baseDiarias = effectiveDetalhes.map((d) => ({ valor: d.valor_final ?? 0 }));
  const baseTotal   = baseDiarias.reduce((s, d) => s + d.valor, 0);
  const isDiariaAdj = priceAdj?.mode === 'diaria' && !detalhesPersistidos;
  const adjResult   = (priceAdj && !(priceAdj.mode === 'diaria' && detalhesPersistidos))
    ? computeAdjustedTotal({ baseTotal, baseDiarias, ...priceAdj })
    : null;
  const cardTotal   = effectiveDetalhes.length > 0
    ? (adjResult ? adjResult.valorTotal : baseTotal)
    : displayTotal;

  // Lista de pessoas exibida (suporta orçamento sem cadastro).
  const guestList =
    (reserva.status === 'orcamento' && (reserva.pessoasOrcamento?.length ?? 0) > 0)
      ? reserva.pessoasOrcamento
      : (reserva.status === 'orcamento' && reserva.orcamentoInfo && pessoas.length === 0)
        ? [{ id: 0, nome: reserva.orcamentoInfo.nome_solicitante }]
        : (isOvernight ? pessoas : (reserva.hospedes ?? []));

  // Cabeçalho do card: descrição do apartamento (ou categoria) como chip.
  const headChip   = roomDesc || catNome;
  // Sem saldo em aberto o bloco "Pendente" some e as colunas se reajustam.
  const temPendente = displayPendente > 0.005;

  // ── Valores no mesmo desenho do passo "Resumo & Pagamento" ────────────────
  // Valor da diária no modo "Por diária" (o ajuste substitui o valor original).
  const diariaAdjValor = isDiariaAdj
    ? (adjResult?.diarias?.[0]?.valor ?? Math.max(0, Math.round((Number(priceAdj.value) || 0) * 100) / 100))
    : null;
  // Uma diária só que já vale o total: a linha da diária repete o valor e o "Total" some.
  const valorUnicoDiaria = effectiveDetalhes.length === 1
    ? (isDiariaAdj ? diariaAdjValor : (effectiveDetalhes[0].valor_final ?? 0))
    : null;
  const totalRedundante = valorUnicoDiaria !== null && Math.abs(cardTotal - valorUnicoDiaria) < 0.005;
  // Quitado: as diárias ficam verdes e ganham o selo "(pago 100%)".
  // Pagamento único do grupo: o lançamento cobre todas as reservas e pertence ao
  // grupo, não a este apartamento. Aqui ficam só as diárias — lista de pagamentos,
  // pago/pendente e o selo de quitado saem de cena, e o acerto é feito em
  // "Grupos", único lugar que lança pagamento do grupo.
  const pagamentoDeGrupo = pagamentos.some((p) => !p.cancelado && p.grupoId != null);
  const pagoIntegral = !pagamentoDeGrupo && cardTotal > 0 && totalPago >= cardTotal - 0.005;

  const quitado = cardTotal - totalPago <= 0.005;

  // Reserva em aberto: as opções (Hospedar, Voucher, edição…) ficam no período, ao lado das pessoas.
  const temOpcoes = !isOvernight && !['orcamento', 'solicitada', 'hospedado', 'finalizado', 'cancelado', 'ausente'].includes(reserva.status);
  // Hospedado/finalizado: sobra só o Voucher, que ocupa o mesmo lugar das opções.
  const soVoucher = !isOvernight && !pernoite && ['hospedado', 'finalizado', 'ausente'].includes(reserva.status);
  // Botões fixos no rodapé da view: pagamento, hospedar e o menu com as demais opções.
  const carregandoView = !editing && (sincronizando || infoCarregando);
  const rodapeEl = pernoite ? (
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
            <div className={styles.rvRodapeMenu} role="menu">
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
          onClick={() => setAcoesOpen((v) => !v)} aria-haspopup="menu" aria-expanded={acoesOpen}>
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
            <div className={styles.rvRodapeMenu} role="menu">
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
                onClick={() => { setAcoesOpen(false); setAbaView('pagamentos'); if (folha) { setPagInline(true); return; } setEditActiveTab('pagamentos'); setEditing(true); setShowPayModal(true); }}>
                <DollarSign size={15}/> {tr('Adicionar pagamento')}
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
          onClick={() => setAcoesOpen((v) => !v)} aria-haspopup="menu" aria-expanded={acoesOpen} >
          {tr('Opções')} {voucherLoading ? <Loader2 size={15} className={styles.spin}/> : <ChevronDown size={15} className={acoesOpen ? styles.rvAcoesBtnChevronOpen : styles.rvAcoesBtnChevron} />}
        </CalendarButton>
      </div>
      <CalendarButton variant="primary" type="button" className={[styles.bkBtn, styles.bkPrimario].join(' ')}
        disabled={!canCheckin || voucherLoading}
        title={!canCheckin ? tr('Check-in: {{v0}}', { v0: fmtDateBR(reserva.dataInicio) }) : undefined}
        onClick={(e) => { setAcoesOpen(false); setBalao({ tipo: 'hospedar', anchor: e.currentTarget }); }}>
        {tr('Hospedar')}
      </CalendarButton>
    </div>
  ) : soVoucher ? (
    <div className={styles.rvRodape}>
      <CalendarButton variant="secondary" aria-busy={voucherLoading} type="button" className={[styles.rvRodapeBtn, styles.bkBtn].join(' ')} disabled={voucherLoading} onClick={handleVoucherClick}>
        {voucherLoading ? <Loader2 size={15} className={styles.spin}/> : <FileDown size={15}/>} {voucherLoading ? tr('Gerando...') : tr('Voucher')}
      </CalendarButton>
    </div>
  ) : null;

  const linhaValor = (rotulo, valor, classe) => (
    <div className={classe}><span>{rotulo}</span><span>{valor}</span></div>
  );
  const resumoFinEl = (effectiveDetalhes.length > 0 || cardTotal > 0 || groupInfo) && (() => {
    const criancas = effectiveDetalhes.reduce((t, d) => t + (d.valor_criancas > 0 ? d.valor_criancas : 0), 0);
    const ajuste = baseTotal > 0 ? cardTotal - baseTotal : 0;
    const noites = effectiveDetalhes.length || dias;
    return (
      <div className={styles.bkValores}>
        {linhaValor(noites === 1 ? tr('1 diária') : tr('{{n}} diárias', { n: noites }), fmtBRL((baseTotal || cardTotal) - criancas))}
        {linhasMenores(effectiveDetalhes).map((m) => <Fragment key={m.k}>{linhaValor(m.rotulo, m.valor)}</Fragment>)}
        {Math.abs(ajuste) >= 0.005 && linhaValor(ajuste > 0 ? tr('Acréscimo') : tr('Desconto'), `${ajuste > 0 ? '' : '- '}${fmtBRL(Math.abs(ajuste))}`)}
        <hr />
        {linhaValor(tr('Total'), fmtBRL(cardTotal), styles.bkTotal)}
        {!pagamentoDeGrupo && reserva.status !== 'orcamento' && <>
          {linhaValor(tr('Pago'), fmtBRL(totalPago))}
          {linhaValor(tr('Pendente'), fmtBRL(pagoIntegral ? 0 : Math.max(0, cardTotal - totalPago)), styles.bkPend)}
        </>}
        {groupInfo && <>
          <hr />
          {linhaValor(tr('Total do grupo'), fmtBRL(groupInfo.total))}
          {linhaValor(tr('Pago · grupo'), fmtBRL(groupInfo.pago))}
          {linhaValor(tr('Pendente · grupo'), fmtBRL(groupInfo.pendente), styles.bkPend)}
        </>}
      </div>
    );
  })();

  const rotuloTitular = reserva.status === 'solicitacao' ? tr('Solicitante') : tr('Titular');
  const pessoaLinha = (h, papel, acoes) => {
    const age  = calcAge(h.dataNascimento);
    const meta = [h.cpf && fmtCpf(h.cpf), age != null && tr('{{idade}} anos', { idade: age })].filter(Boolean).join(' · ');
    return (
      <div key={h.id ?? h.nome} className={styles.vwPessoa}>
        <div className={styles.vwPessoaInfo}>
          <b>{h.nome}{papel && <small className={styles.vwPapel}>{papel}</small>}</b>
          {meta && <span>{meta}</span>}
        </div>
        {acoes?.(h)}
      </div>
    );
  };

  // No painel, editar pessoas, diárias ou pagamentos abre dentro da aba correspondente.
  const edicao      = editing && inline ? renderEdicao(true) : null;
  const ABA_EDICAO  = { pessoas: 'hospedes', dados: 'diarias', pagamentos: 'pagamentos' };
  const EDICAO_ABA  = { hospedes: 'pessoas', diarias: 'dados', pagamentos: 'pagamentos' };
  const abaEdicao   = edicao ? ABA_EDICAO[editActiveTab] : null;

  // Abaixo do período, o resto da reserva fica em abas.
  const abasView = [
    ['resumo', tr('Resumo')],
    ['hospedes', `${tr('Pessoas')} ${guestList.length + (reserva.idadesCriancas?.length ?? 0)}`],
    ...(effectiveDetalhes.length > 0 || abaEdicao === 'diarias' ? [['diarias', tr('Valores')]] : []),
    ...(reserva.status !== 'orcamento' && (!pagamentoDeGrupo || abaEdicao === 'pagamentos') ? [['pagamentos', tr('Pagamentos')]] : []),
  ];
  const abaAtiva = abasView.some(([k]) => k === abaView) ? abaView : 'resumo';
  // Em edição, trocar de aba leva a edição junto quando a aba tem edição própria.
  const trocaAba = (k) => {
    setAbaView(k);
    setPagInline(false);
    if (edicao && EDICAO_ABA[k] && EDICAO_ABA[k] !== editActiveTab) { setShowPayModal(false); setPagRegistrado(null); setEditActiveTab(EDICAO_ABA[k]); }
  };

  const obsEl = (
    <div className={styles.bkObsBloco}>
              <label className={styles.bkObs}>
                <span>{tr('Observação')}</span>
                <textarea rows={2} readOnly={!temOpcoes} data-busca=""
                  placeholder={tr('Observação sobre a reserva')}
                  value={obsAberta ? obsTexto : (reserva.observacao ?? '')}
                  onFocus={() => { if (temOpcoes && !obsAberta) { setAcoesOpen(false); setObsTexto(reserva.observacao ?? ''); setObsAberta(true); } }}
                  onChange={(e) => setObsTexto(e.target.value)} />
              </label>
              {obsAberta && obsTexto.trim() !== (reserva.observacao ?? '').trim() && (
                <CalendarButton variant="primary" type="button" className={styles.bkSalvar} disabled={obsSaving} onClick={handleSaveObs}>
                  {obsSaving && <Loader2 size={13} className={styles.spin} />} {tr('Salvar observação')}
                </CalendarButton>
              )}
            </div>
  );
  const resumoViewEl = (() => {
            const titular = guestList[0] ?? { nome: reserva.titularNome ?? '—' };
            const digitos = String(titular.telefone ?? '').replace(/\D/g, '');
            const wa = digitos ? (digitos.length <= 11 ? `55${digitos}` : digitos) : '';
            const entrada = new Date(`${reserva.dataInicio}T00:00:00`);
            const idadesSemCadastro = reserva.idadesCriancas ?? [];
            const criancasCadastradas = guestList.filter((h) => { const idade = idadeEm(h.dataNascimento, entrada); return idade != null && idade < 18; }).length;
            const qtdCriancas = criancasCadastradas + idadesSemCadastro.length;
            const qtdAdultos = (guestList.length || 1 + (reserva.quantidadeAcompanhantes ?? 0)) - criancasCadastradas;
            const registro = String(reserva.dataHoraRegistro ?? '');
            const dataRegistro = registro.match(/^(\d{4})-(\d{2})-(\d{2})/);
            const dataBr = registro.match(/^(\d{2})\/(\d{2})(?:\/(\d{2,4}))?/);
            const diaRegistro = [
              dataRegistro ? `${dataRegistro[3]}/${dataRegistro[2]}/${dataRegistro[1].slice(2)}` : dataBr && [dataBr[1], dataBr[2], dataBr[3]?.slice(-2)].filter(Boolean).join('/'),
              registro.match(/\d{2}:\d{2}/)?.[0],
            ].filter(Boolean).join(' ');
            const nomesFunc = String(reserva.funcionario ?? '').trim().split(/\s+/);
            const nomeFunc = nomesFunc.length > 1 ? `${nomesFunc[0]} ${nomesFunc[nomesFunc.length - 1]}` : nomesFunc[0];
            const campos = [
              [[tr('Apartamento'), `${fmtRoom(reserva.quarto)}${catNome ? `, ${catNome}` : ''}`], [tr('Status'), <span className={styles.bkEtiqueta} data-status={reserva.status}>{STATUS_LABEL[reserva.status] ?? tr('Ausente')}</span>]],
              [[tr('Tipo de hospedagem'), reserva.tipoHospedagem ? rotuloTipo(reserva.tipoHospedagem) : '-'], [tr('Pessoas'), `${qtdAdultos} ${qtdAdultos === 1 ? tr('adulto') : tr('adultos')}, ${qtdCriancas} ${qtdCriancas === 1 ? tr('criança') : tr('crianças')}${idadesSemCadastro.length ? ` (${idadesSemCadastro.map((i) => (i === 0 ? tr('menos de 1 ano') : `${i} ${i === 1 ? tr('ano') : tr('anos')}`)).join(', ')})` : ''}`]],
              [[tr('Check-in'), toBrDate(reserva.dataInicio)], [tr('Previsão de chegada'), checkinTime]],
              [[tr('Check-out'), toBrDate(reserva.dataFim)], [tr('Hora de saída'), reserva.meiaDiaria ? <span style={{ color: '#b45309' }}>{checkoutTime}</span> : checkoutTime]],
              ...(reserva.empresaNome ? [[tr('Empresa'), reserva.empresaNome]] : []),
              ...(reserva.funcionario ? [[tr('Registrada por'), [nomeFunc, diaRegistro].filter(Boolean).join(' ')]] : []),
            ];
            return (
              <div className={styles.bkResumo}>
                <div className={styles.bkPessoa}>
                  <span className={styles.bkAvatar}>{String(titular.nome).split(/\s+/).filter(Boolean).map((p) => p[0]).filter((_, k, l) => k === 0 || k === l.length - 1).join('').toUpperCase()}</span>
                  <div>
                    <b>{titular.nome}</b>
                    {(titular.telefone || titular.email) && <small>{[titular.telefone && fmtPhone(titular.telefone), titular.email].filter(Boolean).join(' · ')}</small>}
                  </div>
                  {digitos && <a className={styles.bkRedondo} href={`tel:${digitos}`} aria-label={tr('Ligar')} title={tr('Ligar')}><Phone size={16} /></a>}
                  {wa && <a className={styles.bkRedondo} href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" title="WhatsApp"><MessageCircle size={16} /></a>}
                  {titular.email && <a className={styles.bkRedondo} href={`mailto:${titular.email}`} aria-label={tr('E-mail')} title={tr('E-mail')}><Mail size={16} /></a>}
                </div>
                <div className={styles.glDatas}>
                  {campos.map((c) => Array.isArray(c[0])
                    ? <div key={c[0][0]} className={styles.glPar}>{c.map(([k, v]) => <div key={k} className={styles.nrRotulo}><span>{k}</span><b>{v}</b></div>)}</div>
                    : <div key={c[0]} className={styles.nrRotulo}><span>{c[0]}</span><b>{c[1]}</b></div>)}
                </div>
                {carregandoView ? <EsqueletoValores /> : resumoFinEl && <div className={styles.bkCartao}>{resumoFinEl}</div>}
              </div>
            );
          });

  const folha = inline && (!editing || !!edicao) && !isOvernight && !pernoite;
  const iniciais = (nome) => String(nome).split(/\s+/).filter(Boolean).map((p) => p[0]).filter((_, k, l) => k === 0 || k === l.length - 1).join('').toUpperCase();
  const editarAba = (aba, tipo, pagar = false) => { setAcoesOpen(false); setAbaView(aba); setEditActiveTab(tipo); setEditing(true); if (pagar) setShowPayModal(true); };
  const rodapeFolha = () => {
    if (temOpcoes || soVoucher) return rodapeEl;
    const botoes = [
      limpezaBtnInfo && <CalendarButton variant="secondary" key="limpeza" type="button" className={styles.bkBtn} onClick={() => limpezaBtnInfo.onFinalizar()}>{tr('Finalizar Limpeza')}</CalendarButton>,
      reserva.status === 'orcamento' && <CalendarButton variant="destructive" key="cancelar" type="button" className={[styles.bkBtn, styles.bkPerigo].join(' ')} onClick={(e) => { setCancelMotivRes(''); setBalao({ tipo: 'cancelar', anchor: e.currentTarget }); }}>{tr('Cancelar')}</CalendarButton>,
      reserva.status === 'solicitada' && <CalendarButton variant="destructive" key="rejeitar" type="button" className={[styles.bkBtn, styles.bkPerigo].join(' ')} disabled={saving} onClick={async () => { setSaving(true); try { await onReject?.(reserva.id); onClose(); } finally { setSaving(false); } }}>{tr('Rejeitar')}</CalendarButton>,
      reserva.status === 'solicitada' && <CalendarButton variant="primary" key="aprovar" type="button" className={[styles.bkBtn, styles.bkPrimario].join(' ')} disabled={saving} onClick={async () => { if (onAprovarSolicitacao) { onAprovarSolicitacao([reserva], reserva.grupo_id ?? null); return; } setSaving(true); try { await onApprove?.(reserva.id, reserva.quarto); onClose(); } finally { setSaving(false); } }}>{tr('Aprovar')}</CalendarButton>,
    ].filter(Boolean);
    return botoes.length ? botoes : null;
  };
  const cabFolha = (ativa, titulo) => (
    <header className={[styles.bkTopo, styles.bkTopoAbas].join(' ')}>
      {onVoltar && <CalendarButton variant="ghost" type="button" className={styles.bkRedondoP} onClick={handleClose} aria-label={tr('Voltar')}><ChevronLeft size={16} /></CalendarButton>}
      <div>
        {titulo ? <h2>{titulo}</h2> : (
          <div className={styles.bkAbas} role="group" aria-label={tr('Seções da reserva')}>
            {abasView.map(([k, rotulo]) => <button key={k} type="button" aria-pressed={ativa === k} onClick={() => { if (showAdjPreco) setShowAdjPreco(false); trocaAba(k); }}>{rotulo}</button>)}
          </div>
        )}
      </div>
      {!onVoltar && <CalendarButton variant="ghost" type="button" className={[styles.rcCloseBtn, styles.bkRedondoP].join(' ')} onClick={handleClose} aria-label={tr('Fechar')}><X size={16} /></CalendarButton>}
    </header>
  );
  const folhaEl = () => {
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
                  <div className={styles.nrRotulo}><span style={{ color: '#b45309' }}>{tr('Pendente')}<Dica texto={tr('Total da reserva menos o que já foi pago.')} /></span><b style={{ color: '#b45309' }}>{fmtBRL(Math.max(0, vEd.novo - (vEd.pago ?? 0)))}</b></div>
                </>
              ) : (
                <>
                  <div className={styles.nrRotulo}><span>{tr('Valor atual')}</span><b>{fmtBRL(vEd.antes)}</b></div>
                  <div className={styles.nrRotulo}><span style={{ color: '#b45309' }}>{tr('Novo valor')}</span><b style={{ color: '#b45309' }}>{vEd.carregando ? <Loader2 size={15} className={styles.spin} /> : fmtBRL(vEd.novo)}</b></div>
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
          {abaVista === 'hospedes' && <div>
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
          </div>}
          {abaVista === 'diarias' && <>
            <div className={styles.glDatas}>
              {effectiveDetalhes.map((d, i) => {
                const ini = addDaysStr(reserva.dataInicio, i);
                return (
                  <div key={i} className={styles.nrRotulo}>
                    <span>
                      {tr('{{n}}ª Diária', { n: i + 1 })} · {fmtDiaMes(ini)} → {fmtDiaMes(addDaysStr(ini, 1))}{d.meia_diaria ? ` · ${tr('Meia diária')}` : ''}
                      {d.sazonalidade?.descricao && <small style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 7, color: '#b45309', fontSize: 12 }}><AlertTriangle size={13} aria-hidden="true" />{d.sazonalidade.descricao}<Dica texto={tr('Sazonalidade é um acréscimo ou desconto automático na diária em datas especiais, como feriados, fins de semana e alta temporada. Ela é configurada nos preços de cada categoria.')} /></small>}
                    </span>
                    {!isDiariaAdj && d.sazonalidade && Math.abs(d.acrescimo_sazonalidade ?? 0) >= 0.005
                      ? <b><s style={{ color: 'var(--soft)', fontWeight: 400, marginRight: 6 }}>{fmtBRL((d.valor_final ?? 0) - adicionalMenor(d) - d.acrescimo_sazonalidade)}</s><span style={{ color: '#b45309' }}>{fmtBRL((d.valor_final ?? 0) - adicionalMenor(d))}</span></b>
                      : <b>{fmtBRL(isDiariaAdj ? diariaAdjValor : (d.valor_final ?? 0) - adicionalMenor(d))}</b>}
                  </div>
                );
              })}
            </div>
            {resumoFinEl && <div className={styles.bkCartao}>{resumoFinEl}</div>}
          </>}
          {abaVista === 'pagamentos' && <div className={styles.bkPags}>
            <div className={styles.glDatas}>
              <div className={styles.glPar}>
                <div className={styles.nrRotulo}><span>{tr('Pago')}</span><b>{fmtBRL(totalPago)}</b></div>
                <div className={styles.nrRotulo}><span style={{ color: '#b45309' }}>{tr('Pendente')}</span><b style={{ color: '#b45309' }}>{fmtBRL(Math.max(0, cardTotal - totalPago))}</b></div>
              </div>
            </div>
            {pagInline && !quitado ? (
              <PagamentoGl onClose={() => setPagInline(false)} onConfirm={salvarPagamento} isSubmitting={saving} tiposPagamento={tiposPagamento}
                titularNome={reserva.titularNome} lastPayerName={pagamentos.filter((p) => !p.cancelado).at(-1)?.nomePagador ?? null} valorTotal={cardTotal} valorPago={totalPago} />
            ) : (<>
              {pagamentos.map((p) => <PagamentoCardGl key={p.id} p={p} onDetalhes={setViewPagamento} recolhivel={pagamentos.length > 1} />)}
              {pagamentos.length === 0 && <p className={styles.bkVazio}>{tr('Nenhum pagamento registrado.')}</p>}
              {temOpcoes && <div className={styles.bkAcao}><CalendarButton variant="primary" type="button" className={[styles.bkBtn, styles.bkPrimario].join(' ')} disabled={quitado} title={quitado ? tr('Pagamento total efetuado') : undefined} onClick={() => setPagInline(true)}>{tr('Registrar pagamento')}</CalendarButton></div>}
            </>)}
          </div>}
        </div>
      </div>
    </>
  );
  };

  return (
    <>
      {/* Card único no mesmo desenho do passo "Resumo & Pagamento" da criação. */}
      {!(showAdjPreco && inline) && folha && (
      <PainelReserva folha inline saindo={saindo} lateral={edicao?.lateral ?? null} footer={edicao ? edicao.rodape : rodapeEl && carregandoView ? <div className={styles.rvBloqueado} aria-busy="true">{rodapeFolha()}</div> : rodapeFolha()}>
        {folhaEl()}
      </PainelReserva>
      )}
      {!(showAdjPreco && inline) && !folha && (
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
          {edicao?.valores && (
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
          )}

          <div className={styles.rvTabs} role="tablist">
            {abasView.map(([k, label]) => (
              <button aria-pressed={abaAtiva === k} key={k} type="button" role="tab" aria-selected={abaAtiva === k}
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
          {abaAtiva === 'diarias' && (() => {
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
          })()}

          {/* ── Pagamentos ── */}
          {abaAtiva === 'pagamentos' && (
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
          )}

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
        {!(reserva.status === 'cancelado' && !limpezaBtnInfo && !isOvernight) && !((temOpcoes || soVoucher || pernoite) && !limpezaBtnInfo) && (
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
              <CalendarButton variant="destructive" className={[styles.rvBtn, styles.rvBtnDanger, styles.rvBtnSm].join(' ')} disabled={saving} onClick={async () => { setSaving(true); try { await onReject?.(reserva.id); onClose(); } finally { setSaving(false); } }}>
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
        )}
      </PainelReserva>
      )}

      {renderBalao()}

      <Modal open={showVoucherScope} onClose={() => setShowVoucherScope(false)} size="sm"
        title={<><FileDown size={14} /> {tr('Gerar Voucher')}</>}
        footer={
          <div style={{ display: 'flex', gap: 8 }}>
            <CalendarButton as={Button} variant="secondary" style={{ flex: 1 }} onClick={() => { setShowVoucherScope(false); requestVoucher(); }}>
              {tr('Apenas esta reserva')}
            </CalendarButton>
            <CalendarButton as={Button} variant="secondary" baseVariant="primary" style={{ flex: 1 }} onClick={() => { setShowVoucherScope(false); onVoucherGrupo?.(); }}>
              <Users size={14} /> {tr('Grupo')}{groupInfo?.count ? tr(' ({{count}} apt{{v1}})', { count: groupInfo.count, v1: groupInfo.count !== 1 ? 's' : '' }) : ''}
            </CalendarButton>
          </div>
        }
      >
        <p style={{ fontSize: 13, color: 'var(--text)', margin: 0 }}>
          {tr('Esta reserva faz parte de um grupo. Deseja gerar o voucher apenas desta reserva ou do grupo inteiro?')}
        </p>
      </Modal>

      <Modal open={showVoucherChoice} onClose={() => setShowVoucherChoice(false)} size="sm"
        title={<><FileDown size={14} /> {tr('Gerar Voucher')}</>}
        footer={
          <div style={{ display: 'flex', gap: 8 }}>
            <CalendarButton as={Button} variant="secondary" style={{ flex: 1 }} onClick={() => { setShowVoucherChoice(false); handleDownloadVoucher(false); }}>
              {tr('Sem consumos')}
            </CalendarButton>
            <CalendarButton as={Button} variant="secondary" baseVariant="primary" style={{ flex: 1 }} onClick={() => { setShowVoucherChoice(false); handleDownloadVoucher(true); }}>
              {tr('Com consumos')}
            </CalendarButton>
          </div>
        }
      >
        <p style={{ fontSize: 13, color: 'var(--text)', margin: 0 }}>
          {tr('Esta hospedagem possui consumos registrados. Deseja incluí-los no voucher?')}
        </p>
      </Modal>

      <Modal open={!editing && !!confirmRemovePessoa} onClose={() => setConfirmRemovePessoa(null)} size="sm"
        title={tr('Remover pessoa')}
        footer={
          <div style={{ display: 'flex', gap: 8 }}>
            <CalendarButton as={Button} variant="outline" style={{ flex: 1 }} onClick={() => setConfirmRemovePessoa(null)}>{tr('Cancelar')}</CalendarButton>
            <CalendarButton as={Button} variant="destructive" baseVariant="danger" style={{ flex: 1 }} onClick={() => { handleRemovePessoa(confirmRemovePessoa.id); setConfirmRemovePessoa(null); }}>
              {tr('Remover')}
            </CalendarButton>
          </div>
        }
      >
        <p style={{ fontSize: 13, color: 'var(--text)', margin: 0 }}>
          {tr('Tem certeza que deseja remover')} <b>{confirmRemovePessoa?.nome}</b> {tr('desta reserva?')}
        </p>
      </Modal>

      <PaymentModal
        open={!editing && showPayModal}
        onClose={() => setShowPayModal(false)}
        onConfirm={handleAddPagamento}
        tiposPagamento={tiposPagamento}
        isSubmitting={false}
        titularNome={reserva.titularNome}
        lastPayerName={pagamentos.filter(p => !p.cancelado).at(-1)?.nomePagador ?? null}
        canAplicarDesconto={false}
        valorTotal={reserva.valorTotal}
        valorPago={totalPago}
      />

      {inline ? (viewPagamento && (
        <PainelReserva inline acao pag sobre open onClose={() => setViewPagamento(null)}>
          <DetalhePagamento key={viewPagamento.id} p={viewPagamento} onVoltar={() => setViewPagamento(null)} />
        </PainelReserva>
      )) : (
      <Modal open={!editing && !!viewPagamento} onClose={() => setViewPagamento(null)} size="sm"
        title={tr('Detalhes do Pagamento')}
        footer={<div className={styles.footerRight}><CalendarButton as={Button} variant="outline" onClick={() => setViewPagamento(null)}>{tr('Fechar')}</CalendarButton></div>}
      >
        {viewPagamento && (
          <div className={styles.kvDetailRoot}>

            {/* ── Pagamento ── */}
            <div className={styles.kvSectionDivider}>{tr('Pagamento')}</div>
            <div className={styles.kvList}>
              <div className={styles.kvRow}>
                <span className={styles.kvLabel}>{tr('Forma de Pagamento')}</span>
                <span className={styles.kvVal}>{viewPagamento.formaPagamento || '—'}</span>
              </div>
              <div className={styles.kvRow}>
                <span className={styles.kvLabel}>{tr('Valor')}</span>
                <span className={[styles.kvVal, viewPagamento.cancelado ? styles.pagCardValorCancelado : styles.finPago].join(' ')}>
                  {fmtBRL(viewPagamento.valor)}
                </span>
              </div>
              <div className={styles.kvRow}>
                <span className={styles.kvLabel}>{tr('Pagador')}</span>
                <span className={styles.kvVal}>{viewPagamento.nomePagador || '—'}</span>
              </div>
              <div className={styles.kvRow}>
                <span className={styles.kvLabel}>{tr('Situação')}</span>
                <span className={viewPagamento.cancelado ? styles.pagCardCanceladoBadge : styles.pagStatusAtivo}>
                  {viewPagamento.cancelado ? tr('Cancelado') : tr('Ativo')}
                </span>
              </div>
              {viewPagamento.descricao && (
                <div className={[styles.kvRow, styles.kvRowFull].join(' ')}>
                  <span className={styles.kvLabel}>{tr('Descrição')}</span>
                  <span className={styles.kvVal}>{viewPagamento.descricao}</span>
                </div>
              )}
            </div>

            {/* ── Registro ── */}
            <div className={styles.kvSectionDivider}>{tr('Registro')}</div>
            <div className={styles.kvList}>
              <div className={styles.kvRow}>
                <span className={styles.kvLabel}>{tr('Registrado por')}</span>
                <span className={styles.kvVal}>{viewPagamento.funcionario || '—'}</span>
              </div>
              <div className={styles.kvRow}>
                <span className={styles.kvLabel}>{tr('Data')}</span>
                <span className={styles.kvVal}>{viewPagamento.dataRegistro || '—'}</span>
              </div>
            </div>

            {/* ── Cancelamento ── */}
            {viewPagamento.cancelado && (
              <>
                <div className={styles.kvSectionDividerCancel}>{tr('Cancelamento')}</div>
                <div className={styles.kvListCancel}>
                  <div className={styles.kvRow}>
                    <span className={styles.kvLabel}>{tr('Cancelado por')}</span>
                    <span className={styles.kvVal}>{viewPagamento.funcMotivo || '—'}</span>
                  </div>
                  <div className={styles.kvRow}>
                    <span className={styles.kvLabel}>{tr('Data')}</span>
                    <span className={styles.kvVal}>{viewPagamento.dataMotivo || '—'}</span>
                  </div>
                  {viewPagamento.motivoCancelamento && (
                    <div className={[styles.kvRow, styles.kvRowFull].join(' ')}>
                      <span className={styles.kvLabel}>{tr('Motivo')}</span>
                      <span className={styles.kvVal}>{viewPagamento.motivoCancelamento}</span>
                    </div>
                  )}
                </div>
              </>
            )}

          </div>
        )}
      </Modal>
      )}

      {/* ── Discard confirmation ── */}
      <Modal open={!editing && showDiscard} onClose={() => setShowDiscard(false)} size="sm"
        title={tr('Descartar alterações?')}
        footer={
          <div className={styles.footerRight}>
            <CalendarButton as={Button} variant="outline" baseVariant="secondary" onClick={() => setShowDiscard(false)}>{tr('Continuar editando')}</CalendarButton>
            <CalendarButton as={Button} variant="destructive" baseVariant="danger" onClick={handleDiscard}>{tr('Descartar')}</CalendarButton>
          </div>
        }
      >
        <p style={{ margin: 0, fontSize: 14, color: 'var(--text-2)' }}>
          {tr('Há alterações não salvas em pessoas ou pagamentos. Deseja descartá-las?')}
        </p>
      </Modal>

      {/* ── Gerenciar Preços (ajuste manual) ── */}
      {showAdjPreco && (
        adjCalc ? (() => {
          // Diárias gravadas (com id) são a base: o ajuste por diária grava o valor de cada uma.
          // Sem elas (registro antigo), vale o /calcular-preco e só o total é atualizado.
          const gravadas    = (reserva.diarias ?? []).filter((d) => d.id != null);
          const baseDiarias = gravadas.length > 0
            ? gravadas.map((d) => ({ id: d.id, valor: d.valor ?? 0, sazonalidade: d.sazonalidade ?? null }))
            : (adjCalc.detalhes || []).map((d) => ({ valor: d.valor_final ?? 0, sazonalidade: d.sazonalidade?.descricao ?? null }));
          const baseTotal = baseDiarias.length
            ? baseDiarias.reduce((s, d) => s + d.valor, 0)
            : (adjCalc.valor_total ?? 0);
          return (
            <CabFolhaCtx.Provider value={cabFolha(null)}>
            <PriceAdjustmentModal
              open
              as={inline ? PainelFolhaAcao : undefined}
              glEstilos={inline ? styles : null} glDica={Dica}
              botaoAplicar={(aplicar, res, raw) => (
                <BalaoConfirma className={[styles.bkBtn, styles.bkPrimario].join(' ')} label={tr('Aplicar')} confirmar={tr('Aplicar')}
                  mensagem={raw.mode === 'diaria' ? (
                    <>{tr('Aplicar o valor de')} <b>{fmtBRL(raw.value)}</b> {raw.selecionadas
                      ? (raw.selecionadas.length === 1
                        ? tr('na diária {{n}}', { n: String(raw.selecionadas[0] + 1).padStart(2, '0') })
                        : tr('nas diárias {{n}}', { n: raw.selecionadas.map((i) => String(i + 1).padStart(2, '0')).join(', ') }))
                      : tr('em todas as diárias')}?</>
                  ) : <>{tr('Aplicar o novo total de')} <b>{fmtBRL(res.valorTotal)}</b>?</>}
                  onConfirm={aplicar} />
              )}
              comparador={inline ? (res, { baseTotal: atual, diff }) => {
                const linhas = [
                  [tr('Total'), fmtBRL(atual), fmtBRL(res.valorTotal)],
                  ...(totalPago > 0.005 ? [[tr('Pago'), fmtBRL(totalPago), fmtBRL(totalPago)]] : []),
                  [tr('Pendente'), fmtBRL(Math.max(0, atual - totalPago)), fmtBRL(Math.max(0, res.valorTotal - totalPago))],
                ];
                return (
                  <div className={styles.glDatas}>
                    {linhas.map(([rot, a, n]) => (
                      <div key={rot} className={styles.nrRotulo}>
                        <span>{rot}</span>
                        <b>{a !== n ? <><s style={{ color: 'var(--soft)', fontWeight: 400, marginRight: 6 }}>{a}</s>{n}</> : n}</b>
                      </div>
                    ))}
                    {Math.abs(diff) >= 0.005 && (
                      <div className={styles.nrRotulo}>
                        <span>{diff < 0 ? tr('Desconto') : tr('Adicional')}</span>
                        <b>{diff > 0 ? '+' : ''}{fmtBRL(diff)}</b>
                      </div>
                    )}
                  </div>
                );
              } : null}
              onClose={() => setShowAdjPreco(false)}
              baseTotal={baseTotal}
              baseDiarias={baseDiarias}
              onApply={async (result) => {
                if (gravadas.length === 0) {
                  // onUpdate (handleUpdateReserva) já re-sincroniza e notifica.
                  onUpdate(reserva.id, { valor_total: result.valorTotal }).catch(() => {});
                  return;
                }
                try {
                  await hospedagemApi.gerenciarPreco(reserva.id, {
                    ...result.requestFields,
                    valor_total: result.valorTotal,
                    diarias: result.diarias ?? undefined,
                  });
                  onSync?.(normalizeReserva(await hospedagemApi.buscarPorId(reserva.id)));
                  onNotify?.(tr('Preço atualizado.'));
                } catch (e) {
                  onNotify?.(e?.message ?? tr('Erro ao atualizar preço.'), 'error');
                }
              }}
            />
            </CabFolhaCtx.Provider>
          );
        })() : (
          <PainelReserva inline={inline} acao naView={inline} open onClose={() => setShowAdjPreco(false)} size="sm" title={tr('Editar preços')}>
            <div style={{ padding: 8 }}>
              <Esqueleto linhas={3} avatar={false} />
            </div>
          </PainelReserva>
        )
      )}
      {edicao?.extras}
    </>
  );
}
