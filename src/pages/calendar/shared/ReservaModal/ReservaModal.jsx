import { useEffect, useState } from 'react';
import { computeAdjustedTotal, novoPrecoToState } from '../../../../components/ui/PriceAdjustmentModal';
import { gerarVoucherReserva } from '../gerarVoucherReserva';
import { userStorage, hospedagemApi } from '../../../../services/api';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { formatDate, calcAge } from '../../utils/dateUtils';
import { fmtCpf } from '../../utils/formatters';
import { normalizeReserva, detalhesDasDiarias, meiaPorUltimo, alvoDe } from '../../utils/reservaUtils';
import { totalConsumo } from '../../utils/saldo';
import { useReservaModal } from './useReservaModal';
import { BalaoConfirma } from '../balao';
import { PainelReserva } from '../janelas/janelas';
import { CalendarButton } from '../../../../components/ui/CalendarButton';
import { balaoReserva } from './BalaoReserva';
import { montarEdicao } from './EdicaoReserva';
import { resumoFinanceiro, observacaoView, resumoView } from './ResumoView';
import { rodapeView } from './RodapeView';
import { cabecalhoFolha, folhaReserva, janelaNovoPagamento } from './FolhaView';
import { cartaoReserva } from './CartaoReserva';
import { janelaEscopoVoucher, janelaConsumoVoucher } from './JanelasVoucher';
import { janelaPagamento, janelaDetalhePagamento } from './JanelasPagamento';
import { janelaDescarte } from './JanelaDescarte';
import { janelaPreco } from './JanelaPreco';

