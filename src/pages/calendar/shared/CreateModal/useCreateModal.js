import { useState, useEffect, useRef, useMemo } from 'react';
import { maskBRL } from '../../../recepcao/shared/helpers';
import { reservaApi, cadastroApi, orcamentoApi, hospedagemApi } from '../../../../services/api';
import { tr } from '../../../../i18n';
import { toBrDate, formatDate, addDays, diffDays } from '../../utils/dateUtils';
import { comCriancas, criancasSemCadastro, buildGuestCalcParams, sugerirTipo } from '../../utils/reservaUtils';

export function useCreateModal({ initialRoom, initialStart, initialEnd, initialAvailable, reservas, categorias, forceOrcamento, forceSolicitacao, forcePernoite, initialGrupo, confirmar, initialSelecoes }) {
  const [hospEmpresa, setHospEmpresa] = useState(false);
  const [empresaHosp, setEmpresaHosp] = useState(null);
  const [empresaBusca, setEmpresaBusca] = useState('');
  const [empresaRes, setEmpresaRes] = useState([]);
  const [empresaLoad, setEmpresaLoad] = useState(false);
  const [empresaSel, setEmpresaSel] = useState(null);
  useEffect(() => {
    const t = empresaBusca.trim();
    if (!hospEmpresa || empresaHosp || empresaSel || t.length < 2) { setEmpresaRes([]); setEmpresaLoad(false); return undefined; }
    setEmpresaLoad(true);
    const h = setTimeout(async () => {
      try {
        const res = await cadastroApi.listarEmpresas({ termo: t, size: 8, page: 0 });
        setEmpresaRes((Array.isArray(res) ? res : (res.content ?? [])).map((e) => ({ id: e.id, nome: e.razao_social ?? e.razaoSocial ?? e.nome_fantasia ?? e.nomeFantasia ?? '' })));
      } catch { setEmpresaRes([]); }
      finally { setEmpresaLoad(false); }
    }, 300);
    return () => clearTimeout(h);
  }, [empresaBusca, hospEmpresa, empresaHosp, empresaSel]);
  const escolherEmpresa = async (e) => {
    setEmpresaRes([]); setEmpresaBusca(''); setEmpresaLoad(true); setEmpresaSel(e);
    try {
      const res = await cadastroApi.buscarEmpresaPorId(e.id);
      const emp = res?.content?.[0] ?? res;
      const vinc = [...new Map((emp.pessoas_vinculadas ?? emp.pessoasVinculadas ?? []).map((p) => [p.id, p])).values()].map((p) => ({
        id: p.id, nome: p.nome, cpf: p.cpf ?? '', dataNascimento: p.data_nascimento ?? '',
        bloqueado: p.status === 'BLOQUEADO', _empresa: { id: e.id, nome: e.nome },
      }));
      setEmpresaHosp({ id: e.id, nome: e.nome, vinculados: vinc });
      if (tipo === 'grupo') setGrupoResponsavel((e.nome || '').toUpperCase());
    } catch { setEmpresaHosp({ id: e.id, nome: e.nome, vinculados: [] }); if (tipo === 'grupo') setGrupoResponsavel((e.nome || '').toUpperCase()); }
    finally { setEmpresaLoad(false); setEmpresaSel(null); }
  };
  const alternarEmpresa = (on) => { setHospEmpresa(on); if (!on) { setEmpresaHosp(null); setEmpresaBusca(''); setEmpresaRes([]); } };
  const vincEmpresa = hospEmpresa && empresaHosp ? empresaHosp.vinculados : null;
  const selIni = initialSelecoes?.length ? initialSelecoes : null;
  const isSolicitacao = forceSolicitacao;

  const [step,             setStep]             = useState((!isSolicitacao && initialRoom) ? 2 : 1);
  // confirmar: { reservas, grupoId, descricao } — aprovação de solicitação. Abre já com quartos/datas do
  // orçamento; o salvar ativa as hospedagens existentes (hospedagem_id) em vez de criar novas.
  const conf = confirmar?.reservas?.length ? confirmar : null;
  const escolheTipo = !conf && !selIni && !initialRoom && !isSolicitacao && !forceOrcamento && initialGrupo == null;
  const quartoFixo = forcePernoite && !!initialRoom;
  const [tipo,             setTipo]             = useState((conf && conf.reservas.length > 1) || selIni ? 'grupo' : escolheTipo ? null : 'simples'); // 'simples' | 'grupo'

  // Passos opcionais — só aparecem quando a escolha faz diferença:
  //  · "Modo de Período": vários apartamentos podem ter períodos distintos
  //    (não se aplica com quarto pré-selecionado nem no pernoite, sempre um período).
  //  · "Modo de Pagamento": solicitação e orçamento não registram pagamento e,
  //    com um apartamento só, as duas opções teriam o mesmo efeito.
  const hasPeriodoStep = tipo === 'grupo' && !initialRoom && !forcePernoite;
  const hasPagStep     = !forceSolicitacao && !forceOrcamento && tipo === 'grupo';
  const [periodoMode,    setPeriodoMode]    = useState('unico'); // 'unico' | 'multiplos'
  // Etapas: tipo → grupo e período → apartamento → hóspedes → (pagamento, só grupo) → resumo.
  // Solicitação e o grupo com períodos diferentes mantêm período, apartamentos e hóspedes numa etapa só.
  const stepDefs = [
    { id: 'tipo', label: tr('Tipo') },
    ...(periodoMode === 'multiplos' ? [
          { id: 'mpPeriodos', label: tr('Grupo e períodos') },
          { id: 'mpAptos',    label: tr('Apartamentos') },
          { id: 'mpHospedes', label: tr('Adicionar Hóspede(s)') },
        ]
      : [
          { id: 'periodo',  label: tipo === 'grupo' ? tr('Período e apartamentos') : tr('Período e apartamento') },
          { id: 'hospedes', label: tr('Adicionar Hóspede(s)') },
        ]),
    ...(!isSolicitacao && tipo === 'simples' && !forceOrcamento && periodoMode === 'unico' ? [{ id: 'pagamentos', label: tr('Valores e pagamentos') }] : []),
    ...(hasPagStep ? [{ id: 'pagamento', label: tr('Pagamento e valores') }] : []),
    { id: 'resumo', label: tr('Resumo') },
  ];
  const STEPS        = stepDefs.map((s) => s.label);
  const stepNo       = (id) => stepDefs.findIndex((s) => s.id === id) + 1; // 0 = passo inexistente
  const PAG_STEP     = stepNo('pagamento');
  const PAGS_STEP    = stepNo('pagamentos');
  const SUMMARY_STEP = stepDefs.length;
  const curId        = stepDefs[step - 1]?.id;
  const isOrcamento = forceOrcamento; // orçamento é sempre sem cadastro quando forceOrcamento
  const [nomeSolicitante,  setNomeSolicitante]  = useState(''); // nome do solicitante para orçamentos

  // Step 2: período único. No modo pernoite o check-in é sempre hoje (travado).
  const [quartos,        setQuartos]        = useState(initialRoom ? [String(initialRoom)] : []);
  const [checkin,        setCheckin]        = useState(forcePernoite ? new Date() : (initialStart ? new Date(initialStart + 'T00:00:00') : null));
  const [checkout,       setCheckout]       = useState(initialEnd   ? new Date(initialEnd   + 'T00:00:00') : null);
  const [quartoHospedes,    setQuartoHospedes]    = useState({}); // { [quartoId]: [hospede] } — registered
  const [quartoHospedesOrc, setQuartoHospedesOrc] = useState({}); // { [quartoId]: [{ nome, dataNascimento }] } — sem cadastro

  // Step 2: vincular a grupo existente (grupo_id) — opcional. Busca todos os grupos no backend
  // para não depender das reservas do mês visível.
  const [grupoVinculado,    setGrupoVinculado]    = useState(conf?.grupoId ?? initialGrupo);
  // Responsável do grupo — vai para grupo_reserva.descricao ao criar um grupo novo.
  const [grupoResponsavel,  setGrupoResponsavel]  = useState(conf?.descricao ?? '');
  const [gruposExistentes,  setGruposExistentes]  = useState([]);
  useEffect(() => {
    if (isOrcamento || isSolicitacao) return;
    let cancel = false;
    hospedagemApi.listarGrupos()
      .then((list) => { if (!cancel) setGruposExistentes(Array.isArray(list) ? list : []); })
      .catch(() => { if (!cancel) setGruposExistentes([]); });
    return () => { cancel = true; };
  }, [isOrcamento, isSolicitacao]);

  // Step 2: múltiplos períodos
  const [periodos,       setPeriodos]       = useState([]);      // [{ rooms, checkin, checkout, roomHospedes, roomHospedesOrc }]
  const [mpRooms,        setMpRooms]        = useState([]);
  // Múltiplos períodos: o primeiro período também já abre com as datas recebidas
  // (ex.: nova reserva a partir de um grupo de período único).
  const [mpCheckin,      setMpCheckin]      = useState(initialStart ? new Date(initialStart + 'T00:00:00') : null);
  const [mpCheckout,     setMpCheckout]     = useState(initialEnd   ? new Date(initialEnd   + 'T00:00:00') : null);
  const [mpRoomHospedes,    setMpRoomHospedes]    = useState({});
  const [mpRoomHospedesOrc, setMpRoomHospedesOrc] = useState({});
  const [editingPeriodoIdx, setEditingPeriodoIdx] = useState(null); // index of period being edited
  const [mpRoomTipo,        setMpRoomTipo]        = useState({});
  const [mpTipoManual,      setMpTipoManual]      = useState({});

  // Step 3: Pagamentos

  const [quartosPag,     setQuartosPag]     = useState({});         // { [quartoId]: [payment] } individual
  const [pagModo,        setPagModo]        = useState((conf && conf.reservas.length > 1) || selIni ? 'unico' : 'por_quarto'); // 'por_quarto' | 'unico'
  const [pagUnico,       setPagUnico]       = useState([]);           // payments for pagamento único mode
  const [showPagModal,   setShowPagModal]   = useState(false);
  const [showPagModalRoom, setShowPagModalRoom] = useState(null);   // quartoId for individual mode
  const [quartosObs,     setQuartosObs]     = useState({}); // { [quartoId]: string }
  const [quartosTipo,    setQuartosTipo]    = useState({}); // { [quartoId]: TIPOS_HOSPEDAGEM }
  const [tipoManual,     setTipoManual]     = useState({});
  const [saving,      setSaving]      = useState(false);
  const [precosCalc,       setPrecosCalc]       = useState({}); // { [`${quartoId}_${periodoIdx}`]: calcResponse }
  const [calcLoading,      setCalcLoading]      = useState(false);
  const [obsOpen,          setObsOpen]          = useState({}); // { [`${q}_${pi}`]: bool } — textarea de observação revelado
  const [roomOpen,         setRoomOpen]         = useState({}); // { [rKey]: bool } — card do apartamento expandido (fechado por padrão)
  const [priceAdj,         setPriceAdj]         = useState({}); // { [rKey]: { mode, sign, value, qtdPessoas } }
  const [adjModalKey,      setAdjModalKey]      = useState(null); // rKey do modal de ajuste aberto
  const [pagAba, setPagAba] = useState(null);
  const [pgValor, setPgValor] = useState(() => maskBRL('0'));
  const [pgDescSel, setPgDescSel] = useState('');
  const [pgLocalSel, setPgLocalSel] = useState('');
  const [pgLocal, setPgLocal] = useState('');
  const [novoPag, setNovoPag] = useState(null);
  const [pgTipo, setPgTipo] = useState('');
  const [pgNome, setPgNome] = useState('');
  const [pgDesc, setPgDesc] = useState('');
  const [adSinal, setAdSinal] = useState('desconto');
  const [adModo, setAdModo] = useState('desconto');
  const [adValor, setAdValor] = useState('');
  const [apiAvailability,      setApiAvailability]      = useState(null); // Set<roomId> | null
  const [mpApiAvailability,    setMpApiAvailability]    = useState(null); // Set<roomId> | null
  const [availLoading,         setAvailLoading]         = useState(false);
  const [mpAvailLoading,       setMpAvailLoading]       = useState(false);

  // Derived
  const checkinStr  = checkin  ? formatDate(checkin)  : '';
  const checkoutStr = checkout ? formatDate(checkout) : '';
  const dias        = checkinStr && checkoutStr ? diffDays(checkinStr, checkoutStr) : 0;

  const allRoomIds = useMemo(() => categorias.flatMap((c) => c.quartos), [categorias]);

  // Horários (checkin/checkout) definidos pela categoria do quarto (fallback 14:00 / 12:00).
  const roomCatTimes = (quartoId) => {
    const cat = categorias.find((c) => (c.quartos || []).map(String).includes(String(quartoId)));
    return { checkin: cat?.checkin || '14:00', checkout: cat?.checkout || '12:00' };
  };

  // Se algum quarto selecionado tem uma MEIA DIÁRIA encerrando no dia do check-in, o quarto só fica
  // livre após aquele horário — o funcionário precisa definir a hora de entrada manualmente.
  const [checkinHour, setCheckinHour] = useState('');
  const [idadesCriancas, setIdadesCriancas] = useState([]);
  const halfDailyMinCheckin = useMemo(() => {
    if (periodoMode !== 'unico' || !checkinStr || !quartos.length) return null;
    let max = null;
    for (const r of (reservas || [])) {
      if (!r.meiaDiaria || r.dataFim !== checkinStr) continue;
      if (!quartos.map(String).includes(String(r.quarto))) continue;
      const hr = (r.saidaPrevista || '').split(' ')[1]?.slice(0, 5);
      if (hr && (!max || hr > max)) max = hr;
    }
    return max;
  }, [periodoMode, checkinStr, quartos, reservas]);
  useEffect(() => {
    if (halfDailyMinCheckin) setCheckinHour((h) => (h && h >= halfDailyMinCheckin ? h : halfDailyMinCheckin));
  }, [halfDailyMinCheckin]);

  // Meia diária: o hóspede sai depois da hora de checkout da categoria e paga meio valor por
  // isso. A reserva guarda só a hora de saída; a diária extra quem monta é o back-end.
  // Com vários apartamentos o horário exibido é o checkout mais tarde entre eles; na hora de
  // montar o corpo, cada apartamento é comparado com o checkout da própria categoria.
  const [meiaDiaria, setMeiaDiaria] = useState(false);
  const [horaSaidaMeia, setHoraSaidaMeia] = useState('');
  const checkoutCatHora = quartos.length
    ? quartos.reduce((max, q) => { const h = roomCatTimes(q).checkout; return h > max ? h : max; }, '00:00')
    : '12:00';
  // Só vale como meia diária quando a saída é de fato depois do checkout da categoria.
  const temMeiaDiaria = meiaDiaria && !!horaSaidaMeia && horaSaidaMeia > checkoutCatHora;
  const checkinCatHora = quartos.length
    ? quartos.reduce((max, q) => { const h = roomCatTimes(q).checkin; return h > max ? h : max; }, '00:00')
    : '14:00';
  const checkinPadrao = useRef(checkinCatHora);
  useEffect(() => {
    if (!halfDailyMinCheckin && (!checkinHour || checkinHour === checkinPadrao.current)) setCheckinHour(checkinCatHora);
    checkinPadrao.current = checkinCatHora;
  }, [checkinCatHora, halfDailyMinCheckin]); // eslint-disable-line
  const horaPadraoMeia = useRef(checkoutCatHora);
  useEffect(() => {
    if (meiaDiaria && (!horaSaidaMeia || horaSaidaMeia === horaPadraoMeia.current)) setHoraSaidaMeia(checkoutCatHora);
    horaPadraoMeia.current = checkoutCatHora;
  }, [meiaDiaria, checkoutCatHora]); // eslint-disable-line
  useEffect(() => { if (tipo === 'grupo') { setMeiaDiaria(false); setHoraSaidaMeia(''); } }, [tipo]);

  // Fetch availability from API whenever unico-mode dates change
  useEffect(() => {
    if (!checkin || !checkout || !allRoomIds.length) { setApiAvailability(null); setAvailLoading(false); return; }
    let cancelled = false;
    setAvailLoading(true);
    setApiAvailability(null);
    reservaApi.verificarDisponibilidade({
      data_entrada: toBrDate(checkinStr),
      data_saida: toBrDate(checkoutStr),
    }).then((results) => {
      if (cancelled) return;
      const avail = new Set(
        (Array.isArray(results) ? results : []).filter((r) => r.disponivel).map((r) => r.quarto_id ?? r.fk_quarto)
      );
      setApiAvailability(avail);
    }).catch(() => { if (!cancelled) setApiAvailability(null); })
      .finally(() => { if (!cancelled) setAvailLoading(false); });
    return () => { cancelled = true; };
  }, [checkinStr, checkoutStr]); // eslint-disable-line

  // Fetch availability for multiplos-mode form dates
  useEffect(() => {
    if (!mpCheckin || !mpCheckout || !allRoomIds.length) { setMpApiAvailability(null); setMpAvailLoading(false); return; }
    let cancelled = false;
    setMpAvailLoading(true);
    setMpApiAvailability(null);
    reservaApi.verificarDisponibilidade({
      data_entrada: toBrDate(formatDate(mpCheckin)),
      data_saida: toBrDate(formatDate(mpCheckout)),
    }).then((results) => {
      if (cancelled) return;
      const avail = new Set(
        (Array.isArray(results) ? results : []).filter((r) => r.disponivel).map((r) => r.quarto_id ?? r.fk_quarto)
      );
      setMpApiAvailability(avail);
    }).catch(() => { if (!cancelled) setMpApiAvailability(null); })
      .finally(() => { if (!cancelled) setMpAvailLoading(false); });
    return () => { cancelled = true; };
  }, [mpCheckin, mpCheckout]); // eslint-disable-line

  const availableRooms = useMemo(() => {
    if (!checkinStr || !checkoutStr) return initialAvailable || allRoomIds;
    // Reserva passa por cima de orçamento; orçamento não cobre outro orçamento.
    const temOrc = (r) => isOrcamento && reservas.some((res) => res.status === 'orcamento' && res.quarto === r && res.dataInicio < checkoutStr && res.dataFim > checkinStr);
    if (apiAvailability) return allRoomIds.filter((r) => apiAvailability.has(r) && !temOrc(r));
    return allRoomIds.filter(
      (r) => !temOrc(r) && !reservas.some((res) => res.status !== 'orcamento' && res.quarto === r && res.dataInicio < checkoutStr && res.dataFim > checkinStr)
    );
  }, [checkinStr, checkoutStr, reservas, initialAvailable, allRoomIds, apiAvailability, isOrcamento]);

  const mpAvailableRooms = useMemo(() => {
    if (!mpCheckin || !mpCheckout) return allRoomIds;
    const ci = formatDate(mpCheckin);
    const co = formatDate(mpCheckout);
    const alreadyPicked = periodos.flatMap((p, idx) => {
      if (idx === editingPeriodoIdx) return [];
      const pi = formatDate(p.checkin); const po = formatDate(p.checkout);
      if (pi < co && po > ci) return p.rooms.map((r) => parseInt(r));
      return [];
    });
    const temOrc = (r) => isOrcamento && reservas.some((res) => res.status === 'orcamento' && res.quarto === r && res.dataInicio < co && res.dataFim > ci);
    const baseAvail = mpApiAvailability
      ? allRoomIds.filter((r) => mpApiAvailability.has(r) && !temOrc(r))
      : allRoomIds.filter((r) => !temOrc(r) && !reservas.some((res) => res.status !== 'orcamento' && res.quarto === r && res.dataInicio < co && res.dataFim > ci));
    return baseAvail.filter((r) => !alreadyPicked.includes(r));
  }, [mpCheckin, mpCheckout, periodos, editingPeriodoIdx, reservas, allRoomIds, mpApiAvailability, isOrcamento]);


  const addPagamento = (payment) => {
    const entry = { _localId: Date.now(), _criadoEm: new Date().toLocaleString('pt-BR'), ...payment };
    if (pagModo === 'unico') {
      setPagUnico((prev) => [...prev, entry]);
    } else if (showPagModalRoom !== null) {
      setQuartosPag((prev) => ({ ...prev, [showPagModalRoom]: [...(prev[showPagModalRoom] || []), entry] }));
    }
    setShowPagModal(false);
    setShowPagModalRoom(null);
  };

  // Orçamento/Solicitação é sempre sem cadastro (pessoas_orcamento com nome + data de nascimento)
  const isOrcSemCadastro = isOrcamento || isSolicitacao;

  // Hospedagem do orçamento por quarto — vai como hospedagem_id no /reserva/ativar.
  const confIdPorQuarto = useMemo(
    () => Object.fromEntries((conf?.reservas ?? []).filter((r) => r.quarto != null).map((r) => [String(r.quarto), r.id])),
    [conf]);
  // Uma solicitação só (ex.: do site, sem quarto): o quarto escolhido fica com ela.
  const hospedagemIdDe = (q) => confIdPorQuarto[String(q)] ?? (conf?.reservas.length === 1 ? conf.reservas[0].id : undefined);
  useEffect(() => {
    if (!conf) return;
    const rs = conf.reservas;
    const tipos = Object.fromEntries(rs.filter((r) => r.tipoHospedagem).map((r) => [String(r.quarto), r.tipoHospedagem]));
    const faixas = [...new Set(rs.map((r) => `${r.dataInicio}|${r.dataFim}`))];
    if (faixas.length === 1) {
      setPeriodoMode('unico');
      setQuartos(rs.filter((r) => r.quarto != null).map((r) => String(r.quarto)));
      setCheckin(new Date(rs[0].dataInicio + 'T00:00:00'));
      setCheckout(new Date(rs[0].dataFim + 'T00:00:00'));
      setQuartosTipo(tipos);
      setTipoManual(Object.fromEntries(Object.keys(tipos).map((q) => [q, true])));
    } else {
      setPeriodoMode('multiplos');
      setPeriodos(faixas.map((f) => {
        const [ci, co] = f.split('|');
        const rooms = rs.filter((r) => `${r.dataInicio}|${r.dataFim}` === f).map((r) => String(r.quarto));
        return {
          rooms, checkin: new Date(ci + 'T00:00:00'), checkout: new Date(co + 'T00:00:00'),
          roomHospedes: {}, roomHospedesOrc: {},
          roomTipo: Object.fromEntries(rooms.filter((q) => tipos[q]).map((q) => [q, tipos[q]])),
        };
      }));
    }
    setStep(faixas.length === 1 ? 3 : 2); // hóspedes (período único) ou períodos
  }, []); // eslint-disable-line

  // Seleção múltipla no calendário: cada célula escolhida vira um apartamento com seu período.
  // Mesmas datas para todos → período único; datas diferentes → um período por faixa.
  useEffect(() => {
    if (!selIni) return;
    const faixas = [...new Set(selIni.map((x) => `${x.start}|${x.end}`))];
    if (faixas.length === 1) {
      setPeriodoMode('unico');
      setQuartos([...new Set(selIni.map((x) => String(x.room)))]);
      setCheckin(new Date(selIni[0].start + 'T00:00:00'));
      setCheckout(new Date(selIni[0].end + 'T00:00:00'));
    } else {
      setPeriodoMode('multiplos');
      setPeriodos(faixas.map((fx) => {
        const [ci, co] = fx.split('|');
        return {
          rooms: [...new Set(selIni.filter((x) => `${x.start}|${x.end}` === fx).map((x) => String(x.room)))],
          checkin: new Date(ci + 'T00:00:00'), checkout: new Date(co + 'T00:00:00'),
          roomHospedes: {}, roomHospedesOrc: {}, roomTipo: {}, tipoManual: {},
        };
      }));
    }
    setStep(2);
  }, []); // eslint-disable-line

  // Hóspedes do grupo: um apartamento por vez.
  const [hospIdx, setHospIdx] = useState(0);
  useEffect(() => { setHospIdx((i) => Math.min(i, Math.max(quartos.length - 1, 0))); }, [quartos.length]);

  const resetMpForm = () => {
    setMpRooms([]); setMpCheckin(null); setMpCheckout(null);
    setMpRoomHospedes({}); setMpRoomHospedesOrc({}); setMpRoomTipo({}); setMpTipoManual({});
    setEditingPeriodoIdx(null);
  };

  const addPeriodo = () => {
    if (!mpRooms.length || !mpCheckin || !mpCheckout) return;
    const entry = {
      rooms: [...mpRooms], checkin: mpCheckin, checkout: mpCheckout,
      roomHospedes:    { ...mpRoomHospedes },
      roomHospedesOrc: { ...mpRoomHospedesOrc },
      roomTipo:        { ...mpRoomTipo },
    };
    if (editingPeriodoIdx !== null) {
      setPeriodos((ps) => ps.map((p, i) => i === editingPeriodoIdx ? entry : p));
    } else {
      setPeriodos((ps) => [...ps, entry]);
    }
    resetMpForm();
  };

  const startEditPeriodo = (i) => {
    const p = periodos[i];
    setMpRooms([...p.rooms]);
    setMpCheckin(p.checkin instanceof Date ? p.checkin : new Date(p.checkin + 'T00:00:00'));
    setMpCheckout(p.checkout instanceof Date ? p.checkout : new Date(p.checkout + 'T00:00:00'));
    setMpRoomHospedes({ ...(p.roomHospedes || {}) });
    setMpRoomHospedesOrc({ ...(p.roomHospedesOrc || {}) });
    setMpRoomTipo({ ...(p.roomTipo || {}) });
    setMpTipoManual(Object.fromEntries(p.rooms.map((q) => {
      const n = (p.roomHospedes?.[q]?.length || 0) + (p.roomHospedesOrc?.[q]?.length || 0);
      return [q, !!p.roomTipo?.[q] && p.roomTipo[q] !== sugerirTipo(n)];
    })));
    setEditingPeriodoIdx(i);
  };

  const allSelectedRooms = periodoMode === 'multiplos'
    ? [...new Set(periodos.flatMap((p) => p.rooms))]
    : quartos;

  const [semCadastroDraft, setSemCadastroDraft] = useState(false);
  const mpFormDirty = isSolicitacao && periodoMode === 'multiplos' && (mpRooms.length > 0 || !!mpCheckin || !!mpCheckout || editingPeriodoIdx !== null);

  // Períodos diferentes (fora da solicitação): datas, apartamentos e hóspedes em etapas próprias,
  // editando a lista de períodos direto.
  const novoPeriodo = (ci = null, co = null) => ({ checkin: ci, checkout: co, rooms: [], roomHospedes: {}, roomHospedesOrc: {}, roomTipo: {}, tipoManual: {} });
  useEffect(() => {
    if (periodoMode === 'multiplos' && periodos.length < 2) setPeriodos((ps) => [...ps, ...Array.from({ length: 2 - ps.length }, (_, k) => (ps.length + k === 0 ? novoPeriodo(mpCheckin, mpCheckout) : novoPeriodo()))]);
  }, [periodoMode]); // eslint-disable-line
  const mudaPeriodo = (i, fn) => setPeriodos((ps) => ps.map((p, j) => (j === i ? fn(p) : p)));
  const mudaDatasPeriodo = (i, campo, d) => mudaPeriodo(i, (p) => {
    const n = { ...p, [campo]: d, rooms: [], roomHospedes: {}, roomHospedesOrc: {}, roomTipo: {}, tipoManual: {} };
    if (campo === 'checkin' && n.checkout && d && n.checkout <= d) n.checkout = null;
    return n;
  });
  const periodoValido = (p) => p.checkin && p.checkout && formatDate(p.checkout) > formatDate(p.checkin);
  const chaveDatas = (p) => (periodoValido(p) ? `${formatDate(p.checkin)}|${formatDate(p.checkout)}` : null);
  // Índice do período anterior com as mesmas datas (-1 se não repete).
  const periodoRepetido = (i) => {
    const k = chaveDatas(periodos[i]);
    return k ? periodos.findIndex((p, j) => j < i && chaveDatas(p) === k) : -1;
  };
  const [mpDisp, setMpDisp] = useState({}); // { 'ci|co': Set<roomId> | 'loading' }
  const chavesPeriodos = periodos.map(chaveDatas).filter(Boolean).join(',');
  useEffect(() => {
    if (periodoMode !== 'multiplos') return;
    [...new Set(chavesPeriodos.split(',').filter(Boolean))].forEach((k) => {
      if (mpDisp[k]) return;
      const [ci, co] = k.split('|');
      setMpDisp((m) => ({ ...m, [k]: 'loading' }));
      reservaApi.verificarDisponibilidade({ data_entrada: toBrDate(ci), data_saida: toBrDate(co) })
        .then((res) => setMpDisp((m) => ({ ...m, [k]: new Set((Array.isArray(res) ? res : []).filter((r) => r.disponivel).map((r) => r.quarto_id ?? r.fk_quarto)) })))
        .catch(() => setMpDisp((m) => ({ ...m, [k]: null })));
    });
  }, [chavesPeriodos, periodoMode]); // eslint-disable-line
  const aptosLivresPeriodo = (i) => {
    const p = periodos[i];
    const k = chaveDatas(p);
    if (!k) return [];
    const [ci, co] = k.split('|');
    const usados = periodos.flatMap((o, j) => {
      if (j === i || !chaveDatas(o)) return [];
      const [oi, oo] = chaveDatas(o).split('|');
      return oi < co && oo > ci ? o.rooms.map((r) => parseInt(r)) : [];
    });
    const temOrc = (r) => isOrcamento && reservas.some((res) => res.status === 'orcamento' && res.quarto === r && res.dataInicio < co && res.dataFim > ci);
    const disp = mpDisp[k];
    const base = disp instanceof Set
      ? allRoomIds.filter((r) => disp.has(r) && !temOrc(r))
      : allRoomIds.filter((r) => !temOrc(r) && !reservas.some((res) => res.status !== 'orcamento' && res.quarto === r && res.dataInicio < co && res.dataFim > ci));
    return base.filter((r) => !usados.includes(r));
  };
  const mpPares = periodos.flatMap((p, pi) => p.rooms.map((q) => ({ pi, q })));
  const [mpHospIdx, setMpHospIdx] = useState(0);
  useEffect(() => { setMpHospIdx((i) => Math.min(i, Math.max(mpPares.length - 1, 0))); }, [mpPares.length]);
  const mpPessoas = (p, q) => (p.roomHospedes?.[q]?.length || 0) + (p.roomHospedesOrc?.[q]?.length || 0);
  const mpAptosFaltando = mpPares.filter(({ pi, q }) => !mpPessoas(periodos[pi], q) || !periodos[pi].roomTipo?.[q]).length;

  const hasGuestsForAllRooms = periodoMode === 'unico'
    ? quartos.length > 0 && quartos.every((q) => (quartoHospedes[q]?.length || 0) + (quartoHospedesOrc[q]?.length || 0) > 0)
    : periodos.length > 0 && periodos.every((p) => p.rooms.every((r) => (p.roomHospedes?.[r]?.length || 0) + (p.roomHospedesOrc?.[r]?.length || 0) > 0));

  // Reserva com mais de um apartamento precisa de um responsável pelo grupo.
  const totalAptosGrupo = periodoMode === 'unico' ? quartos.length : periodos.reduce((acc, pr) => acc + (pr.rooms?.length ?? 0), 0);
  const faltaResponsavel = !isOrcamento && !isSolicitacao && totalAptosGrupo > 1 && grupoVinculado == null && !grupoResponsavel.trim();
  useEffect(() => {
    setQuartosTipo((prev) => {
      const next = { ...prev };
      quartos.forEach((q) => {
        if (!tipoManual[q]) next[q] = sugerirTipo((quartoHospedes[q]?.length || 0) + (quartoHospedesOrc[q]?.length || 0));
      });
      return next;
    });
  }, [quartos, quartoHospedes, quartoHospedesOrc, tipoManual]);

  useEffect(() => {
    setMpRoomTipo((prev) => {
      const next = { ...prev };
      mpRooms.forEach((q) => {
        if (!mpTipoManual[q]) next[q] = sugerirTipo((mpRoomHospedes[q]?.length || 0) + (mpRoomHospedesOrc[q]?.length || 0));
      });
      return next;
    });
  }, [mpRooms, mpRoomHospedes, mpRoomHospedesOrc, mpTipoManual]);

  const tipoDe = (q, pi) => (periodoMode === 'multiplos' ? periodos[pi]?.roomTipo?.[q] : quartosTipo[q]);
  const hasTipoForAllRooms = periodoMode === 'unico'
    ? quartos.every((q) => quartosTipo[q])
    : periodos.every((pr, pi) => pr.rooms.every((q) => tipoDe(q, pi)));
  const canNext2 = periodoMode === 'unico'
    ? quartos.length > 0 && checkinStr && checkoutStr && dias > 0 && hasGuestsForAllRooms && hasTipoForAllRooms && !semCadastroDraft
    : periodos.length > 0 && !mpFormDirty && hasGuestsForAllRooms && hasTipoForAllRooms && !semCadastroDraft;

  // Derived: all unique hospedes across all rooms/periods
  const allHospedes = useMemo(() => {
    const seen = new Set();
    const list = periodoMode === 'unico'
      ? Object.values(quartoHospedes).flat()
      : periodos.flatMap((p) => Object.values(p.roomHospedes || {}).flat());
    return list.filter((h) => { if (seen.has(h.id)) return false; seen.add(h.id); return true; });
  }, [periodoMode, quartoHospedes, periodos]);

  const isoToBr = (iso) => iso.split('-').reverse().join('/'); // "yyyy-MM-dd" → "dd/MM/yyyy"

  const runCalcPrecos = async () => {
    setCalcLoading(true);
    setPrecosCalc({});
    setObsOpen({});
    setPriceAdj({});
    try {
      const displayPeriodos = periodoMode === 'unico'
        ? [{ rooms: quartos, checkin: checkinStr, checkout: checkoutStr, roomHospedes: quartoHospedes, roomHospedesOrc: quartoHospedesOrc }]
        : periodos.map((p) => ({ ...p, checkin: formatDate(p.checkin), checkout: formatDate(p.checkout) }));

      // Build ordered list of { key, item } so we can map response[i] → key
      const indexed = [];
      displayPeriodos.forEach((p, pi) => {
        p.rooms.forEach((quartoId) => {
          const guestsBase = isOrcSemCadastro
            ? (p.roomHospedesOrc?.[quartoId] || [])
            : (p.roomHospedes?.[quartoId]    || []);
          const guests = (tipo === 'grupo' || isOrcamento) ? guestsBase
            : comCriancas(guestsBase, criancasSemCadastro(idadesCriancas, guestsBase, p.checkin), p.checkin);
          indexed.push({
            key:  `${quartoId}_${pi}`,
            quartoId,
            item: {
              fk_quarto:    parseInt(quartoId),
              data_entrada: toBrDate(p.checkin),
              data_saida:   toBrDate(p.checkout),
              ...buildGuestCalcParams(guests),
              ...(tipoDe(quartoId, pi) ? { tipo_hospedagem: tipoDe(quartoId, pi) } : {}),
            },
          });
          // Saída tardia: o back-end precifica a meia diária pela noite do dia do check-out
          // (checkout → checkout+1) e divide por 2. O resumo pede exatamente essa noite, senão
          // os dois divergem sempre que a sazonalidade dela for diferente da noite anterior.
          if (meiaDiaria && horaSaidaMeia && horaSaidaMeia > roomCatTimes(quartoId).checkout) {
            indexed.push({
              key:  `${quartoId}_${pi}`,
              quartoId,
              meia: true,
              item: {
                fk_quarto:    parseInt(quartoId),
                data_entrada: toBrDate(p.checkout),
                data_saida:   toBrDate(addDays(p.checkout, 1)),
                ...buildGuestCalcParams(guests),
                ...(tipoDe(quartoId, pi) ? { tipo_hospedagem: tipoDe(quartoId, pi) } : {}),
              },
            });
          }
        });
      });

      if (indexed.length === 0) return;
      // Orçamentos usam endpoint exclusivo /calcular-preco
      const calcFn = isOrcamento ? orcamentoApi.calcularPreco : reservaApi.calcularPreco;
      const resArray = await calcFn(indexed.map((x) => x.item));
      const results = {};
      const meias = {};
      (Array.isArray(resArray) ? resArray : []).forEach((r, i) => {
        const ix = indexed[i];
        if (!ix) return;
        if (ix.meia) meias[ix.key] = r;
        else results[ix.key] = r;
      });
      Object.entries(meias).forEach(([key, meiaCalc]) => {
        results[key] = comMeiaDiaria(results[key], meiaCalc);
      });
      setPrecosCalc(results);
    } finally {
      setCalcLoading(false);
    }
  };

  // Entra no resumo já com os preços calculados.
  const handleGoToResumo = async () => { setStep(PAGS_STEP || PAG_STEP || SUMMARY_STEP); await runCalcPrecos(); };

  // Junta a meia diária da saída tardia ao resultado do apartamento. O /calcular-preco não
  // conhece o conceito: ele devolve a noite cheia do dia do check-out e aqui ela vira metade,
  // que é exatamente o que o back-end grava — o total enviado bate com o que ele recalcula.
  const comMeiaDiaria = (calc, meiaCalc) => {
    if (!calc || !meiaCalc) return calc;
    const noite = meiaCalc.detalhes?.[0] ?? {};
    const meiaValor = Math.round(((meiaCalc.valor_total ?? 0) / 2) * 100) / 100;
    if (meiaValor <= 0) return calc;
    return {
      ...calc,
      valor_total: (calc.valor_total ?? 0) + meiaValor,
      detalhes: [...(calc.detalhes ?? []), {
        ...noite,
        valor_final: meiaValor,
        valor_criancas: noite.valor_criancas != null ? noite.valor_criancas / 2 : null,
        criancas: noite.criancas?.map((c) => ({ ...c, valor: c.valor / 2 })) ?? null,
        meia_diaria: true,
      }],
    };
  };

  return {
    hospEmpresa, empresaHosp, setEmpresaHosp, empresaBusca, setEmpresaBusca, empresaRes, empresaLoad,
    empresaSel, escolherEmpresa, alternarEmpresa, vincEmpresa, isSolicitacao, step, setStep, conf,
    quartoFixo, tipo, setTipo, hasPeriodoStep, hasPagStep, periodoMode, setPeriodoMode, STEPS, stepNo,
    PAG_STEP, PAGS_STEP, SUMMARY_STEP, curId, isOrcamento, nomeSolicitante, setNomeSolicitante, quartos,
    setQuartos, checkin, setCheckin, checkout, setCheckout, quartoHospedes, setQuartoHospedes,
    quartoHospedesOrc, setQuartoHospedesOrc, grupoVinculado, setGrupoVinculado, grupoResponsavel,
    setGrupoResponsavel, gruposExistentes, periodos, setPeriodos, quartosPag, setQuartosPag, pagModo,
    setPagModo, pagUnico, setPagUnico, showPagModal, setShowPagModal, showPagModalRoom,
    setShowPagModalRoom, quartosObs, setQuartosObs, quartosTipo, setQuartosTipo, setTipoManual, saving,
    setSaving, precosCalc, setPrecosCalc, calcLoading, obsOpen, setObsOpen, roomOpen, setRoomOpen,
    priceAdj, setPriceAdj, setAdjModalKey, pagAba, setPagAba, pgValor, setPgValor, pgDescSel,
    setPgDescSel, pgLocalSel, setPgLocalSel, pgLocal, setPgLocal, novoPag, setNovoPag, pgTipo, setPgTipo,
    pgNome, setPgNome, pgDesc, setPgDesc, adSinal, setAdSinal, adModo, setAdModo, adValor, setAdValor,
    availLoading, checkinStr, checkoutStr, dias, roomCatTimes, checkinHour, setCheckinHour,
    idadesCriancas, setIdadesCriancas, halfDailyMinCheckin, meiaDiaria, setMeiaDiaria, horaSaidaMeia,
    setHoraSaidaMeia, checkoutCatHora, temMeiaDiaria, checkinCatHora, availableRooms, addPagamento,
    isOrcSemCadastro, hospedagemIdDe, hospIdx, setHospIdx, semCadastroDraft, setSemCadastroDraft,
    mpFormDirty, novoPeriodo, mudaPeriodo, mudaDatasPeriodo, periodoValido, chaveDatas, periodoRepetido,
    mpDisp, aptosLivresPeriodo, mpPares, mpAptosFaltando, hasGuestsForAllRooms, faltaResponsavel, tipoDe,
    hasTipoForAllRooms, canNext2, allHospedes, handleGoToResumo,
  };
}
