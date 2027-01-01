import './shared';
import { usePermissions } from '../../hooks/usePermissions';
import { cobreDia, periodoTexto } from './utils/manutencao';
import { FiltroAcomodacao, acomodacoesDe } from './components/grade/FiltroAcomodacao';
import { AcaoEstadia } from './components/apartamento/AcaoEstadia';
import { transicao } from './utils/transicao';
import { StatusQuarto, ResumoStatus, useStatusQuartos, naSituacao } from './components/grade/StatusQuarto';
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, ChevronDown, X, Users, Search, Check, FileText, SlidersHorizontal, DollarSign, CopyPlus, Clock, Building2, Inbox, Layers, CheckCheck, UserX, CalendarRange, Menu, Wrench } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal, ModalGavetaCtx } from '../../components/ui/Modal';
import { DatePicker } from '../../components/ui/DatePicker';
import { Notification } from '../../components/ui/Notification';
import { PaymentModal } from '../../components/ui/PaymentModal';
import { sazonalidadeApi, hospedagemApi } from '../../services/api';
import styles from './BookingCalendar.module.css';
import { tr, locale } from '../../i18n';
import { addDays, diffDays, fmtDateBR, fmtDiaMes, rotuloDia, addDaysStr } from './utils/dateUtils';
import { acaoDoAtalho } from './utils/atalhos';
import { useArrasteCriacao } from './hooks/useArrasteCriacao';
import { ConfirmarArraste } from './components/grade/ConfirmarArraste';
import { PreviaReserva, PREVIA_ID, textoSaldo } from './components/grade/PreviaReserva';
import { saldoReserva, totalComConsumo } from './utils/saldo';
import { AvisoDesfazer } from './components/topo/AvisoDesfazer';
import { fmtBRL, fmtRoom, diariasTxt, rotuloReservaTipo, rotuloHospedagemTipo, grupoColor } from './utils/formatters';
import { normalizeReserva, tiposDaCategoria, realcaGrupo } from './utils/reservaUtils';
import { DAY_CELL_W, ROOM_H, LEFT_W, LEFT_W_NARROW, LEFT_W_MOBILE, BAR_INSET, VISIBLE_DAYS, DIAS_NA_TELA, CATEGORIA_PREMIUM, CORES_CATEGORIA, STATUS_LABEL, STATUS_FILTER_OPTIONS } from './constants/calendarConstants';
import { useCalendarPage } from './hooks/useCalendarPage';
import { useGradeTeclado } from './hooks/useGradeTeclado';
import { useGavetaFoco } from './hooks/useGavetaFoco';
import { CalendarioMes, EsqueletoGrade } from './components/grade/CalendarioMes';
import { Esqueleto, Dica } from './shared/comum';
import { JanelaCtx, JanelaDirCtx, JanelaSheetCtx } from './shared/janelas/janelas';
import { Balao, VeuSelecao, BalaoCelula, BalaoAcoes, BalaoConfirma } from './shared/balao';
import { ReservaModal } from './shared/ReservaModal/ReservaModal';
import { SinoContagem, DayModal } from './components/listas/listas';
import { GruposModal } from './components/grupos/grupos';
import { RoomModal } from './components/apartamento/RoomModal';
import { BuscaFechar, StatusFilterModal } from './components/listas/StatusFilterModal';
import { ResultadoBusca } from './components/listas/ResultadoBusca';
import { IrParaData } from './components/topo/IrParaData';
import { OrcamentosModal } from './components/orcamentos/OrcamentosModal';
import { SolicitacoesModal } from './components/solicitacoes/SolicitacoesModal';
import { CreateModal } from './shared/CreateModal/CreateModal';
import { TemaCalendarioContext } from '../../components/ui/temaCalendario';
import { CalendarButton } from '../../components/ui/CalendarButton';