export function ReservaModal({ estadia = null, reserva, onClose, onCancel, onActivate, onMoverPernoite, onUpdate, onSync, onNotify, categorias, tiposPagamento, roomDescMap = {}, dragValues = null, onApprove, onReject, onAusente, reservas = [], overnight = null, limpeza = null, allowHospedarAnytime = false, groupInfo = null, onVoucherGrupo = null, inline = false, saindo = false, onVoltar = null, carregarDetalhes = false, onAprovarSolicitacao = null, pernoite = null, dialogo = false, onVerGrupo = null, abrirEm = null }) {
  const {
    isOvernight, limpezaBtnInfo, editing, setEditing, editQuarto, setEditQuarto, editCheckin,
    editCheckout, setEditCheckout, pendingOps, setPendingOps, editTipo, editActiveTab, setEditActiveTab,
    movendo, editIdades, setEditIdades, editObs, setEditObs, ajOn, setAjOn, ajSinal, setAjSinal, ajModo,
    setAjModo, ajValor, setAjValor, editAdj, pagRegistrado, setPagRegistrado, hasChanges, setHasChanges,
    showDiscard, setShowDiscard, saving, setSaving, handleClose, handleDiscard, pessoas, setPessoas,
    sincronizando, pessoaQuery, setPessoaQuery, pessoaResults, setPessoaResults, pessoaSearching,
    pendingPessoa, setPendingPessoa, pagamentos, setPagamentos, showPayModal, setShowPayModal,
    setCancelPagId, cancelMotivo, setCancelMotivo, viewPagamento, setViewPagamento, balao, setBalao,
    fecharBalao, setaRef, cancelMotivRes, setCancelMotivRes,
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
    const pendente = Math.max(0, totalGeral - totalPago);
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

  const naoSalvo = hasChanges || (editing && hasChangedData) || (obsAberta && obsTexto.trim() !== (reserva.observacao ?? '').trim());
  const fecharDialogo = (e) => {
    const anchor = alvoDe(e);
    if (naoSalvo && anchor) setBalao({ tipo: 'descartarFechar', anchor });
    else handleClose(e);
  };
  const c = {};
  const renderBalao = () => balaoReserva(c);

  Object.assign(c, { reserva, onClose, onCancel, onMoverPernoite, onUpdate, onSync, onNotify, categorias,
    tiposPagamento, roomDescMap, onApprove, onReject, onAusente, overnight, groupInfo, onVoucherGrupo,
    inline, saindo, onVoltar, onAprovarSolicitacao, pernoite, isOvernight, limpezaBtnInfo, setEditing,
    editQuarto, setEditQuarto, editCheckin, editCheckout, setEditCheckout, pendingOps, setPendingOps,
    editTipo, editActiveTab, setEditActiveTab, movendo, editIdades, setEditIdades, editObs, setEditObs,
    ajOn, setAjOn, ajSinal, setAjSinal, ajModo, setAjModo, ajValor, setAjValor, editAdj, pagRegistrado,
    setPagRegistrado, hasChanges, setHasChanges, showDiscard, setShowDiscard, saving, setSaving,
    handleClose: dialogo ? fecharDialogo : handleClose, pessoas, setPessoas, sincronizando, pessoaQuery, setPessoaQuery, pessoaResults,
    setPessoaResults, pessoaSearching, pendingPessoa, setPendingPessoa, pagamentos, setPagamentos,
    showPayModal, setShowPayModal, setCancelPagId, cancelMotivo, setCancelMotivo, viewPagamento,
    setViewPagamento, balao, setBalao, fecharBalao, setaRef, cancelMotivRes, setCancelMotivRes,
    pessoaWrapRef, pessoaDropRef, pessoaDropStyle, voucherLoading, acoesOpen, setAcoesOpen, setAbaView,
    showAdjPreco, setShowAdjPreco, adjCalc, setInfoCalc, totalPago, dias, openGerenciarPreco, fmtPhone,
    handlePessoaQuery, handlePessoaResultClick, togglePendingAcomp, confirmAddPessoas, showPessoaDrop,
    handleSetTitular, handleRemovePessoa, handleAddPagamento, fecharPag, pagInline, setPagInline,
    handleConfirmCancelPagamento, discardPendingOps, handleSetTipo, handleSaveChanges, editCalc,
    editCalcLoading, origCalc, editAvailLoading, editAvailableRooms, maxCheckout, mudaCheckin,
    checkinBloqueados, editMeia, setEditMeia, editHoraMeia, setEditHoraMeia, editCatCheckout, meiaBloqueada,
    temMeiaEdit, meiaMudou, idadesDaEdicao, editSaving, handleSaveEdit, canSave, hasChangedDatesOrRoom,
    hasChangedData, abrirEdicaoReserva, goBackFromEdit, handleDownloadVoucher, requestVoucher,
    handleVoucherClick, salvarPagamento, contatoTitular, acoesPessoa, renderBalao });
  const doGrupo = reserva.grupo_id != null && !pernoite && !isOvernight;
  const [grupoConta, setGrupoConta] = useState(null);
  useEffect(() => {
    if (!doGrupo) return undefined;
    let vivo = true;
    hospedagemApi.resumoGrupo(reserva.grupo_id).then((g) => { if (vivo) setGrupoConta(g); }).catch((e) => onNotify?.(e.message, 'error'));
    return () => { vivo = false; };
  }, [reserva]);
  useEffect(() => { if (abrirEm === 'pessoas') abreEdicaoPessoas(); }, [abrirEm]);
  if (editing && !inline) return montarEdicao(c);

  // ── View mode render ───────────────────────────────────────────────────────
  const todayStr = formatDate(new Date());
  // Pode hospedar quando o check-in é hoje ou já passou (inclui reservas com checkout vencido).
  // Nunca quando o check-in é no futuro — salvo allowHospedarAnytime (Recepção: hóspede no balcão).
  const canCheckin = allowHospedarAnytime || reserva.dataInicio <= todayStr;
  const roomDesc = roomDescMap[reserva.quarto] || roomDescMap[String(reserva.quarto)] || '';
  const catNome = cat?.nome || reserva.categoria || '';
  const displayTotal = reserva.valorTotal;
  const displayPendente = Math.max(0, displayTotal + totalConsumo(reserva) - totalPago);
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
  const pagamentoDeGrupo = doGrupo || pagamentos.some((p) => !p.cancelado && p.grupoId != null);
  const totalGeral = cardTotal + totalConsumo(reserva);
  const pagoIntegral = !pagamentoDeGrupo && totalGeral > 0 && totalPago >= totalGeral - 0.005;

  const quitado = doGrupo ? !!grupoConta && grupoConta.pendente <= 0.005 : totalGeral - totalPago <= 0.005;

  // Reserva em aberto: as opções (Hospedar, Voucher, edição…) ficam no período, ao lado das pessoas.
  const temOpcoes = !doGrupo && !isOvernight && !['orcamento', 'solicitada', 'hospedado', 'finalizado', 'cancelado', 'ausente'].includes(reserva.status);
  // Hospedado/finalizado: sobra só o Voucher, que ocupa o mesmo lugar das opções.
  const soVoucher = !doGrupo && !isOvernight && !pernoite && ['hospedado', 'finalizado', 'ausente'].includes(reserva.status);
  // Botões fixos no rodapé da view: pagamento, hospedar e o menu com as demais opções.
  const carregandoView = !editing && (sincronizando || infoCarregando);

  Object.assign(c, { canCheckin, catNome, checkinTime, checkoutTime, effectiveDetalhes, priceAdj, baseTotal,
    isDiariaAdj, cardTotal, totalGeral, guestList, headChip, diariaAdjValor, pagamentoDeGrupo, pagoIntegral, quitado,
    temOpcoes, soVoucher, carregandoView, estadia, doGrupo, onVerGrupo });
  const resumoFinEl = resumoFinanceiro(c);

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
  const edicao      = editing && inline ? montarEdicao(c, true) : null;
  const ABA_EDICAO  = { pessoas: 'hospedes', dados: 'diarias', pagamentos: 'pagamentos' };
  const EDICAO_ABA  = { hospedes: 'pessoas', diarias: 'dados', pagamentos: 'pagamentos' };
  const abaEdicao   = edicao ? ABA_EDICAO[editActiveTab] : null;

  // Abaixo do período, o resto da reserva fica em abas.
  const abasView = [
    ['resumo', tr('Resumo')],
    ['hospedes', `${tr('Pessoas')} ${guestList.length + (reserva.idadesCriancas?.length ?? 0)}`],
    ...(effectiveDetalhes.length > 0 || abaEdicao === 'diarias' ? [['diarias', tr('Valores')]] : []),
    ...(reserva.status !== 'orcamento' && (!pagamentoDeGrupo || abaEdicao === 'pagamentos') ? [['pagamentos', tr('Pagamentos')]] : []),
    ...(reserva.status === 'hospedado' ? [['consumo', tr('Consumo')]] : []),
  ];
  const abaAtiva = abasView.some(([k]) => k === abaView) ? abaView : 'resumo';
  // Em edição, trocar de aba leva a edição junto quando a aba tem edição própria.
  const trocaAba = (k) => {
    setAbaView(k);
    setPagInline(false);
    if (edicao && EDICAO_ABA[k] && EDICAO_ABA[k] !== editActiveTab) { setShowPayModal(false); setPagRegistrado(null); setEditActiveTab(EDICAO_ABA[k]); }
  };

  Object.assign(c, { resumoFinEl, rotuloTitular, pessoaLinha, edicao, abaEdicao, abasView, abaAtiva, trocaAba });
  const obsEl = observacaoView({
    temOpcoes, obsAberta, obsTexto, reserva, setAcoesOpen, setObsTexto, setObsAberta, obsSaving, handleSaveObs,
  });
  const resumoViewEl = () => resumoView(grupoConta ? { ...c, groupInfo: grupoConta } : c);

  const folha = inline && (!editing || !!edicao) && !isOvernight && !pernoite;
  Object.assign(c, { obsEl, resumoViewEl, folha });
  const rodapeEl = rodapeView(c);
  const travado = !!(folha && !edicao && pagInline && !quitado);
  const iniciais = (nome) => String(nome).split(/\s+/).filter(Boolean).map((p) => p[0]).filter((_, k, l) => k === 0 || k === l.length - 1).join('').toUpperCase();
  const editarAba = (aba, tipo, pagar = false) => { setAcoesOpen(false); setAbaView(aba); setEditActiveTab(tipo); setEditing(true); if (pagar) setShowPayModal(true); };
  const rodapeFolha = () => {
    if (temOpcoes || soVoucher || doGrupo) return rodapeEl;
    const botoes = [
      limpezaBtnInfo && <CalendarButton variant="secondary" key="limpeza" type="button" className={styles.bkBtn} onClick={() => limpezaBtnInfo.onFinalizar()}>{tr('Finalizar Limpeza')}</CalendarButton>,
      reserva.status === 'orcamento' && <CalendarButton variant="destructive" key="cancelar" type="button" className={[styles.bkBtn, styles.bkPerigo].join(' ')} onClick={(e) => { setCancelMotivRes(''); setBalao({ tipo: 'cancelar', anchor: e.currentTarget }); }}>{tr('Cancelar')}</CalendarButton>,
      reserva.status === 'solicitada' && <CalendarButton variant="destructive" key="rejeitar" type="button" className={[styles.bkBtn, styles.bkPerigo].join(' ')} disabled={saving} onClick={(e) => setBalao({ tipo: 'rejeitar', anchor: e.currentTarget })}>{tr('Rejeitar')}</CalendarButton>,
      reserva.status === 'solicitada' && <CalendarButton variant="primary" key="aprovar" type="button" className={[styles.bkBtn, styles.bkPrimario].join(' ')} disabled={saving} onClick={async () => { if (onAprovarSolicitacao) { onAprovarSolicitacao([reserva], reserva.grupo_id ?? null); return; } setSaving(true); try { await onApprove?.(reserva.id, reserva.quarto); onClose(); } finally { setSaving(false); } }}>{tr('Aprovar')}</CalendarButton>,
    ].filter(Boolean);
    return botoes.length ? botoes : null;
  };
  const cabFolha = (ativa, titulo) => cabecalhoFolha(c, ativa, titulo);
  const folhaEl = () => folhaReserva(c);

  Object.assign(c, { rodapeEl, cabFolha, travado });
  return (
    <>
      {/* Card único no mesmo desenho do passo "Resumo & Pagamento" da criação. */}
      {!(showAdjPreco && inline) && folha && (
      <PainelReserva folha inline travado={travado} saindo={saindo} lateral={edicao?.lateral ?? (travado ? janelaNovoPagamento(c) : null)} footer={edicao ? edicao.rodape : rodapeEl && carregandoView ? <div className={styles.rvBloqueado} aria-busy="true">{rodapeFolha()}</div> : rodapeFolha()}>
        {folhaEl()}
      </PainelReserva>
      )}
      {cartaoReserva(c)}

      {renderBalao()}

      {janelaEscopoVoucher({
        showVoucherScope, setShowVoucherScope, requestVoucher, onVoucherGrupo, groupInfo,
      })}

      {janelaConsumoVoucher({ showVoucherChoice, setShowVoucherChoice, handleDownloadVoucher })}


      {janelaPagamento({
        editing, showPayModal, setShowPayModal, handleAddPagamento, tiposPagamento, reserva, pagamentos, totalPago,
      })}

      {janelaDetalhePagamento({ inline, viewPagamento, setViewPagamento, editing })}

      {/* ── Discard confirmation ── */}
      {janelaDescarte({ editing, showDiscard, setShowDiscard, handleDiscard })}

      {/* ── Gerenciar Preços (ajuste manual) ── */}
      {janelaPreco(c)}
      {edicao?.extras}
    </>
  );
}
