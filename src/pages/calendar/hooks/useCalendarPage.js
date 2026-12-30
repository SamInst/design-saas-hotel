import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { gerarVoucherReserva } from '../shared/gerarVoucherReserva';
import { reservaApi, quartoApi, quartoCategoriApi, enumApi, userStorage, orcamentoApi, hospedagemApi } from '../../../services/api';
import { useCalendarSocket } from '../../../hooks/useCalendarSocket';
import styles from '../BookingCalendar.module.css';
import { tr, locale } from '../../../i18n';
import { toBrDate, formatDate, addDays, diffDays } from '../utils/dateUtils';
import { normalizeStr, fmtRoom } from '../utils/formatters';
import { isPagamentoPendente, normalizeReserva, tiposDaCategoria, lerVisaoCalendario } from '../utils/reservaUtils';
import { VISIBLE_DAYS } from '../constants/calendarConstants';
import { useReservasDoDia } from './useReservasDoDia';

export function useCalendarPage() {
  const today    = new Date(); today.setHours(0, 0, 0, 0);
  const todayStr = formatDate(today);

  const [reservas,       setReservas]       = useState([]);
  const [categorias,     setCategorias]     = useState([]);
  const [roomDescMap,    setRoomDescMap]    = useState({}); // { [roomId]: descricao }
  const [roomPaxMap,     setRoomPaxMap]     = useState({}); // { [roomId]: quantidade_pessoas }
  const [loading,        setLoading]        = useState(true);
  const [tiposPagamento, setTiposPagamento] = useState([]);
  const [visao, setVisao] = useState(lerVisaoCalendario);
  const [filtroAberto, setFiltroAberto] = useState(false);
  const [catFiltro, setCatFiltro] = useState('');
  const [soLivres, setSoLivres] = useState(false);
  const [soMovimento, setSoMovimento] = useState(false);
  const [verOcupacao, setVerOcupacao] = useState(true);
  const [verSazonalidade, setVerSazonalidade] = useState(true);
  const [sazonalidadesCal, setSazonalidadesCal] = useState(null);
  const [listaKey, setListaKey] = useState(0);
  const [slotFolha, setSlotFolha] = useState(null);
  const [slotLista, setSlotLista] = useState(null);
  const [viewDate,    setViewDate]    = useState(() => { const d = new Date(today); d.setDate(d.getDate() - 1); return d; });
  const [collapsedCats,   setCollapsedCats]   = useState({});
  const [selectedReserva, setSelectedReserva] = useState(null);
  const [reservaDoGrupo, setReservaDoGrupo] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createInit,      setCreateInit]      = useState({ room: null, start: null, end: null, available: null });
  const [searchTerm,      setSearchTerm]      = useState('');
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const [remoteSearchResults, setRemoteSearchResults] = useState([]);
  const [remoteSearchLoading, setRemoteSearchLoading] = useState(false);
  const [showSolicitacoes,   setShowSolicitacoes]   = useState(false);
  const [showGrupos,         setShowGrupos]         = useState(false);
  const [gruposRefreshKey,   setGruposRefreshKey]   = useState(0);
  const [grupoNomes,         setGrupoNomes]         = useState({}); // { [grupo_id]: responsável }
  const [showOrcamentos,     setShowOrcamentos]     = useState(false);
  const [pagamentoModoAtivo,   setPagamentoModoAtivo]   = useState(false);
  const [reservasSelecionadas, setReservasSelecionadas] = useState(new Set());
  const [showPagMultiploModal, setShowPagMultiploModal] = useState(false);
  const [pagMultiploSaving,    setPagMultiploSaving]    = useState(false);
  const [pagMultiploModo,      setPagMultiploModo]      = useState('unico'); // 'unico' | 'por_quarto'
  const [showPagQuartoPicker,  setShowPagQuartoPicker]  = useState(false);
  const [pagQuartoAlvo,        setPagQuartoAlvo]        = useState(null); // reserva escolhida (por quarto)
  const [winWide,              setWinWide]              = useState(typeof window !== 'undefined' ? window.innerWidth >= 1080 : true);
  const [slotDir, setSlotDir] = useState(null);
  const [slotEsq, setSlotEsq] = useState(null);
  const [orcCount, setOrcCount] = useState(null);
  useEffect(() => {
    orcamentoApi.buscar({}).then((d) => setOrcCount(Array.isArray(d) ? d.length : 0)).catch(() => {});
  }, []);
  const [fechandoReserva, setFechandoReserva] = useState(false);
  const gridScrollRef = useRef(null);
  const [gridW, setGridW] = useState(0);
  const gridRoRef = useRef(null);
  useEffect(() => {
    const el = gridScrollRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return undefined;
    if (gridRoRef.current?.el === el) return undefined;
    gridRoRef.current?.ro.disconnect();
    const ro = new ResizeObserver(() => setGridW(el.clientWidth));
    gridRoRef.current = { el, ro };
    ro.observe(el);
    setGridW(el.clientWidth);
    return undefined;
  });
  useEffect(() => () => gridRoRef.current?.ro.disconnect(), []);
  const [novasIds, setNovasIds] = useState(() => new Set());
  const [focoNova, setFocoNova] = useState(null);
  const [isDesktop, setIsDesktop] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const h = (e) => setIsDesktop(e.matches);
    mq.addEventListener('change', h);
    return () => mq.removeEventListener('change', h);
  }, []);
  const [winMobile,            setWinMobile]            = useState(typeof window !== 'undefined' ? window.innerWidth <= 600 : false);
  const [escolhaGrupo,         setEscolhaGrupo]         = useState(null); // { reserva, anchor }
  const [grupoInicial,         setGrupoInicial]         = useState(null);
  const [solicitacoes,       setSolicitacoes]       = useState([]);
  const [dayModal,        setDayModal]        = useState(null);
  const [dayRefreshKey,   setDayRefreshKey]   = useState(0);
  const diaHoje = useReservasDoDia(todayStr, dayRefreshKey);
  const diaSel  = useReservasDoDia(dayModal?.dateStr ?? null, dayRefreshKey);
  const [showMonthPicker, setShowMonthPicker] = useState(false);
  const [pickerYear,      setPickerYear]      = useState(() => new Date().getFullYear());
  const [roomModal, setRoomModal] = useState(null);
  const [selRoom,   setSelRoom]   = useState(null);
  const [selStart,  setSelStart]  = useState(null);
  const [selHover,  setSelHover]  = useState(null);
  // Seleção múltipla: cada par de cliques (entrada → saída) vira um quarto/período da reserva em grupo.
  const [multiSel,  setMultiSel]  = useState(false);
  const [veuHint, setVeuHint] = useState(null);
  const [veuGrade, setVeuGrade] = useState(null);
  const [selAncora, setSelAncora] = useState(null);
  const [multiAncora, setMultiAncora] = useState(null);
  const sairMulti = () => { limparSel(); setSelecoes([]); setMultiSel(false); };
  const [selecoes,  setSelecoes]  = useState([]); // [{ room, start, end }]
  const limparSel = () => { setSelRoom(null); setSelStart(null); setSelHover(null); };
  const alternarMulti = () => { limparSel(); setSelecoes([]); setMultiSel((v) => !v); };
  const criarGrupoSelecao = () => {
    if (selecoes.length < 2) return;
    limparSel();
    setCreateInit({ room: null, start: null, end: null, available: null, selecoes: [...selecoes] });
    setShowCreateModal(true);
  };
  // Clique fora da gaveta da direita: fecha a de cima (o calendário ao fundo não recebe o clique).
  const fecharGavetaPorFora = (e) => {
    if (e.target !== e.currentTarget) return;
    const topo = e.currentTarget.lastElementChild;
    const sel = '.' + styles.rcCloseBtn;
    const btn = topo?.querySelector(sel) ?? e.currentTarget.querySelector(sel);
    if (btn) btn.click();
    else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  };
  const [dragState, setDragState] = useState(null);
  const [ghostDrag, setGhostDrag] = useState(null);
  const [notif,       setNotif]       = useState(null);

  const lastHoverRef        = useRef(null);
  const searchRef           = useRef(null);
  const monthPickerRef      = useRef(null);
  const dragJustHappenedRef = useRef(false);
  const [dragEditValues,   setDragEditValues]   = useState(null); // { quarto, checkin, checkout }

  const notify = useCallback((msg, type = 'success') => {
    setNotif({ message: msg, type });
    setTimeout(() => setNotif(null), 3500);
  }, []);

  useEffect(() => { enumApi.tipoPagamento().then(setTiposPagamento).catch(() => {}); }, []);

  // ── Load categories + rooms, then cross-reference ────────────────────────
  useEffect(() => {
    Promise.all([
      quartoCategoriApi.listar({ size: 900 }),
      quartoApi.listar({ size: 900 }),
    ]).then(([catRes, roomRes]) => {
      const catList  = Array.isArray(catRes)  ? catRes  : (catRes?.content  ?? []);
      const roomList = Array.isArray(roomRes) ? roomRes : (roomRes?.content ?? []);

      const descMap = {};
      const paxMap  = {};
      roomList.forEach((r) => {
        if (!r.id) return;
        descMap[r.id] = r.descricao ?? '';
        paxMap[r.id]  = r.quantidade_pessoas ?? r.quantidadePessoas ?? null;
      });
      setRoomDescMap(descMap);
      setRoomPaxMap(paxMap);

      setCategorias(
        catList
          .map((c) => {
            // First try quartos embedded in category response
            let quartos = (c.quartos ?? []).map((q) => q.id ?? q);
            // Fall back: filter rooms list by categoriaId
            if (!quartos.length) {
              quartos = roomList
                .filter((r) => (r.categoriaId ?? r.categoria?.id) === c.id)
                .map((r) => r.id);
            }
            return {
              id: c.id,
              nome: c.nome,
              quartos,
              checkin:  c.hora_checkin  ?? c.checkin  ?? null,
              checkout: c.hora_checkout ?? c.checkout ?? null,
              tipos:    tiposDaCategoria(c),
            };
          })
          .filter((c) => c.quartos.length > 0),
      );
    }).catch(() => {});
  }, []);

  const flattenReservas = (data) => {
    const groups = Array.isArray(data) ? data : [];
    const seenIds = new Set();
    const flat = [];
    for (const group of groups) {
      for (const r of (group.reservas ?? [])) {
        if (!seenIds.has(r.id)) { seenIds.add(r.id); flat.push(r); }
      }
    }
    return flat.map(normalizeReserva).filter((r) => r.dataInicio);
  };

  const flatAndNorm = (arr) => {
    const items = Array.isArray(arr) ? arr : [];
    const seen = new Set();
    const out = [];
    for (const r of items) {
      if (!seen.has(r.id)) { seen.add(r.id); out.push(normalizeReserva(r)); }
    }
    return out.filter((r) => r.dataInicio);
  };

  // Só a troca de mês mostra o esqueleto; as demais recargas (WebSocket, ações) trocam os
  // dados no lugar, sem desmontar a grade — o calendário não perde a posição de rolagem.
  const loadReservas = async ({ esqueleto = false } = {}) => {
    // Uma chamada só: tudo que cruza o mês exibido e o seguinte (inclui quem entrou no mês anterior).
    const ano = viewDate.getFullYear();
    const mes = viewDate.getMonth();
    const inicio = toBrDate(formatDate(new Date(ano, mes, 1)));
    const fim    = toBrDate(formatDate(new Date(ano, mes + 2, 1)));
    const hoje = new Date();
    const desdeSolicitadas = toBrDate(formatDate(new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - 30)));
    const solicitadasReq = hospedagemApi.calendario({ status: 'RESERVA_SOLICITADA', inicio: desdeSolicitadas });

    if (esqueleto) setLoading(true);
    try {
      const data = await hospedagemApi.calendario({ status: ['RESERVA_ATIVA', 'PERNOITE_ATIVO', 'PERNOITE_FINALIZADO'], inicio, fim });
      setReservas(flatAndNorm(data));
      if (showGrupos) setGruposRefreshKey((k) => k + 1);
    } catch (_) {
      // ignore load failures here
    } finally {
      setLoading(false);
    }

    try {
      const data = await solicitadasReq;
      const flat = Array.isArray(data) ? data : [];
      const seen = new Set();
      const deduped = [];
      for (const r of flat) {
        if (!seen.has(r.id)) { seen.add(r.id); deduped.push(normalizeReserva(r)); }
      }
      setSolicitacoes(deduped.filter((r) => r.dataInicio));
    } catch (_) {
      // ignore solicitacoes load failures here
    }
  };

  // Sempre que as reservas mudam (qualquer ação: ativar, hospedar, pagar, cancelar…),
  // sinaliza o DayModal aberto para recarregar sua própria lista.
  const pularRefreshDia = useRef(false);
  useEffect(() => {
    if (pularRefreshDia.current) { pularRefreshDia.current = false; return; }
    setDayRefreshKey((v) => v + 1);
  }, [reservas]);

  // ── Reload reservations when month/year changes ───────────────────────────
  useEffect(() => {
    const mes = viewDate.getMonth() + 1;
    const ano = viewDate.getFullYear();

    // The 31-day window almost always spans into the next month, so fetch both
    const nextMonthDate = new Date(ano, mes, 1);
    const nextMes = nextMonthDate.getMonth() + 1;
    const nextAno = nextMonthDate.getFullYear();

    // Main calendar: RESERVA_ATIVA por mês/ano
    loadReservas({ esqueleto: true });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewDate.getMonth(), viewDate.getFullYear()]);

  // ── Real-time: recarrega quando outro usuário altera uma reserva ──────────
  // O servidor faz broadcast via WebSocket após qualquer mutação no calendário.
  // Recarregamos com debounce para agrupar rajadas (ex.: reserva em grupo).
  const wsReloadTimer = useRef(null);
  useCalendarSocket(() => {
    clearTimeout(wsReloadTimer.current);
    wsReloadTimer.current = setTimeout(() => { loadReservas(); }, 400);
  });

  // Close search dropdown on outside click
  useEffect(() => {
    const h = (e) => { if (searchRef.current && !searchRef.current.contains(e.target)) setShowSearchDropdown(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  // Close month picker on outside click
  useEffect(() => {
    if (!showMonthPicker) return;
    const h = (e) => { if (e.target.closest?.('[data-datepicker-pop]')) return; if (monthPickerRef.current && !monthPickerRef.current.contains(e.target)) setShowMonthPicker(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [showMonthPicker]);

  // Remote search — single request without mes/ano to cover all months
  useEffect(() => {
    const term = searchTerm.trim();
    if (term.length < 2) { setRemoteSearchResults([]); setRemoteSearchLoading(false); return; }
    setRemoteSearchLoading(true);
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const data = await hospedagemApi.buscar({ status: 'RESERVA_ATIVA', nomeTitular: term });
        if (cancelled) return;
        const flat = Array.isArray(data) ? data : [];
        const seen = new Set();
        const results = [];
        for (const r of flat) {
          if (!seen.has(r.id)) { seen.add(r.id); results.push(normalizeReserva(r)); }
        }
        setRemoteSearchResults(results.filter((r) => r.dataInicio));
      } catch { /* ignore */ } finally {
        if (!cancelled) setRemoteSearchLoading(false);
      }
    }, 600);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [searchTerm]);

  const days        = Array.from({ length: VISIBLE_DAYS }, (_, i) => { const d = new Date(viewDate); d.setDate(d.getDate() + i); return d; });
  const daysStr     = days.map((d) => formatDate(d));
  const firstDayStr = daysStr[0];
  const lastDayStr  = daysStr[daysStr.length - 1];

  const shiftMonth = (delta) => {
    setViewDate((d) => {
      const target = new Date(d.getFullYear(), d.getMonth() + delta, 1);
      const isCurrent = target.getFullYear() === today.getFullYear() && target.getMonth() === today.getMonth();
      if (isCurrent) { const y = new Date(today); y.setDate(y.getDate() - 1); return y; }
      return target;
    });
  };

  const goToToday = () => {
    const d = new Date(today); d.setDate(d.getDate() - 1); setViewDate(d);
    gridScrollRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
    // A box esquerda volta para as reservas de hoje, recarregadas.
    setDayModal(null); setRoomModal(null); setStatusModalFilter(null); setShowGrupos(false); setGrupoInicial(null);
    setShowOrcamentos(false); setShowSolicitacoes(false);
    setSearchTerm(''); setRemoteSearchResults([]);
    setDayRefreshKey((v) => v + 1);
  };

  const shiftDay = (delta) => { setViewDate((d) => { const n = new Date(d); n.setDate(n.getDate() + delta); return n; }); };

  const monthLabel = viewDate.toLocaleDateString(locale(), { month: 'long', year: 'numeric' });

  const searchNorm = normalizeStr(searchTerm.trim());

  // Calendar always shows all reservations regardless of search
  const [showStatusFilter,   setShowStatusFilter]   = useState(false);
  const [statusModalFilter,  setStatusModalFilter]  = useState(null); // { key, label }
  const statusFilterRef = useRef(null);
  const [floatExpanded,      setFloatExpanded]      = useState(false);

  useEffect(() => {
    const h = (e) => { if (statusFilterRef.current && !statusFilterRef.current.contains(e.target)) setShowStatusFilter(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const allReservas = [...reservas, ...solicitacoes];

  // Responsável do grupo (grupo_reserva.descricao) só vem em GET /hospedagem/grupos.
  const gruposVisiveis = [...new Set(allReservas.map((r) => r.grupo_id).filter((g) => g != null))].sort().join(',');
  useEffect(() => {
    if (!gruposVisiveis) return;
    hospedagemApi.listarGrupos()
      .then((list) => setGrupoNomes(Object.fromEntries((Array.isArray(list) ? list : [])
        .filter((g) => g.descricao).map((g) => [g.grupo_id, g.descricao]))))
      .catch(() => {});
  }, [gruposVisiveis, gruposRefreshKey]);
  const filteredReservas = allReservas;

  const searchResults = searchNorm.length >= 2
    ? allReservas.filter((r) =>
        normalizeStr(r.titularNome).includes(searchNorm) ||
        (r.empresaNome && normalizeStr(r.empresaNome).includes(searchNorm)) ||
        (r.pessoasOrcamento ?? []).some((p) => normalizeStr(p.nome).includes(searchNorm))
      ).slice(0, 8)
    : [];

  // Remote results grouped by month for the dropdown separator
  const remoteSearchByMonth = (() => {
    if (!remoteSearchResults.length) return [];
    const groups = {};
    for (const r of remoteSearchResults) {
      const d = new Date(r.dataInicio + 'T00:00:00');
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString(locale(), { month: 'long', year: 'numeric' });
      if (!groups[key]) groups[key] = { key, label, items: [] };
      groups[key].items.push(r);
    }
    return Object.values(groups).sort((a, b) => a.key.localeCompare(b.key));
  })();

  const navigateToReserva = (r) => {
    if (!isDesktop) { setSearchTerm(''); setShowSearchDropdown(false); setRemoteSearchResults([]); }
    setSelectedReserva(r);
  };

  const solicitadasCount = solicitacoes.length;
  const allRooms         = categorias.flatMap((c) => c.quartos);

  const { pagMultiploValorTotal, pagMultiploValorPago, pagMultiploLastPayer } = useMemo(() => {
    if (reservasSelecionadas.size === 0) return { pagMultiploValorTotal: 0, pagMultiploValorPago: 0, pagMultiploLastPayer: null };
    const selecionadas = allReservas.filter((r) => reservasSelecionadas.has(r.id));
    // Deduplicate payments by UUID — the same payment can be linked to multiple reservations
    const seen = new Map(); // id → { valor, nomePagador, dataRegistro }
    for (const r of selecionadas) {
      for (const p of (r.pagamentos ?? [])) {
        if (!p.cancelado && !seen.has(p.id)) seen.set(p.id, p);
      }
    }
    const uniquePags = Array.from(seen.values());
    uniquePags.sort((a, b) => (b.dataRegistro ?? '').localeCompare(a.dataRegistro ?? ''));
    return {
      pagMultiploValorTotal: selecionadas.reduce((s, r) => s + (r.valorTotal ?? 0), 0),
      pagMultiploValorPago:  uniquePags.filter((p) => !isPagamentoPendente(p.formaPagamento)).reduce((s, p) => s + (p.valor ?? 0), 0),
      pagMultiploLastPayer:  uniquePags[0]?.nomePagador ?? null,
    };
  }, [reservasSelecionadas, allReservas]);

  const handleApproveSolicitacao = async (id, quarto) => {
    const upd = await reservaApi.atualizar({ id, fk_quarto: quarto });
    const normalized = normalizeReserva(upd);
    setSolicitacoes((rs) => rs.filter((r) => r.id !== id));
    setReservas((rs) => [...rs.filter((r) => r.id !== id), normalized]);
    notify(tr('Solicitação aprovada!')); setShowSolicitacoes(false);
  };
  const handleRejectSolicitacao = async (id) => {
    await reservaApi.cancelar(id);
    setSolicitacoes((rs) => rs.filter((r) => r.id !== id));
    notify(tr('Solicitação rejeitada.')); setShowSolicitacoes(false);
  };

  const handleCellClick = (room, dateStr) => {
    if (pagamentoModoAtivo) return;
    if (dragState) return;
    if (dateStr < todayStr) return;
    if (selRoom === room && selStart !== null) {
      if (dateStr === selStart) { limparSel(); return; }
      const start = dateStr < selStart ? dateStr : selStart;
      const end   = dateStr < selStart ? selStart : dateStr;
      if (multiSel) {
        if (selecoes.some((x) => x.room === room && x.start < end && x.end > start)) {
          notify(tr('Esse período se sobrepõe a outra seleção do mesmo apartamento.'), 'error');
        } else {
          setSelecoes((p) => [...p, { room, start, end }]);
        }
        limparSel(); return;
      }
      setCreateInit({ room, start, end, available: null });
      setShowCreateModal(true);
      setSelRoom(null); setSelStart(null); setSelHover(null); return;
    }
    const occupied = filteredReservas.some((r) => r.quarto === room && r.dataInicio <= dateStr && r.dataFim > dateStr);
    if (occupied) return;
    if (multiSel && selecoes.some((x) => x.room === room && dateStr >= x.start && dateStr <= x.end)) return;
    setSelRoom(room); setSelStart(dateStr); setSelHover(dateStr);
  };

  const isCellSelected = (room, dateStr) => {
    if (multiSel && selecoes.some((x) => x.room === room && dateStr >= x.start && dateStr <= x.end)) return true;
    if (selRoom !== room || !selStart) return false;
    const hov = selHover || selStart;
    const lo  = selStart < hov ? selStart : hov;
    const hi  = selStart < hov ? hov : selStart;
    return dateStr >= lo && dateStr <= hi;
  };

  const handleBarMouseDown = (e, r) => {
    e.preventDefault(); e.stopPropagation(); if (e.button !== 0) return;
    setDragState({ type: 'move', id: r.id, origQuarto: r.quarto, origInicio: r.dataInicio, origFim: r.dataFim });
    setGhostDrag({ quarto: r.quarto, dataInicio: r.dataInicio, dataFim: r.dataFim });
  };
  const handleResizeMouseDown = (e, r, edge) => {
    e.preventDefault(); e.stopPropagation(); if (e.button !== 0) return;
    setDragState({ type: edge, id: r.id, origQuarto: r.quarto, origInicio: r.dataInicio, origFim: r.dataFim });
    setGhostDrag({ quarto: r.quarto, dataInicio: r.dataInicio, dataFim: r.dataFim });
  };
  const handleDragHover = (room, dateStr) => {
    if (!dragState || !ghostDrag) return;
    if (dragState.type === 'move') {
      const dur = diffDays(dragState.origInicio, dragState.origFim);
      setGhostDrag({ quarto: room, dataInicio: dateStr, dataFim: addDays(dateStr, dur) });
    } else if (dragState.type === 'resize-l') {
      if (dragState.origQuarto !== room) return;
      if (dateStr < dragState.origFim) setGhostDrag((g) => ({ ...g, dataInicio: dateStr }));
    } else if (dragState.type === 'resize-r') {
      if (dragState.origQuarto !== room) return;
      const nd = addDays(dateStr, 1);
      if (nd > dragState.origInicio) setGhostDrag((g) => ({ ...g, dataFim: nd }));
    }
  };

  const dragStateRef = useRef(dragState); const ghostDragRef = useRef(ghostDrag); const reservasRef = useRef(reservas);
  dragStateRef.current = dragState; ghostDragRef.current = ghostDrag; reservasRef.current = reservas;

  const handleGlobalMouseUp = useCallback(() => {
    const ds = dragStateRef.current; const gd = ghostDragRef.current;
    if (!ds || !gd) return;
    const r = reservasRef.current.find((x) => x.id === ds.id);
    if (!r) { setDragState(null); setGhostDrag(null); return; }
    const changed = gd.quarto !== r.quarto || gd.dataInicio !== r.dataInicio || gd.dataFim !== r.dataFim;
    if (changed) {
      dragJustHappenedRef.current = true;
      setTimeout(() => { dragJustHappenedRef.current = false; }, 300);
      // Open edit modal with the ghost values pre-filled
      setDragEditValues({ quarto: gd.quarto, checkin: gd.dataInicio, checkout: gd.dataFim });
      setSelectedReserva(r);
    }
    setDragState(null); setGhostDrag(null); lastHoverRef.current = null;
  }, []);

  useEffect(() => { window.addEventListener('mouseup', handleGlobalMouseUp); return () => window.removeEventListener('mouseup', handleGlobalMouseUp); }, [handleGlobalMouseUp]);
  useEffect(() => {
    const h = (e) => {
      if (e.key === 'Escape') {
        setDragState(null); setGhostDrag(null); lastHoverRef.current = null;
        setSelRoom(null); setSelStart(null); setSelHover(null);
        setPagamentoModoAtivo(false); setReservasSelecionadas(new Set()); setShowPagMultiploModal(false);
      }
    };
    window.addEventListener('keydown', h); return () => window.removeEventListener('keydown', h);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Aprovar solicitação(ões): abre o assistente com quartos/datas já preenchidos. No grupo,
  // aprova todas; na view de uma reserva, só ela (continua no grupo).
  const [confirmarSol, setConfirmarSol] = useState(null); // { reservas, grupoId, descricao }
  const abrirAprovacao = (lista, grupoId = null, descricao = '') => {
    const pendentes = (lista ?? []).filter((r) => r.status === 'solicitada' && r.dataInicio);
    if (!pendentes.length) { notify(tr('Nenhuma solicitação pendente para aprovar.'), 'error'); return; }
    setShowSolicitacoes(false);
    setShowGrupos(false);
    setSelectedReserva(null);
    setConfirmarSol({ reservas: pendentes, grupoId, descricao: descricao || pendentes[0].titularNome || '' });
  };
  // orcamentoId: ID do orçamento (não da hospedagem) — passado quando status === 'orcamento'
  const handleCancelReserva = async (id, motivo, orcamentoId = null) => {
    try {
      if (orcamentoId) {
        // PUT /orcamento/{orcamentoId}/cancelar — cancela todas as hospedagens do orçamento
        await orcamentoApi.cancelar(orcamentoId, motivo);
      } else {
        await reservaApi.cancelar(id, motivo);
      }
    } catch (e) {
      notify(e?.message ?? (orcamentoId ? tr('Erro ao cancelar orçamento.') : tr('Erro ao cancelar reserva.')), 'error');
      return;
    }
    setReservas((rs) => rs.filter((r) => r.id !== id));
    setSolicitacoes((rs) => rs.filter((r) => r.id !== id));
    notify(orcamentoId ? tr('Orçamento cancelado.') : tr('Reserva cancelada.'));
  };

  // Gera um voucher PDF completo com todas as reservas do grupo
  const handleGroupVoucher = async (members) => {
    const _u = userStorage.get();

    // O responsável do grupo é grupo_reserva.descricao, que não vem junto das
    // hospedagens — só em GET /hospedagem/grupos. Sem ele, o voucher cai no
    // titular da primeira reserva.
    const grupoId = members[0]?.grupoId ?? members[0]?.grupo_id ?? null;
    let responsavel = '';
    if (grupoId != null) {
      try {
        const grupos = await hospedagemApi.listarGrupos();
        responsavel = (Array.isArray(grupos) ? grupos : [])
          .find((g) => g.grupo_id === grupoId)?.descricao ?? '';
      } catch { /* mantém o fallback */ }
    }
    const displayPeriodos = members.map((r) => ({
      checkin: r.dataInicio,
      checkout: r.dataFim,
      rooms: [String(r.quarto)],
      roomHospedes: { [String(r.quarto)]: r.hospedes ?? [] },
    }));
    const precosCalc = {};
    const quartosObs = {};
    members.forEach((r, i) => {
      precosCalc[`${r.quarto}_${i}`] = { valor_total: r.valorTotal ?? 0, detalhes: [], sazonalidades_aplicadas: [] };
      if (r.observacao) quartosObs[`${r.quarto}_${i}`] = r.observacao;
    });
    // Pagamentos do grupo deduplicados por UUID (um pagamento único pode estar em várias reservas)
    const seen = new Map();
    members.forEach((r) => (r.pagamentos ?? []).forEach((p) => {
      if (!p.cancelado && !seen.has(p.id)) seen.set(p.id, p);
    }));
    gerarVoucherReserva({
      tipo: 'grupo',
      periodoMode: 'multiplos',
      displayPeriodos,
      precosCalc,
      quartosObs,
      roomDescMap,
      userName: _u?.pessoa?.nome ?? _u?.nome ?? '',
      solicitante: {
        nome: responsavel || members[0]?.titularNome || '',
        cpf:  members[0]?.hospedes?.[0]?.cpf ?? '',
      },
      pagamentos: Array.from(seen.values()),
    });
  };

  const handleMoverPernoite = async (id) => {
    try {
      // Apenas altera o status da hospedagem para PERNOITE_ATIVO — atualiza o estado localmente
      await hospedagemApi.alterarStatus(id, 'PERNOITE_ATIVO');
      setReservas((rs) => rs.map((r) => r.id === id ? { ...r, status: 'hospedado' } : r));
      setSelectedReserva((prev) => prev && prev.id === id ? { ...prev, status: 'hospedado' } : prev);
      notify(tr('Hospedagem iniciada!'));
    } catch (e) {
      notify(e?.message ?? tr('Erro ao hospedar.'), 'error');
    }
  };

  const handleMarcarAusente = async (id) => {
    try {
      await reservaApi.marcarAusente(id);
      // RESERVA_AUSENTE sai da listagem de ativas do calendário
      setReservas((rs) => rs.filter((r) => r.id !== id));
      notify(tr('Reserva marcada como ausente.'));
    } catch (e) {
      notify(e?.message ?? tr('Erro ao marcar reserva como ausente.'), 'error');
    }
  };

  const handleActivateReserva = async (id) => {
    try {
      await reservaApi.atualizarStatus([id], 'RESERVA_ATIVA');
      const upd = await reservaApi.buscarPorId(id);
      const normalized = normalizeReserva(upd);
      setReservas((rs) => [...rs.filter((r) => r.id !== id), normalized]);
      setSelectedReserva(normalized);
      notify(tr('Reserva ativada!'));
    } catch (e) {
      notify(e?.message ?? tr('Erro ao ativar reserva.'), 'error');
    }
  };

  const handleUpdateReserva = async (id, body) => {
    try {
      const upd = await reservaApi.editar(id, body);
      const normalized = normalizeReserva(upd ?? { ...body, id });
      setReservas((rs) => rs.map((r) => r.id === id ? normalized : r));
      setSelectedReserva((prev) => prev?.id === id ? normalized : prev);
      setDragEditValues(null);
      setGruposRefreshKey((k) => k + 1);
      notify(tr('Reserva atualizada!'));
    } catch (e) {
      notify(e?.message ?? tr('Erro ao atualizar reserva.'), 'error');
      throw e;
    }
  };

  const handleSyncReserva = (normalized, { silencioso = false } = {}) => {
    if (silencioso) pularRefreshDia.current = true;
    setReservas((rs) => rs.map((r) => r.id === normalized.id ? normalized : r));
    setSelectedReserva((prev) => prev?.id === normalized.id ? normalized : prev);
    if (!silencioso) setGruposRefreshKey((k) => k + 1);
  };

  const exitSelectionMode = useCallback(() => {
    setPagamentoModoAtivo(false);
    setReservasSelecionadas(new Set());
    setShowPagMultiploModal(false);
    setPagMultiploModo('unico');
    setShowPagQuartoPicker(false);
    setPagQuartoAlvo(null);
  }, []);

  useEffect(() => {
    const onResize = () => {
      setWinWide(window.innerWidth >= 1080);
      setWinMobile(window.innerWidth <= 600);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const handlePagamentoMultiplo = async (payment) => {
    setPagMultiploSaving(true);
    try {
      if (pagMultiploModo === 'por_quarto') {
        // Pagamento para o quarto escolhido apenas.
        if (!pagQuartoAlvo) return;
        await hospedagemApi.adicionarPagamentoMultiplo([pagQuartoAlvo.id], payment);
        await loadReservas();
        notify(tr('Pagamento adicionado ao Ap. {{v0}}!', { v0: fmtRoom(pagQuartoAlvo.quarto) }));
        setShowPagMultiploModal(false);
        setPagQuartoAlvo(null);
        // permanece no modo de seleção para pagar outros quartos
        return;
      }

      // Pagamento único: um só pagamento compartilhado por todas as reservas.
      const selecionadas = allReservas.filter((r) => reservasSelecionadas.has(r.id));
      const ids = selecionadas.map((r) => r.id);
      const grupos = new Set(selecionadas.map((r) => r.grupo_id).filter((g) => g != null));
      const grupoUnico = grupos.size === 1 && selecionadas.every((r) => r.grupo_id != null)
        ? [...grupos][0]
        : null;
      if (grupoUnico != null) {
        await hospedagemApi.adicionarPagamentoGrupo(grupoUnico, payment);
      } else {
        await hospedagemApi.adicionarPagamentoMultiplo(ids, payment);
      }
      await loadReservas();
      notify(tr('Pagamento adicionado a {{length}} reserva{{v1}}!', { length: ids.length, v1: ids.length !== 1 ? 's' : '' }));
      exitSelectionMode();
    } catch (e) {
      notify(e?.message ?? tr('Erro ao adicionar pagamento.'), 'error');
    } finally {
      setPagMultiploSaving(false);
    }
  };

  return {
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
  };
}