// ─── Main Component ───────────────────────────────────────────────────────────
export default function CalendarPage() {
  const {
    todayStr, reservas, setReservas, categorias, roomDescMap, roomPaxMap, loading, tiposPagamento, visao,
    setVisao, filtroAberto, setFiltroAberto, catFiltro, setCatFiltro, soLivres, setSoLivres, soMovimento,
    setSoMovimento, verOcupacao, setVerOcupacao, verSazonalidade, setVerSazonalidade, sazonalidadesCal,
    setSazonalidadesCal, listaKey, setListaKey, slotFolha, setSlotFolha, slotLista, setSlotLista,
    viewDate, setViewDate, collapsedCats, setCollapsedCats, selectedReserva, setSelectedReserva,
    reservaDoGrupo, setReservaDoGrupo, showCreateModal, setShowCreateModal, createInit, setCreateInit,
    searchTerm, setSearchTerm, showSearchDropdown, setShowSearchDropdown, remoteSearchResults,
    setRemoteSearchResults, remoteSearchLoading, showSolicitacoes, setShowSolicitacoes, showGrupos,
    setShowGrupos, gruposRefreshKey, setGruposRefreshKey, grupoNomes, showOrcamentos, setShowOrcamentos,
    pagamentoModoAtivo, reservasSelecionadas, setReservasSelecionadas, showPagMultiploModal,
    setShowPagMultiploModal, pagMultiploSaving, showPagQuartoPicker, pagQuartoAlvo, setPagQuartoAlvo,
    winWide, slotDir, setSlotDir, slotEsq, setSlotEsq, orcCount, setOrcCount, fechandoReserva,
    setFechandoReserva, gridScrollRef, gridW, novasIds, setNovasIds, focoNova, setFocoNova, isDesktop,
    winMobile, escolhaGrupo, setEscolhaGrupo, grupoInicial, setGrupoInicial, dayModal, setDayModal,
    diaSel, showMonthPicker, setShowMonthPicker, pickerYear, setPickerYear, roomModal,
    setRoomModal, selRoom, selStart, setSelHover, multiSel, setMultiSel, veuHint, setVeuHint, veuGrade,
    setVeuGrade, selAncora, setSelAncora, multiAncora, setMultiAncora, sairMulti, selecoes, setSelecoes,
    limparSel, alternarMulti, criarGrupoSelecao, fecharGavetaPorFora, dragState, ghostDrag, notif,
    lastHoverRef, searchRef, monthPickerRef, dragJustHappenedRef, dragEditValues, setDragEditValues,
    notify, loadReservas, days, daysStr, firstDayStr, lastDayStr, shiftMonth, goToToday, shiftDay,
    monthLabel, showStatusFilter, setShowStatusFilter, statusModalFilter, setStatusModalFilter,
    statusFilterRef, floatExpanded, setFloatExpanded, allReservas, filteredReservas, searchResults,
    remoteSearchByMonth, navigateToReserva, solicitadasCount, pagMultiploValorTotal,
    pagMultiploValorPago, pagMultiploLastPayer, handleApproveSolicitacao, handleRejectSolicitacao,
    handleCellClick, isCellSelected, handleBarMouseDown, handleResizeMouseDown, handleDragHover,
    confirmarSol, setConfirmarSol, abrirAprovacao, handleCancelReserva, handleMoverPernoite,
    handleMarcarAusente, handleActivateReserva, handleUpdateReserva, handleSyncReserva,
    exitSelectionMode, handlePagamentoMultiplo, erroCarga, desfazer,
    abrirCriacao, abrirGrupo, fecharGrupo, fecharListas, abrirReservaDaLista, fecharReserva,
  } = useCalendarPage();

  const [menuNova, setMenuNova] = useState(null);

  useEffect(() => {
    document.body.dataset.quadro = '';
    return () => { delete document.body.dataset.quadro; };
  }, []);

  const [slotCamada, setSlotCamada] = useState(null);
  const statusQuartos = useStatusQuartos(reservas);
  const { hasTela } = usePermissions();
  const [acaoEstadia, setAcaoEstadia] = useState(null);
  const [pessoasDe, setPessoasDe] = useState(null);
  const concluirAcao = async (tipo) => {
    setGruposRefreshKey((k) => k + 1);
    if (tipo === 'finalizar' || tipo === 'cancelar') fecharReserva();
    if ((tipo === 'consumo' || tipo === 'pagarConsumo') && selectedReserva) {
      await hospedagemApi.buscarPorId(selectedReserva.id)
        .then((h) => handleSyncReserva(normalizeReserva(h), { silencioso: true }))
        .catch((e) => notify(e.message, 'error'));
    }
    await Promise.all([statusQuartos.carregar(), loadReservas()]);
    setAcaoEstadia(null);
  };
  const [rolado, setRolado] = useState(0);
  const [cursorDia, setCursorDia] = useState(null);
  const [cursorQuarto, setCursorQuarto] = useState(null);
  useEffect(() => {
    if (cursorQuarto == null) return;
    gridScrollRef.current?.querySelector('[data-cursor]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [cursorQuarto, cursorDia]);
  const [situacaoFiltro, setSituacaoFiltro] = useState('');
  const [acomodacoes, setAcomodacoes] = useState([]);
  const [slotCentro, setSlotCentro] = useState(null);
  const arrasteNovo = useArrasteCriacao({ reservas: allReservas, hoje: todayStr, ativo: !multiSel && !selStart && !pagamentoModoAtivo && !erroCarga });
  const [arrasteAncora, setArrasteAncora] = useState(null);

  const [previa, setPrevia] = useState(null);
  const previaTimer = useRef(0);
  const esconderPrevia = () => { clearTimeout(previaTimer.current); setPrevia(null); };
  const manterPrevia = () => clearTimeout(previaTimer.current);
  const soltarPrevia = () => { manterPrevia(); previaTimer.current = setTimeout(() => setPrevia(null), 150); };
  const mostrarPrevia = (reserva, alvo, espera) => {
    clearTimeout(previaTimer.current);
    previaTimer.current = setTimeout(() => setPrevia({ reserva, alvo }), espera);
  };
  useEffect(() => {
    if (!previa) return undefined;
    const esc = (e) => { if (e.key === 'Escape') esconderPrevia(); };
    window.addEventListener('scroll', esconderPrevia, true);
    window.addEventListener('keydown', esc);
    return () => { window.removeEventListener('scroll', esconderPrevia, true); window.removeEventListener('keydown', esc); };
  }, [previa]);
  useEffect(() => { esconderPrevia(); }, [selectedReserva, dragState, viewDate, dayModal, roomModal, showCreateModal, showOrcamentos, showSolicitacoes, showGrupos]);
  useEffect(() => () => clearTimeout(previaTimer.current), []);

  const handleRoomMouseMove = (e, room) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const idx  = Math.floor((e.clientX - rect.left) / cellW);
    if (idx < 0 || idx >= VISIBLE_DAYS) return;
    const dateStr = daysStr[idx];
    const key = `${room}-${dateStr}`;
    if (lastHoverRef.current === key) return;
    lastHoverRef.current = key;
    if (dragState) handleDragHover(room, dateStr);
    else if (arrasteNovo.arraste) arrasteNovo.passar(room, dateStr);
    else if (selRoom === room) setSelHover(dateStr);
  };

  useEffect(() => {
    if (!focoNova || loading) return;
    let id = 0, tentativas = 0;
    const centrar = () => {
      const box = gridScrollRef.current;
      const el  = box?.querySelector('[data-nova]');
      if (!box || !el) { if (++tentativas < 40) id = requestAnimationFrame(centrar); return; }
      const b = box.getBoundingClientRect(), r = el.getBoundingClientRect();
      const visW = b.width - leftW;
      const dx = r.width > visW - 40 ? r.left - (b.left + leftW) - 20 : (r.left + r.width / 2) - (b.left + leftW + visW / 2);
      const hdrH = box.firstElementChild.offsetHeight;
      const dy = (r.top + r.height / 2) - (b.top + hdrH + (b.height - hdrH) / 2);
      box.scrollBy({ left: dx, top: dy, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    };
    id = requestAnimationFrame(centrar);
    return () => cancelAnimationFrame(id);
  }, [focoNova, loading]);

  const handleSaveNew = async (bodyOrFlag) => {
    // Nova reserva pode criar ou entrar num grupo — a lista de grupos recarrega.
    setGruposRefreshKey((k) => k + 1);

    // ── Orçamento criado via orcamentoApi.criar ───────────────────────────────
    if (bodyOrFlag?._isOrcamento) {
      notify(tr('Orçamento criado!'));
      setShowCreateModal(false);
      loadReservas();
      return;
    }

    // ── Solicitação criada via reservaApi.solicitar ───────────────────────────
    if (bodyOrFlag?._isSolicitacao) {
      notify(tr('Solicitação criada!'));
      setShowCreateModal(false);
      return;
    }

    // ── Reserva ativa criada via reservaApi.criarAtiva ────────────────────────
    if (bodyOrFlag?._isReserva) {
      const novas = (bodyOrFlag.results ?? [])
        .filter(Boolean)
        .map(normalizeReserva)
        .filter((r) => r.dataInicio);
      if (novas.length > 0) {
        // Entra no lugar, sem recarregar nem mover o calendário; a faixa nova pisca para sinalizar.
        setReservas((rs) => [...rs.filter((r) => !novas.some((n) => n.id === r.id)), ...novas]);
        const cats = new Set(novas.map((n) => categorias.find((c) => c.quartos.includes(n.quarto))?.id).filter((x) => x != null));
        if (cats.size) setCollapsedCats((prev) => { const n = { ...prev }; cats.forEach((id) => { n[id] = false; }); return n; });
        setNovasIds(new Set(novas.map((n) => n.id)));
        setTimeout(() => setNovasIds(new Set()), 6000);
        const ini = novas.map((n) => n.dataInicio).sort()[0];
        if (visao === 'mes') escolherVisao('linha');
        if (ini < firstDayStr || ini > addDays(lastDayStr, -2)) setViewDate(new Date(`${addDays(ini, -2)}T00:00:00`));
        setFocoNova({ id: novas[0].id, t: Date.now() });
      } else {
        await loadReservas();
      }
      if (multiSel) { setMultiSel(false); setSelecoes([]); }
      const msgCriada = novas.length > 1 ? tr('{{length}} reservas criadas!', { length: novas.length }) : tr('Reserva criada!');
      notify(msgCriada);
      setShowCreateModal(false);
      return;
    }
  };

  const fmtDiaLongo = new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'long' });

  // ── Render bars ────────────────────────────────────────────────────────────
  const diaCursor = cursorDia ?? todayStr;
  // No dia da saída a reserva continua no quarto até o check-out: ela tem prioridade sobre quem chega.
  const saindo = (r) => {
    if (r.dataFim !== diaCursor || r.status === 'finalizado') return false;
    if (diaCursor !== todayStr) return diaCursor > todayStr;
    return r.status === 'hospedado' || new Date().toTimeString().slice(0, 5) < (r.saidaPrevista?.split(' ')[1]?.slice(0, 5) || '12:00');
  };
  const reservaEm = (room) => {
    const doQuarto = filteredReservas.filter((r) => r.quarto === room && r.status !== 'cancelado');
    return doQuarto.find(saindo) ?? doQuarto.find((r) => r.dataInicio <= diaCursor && diaCursor < r.dataFim);
  };
  const sobCursor = (r) => cursorQuarto != null && r.quarto === cursorQuarto && reservaEm(cursorQuarto)?.id === r.id;

  const renderBars = (room) => {
    const toRender = filteredReservas.filter((r) => r.quarto === room);
    const bars = [];
    for (const r of toRender) {
      const isBeingDragged = dragState?.id === r.id;
      const useGhost       = isBeingDragged && ghostDrag && ghostDrag.quarto === room;
      const displayR       = useGhost ? { ...r, ...ghostDrag } : r;
      const el = buildBar(displayR, r, { isDragging: isBeingDragged && !useGhost });
      if (el) bars.push(el);
    }
    if (dragState && ghostDrag && ghostDrag.quarto === room) {
      const orig = reservas.find((r) => r.id === dragState.id);
      if (orig && orig.quarto !== room) {
        const el = buildBar({ ...orig, ...ghostDrag }, orig, { isGhost: true });
        if (el) bars.push(el);
      }
    }
    return bars;
  };

  const abrirFaixa = (orig, alvo) => {
    if (pagamentoModoAtivo) {
      const alvoIds = orig.grupo_id != null
        ? allReservas.filter((r) => r.grupo_id === orig.grupo_id && r.status !== 'cancelado').map((r) => r.id)
        : [orig.id];
      setReservasSelecionadas((prev) => {
        const mesmo = prev.size === alvoIds.length && alvoIds.every((id) => prev.has(id));
        return mesmo ? new Set() : new Set(alvoIds);
      });
      return;
    }
    esconderPrevia();
    if (multiSel || selStart || dragState || dragJustHappenedRef.current) return;
    if (orig.grupo_id != null) setEscolhaGrupo({ reserva: orig, anchor: alvo });
    else setSelectedReserva(orig);
  };

  const buildBar = (display, orig, { isGhost = false, isDragging = false }) => {
    const { dataInicio, dataFim } = display;
    const startInView = dataInicio >= firstDayStr;
    const endInView   = dataFim   <= addDays(lastDayStr, 1);

    let left;
    if (!startInView) { left = 0; }
    else { const idx = daysStr.indexOf(dataInicio); if (idx < 0) return null; left = idx * cellW + (cellW / 2); }

    let right;
    if (!endInView) { right = VISIBLE_DAYS * cellW; }
    else {
      const idx = daysStr.indexOf(dataFim);
      if (idx < 0 && dataFim > lastDayStr) right = VISIBLE_DAYS * cellW;
      else if (idx < 0) return null;
      else right = idx * cellW + (cellW / 2);
    }

    const meiaDividida = !isGhost && orig.meiaDiaria && endInView && daysStr.includes(dataFim)
      && reservas.some((o) => o.id !== orig.id && o.quarto === display.quarto && o.dataInicio === dataFim && o.status !== 'cancelado');
    if (meiaDividida) right -= (cellW / 2);

    const width = right - left;
    if (width <= 4) return null;

    const insetL       = startInView ? BAR_INSET : 0;
    const insetR       = endInView   ? BAR_INSET : 0;
    const temMeia      = !isGhost && orig.meiaDiaria && endInView;
    const dias         = diffDays(orig.dataInicio, orig.dataFim);
    const totalPeople  = 1 + (orig.quantidadeAcompanhantes || 0);
    const key          = isGhost ? `ghost-${orig.id}` : `bar-${orig.id}`;
    const isSelSelected = pagamentoModoAtivo && reservasSelecionadas.has(orig.id);
    const isSelDimmed   = pagamentoModoAtivo && !isSelSelected;
    const grupoCor      = !isGhost && orig.grupo_id != null ? grupoColor(orig.grupo_id) : null;
    const tipo = ['hospedado', 'finalizado'].includes(orig.status)
      ? rotuloHospedagemTipo(orig.tipoHospedagem, totalPeople)
      : rotuloReservaTipo(orig.tipoHospedagem, totalPeople);
    const Icone = orig.status === 'hospedado' ? Check : orig.status === 'finalizado' ? CheckCheck : orig.status === 'ausente' ? UserX : null;
    const rotulo = [
      orig.titularNome,
      `${tr('Apartamento')} ${fmtRoom(display.quarto)}`,
      `${fmtDiaLongo.format(new Date(`${dataInicio}T00:00:00`))} – ${fmtDiaLongo.format(new Date(`${dataFim}T00:00:00`))}`,
      diariasTxt(dias),
      STATUS_LABEL[orig.status] ?? orig.status,
      tipo,
      orig.empresaNome,
      grupoCor ? `${tr('Grupo')} ${orig.grupo_id}` : null,
      orig.meiaDiaria ? tr('Meia diária') : null,
      textoSaldo(saldoReserva(orig)),
    ].filter(Boolean).join(', ');
    const hora = orig.saidaPrevista?.split(' ')[1]?.slice(0, 5);

    return (
      <div key={key}
        data-cursor={!isGhost && sobCursor(orig) ? '' : undefined}
        className={[styles.qBar, styles[`bar_${orig.status}`], isGhost ? styles.qFantasma : '', isDragging && !isGhost ? styles.qArrasto : '', isSelDimmed ? styles.qApagada : '', isSelSelected ? styles.qMarcada : '', novasIds.has(orig.id) ? styles.qNovaFaixa : ''].join(' ')}
        role={isGhost ? undefined : 'button'}
        tabIndex={isGhost ? undefined : 0}
        aria-label={isGhost ? undefined : rotulo}
        aria-pressed={pagamentoModoAtivo ? isSelSelected : undefined}
        data-nova={novasIds.has(orig.id) ? '' : undefined}
        data-grupo={grupoCor ? orig.grupo_id : undefined}
        data-antes={startInView ? undefined : ''}
        data-depois={endInView ? undefined : ''}
        onMouseEnter={isGhost ? undefined : (e) => { if (grupoCor) realcaGrupo(orig.grupo_id); if (!dragState) mostrarPrevia(orig, e.currentTarget, 250); }}
        onMouseLeave={isGhost ? undefined : () => { if (grupoCor) realcaGrupo(null); soltarPrevia(); }}
        onFocus={isGhost ? undefined : (e) => { if (grupoCor) realcaGrupo(orig.grupo_id); if (e.currentTarget.matches(':focus-visible')) mostrarPrevia(orig, e.currentTarget, 0); }}
        onBlur={isGhost ? undefined : () => { if (grupoCor) realcaGrupo(null); esconderPrevia(); }}
        aria-describedby={!isGhost && previa?.reserva.id === orig.id ? PREVIA_ID : undefined}
        style={{ left: left + insetL, width: width - insetL - insetR }}
        onMouseDown={isGhost || pagamentoModoAtivo || multiSel || selStart ? undefined : (e) => { esconderPrevia(); handleBarMouseDown(e, orig); }}
        onClick={(e) => { e.stopPropagation(); abrirFaixa(orig, e.currentTarget); }}
        onKeyDown={(e) => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); e.stopPropagation(); abrirFaixa(orig, e.currentTarget); }}
      >
        {grupoCor && <i className={styles.qFaixa} style={{ background: grupoCor }} aria-hidden="true" />}
        {startInView && !isGhost && !pagamentoModoAtivo && (
          <span className={styles.qAlca} aria-hidden="true" onMouseDown={(e) => handleResizeMouseDown(e, orig, 'resize-l')} />
        )}
        <span className={[styles.qTexto, Icone ? styles.qTemIcone : ''].join(' ')}>
          {Icone && <Icone size={14} aria-hidden="true" />}
          <span className={styles.qLinhas}>
            <span className={styles.qNome} translate="no">{grupoCor ? grupoNomes[orig.grupo_id] || `${tr('Grupo')} ${orig.grupo_id}` : orig.titularNome}</span>
            {isGhost
              ? <span className={styles.qExtra}>{fmtDateBR(display.dataInicio)} → {fmtDateBR(display.dataFim)} · {diariasTxt(diffDays(display.dataInicio, display.dataFim))}</span>
              : <span className={styles.qExtra}>{!grupoCor && orig.empresaNome && <Building2 size={12} aria-hidden="true" />}{[grupoCor ? null : orig.empresaNome, tipo].filter(Boolean).join(' · ')}</span>}
          </span>
        </span>
        {endInView && !isGhost && !pagamentoModoAtivo && (
          <span className={[styles.qAlca, styles.qAlcaFim].join(' ')} aria-hidden="true" onMouseDown={(e) => handleResizeMouseDown(e, orig, 'resize-r')} />
        )}
        {temMeia && (
          <span className={styles.qCauda} style={{ width: Math.max(0, cellW / 2 - 6) }} aria-hidden="true" title={tr('Meia diária — saída tardia')}>
            <Clock size={12} aria-hidden="true" />{hora}
          </span>
        )}
      </div>
    );
  };

  const leftW      = winMobile ? LEFT_W_MOBILE : winWide ? LEFT_W : LEFT_W_NARROW;
  const area       = Math.max(0, gridW - leftW);
  const diasNaTela = winMobile ? 3
    : !isDesktop ? (area && area / 5 < 96 ? 4 : DIAS_NA_TELA)
    : window.innerWidth >= 1200 && area / 7 >= 128 ? 7 : DIAS_NA_TELA;
  const cellW      = gridW > leftW ? Math.max(56, Math.floor(area / diasNaTela)) : DAY_CELL_W;
  const gridTotalW = leftW + VISIBLE_DAYS * cellW;

  const buscaItens = (
    <>
      {remoteSearchLoading && <Esqueleto linhas={2} />}
      {remoteSearchByMonth.map((group) => (
        <div key={group.key}>
          <div className={styles.searchDropSeparator}>{group.label}</div>
          {group.items.map((r) => <ResultadoBusca key={r.id} r={r} onClick={() => navigateToReserva(r)} />)}
        </div>
      ))}
    </>
  );
  const buscando = searchTerm.trim().length >= 2;
  const abrirNova = () => {
    abrirCriacao({ room: null, start: null, end: null, available: null, kind: 'reserva' });
  };
  const ativasVis = visao === 'linha' && (soLivres || soMovimento) ? filteredReservas.filter((r) => r.status !== 'cancelado' && r.dataInicio && r.dataFim) : [];
  const iniVis = daysStr[0], fimVis = daysStr[daysStr.length - 1];
  const ocupadosVis = new Set(ativasVis.filter((r) => r.dataInicio <= fimVis && r.dataFim > iniVis).map((r) => String(r.quarto)));
  const movimentoHoje = new Set(ativasVis.filter((r) => r.dataInicio === todayStr || r.dataFim === todayStr).map((r) => String(r.quarto)));
  const categoriasVisiveis = categorias
    .filter((c) => !catFiltro || String(c.id) === catFiltro)
    .map((c) => (situacaoFiltro ? { ...c, quartos: c.quartos.filter((q) => naSituacao(statusQuartos.mapa[String(q)], situacaoFiltro)) } : c))
    .map((c) => (acomodacoes.length ? { ...c, quartos: c.quartos.filter((q) => acomodacoesDe(roomDescMap[q]).some((t) => acomodacoes.includes(t))) } : c))
    .map((c) => (visao === 'linha' && (soLivres || soMovimento)
      ? { ...c, quartos: c.quartos.filter((q) => (!soLivres || !ocupadosVis.has(String(q))) && (!soMovimento || movimentoHoje.has(String(q)))) }
      : c))
    .filter((c) => c.quartos.length);
  const quartosMes = new Set(categorias.filter((c) => !catFiltro || String(c.id) === catFiltro).flatMap((c) => c.quartos.map(String)));
  useEffect(() => {
    if (visao !== 'mes' || !verSazonalidade || sazonalidadesCal) return;
    sazonalidadeApi.listar({ size: 900 })
      .then((res) => setSazonalidadesCal(Array.isArray(res) ? res : (res?.content ?? [])))
      .catch(() => setSazonalidadesCal([]));
  }, [visao, verSazonalidade, sazonalidadesCal]);
  const andar = (delta) => shiftMonth(delta);
  const escolherVisao = (v) => { if (v === 'mes' && multiSel) sairMulti(); setVisao(v); try { localStorage.setItem('calendario:visao', v); } catch { /* sem storage */ } };

  const quartosVisiveis = categoriasVisiveis.flatMap((c) => (collapsedCats[c.id] ? [] : c.quartos));
  const teclado = useGradeTeclado({
    gridRef: gridScrollRef, quartos: quartosVisiveis, daysStr, diasNaTela, shiftDay,
    onAtivar: (room, d) => { if (!erroCarga) handleCellClick(room, d); },
    onFoco: (room, d) => { setCursorDia(d); setCursorQuarto(room); if (selRoom === room) setSelHover(d); },
  });
  const fecharBusca = () => { setSearchTerm(''); setShowSearchDropdown(false); setRemoteSearchResults([]); };
  useGavetaFoco({
    slots: [slotCamada, slotCentro, slotDir, slotLista],
    onEscapeLivre: () => {
      const foco = document.activeElement;
      if (filtroAberto) {
        if (foco?.closest(`.${styles.qFiltroPainel}`)) document.querySelector(`.${styles.qFiltro} > button, .${styles.qBaixo} [aria-expanded]`)?.focus();
        setFiltroAberto(false);
      }
      else if (showMonthPicker) {
        if (foco?.closest(`.${styles.monthPickerCard}`)) monthPickerRef.current?.querySelector(`.${styles.qPeriodo}`)?.focus();
        setShowMonthPicker(false);
      }
      else if (selStart) limparSel();
      else if (multiSel) sairMulti();
      else if (searchTerm) {
        if (foco?.closest(`.${styles.qResultados}`)) searchRef.current?.querySelector('input')?.focus();
        fecharBusca();
      }
    },
  });
  useEffect(() => {
    const atalho = (e) => {
      if (e.key === 'Enter' && cursorQuarto != null && e.target === document.body && semGavetas && !erroCarga && !document.querySelector('[role="dialog"]')) {
        e.preventDefault();
        const reserva = reservaEm(cursorQuarto);
        if (reserva) abrirFaixa(reserva, gridScrollRef.current?.querySelector('[data-cursor]'));
        else handleCellClick(cursorQuarto, diaCursor);
        return;
      }
      const acao = acaoDoAtalho(e);
      const seta = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown'].includes(e.key);
      if ((!acao && !seta) || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey && seta || e.repeat && !seta || e.defaultPrevented) return;
      if (e.target.closest?.('input, textarea, select, [contenteditable="true"]') || !semGavetas || document.querySelector('[role="dialog"]')) return;
      if (seta) {
        const lado = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1;
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          if (!quartosVisiveis.length) return;
          const i = quartosVisiveis.indexOf(cursorQuarto);
          const prox = i < 0 ? 0 : Math.min(quartosVisiveis.length - 1, Math.max(0, i + (e.key === 'ArrowUp' ? -1 : 1)));
          setCursorQuarto(quartosVisiveis[prox]);
          document.activeElement?.blur?.();
        } else if (visao === 'mes') andar(lado);
        else if (e.key.startsWith('Page')) shiftDay(lado * diasNaTela);
        else moverDia(lado);
        e.preventDefault();
        return;
      }
      e.preventDefault();
      if (acao === 'hoje') { setCursorDia(null); setCursorQuarto(null); goToToday(); }
      else if (acao === 'buscar') searchRef.current?.querySelector('input')?.focus();
      else if (!novaDesabilitada) abrirTipo('reserva');
    };
    window.addEventListener('keydown', atalho);
    return () => window.removeEventListener('keydown', atalho);
  });

  const nQuartos = categorias.filter((c) => !catFiltro || String(c.id) === catFiltro).flatMap((c) => c.quartos.map(String));
  const livresEm = (d) => {
    if (loading || erroCarga) return null;
    const ocup = new Set(filteredReservas.filter((r) => r.status !== 'cancelado' && r.dataInicio <= d && d < r.dataFim).map((r) => String(r.quarto)));
    return nQuartos.filter((q) => !ocup.has(q)).length;
  };
  const chips = [
    catFiltro && [categorias.find((c) => String(c.id) === catFiltro)?.nome ?? tr('Categoria'), () => setCatFiltro('')],
    visao === 'linha' && soLivres && [tr('Só quartos livres'), () => setSoLivres(false)],
    visao === 'linha' && soMovimento && [tr('Entradas e saídas de hoje'), () => setSoMovimento(false)],
  ].filter(Boolean);
  const filtrarSituacao = (status) => {
    const novo = status === situacaoFiltro ? '' : status;
    transicao(() => {
      setSituacaoFiltro(novo);
      if (!novo) return;
      setCollapsedCats({});
      if (visao !== 'linha') escolherVisao('linha');
    });
  };
  const limparFiltros = () => { setSituacaoFiltro(''); setCatFiltro(''); setSoLivres(false); setSoMovimento(false); };
  const novaDesabilitada = categorias.length === 0;
  const abrirTipo = (kind) => { menuNova?.focus(); setMenuNova(null); abrirCriacao({ room: null, start: null, end: null, available: null, kind }); };
  const semGavetas = !selectedReserva && !showCreateModal && !showOrcamentos && !showSolicitacoes && !showGrupos && !dayModal && !showMonthPicker && !roomModal && !pagamentoModoAtivo;
  const abrirGrupos = () => { setFiltroAberto(false); setGrupoInicial(null); setShowGrupos(true); };
  const abrirStatus = (key, label) => { setFiltroAberto(false); setStatusModalFilter({ key, label }); };
  const temResultados = searchResults.length > 0 || remoteSearchResults.length > 0 || remoteSearchLoading;

  const buscaEl = (
    <div className={styles.qBusca} ref={searchRef}>
      <Search size={16} aria-hidden="true" />
      <input type="search" name="busca-hospede" autoComplete="off" spellCheck={false} value={searchTerm} aria-label={tr('Buscar hóspede...')} placeholder={tr('Buscar hóspede...')}
        onChange={(e) => {
          setSearchTerm(e.target.value); setShowSearchDropdown(true);
          if (!e.target.value) setRemoteSearchResults([]);
          else if (e.target.value.trim().length >= 2) { setDayModal(null); setRoomModal(null); }
        }}
        onFocus={() => searchTerm.length >= 2 && setShowSearchDropdown(true)} />
      {searchTerm && (
        <button type="button" className={[styles.qBtn, styles.qBtnTexto, styles.qLimpar].join(' ')} aria-label={tr('Limpar busca')} onClick={fecharBusca}><X size={16} aria-hidden="true" /></button>
      )}
      {showSearchDropdown && buscando && (
        <div className={styles.qResultados}>
          {temResultados ? buscaItens : <p className={styles.qVazio} role="status">{tr('Nenhum hóspede encontrado.')}</p>}
        </div>
      )}
    </div>
  );

  const visaoEl = (
    <div className={styles.qSeg} role="group" aria-label={tr('Visão')}>
      <button type="button" className={styles.qBtn} aria-pressed={visao === 'linha'} onClick={() => transicao(() => escolherVisao('linha'))}>{tr('Linha')}</button>
      <button type="button" className={styles.qBtn} aria-pressed={visao === 'mes'} onClick={() => transicao(() => escolherVisao('mes'))}>{tr('Mês')}</button>
    </div>
  );

  const inicioVis = days[Math.min(rolado, days.length - 1)];
  const ultimoDiaVisto = days[Math.min(rolado + diasNaTela, days.length) - 1];
  const diaMes = (d) => d.toLocaleDateString(locale(), { day: 'numeric', month: 'short' }).replace(/\./g, '').replace(/ de /g, ' ');
  const anos = inicioVis.getFullYear() === ultimoDiaVisto.getFullYear();
  const periodoVisto = visao === 'mes' ? monthLabel : `${diaMes(inicioVis)}${anos ? '' : ` ${inicioVis.getFullYear()}`} – ${diaMes(ultimoDiaVisto)} ${ultimoDiaVisto.getFullYear()}`;

  const moverDia = (delta) => {
    const visiveis = daysStr.slice(rolado, rolado + diasNaTela);
    const atual = cursorDia ?? todayStr;
    const novo = addDaysStr(visiveis.includes(atual) ? atual : visiveis[0], delta);
    setCursorDia(novo);
    if (!visiveis.includes(novo)) shiftDay(delta);
  };

  const fecharFiltros = () => {
    setFiltroAberto(false);
    document.querySelector(`.${styles.qFiltro} > button, .${styles.qBaixo} [aria-expanded]`)?.focus();
  };
  const prenderFoco = (e) => {
    if (e.key !== 'Tab') return;
    const itens = [...e.currentTarget.querySelectorAll('button:not(:disabled), input, select')];
    const borda = e.shiftKey ? itens[0] : itens[itens.length - 1];
    if (e.target !== borda) return;
    e.preventDefault();
    itens[e.shiftKey ? itens.length - 1 : 0].focus();
  };

  const barraEl = (
        <div className={styles.qTopo}>
          <div className={styles.qGrupoEsq}>
          <div className={styles.qNav} ref={monthPickerRef}>
            <button type="button" className={[styles.qBtn, styles.qBtnTexto, styles.qBtnIco].join(' ')} onClick={() => transicao(() => andar(-1))} aria-label={tr('Anterior')}><ChevronLeft size={18} aria-hidden="true" /></button>
            <h1 className={styles.qTitulo}><button type="button" className={styles.qPeriodo} aria-expanded={showMonthPicker} onClick={() => { setPickerYear(viewDate.getFullYear()); setShowMonthPicker((v) => !v); }}>
              <span key={periodoVisto} className={styles.qPeriodoTxt} aria-live="polite">{periodoVisto}</span> <ChevronDown size={16} aria-hidden="true" />
            </button></h1>
            <button type="button" className={[styles.qBtn, styles.qBtnTexto, styles.qBtnIco].join(' ')} onClick={() => transicao(() => andar(1))} aria-label={tr('Próximo')}><ChevronRight size={18} aria-hidden="true" /></button>
            {showMonthPicker && (
              <div className={styles.monthPickerCard}>
                <div className={styles.monthPickerYearRow}>
                  <CalendarButton variant="ghost" aria-label={tr('Anterior')} className={styles.monthPickerArrow} onClick={() => setPickerYear((y) => y - 1)}><ChevronLeft size={13} aria-hidden="true" /></CalendarButton>
                  <span className={styles.monthPickerYear}>{pickerYear}</span>
                  <CalendarButton variant="ghost" aria-label={tr('Próximo')} className={styles.monthPickerArrow} onClick={() => setPickerYear((y) => y + 1)}><ChevronRight size={13} aria-hidden="true" /></CalendarButton>
                </div>
                <div className={styles.monthPickerGrid}>
                  {[tr('Jan'),tr('Fev'),tr('Mar'),tr('Abr'),tr('Mai'),tr('Jun'),tr('Jul'),tr('Ago'),tr('Set'),tr('Out'),tr('Nov'),tr('Dez')].map((m, i) => {
                    const isActive = pickerYear === viewDate.getFullYear() && i === viewDate.getMonth();
                    return (
                      <button type="button" aria-pressed={isActive} key={i}
                        className={[styles.monthPickerCell, isActive ? styles.monthPickerCellActive : ''].join(' ')}
                        onClick={() => { setViewDate(new Date(pickerYear, i, 1)); setShowMonthPicker(false); }}>
                        {m}
                      </button>
                    );
                  })}
                </div>
                <div className={styles.glDatas}>
                  <IrParaData onEscolher={(dateStr) => { setDayModal({ dateStr }); setShowMonthPicker(false); }} />
                </div>
              </div>
            )}
          </div>
          <button type="button" className={[styles.qBtn, styles.qBtnPrim, styles.qBtnHoje].join(' ')} onClick={() => transicao(() => { setCursorDia(null); setCursorQuarto(null); goToToday(); })} aria-keyshortcuts="t">{tr('Hoje')}</button>
          {isDesktop && visaoEl}
          </div>
          {isDesktop && (
            <>
              <div className={styles.qNova}>
                <button type="button" data-nova-btn="" aria-keyshortcuts="n" className={[styles.qBtn, styles.qBtnPrim].join(' ')} disabled={novaDesabilitada} onClick={abrirNova}><Plus size={16} aria-hidden="true" /> {tr('Nova reserva')}</button>
                <button type="button" className={[styles.qBtn, styles.qBtnPrim].join(' ')} disabled={novaDesabilitada} aria-label={tr('Outros tipos')} aria-haspopup="dialog" aria-expanded={!!menuNova}
                  onClick={(e) => { const el = e.currentTarget; setMenuNova((a) => (a ? null : el)); }}><ChevronDown size={16} aria-hidden="true" /></button>
              </div>
              {menuNova && (
                <Balao anchor={menuNova} rotulo={tr('Outros tipos')} onClose={() => setMenuNova(null)}>
                  <div className={styles.qMenu}>
                    <button type="button" onClick={() => abrirTipo('reserva')}>{tr('Nova reserva')}</button>
                    <button type="button" onClick={() => abrirTipo('orcamento')}>{tr('Novo orçamento')}</button>
                    <button type="button" onClick={() => abrirTipo('solicitacao')}>{tr('Nova solicitação')}</button>
                  </div>
                </Balao>
              )}
            </>
          )}
          <div className={styles.qGrupoDir}>
          {buscaEl}
          <div className={styles.qFiltro}>
            {isDesktop && (
              <button type="button" className={styles.qBtn} aria-expanded={filtroAberto} aria-label={chips.length ? tr('Filtros ({{n}} ativos)', { n: chips.length }) : undefined} onClick={() => setFiltroAberto((v) => !v)}>
                <SlidersHorizontal size={16} aria-hidden="true" /> {tr('Filtros')}
                {chips.length > 0 && <i />}
              </button>
            )}
            {filtroAberto && (
              <>
              <div className={styles.qFiltroVeu} onClick={fecharFiltros} aria-hidden="true" />
              <div className={styles.qFiltroPainel} role="dialog" aria-modal="true" aria-label={tr('Filtros e visão')} onKeyDown={prenderFoco}>
                <header className={styles.qFiltroCab}>
                  <h2>{tr('Filtros')}</h2>
                  <button type="button" autoFocus onClick={fecharFiltros} aria-label={tr('Fechar')}><X size={18} aria-hidden="true" /></button>
                </header>
                <div className={styles.qFiltroCorpo}>
                <>
                    {!isDesktop && visaoEl}
                    <div className={styles.qFiltroLista}>
                      {!isDesktop && visao === 'linha' && (
                        <button type="button" className={[styles.qBtn, multiSel ? styles.qBtnLigado : ''].join(' ')} aria-pressed={multiSel} onClick={() => { setFiltroAberto(false); alternarMulti(); }}><CopyPlus size={16} aria-hidden="true" /> {tr('Seleção múltipla')}</button>
                      )}
                      {!isDesktop && <button type="button" className={styles.qBtn} title={tr('Grupos')} onClick={abrirGrupos}><Layers size={16} aria-hidden="true" /> {tr('Grupos')}</button>}
                    </div>
                    <span className={styles.qFiltroTit}>{tr('Por status')}</span>
                    <div className={styles.qFiltroLista}>
                      {STATUS_FILTER_OPTIONS.map(([key, label]) => (
                        <button type="button" key={key} className={styles.qBtn} onClick={() => abrirStatus(key, label)}>{label}</button>
                      ))}
                    </div>
                </>
                <div className={styles.glDatas}>
                  <label className={styles.nrRotulo}>
                    <span>{tr('Categoria')}</span>
                    <select name="categoria" value={catFiltro} onChange={(e) => setCatFiltro(e.target.value)}>
                      <option value="">{tr('Todas')}</option>
                      {categorias.map((c) => <option key={c.id} value={String(c.id)}>{c.nome}</option>)}
                    </select>
                  </label>
                  {visao === 'linha' ? (
                    <>
                      <label className={styles.nrRotulo}>
                        <span>{tr('Só quartos livres')}<Dica texto={tr('Mostra apenas os quartos sem reserva nos dias visíveis da linha do tempo.')} /></span>
                        <input type="checkbox" name="soLivres" checked={soLivres} onChange={(e) => setSoLivres(e.target.checked)} />
                      </label>
                      <label className={styles.nrRotulo}>
                        <span>{tr('Entradas e saídas de hoje')}<Dica texto={tr('Mostra apenas os quartos com check-in ou check-out hoje.')} /></span>
                        <input type="checkbox" name="soMovimento" checked={soMovimento} onChange={(e) => setSoMovimento(e.target.checked)} />
                      </label>
                    </>
                  ) : (
                    <>
                      <label className={styles.nrRotulo}>
                        <span>{tr('Ocupação')}<Dica texto={tr('Mostra a taxa de ocupação e os quartos livres de cada dia, com cor por faixa: verde abaixo de 50%, amarelo até 80% e vermelho acima.')} /></span>
                        <input type="checkbox" name="verOcupacao" checked={verOcupacao} onChange={(e) => setVerOcupacao(e.target.checked)} />
                      </label>
                      <label className={styles.nrRotulo}>
                        <span>{tr('Sazonalidades')}<Dica texto={tr('Marca os dias com sazonalidade ativa nos preços, como feriados e alta temporada.')} /></span>
                        <input type="checkbox" name="verSazonalidade" checked={verSazonalidade} onChange={(e) => setVerSazonalidade(e.target.checked)} />
                      </label>
                    </>
                  )}
                  <div className={styles.nrRotulo}>
                    <span>{tr('Ver no calendário')}<Dica texto={tr('Abre a linha do tempo a partir do dia escolhido.')} /></span>
                    <div className={styles.dateCompact}>
                      <DatePicker sobrio mode="single" value={visao === 'linha' ? viewDate : null} placeholder={tr('Escolher data')}
                        onChange={(d) => { if (!d) return; setViewDate(d); if (visao !== 'linha') escolherVisao('linha'); }} />
                    </div>
                  </div>
                  <IrParaData onEscolher={(dateStr) => { setDayModal({ dateStr }); setFiltroAberto(false); }} />
                </div>
                </div>
                <footer className={styles.qFiltroRodape}>
                  <button type="button" className={styles.qBtn} onClick={limparFiltros}>{tr('Limpar filtros')}</button>
                  <button type="button" className={[styles.qBtn, styles.qBtnPrim].join(' ')} onClick={fecharFiltros}>{tr('Concluir')}</button>
                </footer>
              </div>
              </>
            )}
          </div>
          {isDesktop && (
            <>
              <nav className={styles.qSeg} aria-label={tr('Listas')}>
                <button type="button" className={styles.qBtn} title={tr('Orçamentos')} onClick={() => { setFiltroAberto(false); setShowOrcamentos(true); }}><FileText size={16} aria-hidden="true" /> {tr('Orçamentos')}</button>
                <button type="button" className={styles.qBtn} onClick={abrirGrupos}><Layers size={16} aria-hidden="true" /> {tr('Grupos')}</button>
                <button type="button" className={styles.qBtn} title={tr('Solicitações')} onClick={() => { setFiltroAberto(false); setShowSolicitacoes(true); }}><Inbox size={16} aria-hidden="true" /> {tr('Solicitações')}{solicitadasCount > 0 && <SinoContagem n={solicitadasCount} />}</button>
              </nav>
              {visao === 'linha' && (
                <button type="button" className={[styles.qBtn, multiSel ? styles.qBtnLigado : ''].join(' ')} aria-pressed={multiSel} onClick={alternarMulti}
                  title={tr('Selecione entrada e saída em vários apartamentos para criar uma reserva em grupo')}>
                  <CopyPlus size={16} aria-hidden="true" /> {tr('Seleção múltipla')}
                </button>
              )}
            </>
          )}
          </div>
        </div>
  );

  return (
    <TemaCalendarioContext.Provider value={true}>
    <JanelaSheetCtx.Provider value={slotFolha}>
    <JanelaDirCtx.Provider value={slotDir}>
    <JanelaCtx.Provider value={slotDir}>
    <ModalGavetaCtx.Provider value={slotCamada}>
    <div className={[styles.page, styles.quadro].join(' ')}>
      <div ref={setSlotFolha} />
      <Notification notification={notif} />
      <div className={styles.split}>
      <div className={styles.direita}>
      <div className={styles.card}>

        {barraEl}

        {chips.length > 0 && (
          <div className={styles.qChips}>
            {chips.map(([rot, limpar]) => (
              <button type="button" key={rot} className={styles.qBtn} aria-label={tr('Remover filtro {{f}}', { f: rot })} onClick={limpar}>{rot} <X size={14} aria-hidden="true" /></button>
            ))}
            <button type="button" className={[styles.qBtn, styles.qBtnTexto].join(' ')} onClick={limparFiltros}>{tr('Limpar filtros')}</button>
          </div>
        )}
        <div className={styles.qLegenda}>
          <ul aria-label={tr('Legenda de status')}>
            {['confirmada', 'hospedado', 'solicitada', 'finalizado', ...['orcamento', 'ausente', 'cancelado'].filter((st) => filteredReservas.some((r) => r.status === st))].map((st) => (
              <li key={st}><i className={[styles.qSwatch, styles[`bar_${st}`]].join(' ')} aria-hidden="true" />{STATUS_LABEL[st]}</li>
            ))}
          </ul>
          <div className={styles.qFiltrosQuarto}>
            <ResumoStatus ativo={situacaoFiltro} onFiltrar={filtrarSituacao} mapa={statusQuartos.mapa} erro={statusQuartos.erro} onRecarregar={statusQuartos.carregar} />
            <FiltroAcomodacao descricoes={roomDescMap} selecionadas={acomodacoes} onChange={setAcomodacoes} />
          </div>
        </div>
        {erroCarga && (
          <div className={styles.qAlerta} role="alert">
            <span>{tr('Não foi possível carregar as reservas.')}</span>
            <button type="button" className={styles.qBtn} onClick={() => loadReservas({ esqueleto: true })}>{tr('Tentar novamente')}</button>
          </div>
        )}

        <span className={styles.qLeitor} role="status">{selStart ? `${tr('Apartamento')} ${fmtRoom(selRoom)}, ${tr('a partir de')} ${fmtDateBR(selStart)}. ${tr('Clique na data de saída, ou de novo nesta data para 1 diária.')}` : ''}</span>

        {/* Selection hint */}
        {selStart && !showCreateModal && !selectedReserva && (
          <BalaoCelula anchor={selAncora}>
            <p className={styles.balaoMsg}>
              {tr('Apartamento')} <b>{fmtRoom(selRoom)}</b> · {tr('a partir de')} <b>{fmtDateBR(selStart)}</b>
              <br />{tr('Clique em outra data para definir a saída.')}
            </p>
          </BalaoCelula>
        )}
        {arrasteNovo.arraste?.solto && (
          <ConfirmarArraste anchor={arrasteAncora} quarto={arrasteNovo.arraste.quarto} periodo={arrasteNovo.arraste.periodo} onCancelar={arrasteNovo.cancelar}
            onConfirmar={() => {
              const { quarto, periodo } = arrasteNovo.arraste;
              arrasteNovo.cancelar();
              abrirCriacao({ room: quarto, start: periodo.start, end: periodo.end, available: null });
            }} />
        )}
        {(multiSel || selStart) && !showCreateModal && !selectedReserva && <VeuSelecao alvos={[multiSel ? veuHint : null, veuGrade]} rolagem={gridScrollRef} />}
        {multiSel && selecoes.length > 0 && !selStart && !showCreateModal && !selectedReserva && (
          <BalaoCelula anchor={multiAncora} interativo rotulo={tr('Seleção múltipla')}>
            <p className={styles.balaoMsg}>
              <b>{tr('Seleção múltipla')}</b> · {selecoes.length === 1 ? tr('1 apartamento selecionado') : tr('{{n}} apartamentos selecionados', { n: selecoes.length })}
              {selecoes.length < 2 && <><br />{tr('Selecione pelo menos mais um.')}</>}
            </p>
            {(() => {
              const porPeriodo = [];
              selecoes.forEach((x) => {
                const p = porPeriodo.find((y) => y.start === x.start && y.end === x.end);
                if (p) p.n += 1; else porPeriodo.push({ start: x.start, end: x.end, n: 1 });
              });
              porPeriodo.sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
              return (
                <ul className={styles.balaoPeriodos}>
                  {porPeriodo.map((p) => (
                    <li key={p.start + p.end}>
                      <span>{fmtDiaMes(p.start)} → {fmtDiaMes(p.end)} · {diariasTxt(diffDays(p.start, p.end))}</span>
                      {porPeriodo.length > 1 && <b>{p.n === 1 ? tr('1 apto') : tr('{{n}} aptos', { n: p.n })}</b>}
                    </li>
                  ))}
                </ul>
              );
            })()}
            <BalaoAcoes onCancelar={sairMulti} confirmar={tr('Criar grupo')} disabled={selecoes.length < 2} onConfirmar={criarGrupoSelecao} />
          </BalaoCelula>
        )}

        {visao === 'mes' ? (
          <CalendarioMes base={days[1]} reservas={filteredReservas} todayStr={todayStr} diaSel={dayModal?.dateStr} onDia={(ds) => setDayModal({ dateStr: ds })}
            quartosVis={quartosMes} verOcupacao={verOcupacao} sazonalidades={verSazonalidade ? sazonalidadesCal : null} />
        ) : (
        <div ref={setVeuGrade} className={[styles.qGradeWrap, multiSel ? styles.qTravada : '', erroCarga ? styles.qSemClique : ''].join(' ')} style={{ '--left-w': `${leftW}px` }}>
          {!loading && categorias.length > 0 && (
            <>
              <button type="button" className={[styles.qBtn, styles.qSeta, styles.qSetaEsq].join(' ')} onClick={() => moverDia(-1)} title={tr('Dia anterior')} aria-label={tr('Dia anterior')}><ChevronLeft size={16} aria-hidden="true" /></button>
              <button type="button" className={[styles.qBtn, styles.qSeta, styles.qSetaDir].join(' ')} onClick={() => moverDia(1)} title={tr('Próximo dia')} aria-label={tr('Próximo dia')}><ChevronRight size={16} aria-hidden="true" /></button>
            </>
          )}
        <div className={styles.qGrade} data-troca={Number(daysStr[1].slice(5, 7)) % 2} ref={gridScrollRef} onMouseDown={() => setCursorQuarto(null)} onScroll={(e) => setRolado(Math.max(0, Math.round(e.currentTarget.scrollLeft / cellW)))} role={!loading && categorias.length ? 'grid' : undefined} aria-label={!loading && categorias.length ? tr('Quadro de apartamentos') : undefined} onKeyDown={teclado.onKeyDown}>
          {loading ? (
            <EsqueletoGrade leftW={leftW} dias={diasNaTela} />
          ) : categorias.length === 0 ? (
            <p className={styles.qVazio} role="status">{tr('Nenhum apartamento cadastrado.')}</p>
          ) : (
            <>
              <div className={styles.qCabLinha} style={{ width: gridTotalW }} role="row">
                <div className={styles.qCanto} style={{ width: leftW }} role="columnheader">{tr('Apartamento')}</div>
                {days.map((day, idx) => {
                  const dStr      = daysStr[idx];
                  const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                  const isToday   = dStr === todayStr;
                  const rotulo    = rotuloDia(day, locale());
                  const [numDia, mesDia] = rotulo.dia.split(' ');
                  const livres    = livresEm(dStr);
                  const marcado   = dayModal ? dayModal.dateStr === dStr : dStr === (selStart || cursorDia);
                  return (
                    <div key={idx} role="columnheader" className={styles.qContents}>
                    <button type="button" disabled={multiSel}
                      className={[styles.qDia, isWeekend ? styles.qFds : '', isToday ? styles.qHoje : '', marcado ? styles.qMarcado : ''].join(' ')}
                      style={{ width: cellW }}
                      data-lotado={livres === 0 ? '' : undefined}
                      aria-current={isToday ? 'date' : undefined}
                      aria-label={tr('{{data}}, {{n}} quartos livres. Ver reservas', { data: day.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' }), n: livres ?? '—' })}
                      onClick={() => setDayModal({ dateStr: dStr })}
                    >
                      <span>{isToday ? tr('Hoje') : rotulo.semana}</span>
                      <span className={styles.qDiaData}><b>{numDia}</b> <i>{mesDia}</i></span>
                      <small>{livres ?? '—'} {tr('livres')}</small>
                    </button>
                    </div>
                  );
                })}
              </div>

              {multiSel && (
                <div role="row" className={styles.qDicaSel} style={{ width: gridTotalW }}>
                  <div role="gridcell" className={styles.qDicaSelBox} style={{ left: leftW, width: area }}>
                    <div className={[styles.selHint, styles.selHintMulti].join(' ')}>
              <span className={styles.qSelTexto}>
                <CopyPlus size={15} className={styles.selHintIco} aria-hidden="true" />
                <span><strong>{tr('Seleção múltipla')}</strong> <span className={styles.selHintSub}>{tr('Clique na entrada e na saída de cada apartamento')}</span></span>
              </span>
              <button type="button" className={[styles.qBtn, styles.qBtnCancelar].join(' ')} title={tr('Sair da seleção múltipla')} onClick={sairMulti}>{tr('Cancelar')}</button>
              <span className={styles.qSelContagem} role="status">{selecoes.length === 0 ? '' : selecoes.length === 1 ? tr('1 apartamento selecionado') : tr('{{n}} apartamentos selecionados', { n: selecoes.length })}</span>
            </div>
                  </div>
                </div>
              )}

              {categoriasVisiveis.length === 0 && (
                <div role="row" className={styles.qContents}><div role="gridcell" className={styles.qVazio}>
                  <p role="status">{acomodacoes.length ? tr('Nenhum quarto com essa acomodação nos filtros atuais.') : situacaoFiltro ? tr('Nenhum quarto nesta situação.') : soMovimento ? tr('Nenhuma entrada ou saída hoje.') : tr('Nenhum quarto livre neste período.')}</p>
                  <button type="button" className={styles.qBtn} onClick={limparFiltros}>{tr('Limpar filtros')}</button>
                </div></div>
              )}
              {categoriasVisiveis.map((cat) => {
                const isCollapsed = !!collapsedCats[cat.id];
                const max = Math.max(0, ...cat.quartos.map((q) => roomPaxMap[q] ?? 0));
                const premium = CATEGORIA_PREMIUM.test(cat.nome);
                return (
                  <div key={cat.id} data-premium={premium ? '' : undefined} role="rowgroup" style={{ '--quartos': isCollapsed ? 0 : cat.quartos.length, '--cat': CORES_CATEGORIA[Math.max(0, categorias.findIndex((c) => c.id === cat.id)) % CORES_CATEGORIA.length] }}>
                    <div role="row" className={styles.qContents}><div role="gridcell" className={styles.qContents}>
                    <button type="button" className={styles.qCat} style={{ width: gridTotalW }} disabled={multiSel} aria-expanded={!isCollapsed}
                      data-categoria={cat.id} onClick={() => transicao(() => setCollapsedCats((p) => ({ ...p, [cat.id]: !p[cat.id] })))}>
                      <span><ChevronDown size={14} aria-hidden="true" />{cat.nome}{premium && <em>★ {tr('Premium')}</em>}{max ? <small>{tr('até {{n}} pessoas', { n: max })}</small> : null}</span>
                    </button>
                    </div></div>

                    {!isCollapsed && cat.quartos.map((room) => (
                      <div key={room} data-room={room} role="row" className={styles.qLinha} style={{ width: gridTotalW, height: ROOM_H }}>
                        <div role="rowheader" className={styles.qQuartoCel} style={{ width: leftW }}><button type="button" data-quarto="" className={styles.qQuarto} disabled={multiSel}
                          onClick={() => setRoomModal({ room })}
                          aria-label={tr('Histórico quarto {{v0}}{{v1}}', { v0: fmtRoom(room), v1: roomDescMap[room] ? ` – ${roomDescMap[room]}` : '' })}
                          >
                          <b>{tr('Apto')} {fmtRoom(room)}</b>
                          <small>{roomDescMap[room] || cat.nome}</small>
                        </button>
                          <StatusQuarto quarto={statusQuartos.mapa[String(room)]} />
                        </div>
                        <div className={styles.qCelulas} onMouseMove={(e) => handleRoomMouseMove(e, room)}>
                          {days.map((day, idx) => {
                            const dStr      = daysStr[idx];
                            const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                            const isSel     = isCellSelected(room, dStr) || arrasteNovo.marcada(room, dStr);
                            const selIni    = selRoom === room && selStart === dStr;
                            const multiIdx  = multiSel ? selecoes.findIndex((x) => x.room === room && x.start === dStr) : -1;
                            const manut     = statusQuartos.manutencoes.find((m) => String(m.quarto?.id) === String(room) && cobreDia(m, dStr));
                            return (
                              <div key={idx} role="gridcell" {...teclado.celProps(room, idx)}
                                className={[styles.qCel, isWeekend ? styles.qFds : '', dStr === (cursorDia ?? todayStr) ? styles.qHoje : '', (isSel || selIni || multiIdx >= 0) ? styles.qSel : ''].join(' ')}
                                data-manutencao={manut ? (manut.bloqueia === false ? 'livre' : 'bloqueia') : undefined}
                                title={manut ? `${tr('Manutenção')}: ${manut.descricao} (${periodoTexto(manut)})` : undefined}
                                style={{ width: cellW }}
                                data-cursor={cursorQuarto === room && dStr === diaCursor && !reservaEm(room) ? '' : undefined}
                                aria-disabled={dStr < todayStr || undefined}
                                aria-selected={isSel || undefined}
                                aria-label={`${tr('Apartamento')} ${fmtRoom(room)}, ${fmtDateBR(dStr)}${manut ? `, ${tr('Manutenção')}` : ''}`}
                                onMouseDown={(e) => arrasteNovo.iniciar(e, room, dStr)}
                                onClick={() => handleCellClick(room, dStr)}
                              >
                                {arrasteNovo.arraste?.solto && arrasteNovo.arraste.quarto === room && arrasteNovo.arraste.periodo.end === dStr && <span ref={setArrasteAncora} className={styles.selAncora} aria-hidden="true" />}
                                {selIni && <span ref={setSelAncora} className={styles.selAncora} aria-hidden="true" />}
                                {multiSel && selecoes.length > 0 && selecoes[selecoes.length - 1].room === room && selecoes[selecoes.length - 1].end === dStr && <span ref={setMultiAncora} className={styles.selAncora} aria-hidden="true" />}
                                {(selIni || multiIdx >= 0) && (
                                  <button type="button" className={[styles.qBtn, styles.qCancelar].join(' ')}
                                    title={tr('Cancelar seleção')} aria-label={tr('Cancelar seleção')}
                                    onClick={(e) => { e.stopPropagation(); if (selIni) limparSel(); else setSelecoes((p) => p.filter((_, i) => i !== multiIdx)); }}>
                                    {tr('Cancelar')}
                                  </button>
                                )}
                              </div>
                            );
                          })}
                          <div className={styles.qBarras} role="gridcell">
                            {renderBars(room)}
                            {statusQuartos.manutencoes.filter((m) => String(m.quarto?.id) === String(room)).map((m) => {
                              const inicio = daysStr.findIndex((d) => cobreDia(m, d));
                              if (inicio < 0) return null;
                              const dias = daysStr.filter((d) => cobreDia(m, d)).length;
                              return (
                                <span key={m.id} className={styles.qManut} data-bloqueia={m.bloqueia === false ? undefined : ''} aria-hidden="true"
                                  style={{ left: inicio * cellW + 3, width: dias * cellW - 6 }}>
                                  <span><Wrench size={12} />{tr('Manutenção')}{m.descricao ? ` · ${m.descricao}` : ''}</span>
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })}
            </>
          )}
        </div>
        </div>
        )}

      </div>

      </div>
      <div ref={setSlotDir} className={[styles.slotDireita, styles.slotFechaFora].join(" ")} onMouseDown={fecharGavetaPorFora} />
      <div className={styles.listaFundo} onMouseDown={(e) => { if (e.target !== e.currentTarget) return; fecharListas(); }}>
        <div ref={setSlotLista} className={[styles.slotLista, statusModalFilter ? '' : styles.slotListaEstreita].join(' ')} />
      </div>
      </div>
      {/* Modals */}
      <JanelaCtx.Provider value={slotCentro}>
      <JanelaDirCtx.Provider value={slotCentro}>
        {selectedReserva && <ReservaModal inline dialogo saindo={fechandoReserva} key={selectedReserva.id} reserva={selectedReserva} onVoltar={reservaDoGrupo && (showGrupos || showOrcamentos) ? true : null} onClose={() => { setFechandoReserva(true); desfazer.desarmar(); setTimeout(() => { fecharReserva(); setDragEditValues(null); }, 200); }} onCancel={handleCancelReserva} onActivate={handleActivateReserva} onMoverPernoite={handleMoverPernoite} onUpdate={handleUpdateReserva} onSync={handleSyncReserva} carregarDetalhes onAprovarSolicitacao={abrirAprovacao} onNotify={notify} categorias={categorias} tiposPagamento={tiposPagamento} roomDescMap={roomDescMap} dragValues={dragEditValues} onApprove={handleApproveSolicitacao} onReject={handleRejectSolicitacao} onAusente={handleMarcarAusente} reservas={allReservas}
          abrirEm={selectedReserva.id === pessoasDe ? 'pessoas' : null}
          onVerGrupo={(gid) => { const jaAberto = reservaDoGrupo && showGrupos; setSelectedReserva(null); if (!jaAberto) abrirGrupo(gid); }}
          estadia={selectedReserva.status === 'hospedado' && hasTela('DASHBOARD') ? Object.fromEntries(['consumo', 'pagarConsumo', 'limpeza', 'finalizar', 'cancelar'].map((tipo) => [tipo, () => setAcaoEstadia({ tipo, reserva: selectedReserva })])) : null} />}
      </JanelaDirCtx.Provider>
      </JanelaCtx.Provider>
      {showCreateModal && (
        <CreateModal manutencoes={statusQuartos.manutencoes} key={createInit.kind ?? 'reserva'}
          forceOrcamento={createInit.kind === 'orcamento'} forceSolicitacao={createInit.kind === 'solicitacao'} forcePernoite={createInit.kind === 'pernoite'}
          onKind={(kind) => setCreateInit((p) => ({ ...p, kind }))}
          initialRoom={createInit.room} initialStart={createInit.start} initialEnd={createInit.end} initialAvailable={createInit.available}
          reservas={allReservas} onClose={() => transicao(() => setShowCreateModal(false))} onSave={async (r) => { await handleSaveNew(r); setListaKey((k) => k + 1); }} onNotify={notify} categorias={categorias} tiposPagamento={tiposPagamento} roomDescMap={roomDescMap}
          initialGrupo={createInit.grupo ?? null} initialSelecoes={createInit.selecoes ?? null} />
      )}
      {confirmarSol && (
        <CreateModal manutencoes={statusQuartos.manutencoes} confirmar={confirmarSol}
          reservas={allReservas.filter((r) => !confirmarSol.reservas.some((c) => c.id === r.id))}
          onClose={() => setConfirmarSol(null)}
          onSave={async () => {
            const n = confirmarSol.reservas.length;
            setConfirmarSol(null);
            await loadReservas();
            setGruposRefreshKey((k) => k + 1);
            notify(n > 1 ? tr('Grupo aprovado — {{n}} reservas confirmadas!', { n }) : tr('Solicitação aprovada!'));
          }}
          onNotify={notify} categorias={categorias} tiposPagamento={tiposPagamento} roomDescMap={roomDescMap} />
      )}
      {acaoEstadia && (
        <AcaoEstadia {...acaoEstadia} numero={acaoEstadia.reserva?.quarto ?? acaoEstadia.numero} quarto={statusQuartos.mapa[String(acaoEstadia.reserva?.quarto ?? acaoEstadia.numero)]}
          tiposPagamento={tiposPagamento} onClose={() => setAcaoEstadia(null)} onFeito={concluirAcao} onNotify={notify} />
      )}
      <JanelaCtx.Provider value={slotLista}>
      {dayModal && (
        <DayModal dateStr={dayModal.dateStr} lista={diaSel.lista} loading={diaSel.loading} erro={diaSel.erro} onRecarregar={diaSel.recarregar} onClose={() => transicao(() => setDayModal(null))} categorias={categorias} grupoNomes={grupoNomes} onAbrirGrupo={abrirGrupo}
          onSelectReserva={(r) => setSelectedReserva(r)} />
      )}
        {roomModal && <RoomModal tiposPagamento={tiposPagamento} onAcao={hasTela('DASHBOARD') ? (tipo, manutencao) => setAcaoEstadia({ tipo, manutencao, numero: roomModal.room }) : undefined} manutencoes={statusQuartos.manutencoes.filter((m) => String(m.quarto?.id) === String(roomModal.room))} quarto={statusQuartos.mapa[String(roomModal.room)]} erro={statusQuartos.erro} onMudou={statusQuartos.carregar} onNotify={notify} pessoas={roomPaxMap[roomModal.room]} room={roomModal.room} onClose={() => transicao(() => setRoomModal(null))} categorias={categorias} onSelectReserva={(r) => { if (!isDesktop) setRoomModal(null); setSelectedReserva(r); }} />}
      {showGrupos && (
        <GruposModal
          key={grupoInicial ?? 'lista'}
          grupoInicial={grupoInicial}
          refreshKey={gruposRefreshKey}
          tiposPagamento={tiposPagamento}
          onClose={fecharGrupo}
          onNotify={notify}
          onAprovarGrupo={abrirAprovacao}
          onPeriodoAlterado={loadReservas}
          onSelectReserva={(r) => { setPessoasDe(null); abrirReservaDaLista(r); }}
          onEditarPessoas={(r) => { setPessoasDe(r.id); abrirReservaDaLista(r); }}
          onAcao={hasTela('DASHBOARD') ? (tipo, reserva) => setAcaoEstadia({ tipo, reserva }) : null}
          onCheckin={async (r) => { await handleMoverPernoite(r.id); setGruposRefreshKey((k) => k + 1); }}
          onNovaReservaGrupo={(grupoId, periodo) => {
            fecharGrupo();
            abrirCriacao({
              room: null,
              start: periodo?.dataInicio ?? null,
              end:   periodo?.dataFim    ?? null,
              available: null,
              grupo: grupoId,
            });
          }}
        />
      )}
      {statusModalFilter && (
        <StatusFilterModal
          status={statusModalFilter.key}
          label={statusModalFilter.label}
          busca={isDesktop ? searchTerm : ''}
          onClose={() => setStatusModalFilter(null)}
          onSelectReserva={(r) => setSelectedReserva(r)}
        />
      )}
      </JanelaCtx.Provider>
      <JanelaCtx.Provider value={slotLista}>
      {showOrcamentos && (
        <OrcamentosModal key={listaKey}
          onClose={() => transicao(() => setShowOrcamentos(false))}
          categorias={categorias}
          tiposPagamento={tiposPagamento}
          reservas={allReservas}
          roomDescMap={roomDescMap}
          onSave={handleSaveNew}
          onSelectReserva={abrirReservaDaLista}
          onNotify={notify}
          onAlterado={loadReservas}
          naAba={false}
          onCount={setOrcCount} buscaExterna={searchTerm}
        />
      )}
      </JanelaCtx.Provider>
      <JanelaCtx.Provider value={slotLista}>
      {showSolicitacoes && (
        <SolicitacoesModal key={listaKey} onClose={() => transicao(() => setShowSolicitacoes(false))}
          onSelectReserva={(r) => setSelectedReserva(r)}
          onAprovar={abrirAprovacao} naAba={false} buscaExterna={searchTerm} />
      )}
      </JanelaCtx.Provider>
      {/* ── Multi-payment selection panel ── */}
      {pagamentoModoAtivo && (
        <div className={styles.selectionPanel}>
          <span className={styles.selectionCount}>
            <b>{reservasSelecionadas.size}</b>
            <span className={styles.selectionCountSub}>
              {' '}{tr('reserva')}{reservasSelecionadas.size !== 1 ? 's' : ''} {tr('selecionada')}{reservasSelecionadas.size !== 1 ? 's' : ''}
            </span>
          </span>
          <CalendarButton variant="primary"
            className={styles.selectionBtnPrimary}
            disabled={reservasSelecionadas.size === 0 || pagMultiploSaving}
            onClick={() => setShowPagMultiploModal(true)}
          >
            <DollarSign size={13} aria-hidden="true" />
            {tr('Adicionar Pagamento')}
          </CalendarButton>
          <CalendarButton variant="outline" className={styles.selectionBtnCancel} onClick={exitSelectionMode}>
            <X size={13} aria-hidden="true" />
            {tr('Cancelar')}
          </CalendarButton>
        </div>
      )}

      {/* Por quarto: seleção do quarto + pagamento lado a lado */}
      {showPagQuartoPicker && (
        <Modal open onClose={exitSelectionMode} size="sm"
          title={<><DollarSign size={15} aria-hidden="true" /> {tr('Selecione o quarto')}</>}
          footer={<div className={styles.footerRight}><CalendarButton as={Button} variant="outline" baseVariant="secondary" onClick={exitSelectionMode}>{tr('Fechar')}</CalendarButton></div>}
        >
          <div className={styles.dayRoomList}>
            {allReservas.filter((r) => reservasSelecionadas.has(r.id)).map((r) => {
              const pendente = Math.max(0, totalComConsumo(r) - (r.totalPago ?? 0));
              const alvo = pagQuartoAlvo?.id === r.id;
              return (
                <div key={r.id}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => { if (e.key !== 'Enter' && e.key !== ' ') return; e.preventDefault(); e.currentTarget.click(); }}
                  className={styles.dayRoomRow}
                  style={alvo ? { outline: '2px solid var(--violet)', outlineOffset: '-1px' } : undefined}
                  onClick={() => { setPagQuartoAlvo(r); setShowPagMultiploModal(true); }}>
                  <div className={[styles.dayRoomBadge, styles[`dayRoomBadge_${r.status}`]].join(' ')}>{fmtRoom(r.quarto)}</div>
                  <div className={styles.searchDropInfo}>
                    <div className={styles.searchDropName}>{r.titularNome}</div>
                    <div className={styles.searchDropMeta}>{tr('Total')} {fmtBRL(totalComConsumo(r))} {tr('· Pendente')} {fmtBRL(pendente)}</div>
                  </div>
                  <ChevronRight size={14} style={{ color: alvo ? 'var(--violet)' : 'var(--text-2)', flexShrink: 0 }} />
                </div>
              );
            })}
          </div>
        </Modal>
      )}

      <PaymentModal
        key={pagQuartoAlvo?.id ?? 'multi'}
        open={showPagMultiploModal}
        onClose={() => { setShowPagMultiploModal(false); setPagQuartoAlvo(null); }}
        onConfirm={handlePagamentoMultiplo}
        tiposPagamento={tiposPagamento}
        isSubmitting={pagMultiploSaving}
        canAplicarDesconto={false}
        canDespesaPessoal={false}
        titularNome={pagQuartoAlvo ? pagQuartoAlvo.titularNome : null}
        quartoNumero={pagQuartoAlvo ? fmtRoom(pagQuartoAlvo.quarto) : null}
        lastPayerName={pagQuartoAlvo
          ? ((pagQuartoAlvo.pagamentos ?? []).filter((p) => !p.cancelado).at(-1)?.nomePagador ?? null)
          : pagMultiploLastPayer}
        valorTotal={pagQuartoAlvo ? totalComConsumo(pagQuartoAlvo) : pagMultiploValorTotal}
        valorPago={pagQuartoAlvo ? (pagQuartoAlvo.totalPago ?? 0) : pagMultiploValorPago}
      />

      {escolhaGrupo && (
        <Balao anchor={escolhaGrupo.anchor} onClose={() => setEscolhaGrupo(null)}>
          <p className={styles.balaoMsg}>
            {tr('Reserva em grupo')} · <b>{escolhaGrupo.reserva.titularNome}</b>
          </p>
          <div className={styles.balaoAcoes}>
            <CalendarButton variant="outline" type="button" className={styles.balaoBtn}
              onClick={() => {
                const gid = escolhaGrupo.reserva.grupo_id;
                escolhaGrupo.anchor.focus();
                setEscolhaGrupo(null);
                setSelectedReserva(null);
                abrirGrupo(gid);
              }}>
              {tr('Ver grupo')}
            </CalendarButton>
            <CalendarButton variant="primary" type="button" className={[styles.balaoBtn, styles.balaoBtnOk].join(' ')}
              onClick={() => { const r = escolhaGrupo.reserva; escolhaGrupo.anchor.focus(); setEscolhaGrupo(null); setSelectedReserva(r); }}>
              {tr('Ver reserva')}
            </CalendarButton>
          </div>
        </Balao>
      )}

      {!isDesktop && semGavetas && (
        <>
          {!filtroAberto && <button type="button" data-nova-btn="" className={[styles.qBtn, styles.qBtnPrim, styles.qFab].join(' ')} disabled={novaDesabilitada} aria-label={tr('Nova reserva')} title={tr('Nova reserva')}
            onClick={() => abrirTipo(undefined)}><Plus size={24} aria-hidden="true" /></button>}
          <nav className={styles.qBaixo} aria-label={tr('Listas')}>
            <button type="button" aria-current="page" onClick={() => { setFiltroAberto(false); escolherVisao('linha'); }}><CalendarRange size={18} aria-hidden="true" />{tr('Grade')}</button>
            <button type="button" onClick={() => { setFiltroAberto(false); setShowOrcamentos(true); }}><FileText size={18} aria-hidden="true" />{tr('Orçamentos')}</button>
            <button type="button" onClick={() => { setFiltroAberto(false); setShowSolicitacoes(true); }}><Inbox size={18} aria-hidden="true" />{tr('Solicitações')}{solicitadasCount > 0 && <SinoContagem n={solicitadasCount} />}</button>
            {!winMobile && <button type="button" onClick={abrirGrupos}><Users size={18} aria-hidden="true" />{tr('Grupos')}</button>}
            <button type="button" aria-expanded={filtroAberto} onClick={() => setFiltroAberto((v) => !v)}><Menu size={18} aria-hidden="true" />{tr('Mais')}</button>
          </nav>
        </>
      )}
      <PreviaReserva previa={previa} onEntrar={manterPrevia} onSair={soltarPrevia} />
      <AvisoDesfazer aviso={desfazer.aviso} onFechar={desfazer.fechar} onPausar={desfazer.pausar}
        onDesfazer={() => desfazer.desfazer(
          categorias.find((c) => c.quartos.includes(desfazer.aviso.antes.quarto))?.checkout,
          (atual) => { handleSyncReserva(atual); setDragEditValues(null); },
        )} />
      <div ref={setSlotCentro} className={styles.qDialogo}
        onMouseDown={(e) => { e.currentTarget.dataset.fora = e.target === e.currentTarget ? '1' : ''; }}
        onClick={(e) => {
          if (e.target !== e.currentTarget || !e.currentTarget.dataset.fora) return;
          e.currentTarget.lastElementChild?.querySelector(`[data-fechar], .${styles.janelaVoltar}, .${styles.rcCloseBtn}, .${styles.dlVoltar}`)?.click();
        }} />
      <div ref={setSlotCamada} className={[styles.qCamada, selectedReserva ? styles.qCamadaCentro : ''].join(' ')}
        onMouseDown={(e) => { if (e.target === e.currentTarget) e.currentTarget.lastElementChild?.querySelector('header button')?.click(); }} />
    </div>
    </ModalGavetaCtx.Provider>
    </JanelaCtx.Provider>
    </JanelaDirCtx.Provider>
    </JanelaSheetCtx.Provider>
    </TemaCalendarioContext.Provider>
  );
}

// Recepção e outras telas montam as gavetas na mesma área da direita do calendário.
export { styles as calendarStyles, JanelaDirCtx, JanelaCtx, rotuloHospedagemTipo, rotuloReservaTipo, BalaoConfirma, Balao, BalaoAcoes, tiposDaCategoria };

export { normalizeReserva };
export { ReservaModal, CreateModal };
