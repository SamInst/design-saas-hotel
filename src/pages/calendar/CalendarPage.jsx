import './shared';
import { useEffect } from 'react';
import { ChevronLeft, ChevronRight, Plus, ChevronDown, X, Users, Search, Check, FileText, SlidersHorizontal, DollarSign, CopyPlus, Clock, Building2, Inbox, Layers } from 'lucide-react';
import { Liquid } from '../../components/ui/Liquid';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { DatePicker } from '../../components/ui/DatePicker';
import { Notification } from '../../components/ui/Notification';
import { PaymentModal } from '../../components/ui/PaymentModal';
import { sazonalidadeApi } from '../../services/api';
import styles from './BookingCalendar.module.css';
import { tr, locale } from '../../i18n';
import { formatDate, addDays, diffDays, fmtDateBR, fmtDiaMes } from './utils/dateUtils';
import { fmtBRL, fmtRoom, diariasTxt, initials, rotuloReservaTipo, rotuloHospedagemTipo, grupoColor } from './utils/formatters';
import { normalizeReserva, corTipo, tiposDaCategoria, realcaGrupo } from './utils/reservaUtils';
import { DAY_CELL_W, ROOM_H, CAT_H, HDR_H, LEFT_W, LEFT_W_NARROW, LEFT_W_MOBILE, BAR_INSET, VISIBLE_DAYS, DIAS_NA_TELA, STATUS_LABEL, STATUS_FILTER_OPTIONS } from './constants/calendarConstants';
import { useCalendarPage } from './hooks/useCalendarPage';
import { CalendarioMes, EsqueletoGrade } from './components/grade/CalendarioMes';
import { Esqueleto, Dica } from './shared/comum';
import { JanelaCtx, JanelaDirCtx, JanelaSheetCtx } from './shared/janelas/janelas';
import { Balao, VeuSelecao, BalaoCelula, BalaoAcoes, BalaoConfirma } from './shared/balao';
import { ReservaModal } from './shared/ReservaModal/ReservaModal';
import { SinoContagem, LbLinhaDia, HojeLateral, LbAbas, DayModal } from './components/listas/listas';
import { GruposModal } from './components/grupos/grupos';
import { RoomModal } from './components/apartamento/RoomModal';
import { BuscaFechar, StatusFilterModal } from './components/listas/StatusFilterModal';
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
    diaHoje, diaSel, showMonthPicker, setShowMonthPicker, pickerYear, setPickerYear, roomModal,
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
    exitSelectionMode, handlePagamentoMultiplo,
  } = useCalendarPage();

  const handleRoomMouseMove = (e, room) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const idx  = Math.floor((e.clientX - rect.left) / cellW);
    if (idx < 0 || idx >= VISIBLE_DAYS) return;
    const dateStr = daysStr[idx];
    const key = `${room}-${dateStr}`;
    if (lastHoverRef.current === key) return;
    lastHoverRef.current = key;
    if (dragState) handleDragHover(room, dateStr);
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
      const dy = (r.top + r.height / 2) - (b.top + HDR_H + (b.height - HDR_H) / 2);
      box.scrollBy({ left: dx, top: dy, behavior: 'smooth' });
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

  // ── Render bars ────────────────────────────────────────────────────────────
  const renderBars = (room) => {
    const toRender = filteredReservas.filter((r) => r.quarto === room);
    const bars = [];
    for (const r of toRender) {
      const isBeingDragged = dragState?.id === r.id;
      const useGhost       = isBeingDragged && ghostDrag && ghostDrag.quarto === room;
      const displayR       = useGhost ? { ...r, ...ghostDrag } : r;
      const el = buildBar(displayR, r, { opacity: isBeingDragged && !useGhost ? 0.35 : 1, isGhost: false, isDragging: isBeingDragged });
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

  const buildBar = (display, orig, { opacity = 1, isGhost = false, isDragging = false }) => {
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

    // Meia diária com outra reserva entrando no mesmo dia: o meio ticket ocupa a
    // primeira metade da célula do check-out e a próxima reserva fica com a segunda.
    const meiaDividida = !isGhost && orig.meiaDiaria && endInView && daysStr.includes(dataFim)
      && reservas.some((o) => o.id !== orig.id && o.quarto === display.quarto && o.dataInicio === dataFim && o.status !== 'cancelado');
    if (meiaDividida) right -= (cellW / 2);

    const width = right - left;
    if (width <= 4) return null;

    // Faixa flutuante: pontas arredondadas e afastadas da linha quando visíveis;
    // retas e coladas na borda quando a reserva continua fora da janela.
    const insetL       = startInView ? BAR_INSET : 0;
    const insetR       = endInView   ? BAR_INSET : 0;
    const temMeia      = !isGhost && orig.meiaDiaria && endInView;
    const rLeft        = startInView ? 6 : 0;
    const rRight       = endInView && !temMeia ? 6 : 0;
    const borderRadius = `${rLeft}px ${rRight}px ${rRight}px ${rLeft}px`;
    const dias         = diffDays(orig.dataInicio, orig.dataFim);
    const totalPeople  = 1 + (orig.quantidadeAcompanhantes || 0);
    const key          = isGhost ? `ghost-${orig.id}` : `bar-${orig.id}`;

    const currentDiaria = orig.status === 'hospedado'
      ? Math.min(dias, Math.max(1, diffDays(orig.dataInicio, todayStr) + 1)) : null;

    const isCancelado   = orig.status === 'cancelado';
    const isFinalizado  = orig.status === 'finalizado';
    const isSelSelected = pagamentoModoAtivo && reservasSelecionadas.has(orig.id);
    const isSelDimmed   = pagamentoModoAtivo && !isSelSelected;
    const barOpacity    = isSelDimmed ? Math.min(opacity, 0.4)
      : isCancelado  ? Math.min(opacity, 0.55)
      : isFinalizado ? Math.min(opacity, 0.6)
      : opacity;
    const grupoCor      = !isGhost && orig.grupo_id != null ? grupoColor(orig.grupo_id) : null;

    return (
      <div key={key}
        className={[styles.bar, styles[`bar_${orig.status}`], orig.status === 'confirmada' && !orig.empresaNome ? styles.barSimples : '', isGhost ? styles.barGhost : '', isDragging ? styles.barDragging : '', novasIds.has(orig.id) ? styles.barNova : ''].join(' ')}
        data-nova={novasIds.has(orig.id) ? '' : undefined}
        data-grupo={grupoCor ? orig.grupo_id : undefined}
        onMouseEnter={grupoCor ? () => realcaGrupo(orig.grupo_id) : undefined}
        onMouseLeave={grupoCor ? () => realcaGrupo(null) : undefined}
        style={{
          left: left + insetL, width: width - insetL - insetR, borderRadius,
          opacity: barOpacity,
          cursor: pagamentoModoAtivo ? 'pointer' : undefined,
          ...(isSelSelected ? { outline: '2px solid #fff', outlineOffset: '1px', filter: 'brightness(1.15)' } : {}),
        }}
        onMouseDown={isGhost || pagamentoModoAtivo || multiSel || selStart ? undefined : (e) => handleBarMouseDown(e, orig)}
        onClick={(e) => {
          e.stopPropagation();
          if (pagamentoModoAtivo) {
            // Reserva em grupo: seleciona/desmarca o grupo inteiro (um pagamento único para o grupo).
            const alvoIds = orig.grupo_id != null
              ? allReservas.filter((r) => r.grupo_id === orig.grupo_id && r.status !== 'cancelado').map((r) => r.id)
              : [orig.id];
            setReservasSelecionadas((prev) => {
              // Só um grupo/reserva por vez: selecionar outro substitui o anterior.
              const mesmo = prev.size === alvoIds.length && alvoIds.every((id) => prev.has(id));
              return mesmo ? new Set() : new Set(alvoIds);
            });
            return;
          }
          if (multiSel || selStart || dragState || dragJustHappenedRef.current) return;
          if (orig.grupo_id != null) setEscolhaGrupo({ reserva: orig, anchor: e.currentTarget });
          else setSelectedReserva(orig);
        }}
        title={pagamentoModoAtivo ? `${isSelSelected ? '✓ ' : ''}${orig.titularNome}` : `${orig.titularNome} — ${diariasTxt(dias)}`}
      >
        {/* Floating status label — always above the bar */}
        {!isGhost && (
          <div
            className={startInView ? styles.barStatusTag : styles.barStatusTagInline}
            style={['confirmada', 'hospedado'].includes(orig.status) && (grupoCor || !orig.empresaNome) ? { background: corTipo(orig.tipoHospedagem, totalPeople) } : undefined}
          >
            {orig.status === 'confirmada' && (orig.empresaNome ? <><Building2 size={9} strokeWidth={2.5} /> <span className={styles.tagEmpresa} title={orig.empresaNome}>{orig.empresaNome}</span>{grupoCor && <> · {tr('Grupo')} {orig.grupo_id}</>}</> : grupoCor ? <>{rotuloReservaTipo(orig.tipoHospedagem, totalPeople)} · {tr('Grupo')} {orig.grupo_id}</> : <><Check size={9} strokeWidth={3} /> {rotuloReservaTipo(orig.tipoHospedagem, totalPeople)}</>)}
            {orig.status === 'solicitada' && <>{tr('Reserva solicitada')}</>}
            {orig.status === 'hospedado'  && (orig.empresaNome ? <><Building2 size={9} strokeWidth={2.5} /> <span className={styles.tagEmpresa} title={orig.empresaNome}>{orig.empresaNome}</span>{grupoCor && <> · {tr('Grupo')} {orig.grupo_id}</>}</> : grupoCor ? <>{rotuloHospedagemTipo(orig.tipoHospedagem, totalPeople)} · {tr('Grupo')} {orig.grupo_id}</> : <><Check size={9} strokeWidth={3} /> {rotuloHospedagemTipo(orig.tipoHospedagem, totalPeople)}</>)}
            {orig.status === 'finalizado' && <>{tr('Finalizado')}</>}
            {orig.status === 'cancelado'  && <>{tr('Cancelado')}</>}
            {orig.status === 'orcamento'  && <>{tr('Orçamento')}</>}
          </div>
        )}

        {grupoCor && <i className={styles.barFaixa} style={{ background: grupoCor }} aria-hidden="true" />}
        {startInView && !isGhost && !pagamentoModoAtivo && (
          <div className={styles.resizeHandle} onMouseDown={(e) => handleResizeMouseDown(e, orig, 'resize-l')} />
        )}
        <div className={[styles.barContent, isGhost ? '' : styles.barContentInfoInline].join(' ')}>
          {isGhost && <span className={styles.barAvatar}>{initials(orig.titularNome)}</span>}
          <div className={styles.barText}>
            <span className={styles.barName}>{orig.titularNome}</span>
            {isGhost && (
              <span className={styles.barDateLabel}>{fmtDateBR(display.dataInicio)} → {fmtDateBR(display.dataFim)} · {diariasTxt(diffDays(display.dataInicio, display.dataFim))}</span>
            )}
          </div>
        </div>
        {endInView && !isGhost && !pagamentoModoAtivo && (
          <div className={[styles.resizeHandle, styles.resizeHandleRight].join(' ')} onMouseDown={(e) => handleResizeMouseDown(e, orig, 'resize-r')} />
        )}
        {/* Meio ticket (meia diária) — estende metade de célula até a borda, cor da barra a 70%. */}
        {temMeia && (
          <div
            className={styles.barHalf}
            style={{ width: (cellW / 2) }}
            title={tr('Meia diária — saída tardia')}
          >
            <Clock size={12} />
            {(() => {
              const hora = orig.saidaPrevista?.split(' ')[1]?.slice(0, 5);
              return (
                <span className={styles.barHalfTxt}>
                  <b>{tr('Meia diária')}</b>
                  {hora && <small>{tr('saída: {{hora}}', { hora })}</small>}
                </span>
              );
            })()}
          </div>
        )}
      </div>
    );
  };

  const leftW      = winMobile ? LEFT_W_MOBILE : winWide ? LEFT_W : LEFT_W_NARROW;
  const cellW      = gridW > leftW ? Math.max(56, Math.floor((gridW - leftW) / DIAS_NA_TELA)) : DAY_CELL_W;
  const gridTotalW = leftW + VISIBLE_DAYS * cellW;

  const buscaItens = (
    <>
              {searchResults.map((r) => {
                const dias     = diffDays(r.dataInicio, r.dataFim);
                const nPessoas = r.hospedes?.length ?? (1 + (r.quantidadeAcompanhantes ?? 0));
                return (
                  <div key={r.id} className={styles.searchDropItem} onClick={() => navigateToReserva(r)}>
                    <div className={styles.searchDropRoomCircle}>{fmtRoom(r.quarto)}</div>
                    <div className={styles.searchDropInfo}>
                      <div className={styles.searchDropName}>{r.titularNome}</div>
                      <div className={styles.searchDropDates}>{fmtDateBR(r.dataInicio)} → {fmtDateBR(r.dataFim)}</div>
                      <div className={styles.searchDropMeta}>{diariasTxt(dias)} · {nPessoas} {tr('pessoa')}{nPessoas !== 1 ? 's' : ''}</div>
                    </div>
                    <span className={[styles.statusBadgeSm, styles[`status_${r.status}`]].join(' ')}>{STATUS_LABEL[r.status]}</span>
                  </div>
                );
              })}
              {remoteSearchLoading && (
                <Esqueleto linhas={2} />
              )}
              {!remoteSearchLoading && remoteSearchByMonth.map((group) => (
                <div key={group.key}>
                  <div className={styles.searchDropSeparator}>{group.label}</div>
                  {group.items.map((r) => {
                    const dias     = diffDays(r.dataInicio, r.dataFim);
                    const nPessoas = r.hospedes?.length ?? (1 + (r.quantidadeAcompanhantes ?? 0));
                    return (
                      <div key={r.id} className={styles.searchDropItem} onClick={() => navigateToReserva(r)}>
                        <div className={styles.searchDropRoomCircle}>{fmtRoom(r.quarto)}</div>
                        <div className={styles.searchDropInfo}>
                          <div className={styles.searchDropName}>{r.titularNome}</div>
                          <div className={styles.searchDropDates}>{fmtDateBR(r.dataInicio)} → {fmtDateBR(r.dataFim)}</div>
                          <div className={styles.searchDropMeta}>{diariasTxt(dias)} · {nPessoas} {tr('pessoa')}{nPessoas !== 1 ? 's' : ''}</div>
                        </div>
                        <span className={[styles.statusBadgeSm, styles[`status_${r.status}`]].join(' ')}>{STATUS_LABEL[r.status]}</span>
                      </div>
                    );
                  })}
                </div>
              ))}
    </>
  );
  const buscaSecoes = [
    ...(searchResults.length > 0 ? [{ key: 'calendario', label: tr('No calendário'), items: searchResults }] : []),
    ...(remoteSearchLoading ? [] : remoteSearchByMonth),
  ];
  const buscaItensLb = (
    <>
      {buscaSecoes.map((group) => (
        <section key={group.key} className={styles.glSecao}>
          <div className={[styles.glSecaoTit, styles.glSecaoAzul].join(' ')}>
            <h3>{group.label}</h3>
            <span>{group.items.length}</span>
          </div>
          <div className={styles.glGrupo}>
            {group.items.map((r) => <LbLinhaDia key={r.id} r={r} onClick={() => navigateToReserva(r)} />)}
          </div>
        </section>
      ))}
      {remoteSearchLoading && <Esqueleto linhas={2} />}
    </>
  );
  const buscando = searchTerm.trim().length >= 2;
  const abaLateral = showSolicitacoes ? 'sol' : showOrcamentos ? 'orc' : 'res';
  const trocarAbaLateral = (k) => {
    setDayModal(null); setRoomModal(null); setStatusModalFilter(null); setShowGrupos(false); setGrupoInicial(null);
    setShowOrcamentos(k === 'orc');
    setShowSolicitacoes(k === 'sol');
  };

  const novoRotulo = abaLateral === 'orc' ? tr('Novo orçamento') : abaLateral === 'sol' ? tr('Nova solicitação') : tr('Nova reserva');
  const abrirNova = () => {
    setCreateInit({ room: null, start: null, end: null, available: null, kind: abaLateral === 'orc' ? 'orcamento' : abaLateral === 'sol' ? 'solicitacao' : 'reserva' });
    setShowCreateModal(true);
  };
  const ativasVis = visao === 'linha' && (soLivres || soMovimento) ? filteredReservas.filter((r) => r.status !== 'cancelado' && r.dataInicio && r.dataFim) : [];
  const iniVis = daysStr[0], fimVis = daysStr[daysStr.length - 1];
  const ocupadosVis = new Set(ativasVis.filter((r) => r.dataInicio <= fimVis && r.dataFim > iniVis).map((r) => String(r.quarto)));
  const movimentoHoje = new Set(ativasVis.filter((r) => r.dataInicio === todayStr || r.dataFim === todayStr).map((r) => String(r.quarto)));
  const categoriasVisiveis = categorias
    .filter((c) => !catFiltro || String(c.id) === catFiltro)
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

  const buscaEl = (
        <div className={styles.searchWrap} ref={searchRef}>
          <Search size={13} className={styles.searchIcon} />
          <input className={styles.searchInput} value={searchTerm}
            onChange={(e) => { setSearchTerm(e.target.value); setShowSearchDropdown(true); }}
            onFocus={() => searchTerm.length >= 2 && setShowSearchDropdown(true)}
            placeholder={tr('Buscar hóspede...')} />
          {searchTerm && (
            <CalendarButton variant="ghost" aria-label={tr('Limpar busca')} className={styles.clearSearch} onClick={() => { setSearchTerm(''); setShowSearchDropdown(false); setRemoteSearchResults([]); }}><X size={12} /></CalendarButton>
          )}
          {!isDesktop && showSearchDropdown && (searchResults.length > 0 || remoteSearchResults.length > 0 || remoteSearchLoading) && (
            <div className={styles.searchDropdown}>{buscaItens}</div>
          )}
        </div>
  );

  return (
    <TemaCalendarioContext.Provider value={true}>
    <JanelaSheetCtx.Provider value={isDesktop ? slotFolha : null}>
    <JanelaDirCtx.Provider value={isDesktop ? slotDir : null}>
    <JanelaCtx.Provider value={isDesktop ? slotDir : null}>
    <div className={styles.page}>
      <div ref={setSlotFolha} />
      <Notification notification={notif} />
      <div className={styles.split}>
        {isDesktop && (
          <Liquid bend={24}><aside className={[styles.sidePanel, styles.lb, 'lg-light'].join(' ')}>
                <LbAbas aba={abaLateral} onAba={trocarAbaLateral}
                  nRes={null} nOrc={orcCount} nSol={solicitadasCount} />
                <Liquid interactive dark><CalendarButton variant="primary" type="button" className={[styles.lbNovo, 'action', 'glass-blue'].join(' ')} onClick={abrirNova}>
                  <Plus size={16} strokeWidth={2.5} /> {novoRotulo}
                </CalendarButton></Liquid>
                {!showGrupos && !statusModalFilter && !dayModal && !roomModal && (
                  <div className="busca-linha busca-cheia" data-texto={searchTerm ? '' : undefined}>
                    <div className={styles.glBuscaCheia} data-busca="">
                      <Search size={18} aria-hidden="true" />
                      <input type="search" value={searchTerm} placeholder={abaLateral === 'orc' ? tr('Buscar orçamento') : abaLateral === 'sol' ? tr('Buscar solicitação') : tr('Buscar reserva')} aria-label={tr('Buscar reserva')}
                        onChange={(e) => {
                          setSearchTerm(e.target.value);
                          if (!e.target.value) setRemoteSearchResults([]);
                          else if (e.target.value.trim().length >= 2) { setDayModal(null); setRoomModal(null); }
                        }} />
                      <BuscaFechar onLimpar={() => { setSearchTerm(''); setRemoteSearchResults([]); }} />
                    </div>
                  </div>
                )}
                <div className={styles.sideGrupo}>
                  <div ref={setSlotEsq} className={styles.slotEsq} />
                  {abaLateral === 'res' && buscando && ((searchResults.length > 0 || remoteSearchResults.length > 0 || remoteSearchLoading) ? (
                    <div className={[styles.sideResultados, styles.lbBuscaRes].join(' ')}>{buscaItensLb}</div>
                  ) : (
                    <p className={styles.sideVazio}>{tr('Nenhum hóspede encontrado.')}</p>
                  ))}
                  {abaLateral === 'res' && !buscando && (
                  <div className={styles.lbHoje}>
                    <HojeLateral dateStr={todayStr} lista={diaHoje.lista} loading={diaHoje.loading}
                      onSelectReserva={(r) => setSelectedReserva(r)} categorias={categorias} grupoNomes={grupoNomes}
                      onAbrirGrupo={(gid) => { setGrupoInicial(gid); setShowGrupos(true); }} />
                  </div>
                  )}
                </div>
                <div className={styles.glRodape}>
                  <CalendarButton variant="outline" type="button" onClick={() => { setGrupoInicial(null); setShowGrupos(true); }}>
                    <Layers size={15} /> {tr('Grupos')}
                  </CalendarButton>
                  <CalendarButton variant="outline" type="button" onClick={() => { const [key, label] = STATUS_FILTER_OPTIONS[0]; setStatusModalFilter({ key, label }); }}>
                    {tr('Por status')}
                  </CalendarButton>
                </div>
          </aside></Liquid>
        )}
      <div className={styles.direita}>
      <div className={styles.card}>

        {/* Header */}
        <div className={styles.tableHeader}>
          <div className={styles.tableTools}>
            <div className={styles.navGroup} style={{ position: 'relative' }} ref={monthPickerRef}>
              <CalendarButton variant="ghost" className={styles.navBtn} onClick={() => andar(-1)} aria-label={tr('Anterior')}><ChevronLeft size={18} /></CalendarButton>
              <button className={styles.monthLabel} onClick={() => { setPickerYear(viewDate.getFullYear()); setShowMonthPicker((v) => !v); }}>
                {monthLabel}
              </button>
              <CalendarButton variant="ghost" className={styles.navBtn} onClick={() => andar(1)} aria-label={tr('Próximo')}><ChevronRight size={18} /></CalendarButton>
              {showMonthPicker && (
                <div className={styles.monthPickerCard}>
                  <div className={styles.monthPickerYearRow}>
                    <CalendarButton variant="ghost" aria-label={tr('Anterior')} className={styles.monthPickerArrow} onClick={() => setPickerYear((y) => y - 1)}><ChevronLeft size={13} /></CalendarButton>
                    <span className={styles.monthPickerYear}>{pickerYear}</span>
                    <CalendarButton variant="ghost" aria-label={tr('Próximo')} className={styles.monthPickerArrow} onClick={() => setPickerYear((y) => y + 1)}><ChevronRight size={13} /></CalendarButton>
                  </div>
                  <div className={styles.monthPickerGrid}>
                    {[tr('Jan'),tr('Fev'),tr('Mar'),tr('Abr'),tr('Mai'),tr('Jun'),tr('Jul'),tr('Ago'),tr('Set'),tr('Out'),tr('Nov'),tr('Dez')].map((m, i) => {
                      const isActive = pickerYear === viewDate.getFullYear() && i === viewDate.getMonth();
                      return (
                        <button aria-pressed={isActive} key={i}
                          className={[styles.monthPickerCell, isActive ? styles.monthPickerCellActive : ''].join(' ')}
                          onClick={() => {
                            const d = new Date(pickerYear, i, 1);
                            setViewDate(d);
                            setShowMonthPicker(false);
                          }}>
                          {m}
                        </button>
                      );
                    })}
                  </div>
                  <div className={styles.glDatas}>
                    <div className={styles.nrRotulo}>
                      <span>{tr('Ir para a data')}<Dica texto={tr('Abre a lista de reservas do dia escolhido.')} /></span>
                      <div className={styles.dateCompact}>
                        <DatePicker sobrio mode="single" value={null} placeholder={tr('Escolher data')}
                          onChange={(d) => { if (!d) return; setDayModal({ dateStr: formatDate(d) }); setShowMonthPicker(false); }} />
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
            <Liquid interactive><CalendarButton variant="secondary" className={[styles.todayBtn, 'action', 'lg-light'].join(' ')} onClick={goToToday}>{tr('Hoje')}</CalendarButton></Liquid>
            {!isDesktop && (
              <CalendarButton variant="outline" className={[styles.todayBtn, styles.groupsBtn].join(' ')} onClick={() => { setGrupoInicial(null); setShowGrupos(true); }}>
                <Users size={14} /> {tr('Grupos')}
              </CalendarButton>
            )}

            {!isDesktop && buscaEl}
            {isDesktop && (
              <div className={styles.hdrServicos}>
                {[
                  { k: 'multi', ic: <CopyPlus size={16} />, rot: tr('Seleção múltipla'), sub: tr('Selecione entrada e saída em vários apartamentos para criar uma reserva em grupo'), on: alternarMulti, ativo: multiSel },
                ].filter((x) => visao === 'linha' || x.k !== 'multi').map((s) => (
                  <Liquid key={s.k} interactive><button type="button" className={[styles.hdrServico, styles["hdrServico_" + s.k], s.ativo ? styles.hdrServicoOn : '', 'action', s.ativo ? 'glass-blue' : 'lg-light'].join(" ")} onClick={s.on} title={s.sub} aria-pressed={!!s.ativo}>
                    {s.ic}
                    <span>{s.rot}</span>
                    {s.n > 0 && <SinoContagem n={s.n} />}
                  </button></Liquid>
                ))}
                <div className={styles.glFiltro}>
                  <Liquid interactive><CalendarButton variant="outline" type="button" className={[styles.glRedondo, 'action', 'lg-light'].join(' ')} onClick={() => setFiltroAberto((v) => !v)} aria-expanded={filtroAberto}
                    title={tr('Filtros e visão')} aria-label={tr('Filtros e visão')}>
                    <SlidersHorizontal size={18} />
                    {(catFiltro || visao !== 'linha' || soLivres || soMovimento) && <i />}
                  </CalendarButton></Liquid>
                  {filtroAberto && (
                    <div className={styles.glFiltroPop}>
                      <div className={styles.nrSegmentos} role="group" aria-label={tr('Visão')}>
                        <CalendarButton variant={visao === 'linha' ? 'secondary' : 'ghost'} type="button" aria-pressed={visao === 'linha'} onClick={() => escolherVisao('linha')}>{tr('Linha do tempo')}</CalendarButton>
                        <CalendarButton variant={visao === 'mes' ? 'secondary' : 'ghost'} type="button" aria-pressed={visao === 'mes'} onClick={() => escolherVisao('mes')}>{tr('Mês')}</CalendarButton>
                      </div>
                      <div className={styles.glDatas}>
                        <label className={styles.nrRotulo}>
                          <span>{tr('Categoria')}</span>
                          <select value={catFiltro} onChange={(e) => setCatFiltro(e.target.value)}>
                            <option value="">{tr('Todas')}</option>
                            {categorias.map((c) => <option key={c.id} value={String(c.id)}>{c.nome}</option>)}
                          </select>
                        </label>
                        {visao === 'linha' ? (
                          <>
                            <label className={styles.nrRotulo}>
                              <span>{tr('Só quartos livres')}<Dica texto={tr('Mostra apenas os quartos sem reserva nos dias visíveis da linha do tempo.')} /></span>
                              <input type="checkbox" checked={soLivres} onChange={(e) => setSoLivres(e.target.checked)} />
                            </label>
                            <label className={styles.nrRotulo}>
                              <span>{tr('Entradas e saídas de hoje')}<Dica texto={tr('Mostra apenas os quartos com check-in ou check-out hoje.')} /></span>
                              <input type="checkbox" checked={soMovimento} onChange={(e) => setSoMovimento(e.target.checked)} />
                            </label>
                          </>
                        ) : (
                          <>
                            <label className={styles.nrRotulo}>
                              <span>{tr('Ocupação')}<Dica texto={tr('Mostra a taxa de ocupação e os quartos livres de cada dia, com cor por faixa: verde abaixo de 50%, amarelo até 80% e vermelho acima.')} /></span>
                              <input type="checkbox" checked={verOcupacao} onChange={(e) => setVerOcupacao(e.target.checked)} />
                            </label>
                            <label className={styles.nrRotulo}>
                              <span>{tr('Sazonalidades')}<Dica texto={tr('Marca os dias com sazonalidade ativa nos preços, como feriados e alta temporada.')} /></span>
                              <input type="checkbox" checked={verSazonalidade} onChange={(e) => setVerSazonalidade(e.target.checked)} />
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
                        <div className={styles.nrRotulo}>
                          <span>{tr('Ir para a data')}<Dica texto={tr('Abre a lista de reservas do dia escolhido.')} /></span>
                          <div className={styles.dateCompact}>
                            <DatePicker sobrio mode="single" value={null} placeholder={tr('Escolher data')}
                              onChange={(d) => { if (!d) return; setDayModal({ dateStr: formatDate(d) }); setFiltroAberto(false); }} />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

          </div>
        </div>

        {/* Selection hint */}
        {selStart && !showCreateModal && !selectedReserva && (
          <BalaoCelula anchor={selAncora}>
            <p className={styles.balaoMsg}>
              {tr('Apartamento')} <b>{fmtRoom(selRoom)}</b> · {tr('a partir de')} <b>{fmtDateBR(selStart)}</b>
              <br />{tr('Clique em outra data para definir a saída.')}
            </p>
          </BalaoCelula>
        )}
        {(multiSel || selStart) && !showCreateModal && !selectedReserva && <VeuSelecao alvos={[multiSel ? veuHint : null, veuGrade]} rolagem={gridScrollRef} />}
        {multiSel && (
          <div ref={setVeuHint} className={styles.selHintWrap}>
            <Liquid><div className={[styles.selHint, styles.selHintMulti, 'lg-light'].join(' ')}>
              <CopyPlus size={15} className={styles.selHintIco} aria-hidden="true" />
              <span><strong>{tr('Seleção múltipla')}</strong> <span className={styles.selHintSub}>{tr('Clique na entrada e na saída de cada apartamento')}</span></span>
              <Liquid interactive><CalendarButton variant="outline" type="button" className={[styles.selHintCancelar, 'action', 'lg-light'].join(' ')} title={tr('Sair da seleção múltipla')} onClick={sairMulti}>{tr('Cancelar')}</CalendarButton></Liquid>
            </div></Liquid>
          </div>
        )}
        {multiSel && selecoes.length > 0 && !selStart && !showCreateModal && !selectedReserva && (
          <BalaoCelula anchor={multiAncora} interativo>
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
        <div ref={setVeuGrade} className={[styles.gridScrollWrap, multiSel ? styles.gridTravada : ''].join(' ')} style={{ '--left-w': `${leftW}px` }}>
          {!loading && (
            <>
              <Liquid interactive><CalendarButton variant="ghost" type="button"
                className={`${styles.dayNavBtn} ${styles.dayNavBtnLeft} action lg-light`}
                onClick={() => shiftDay(-1)}
                title={tr('Dia anterior')}
              >
                <ChevronLeft size={16} />
              </CalendarButton></Liquid>
              <Liquid interactive><CalendarButton variant="ghost" type="button"
                className={`${styles.dayNavBtn} ${styles.dayNavBtnRight} action lg-light`}
                onClick={() => shiftDay(1)}
                title={tr('Próximo dia')}
              >
                <ChevronRight size={16} />
              </CalendarButton></Liquid>
            </>
          )}
        <div className={styles.gridScroll} ref={gridScrollRef}>
          {loading ? (
            <EsqueletoGrade leftW={leftW} />
          ) : (
            <>
              <div className={styles.dayHeaderRow} style={{ width: gridTotalW }}>
                <div className={styles.cornerCell} style={{ width: leftW, height: HDR_H }} />
                {days.map((day, idx) => {
                  const dStr      = daysStr[idx];
                  const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                  const isToday   = dStr === todayStr;
                  const weekday   = day.toLocaleDateString(locale(), { weekday: 'short' }).replace('.', '');
                  return (
                    <div key={idx}
                      className={[styles.dayHeader, isWeekend ? styles.dayHeaderWeekend : '', isToday ? styles.dayHeaderToday : '', dStr === (dayModal?.dateStr ?? todayStr) ? styles.dayHeaderSel : ''].join(' ')}
                      style={{ width: cellW, height: HDR_H }}
                      onClick={multiSel ? undefined : () => setDayModal({ dateStr: dStr })}
                      title={tr('Ver reservas — {{v0}}', { v0: fmtDateBR(dStr) })}
                    >
                      <span className={[styles.dayWeekday, isToday ? styles.dayWeekdayToday : ''].join(' ')}>
                        {weekday.charAt(0).toUpperCase() + weekday.slice(1)}
                      </span>
                      <span className={[styles.dayNum, isToday ? styles.dayNumToday : ''].join(' ')}>
                        {day.getDate()}
                      </span>
                    </div>
                  );
                })}
              </div>

              {categoriasVisiveis.map((cat) => {
                const isCollapsed = !!collapsedCats[cat.id];
                return (
                  <div key={cat.id}>
                    <div className={styles.catRow} style={{ width: gridTotalW, height: CAT_H }}
                      onClick={multiSel ? undefined : () => setCollapsedCats((p) => ({ ...p, [cat.id]: !p[cat.id] }))}>
                      <div className={styles.catLabel} style={{ width: leftW }}>
                        <ChevronDown size={11} className={`${styles.chevronIcon}${isCollapsed ? ' ' + styles.collapsed : ''}`} />
                        {cat.nome}{(() => { const max = Math.max(0, ...cat.quartos.map((q) => roomPaxMap[q] ?? 0)); return max ? `, ${tr('até {{n}} pessoas', { n: max })}` : ''; })()}
                      </div>
                      {days.map((_, i) => <div key={i} className={styles.catCell} style={{ width: cellW }} />)}
                    </div>

                    {!isCollapsed && cat.quartos.map((room) => (
                      <div key={room} data-room={room} className={styles.roomRow} style={{ width: gridTotalW, height: ROOM_H }}>
                        <button className={styles.roomLabel} style={{ width: leftW, height: ROOM_H }}
                          onClick={multiSel ? undefined : () => setRoomModal({ room })}
                          title={tr('Histórico quarto {{v0}}{{v1}}', { v0: fmtRoom(room), v1: roomDescMap[room] ? ` – ${roomDescMap[room]}` : '' })}>
                          <span className={styles.roomNum}>{fmtRoom(room)}</span>
                        </button>
                        <div className={styles.roomCells} onMouseMove={(e) => handleRoomMouseMove(e, room)}>
                          {days.map((day, idx) => {
                            const dStr      = daysStr[idx];
                            const isWeekend = day.getDay() === 0 || day.getDay() === 6;
                            const isToday   = dStr === todayStr;
                            const isSel     = isCellSelected(room, dStr);
                            const selIni    = selRoom === room && selStart === dStr;
                            const multiIdx  = multiSel ? selecoes.findIndex((x) => x.room === room && x.start === dStr) : -1;
                            return (
                              <div key={idx}
                                className={[styles.cell, isWeekend ? styles.cellWeekend : '', isToday ? styles.cellToday : '', isSel ? styles.cellSelected : '', (selIni || multiIdx >= 0) ? styles.cellSelIni : '', dStr < todayStr ? styles.cellPassado : styles.cellClickable].join(' ')}
                                style={{ width: cellW, height: ROOM_H, flexShrink: 0 }}
                                onClick={() => handleCellClick(room, dStr)}
                              >
                                {selIni && <span ref={setSelAncora} className={styles.selAncora} aria-hidden="true" />}
                                {multiSel && selecoes.length > 0 && selecoes[selecoes.length - 1].room === room && selecoes[selecoes.length - 1].end === dStr && <span ref={setMultiAncora} className={styles.selAncora} aria-hidden="true" />}
                                {(selIni || multiIdx >= 0) && (
                                  <CalendarButton variant="outline" type="button" className={styles.cellCancelar}
                                    title={tr('Cancelar seleção')} aria-label={tr('Cancelar seleção')}
                                    onClick={(e) => { e.stopPropagation(); if (selIni) limparSel(); else setSelecoes((p) => p.filter((_, i) => i !== multiIdx)); }}>
                                    {tr('Cancelar')}
                                  </CalendarButton>
                                )}
                              </div>
                            );
                          })}
                          <div className={styles.barsLayer}>{renderBars(room)}</div>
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
      <div className={styles.listaFundo} onMouseDown={(e) => { if (e.target !== e.currentTarget) return; setDayModal(null); setRoomModal(null); setShowGrupos(false); setGrupoInicial(null); setStatusModalFilter(null); }}>
        <div ref={setSlotLista} className={[styles.slotLista, statusModalFilter ? '' : styles.slotListaEstreita].join(' ')} />
      </div>
      </div>
      {/* Modals */}
      {selectedReserva && isDesktop && <ReservaModal inline saindo={fechandoReserva} key={selectedReserva.id} reserva={selectedReserva} onVoltar={reservaDoGrupo && (showGrupos || showOrcamentos) ? true : null} onClose={() => { setFechandoReserva(true); setTimeout(() => { setSelectedReserva(null); setReservaDoGrupo(false); setDragEditValues(null); setFechandoReserva(false); }, 200); }} onCancel={handleCancelReserva} onActivate={handleActivateReserva} onMoverPernoite={handleMoverPernoite} onUpdate={handleUpdateReserva} onSync={handleSyncReserva} carregarDetalhes onAprovarSolicitacao={abrirAprovacao} onNotify={notify} categorias={categorias} tiposPagamento={tiposPagamento} roomDescMap={roomDescMap} dragValues={dragEditValues} onApprove={handleApproveSolicitacao} onReject={handleRejectSolicitacao} onAusente={handleMarcarAusente} reservas={allReservas} />}
      {showCreateModal && (
        <CreateModal key={createInit.kind ?? 'reserva'}
          forceOrcamento={createInit.kind === 'orcamento'} forceSolicitacao={createInit.kind === 'solicitacao'} forcePernoite={createInit.kind === 'pernoite'}
          onKind={(kind) => setCreateInit((p) => ({ ...p, kind }))}
          initialRoom={createInit.room} initialStart={createInit.start} initialEnd={createInit.end} initialAvailable={createInit.available}
          reservas={allReservas} onClose={() => setShowCreateModal(false)} onSave={async (r) => { await handleSaveNew(r); setListaKey((k) => k + 1); }} onNotify={notify} categorias={categorias} tiposPagamento={tiposPagamento} roomDescMap={roomDescMap}
          initialGrupo={createInit.grupo ?? null} initialSelecoes={createInit.selecoes ?? null} />
      )}
      {confirmarSol && (
        <CreateModal confirmar={confirmarSol}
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
      <JanelaCtx.Provider value={isDesktop ? slotLista : null}>
      {dayModal && (
        <DayModal dateStr={dayModal.dateStr} lista={diaSel.lista} loading={diaSel.loading} onClose={() => setDayModal(null)} categorias={categorias} grupoNomes={grupoNomes} onAbrirGrupo={(gid) => { setGrupoInicial(gid); setShowGrupos(true); }}
          onSelectReserva={(r) => setSelectedReserva(r)} />
      )}
      </JanelaCtx.Provider>
      <JanelaCtx.Provider value={isDesktop ? slotLista : null}>
        {roomModal && <RoomModal room={roomModal.room} onClose={() => setRoomModal(null)} categorias={categorias} onSelectReserva={(r) => { if (!isDesktop) setRoomModal(null); setSelectedReserva(r); }} />}
      </JanelaCtx.Provider>
      <JanelaCtx.Provider value={isDesktop ? slotLista : null}>
      {showGrupos && (
        <GruposModal
          key={grupoInicial ?? 'lista'}
          grupoInicial={grupoInicial}
          refreshKey={gruposRefreshKey}
          tiposPagamento={tiposPagamento}
          onClose={() => { setShowGrupos(false); setGrupoInicial(null); }}
          onNotify={notify}
          onAprovarGrupo={abrirAprovacao}
          onPeriodoAlterado={loadReservas}
          onSelectReserva={(r) => { setSelectedReserva(r); setReservaDoGrupo(true); }}
          onNovaReservaGrupo={(grupoId, periodo) => {
            setShowGrupos(false);
            setGrupoInicial(null);
            setCreateInit({
              room: null,
              start: periodo?.dataInicio ?? null,
              end:   periodo?.dataFim    ?? null,
              available: null,
              grupo: grupoId,
            });
            setShowCreateModal(true);
          }}
        />
      )}
      </JanelaCtx.Provider>
      <JanelaCtx.Provider value={isDesktop ? slotLista : null}>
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
      <JanelaCtx.Provider value={isDesktop ? slotEsq : null}>
      {showOrcamentos && (
        <OrcamentosModal key={listaKey}
          onClose={() => setShowOrcamentos(false)}
          categorias={categorias}
          tiposPagamento={tiposPagamento}
          reservas={allReservas}
          roomDescMap={roomDescMap}
          onSave={handleSaveNew}
          onSelectReserva={(r) => { setSelectedReserva(r); setReservaDoGrupo(true); }}
          onNotify={notify}
          onAlterado={loadReservas}
          naAba={isDesktop}
          onCount={setOrcCount} buscaExterna={searchTerm}
        />
      )}
      </JanelaCtx.Provider>
      <JanelaCtx.Provider value={isDesktop ? slotEsq : null}>
      {showSolicitacoes && (
        <SolicitacoesModal key={listaKey} onClose={() => setShowSolicitacoes(false)}
          onSelectReserva={(r) => setSelectedReserva(r)}
          onAprovar={abrirAprovacao} naAba={isDesktop} buscaExterna={searchTerm} />
      )}
      </JanelaCtx.Provider>
      {selectedReserva && !isDesktop && <ReservaModal key={selectedReserva.id} reserva={selectedReserva} onClose={() => { setSelectedReserva(null); setDragEditValues(null); }} onCancel={handleCancelReserva} onActivate={handleActivateReserva} onMoverPernoite={handleMoverPernoite} onUpdate={handleUpdateReserva} onSync={handleSyncReserva} carregarDetalhes onAprovarSolicitacao={abrirAprovacao} onNotify={notify} categorias={categorias} tiposPagamento={tiposPagamento} roomDescMap={roomDescMap} dragValues={dragEditValues} onApprove={handleApproveSolicitacao} onReject={handleRejectSolicitacao} onAusente={handleMarcarAusente} reservas={allReservas} />}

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
            <DollarSign size={13} />
            {tr('Adicionar Pagamento')}
          </CalendarButton>
          <CalendarButton variant="outline" className={styles.selectionBtnCancel} onClick={exitSelectionMode}>
            <X size={13} />
            {tr('Cancelar')}
          </CalendarButton>
        </div>
      )}

      {/* Por quarto: seleção do quarto + pagamento lado a lado */}
      {showPagQuartoPicker && (() => {
        const ladoALado = pagQuartoAlvo != null && showPagMultiploModal;
        return (
        <Modal open onClose={exitSelectionMode} size="sm"
          title={<><DollarSign size={15} /> {tr('Selecione o quarto')}</>}
          containerStyle={ladoALado && winWide
            ? { transform: 'translateX(calc(-50% - 10px))', transition: 'transform 0.25s cubic-bezier(0.2,0.8,0.2,1)' }
            : (ladoALado ? { marginTop: 'clamp(8px, 3vh, 24px)' } : undefined)}
          backdropStyle={ladoALado && !winWide ? { alignItems: 'flex-start' } : undefined}  /* lista de quartos em cima */
          footer={<div className={styles.footerRight}><CalendarButton as={Button} variant="outline" baseVariant="secondary" onClick={exitSelectionMode}>{tr('Fechar')}</CalendarButton></div>}
        >
          <div className={styles.dayRoomList}>
            {allReservas.filter((r) => reservasSelecionadas.has(r.id)).map((r) => {
              const pendente = Math.max(0, (r.valorTotal ?? 0) - (r.totalPago ?? 0));
              const alvo = pagQuartoAlvo?.id === r.id;
              return (
                <div key={r.id}
                  className={styles.dayRoomRow}
                  style={alvo ? { outline: '2px solid var(--violet)', outlineOffset: '-1px' } : undefined}
                  onClick={() => { setPagQuartoAlvo(r); setShowPagMultiploModal(true); }}>
                  <div className={[styles.dayRoomBadge, styles[`dayRoomBadge_${r.status}`]].join(' ')}>{fmtRoom(r.quarto)}</div>
                  <div className={styles.searchDropInfo}>
                    <div className={styles.searchDropName}>{r.titularNome}</div>
                    <div className={styles.searchDropMeta}>{tr('Total')} {fmtBRL(r.valorTotal)} {tr('· Pendente')} {fmtBRL(pendente)}</div>
                  </div>
                  <ChevronRight size={14} style={{ color: alvo ? 'var(--violet)' : 'var(--text-2)', flexShrink: 0 }} />
                </div>
              );
            })}
          </div>
        </Modal>
        );
      })()}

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
        valorTotal={pagQuartoAlvo ? (pagQuartoAlvo.valorTotal ?? 0) : pagMultiploValorTotal}
        valorPago={pagQuartoAlvo ? (pagQuartoAlvo.totalPago ?? 0) : pagMultiploValorPago}
        containerStyle={pagQuartoAlvo
          ? (winWide
              ? { transform: 'translateX(calc(50% + 10px))', animation: 'none', pointerEvents: 'auto' }
              : { marginBottom: 'clamp(8px, 3vh, 24px)', pointerEvents: 'auto' })
          : undefined}
        backdropStyle={pagQuartoAlvo
          ? (winWide
              ? { background: 'transparent', backdropFilter: 'none', WebkitBackdropFilter: 'none', pointerEvents: 'none' }
              : { background: 'transparent', backdropFilter: 'none', WebkitBackdropFilter: 'none', pointerEvents: 'none', alignItems: 'flex-end' })  /* pagamento embaixo */
          : undefined}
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
                setEscolhaGrupo(null);
                setSelectedReserva(null);
                setGrupoInicial(gid);
                setShowGrupos(true);
              }}>
              {tr('Ver grupo')}
            </CalendarButton>
            <CalendarButton variant="primary" type="button" className={[styles.balaoBtn, styles.balaoBtnOk].join(' ')}
              onClick={() => { const r = escolhaGrupo.reserva; setEscolhaGrupo(null); setSelectedReserva(r); }}>
              {tr('Ver reserva')}
            </CalendarButton>
          </div>
        </Balao>
      )}

      {/* ── Floating action panel ── */}
      {!isDesktop && !selectedReserva && !showCreateModal && !showOrcamentos && !showSolicitacoes && !showGrupos && !dayModal && !showMonthPicker && !roomModal && !pagamentoModoAtivo && <div className={styles.floatPanel}>
        <CalendarButton variant="primary" className={[styles.floatBtn, styles.floatBtnPrimary].join(' ')} onClick={() => { setCreateInit({ room: null, start: null, end: null, available: null }); setShowCreateModal(true); }}>
          <Plus size={15} />
          <span>{tr('Nova Reserva')}</span>
        </CalendarButton>

        {/* Mobile-only toggle */}
        <CalendarButton variant="ghost"
          className={[styles.floatBtn, styles.floatToggleMobile, floatExpanded ? styles.floatBtnActive : ''].join(' ')}
          onClick={() => setFloatExpanded((v) => !v)}
        >
          {floatExpanded ? <X size={14} /> : <SlidersHorizontal size={14} />}
          <span>{floatExpanded ? tr('Fechar') : tr('Mais opções')}</span>
        </CalendarButton>

        {/* Secondary buttons — always visible on desktop, toggled on mobile */}
        <div className={[styles.floatSecondary, floatExpanded ? styles.floatSecondaryOpen : ''].join(' ')}>
          <div className={styles.floatDivider} />

          <div className={styles.floatBtnWrap} ref={statusFilterRef}>
            <CalendarButton variant="outline"
              className={[styles.floatBtn, showStatusFilter ? styles.floatBtnActive : ''].join(' ')}
              onClick={() => setShowStatusFilter((v) => !v)}
            >
              <SlidersHorizontal size={15} />
              <span>{tr('Filtrar Status')}</span>
            </CalendarButton>
            {showStatusFilter && (
              <div className={styles.floatFilterDrop}>
                {STATUS_FILTER_OPTIONS.map(([key, label]) => (
                  <CalendarButton variant="ghost" key={key} className={styles.floatFilterRow}
                    onClick={() => { setStatusModalFilter({ key, label }); setShowStatusFilter(false); }}>
                    <span className={[styles.statusDot, styles[`status_${key}`]].join(' ')} />
                    {label}
                  </CalendarButton>
                ))}
              </div>
            )}
          </div>

          <div className={styles.floatDivider} />

          <div className={styles.floatBtnWrap}>
            <CalendarButton variant="outline" className={styles.floatBtn} onClick={() => setShowOrcamentos(true)}>
              <FileText size={15} />
              <span>{tr('Orçamentos')}</span>
            </CalendarButton>
          </div>

          <div className={styles.floatBtnWrap}>
            <CalendarButton variant="outline" className={styles.floatBtn} onClick={() => setShowSolicitacoes(true)}>
              <Inbox size={15} />
              <span>{tr('Solicitações')}</span>
              {solicitadasCount > 0 && <SinoContagem n={solicitadasCount} />}
            </CalendarButton>
          </div>
        </div>
      </div>}
    </div>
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
