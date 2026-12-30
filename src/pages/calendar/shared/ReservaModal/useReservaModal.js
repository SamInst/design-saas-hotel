import { useState, useCallback, useEffect, useRef, useMemo } from 'react';
import { maskBRL, parseBRL } from '../../../recepcao/shared/helpers';
import { novoPrecoToState } from '../../../../components/ui/PriceAdjustmentModal';
import { reservaApi, cadastroApi, hospedagemApi } from '../../../../services/api';
import { tr } from '../../../../i18n';
import { toBrDate, formatDate, diffDays } from '../../utils/dateUtils';
import { isPagamentoPendente, normalizeReserva, comCriancas, criancasSemCadastro, buildGuestCalcParams, sugerirTipo, alvoDe } from '../../utils/reservaUtils';

export function useReservaModal({ reserva, onClose, onUpdate, onSync, onNotify, categorias, tiposPagamento, dragValues, reservas, overnight, limpeza, groupInfo, onVoucherGrupo, inline, carregarDetalhes }) {
  const isOvernight = !!overnight;
  // Botão "Finalizar Limpeza" — compartilhado entre pernoite (overnight) e reserva.
  // Em pernoite vem de overnight.hasLimpeza; em reserva vem da prop `limpeza`.
  const limpezaBtnInfo = (overnight?.hasLimpeza && overnight.onFinalizarLimpeza)
    ? { responsavel: overnight.limpezaResponsavel, onFinalizar: overnight.onFinalizarLimpeza }
    : (limpeza?.onFinalizar ? limpeza : null);
  // ── Edit mode ──────────────────────────────────────────────────────────────
  // dragValues: { quarto, checkin (yyyy-MM-dd), checkout (yyyy-MM-dd) } — set when opened from drag/resize
  const [editing,      setEditing]      = useState(dragValues !== null);
  const [editQuarto,   setEditQuarto]   = useState(dragValues ? [String(dragValues.quarto)] : [String(reserva.quarto)]);
  const [editCheckin,  setEditCheckin]  = useState(dragValues ? new Date(dragValues.checkin + 'T00:00:00') : new Date(reserva.dataInicio + 'T00:00:00'));
  const [editCheckout, setEditCheckout] = useState(dragValues ? new Date(dragValues.checkout + 'T00:00:00') : new Date(reserva.dataFim + 'T00:00:00'));

  // ── Tabs ───────────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState('dados');

  // ── Pending ops + dirty tracking ───────────────────────────────────────────
  // Each op: { type: 'addPessoa'|'removePessoa'|'addPagamento'|'cancelPagamento', ...data }
  const [pendingOps,   setPendingOps]   = useState([]);
  const [editTipo,     setEditTipo]     = useState(reserva.tipoHospedagem ?? '');
  const [editTipoManual, setEditTipoManual] = useState(!!reserva.tipoHospedagem);
  const [editActiveTab, setEditActiveTab] = useState(dragValues ? 'reserva' : 'dados');
  const [movendo,      setMovendo]      = useState(dragValues !== null);
  const [editIdades,   setEditIdades]   = useState(reserva.idadesCriancas ?? []);
  const [editObs,      setEditObs]      = useState(reserva.observacao ?? '');
  const [ajOn,         setAjOn]         = useState(false);
  const [ajSinal,      setAjSinal]      = useState('desconto');
  const [ajModo,       setAjModo]       = useState('desconto');
  const [ajValor,      setAjValor]      = useState('');
  const ajNum   = ajModo === 'porcentagem' ? (Number(ajValor) || 0) : parseBRL(ajValor);
  const editAdj = ajOn && ajNum > 0 ? { mode: ajModo, sign: ajSinal, value: ajNum } : null;
  const [pagRegistrado, setPagRegistrado] = useState(null);
  const [hasChanges,   setHasChanges]   = useState(false);
  const [showDiscard,  setShowDiscard]  = useState(false);
  const [saving,       setSaving]       = useState(false);

  const addOp = (op) => {
    setPendingOps((prev) => [...prev, op]);
    setHasChanges(true);
  };

  const handleClose = (e) => {
    if (hasChanges) {
      const anchor = alvoDe(e);
      if (anchor) setBalao({ tipo: 'descartarFechar', anchor }); else setShowDiscard(true);
      return;
    }
    onClose();
  };

  const handleDiscard = () => {
    setShowDiscard(false);
    onClose();
  };

  // ── Pessoas ────────────────────────────────────────────────────────────────
  const [pessoas,         setPessoas]         = useState(reserva.hospedes ?? []);
  // O calendário carrega a versão leve; ao abrir, completa com consumos e composição das diárias.
  const [sincronizando, setSincronizando] = useState(() => !!carregarDetalhes && Number.isFinite(Number(reserva.id)));
  useEffect(() => {
    if (!carregarDetalhes || !Number.isFinite(Number(reserva.id))) { setSincronizando(false); return undefined; }
    let vivo = true;
    setSincronizando(true);
    hospedagemApi.buscarPorId(reserva.id)
      .then((h) => { if (vivo && h) onSync?.(normalizeReserva(h), { silencioso: true }); })
      .catch(() => {})
      .finally(() => { if (vivo) setSincronizando(false); });
    return () => { vivo = false; };
  }, [reserva.id]); // eslint-disable-line
  useEffect(() => {
    if (!editTipoManual) setEditTipo(sugerirTipo(pessoas.length) ?? '');
  }, [pessoas.length, editTipoManual]);
  const [pessoaQuery,     setPessoaQuery]     = useState('');
  const [pessoaResults,   setPessoaResults]   = useState([]);
  const [pessoaSearching, setPessoaSearching] = useState(false);
  const [showAddPessoa,   setShowAddPessoa]   = useState(false);
  const [pendingPessoa,   setPendingPessoa]   = useState(null); // { titular, selected: Set<id> }
  const pessoaTimerRef = useRef(null);

  // ── Pagamentos ─────────────────────────────────────────────────────────────
  const [pagamentos,     setPagamentos]     = useState(reserva.pagamentos ?? []);
  const [showPayModal,   setShowPayModal]   = useState(false);
  const [cancelPagId,    setCancelPagId]    = useState(null);
  const [cancelMotivo,   setCancelMotivo]   = useState('');
  const [viewPagamento,      setViewPagamento]      = useState(null);
  const [confirmPernoite,    setConfirmPernoite]    = useState(false);
  // Decisões da tela em balão sobre o próprio botão: { tipo, anchor, ... }
  const [balao, setBalao] = useState(null);
  const fecharBalao = useCallback(() => setBalao(null), []);
  const setaRef = useRef(null);
  const [confirmAusente,     setConfirmAusente]     = useState(false);
  const [confirmCancel,      setConfirmCancel]      = useState(false);
  const [confirmCancel2,     setConfirmCancel2]     = useState(false);
  const [cancelMotivRes,     setCancelMotivRes]     = useState('');
  const pessoaWrapRef = useRef(null);
  const pessoaDropRef = useRef(null);
  const [pessoaDropStyle, setPessoaDropStyle] = useState({});
  const [voucherLoading,     setVoucherLoading]     = useState(false); // gerando o PDF do voucher
  const [showVoucherChoice,  setShowVoucherChoice]  = useState(false);
  const [showVoucherScope,   setShowVoucherScope]   = useState(false); // escolha: voucher individual ou do grupo
  const [acoesOpen,          setAcoesOpen]          = useState(false);
  const [abaView,            setAbaView]            = useState('resumo');
  const [showAdjPreco,       setShowAdjPreco]       = useState(false);
  const [adjCalc,            setAdjCalc]            = useState(null);   // { valor_total, detalhes }
  const [infoCalc,           setInfoCalc]           = useState(null);   // diárias calculadas (aba Informações)
  const [infoCarregando,     setInfoCarregando]     = useState(false);

  // ── Derived ────────────────────────────────────────────────────────────────
  const totalPago  = pagamentos.filter((p) => !p.cancelado && !isPagamentoPendente(p.formaPagamento)).reduce((s, p) => s + (p.valor ?? 0), 0);
  const pendente   = reserva.valorTotal - totalPago;
  const dias       = diffDays(reserva.dataInicio, reserva.dataFim);
  const cat        = categorias.find((c) => c.quartos.includes(reserva.quarto));
  const allRoomIds = categorias.flatMap((c) => c.quartos);

  // Se houver consumos cobráveis, pergunta se devem entrar no voucher; senão gera direto.
  const temConsumos = (reserva.consumos ?? []).some((c) => !c.despesaPessoal);
  // Em grupo, pergunta antes se o voucher é só desta reserva ou do grupo inteiro.
  const emGrupo = !!(groupInfo && onVoucherGrupo);

  // ── Gerenciar Preços (ajuste manual) ───────────────────────────────────────
  // Calcula as diárias atuais (base, sem ajuste) e abre o mesmo modal usado na
  // criação. Ao aplicar, persiste o novo valor_total na reserva.
  const openGerenciarPreco = async () => {
    setShowAdjPreco(true);
    setAdjCalc(null);
    try {
      const res = await reservaApi.calcularPreco([{
        fk_quarto:    parseInt(reserva.quarto),
        data_entrada: toBrDate(reserva.dataInicio),
        data_saida:   toBrDate(reserva.dataFim),
        ...buildGuestCalcParams(comCriancas(pessoas, reserva.idadesCriancas, reserva.dataInicio)),
        ...(reserva.tipoHospedagem ? { tipo_hospedagem: reserva.tipoHospedagem } : {}),
      }]);
      setAdjCalc(Array.isArray(res) ? res[0] : res);
    } catch (e) {
      onNotify?.(e?.message ?? tr('Erro ao calcular preço.'), 'error');
      setShowAdjPreco(false);
    }
  };

  // Fallback das diárias do card. A reserva já traz as diárias gravadas (valor e
  // sazonalidade de cada noite), então o normal é não bater no /calcular-preco: ele
  // devolveria o preço de hoje, não o que foi cobrado. Só entra em cena quando a
  // hospedagem não tem diárias (registro antigo) — aí é a única fonte de detalhes.
  // No modo pernoite elas vêm prontas em overnight.diariasDetalhes.
  // Durante a edição quem calcula é o editCalc.
  useEffect(() => {
    if (editing) return;
    if (isOvernight) { setInfoCalc(null); return; }
    if ((reserva.diarias?.length ?? 0) > 0) { setInfoCalc(null); return; }
    if (reserva.quarto == null || !reserva.dataInicio || !reserva.dataFim) { setInfoCalc(null); return; }
    let cancelled = false;
    setInfoCarregando(true);
    reservaApi.calcularPreco([{
      fk_quarto:    parseInt(reserva.quarto),
      data_entrada: toBrDate(reserva.dataInicio),
      data_saida:   toBrDate(reserva.dataFim),
      ...buildGuestCalcParams(comCriancas(pessoas, reserva.idadesCriancas, reserva.dataInicio)),
      ...(reserva.tipoHospedagem ? { tipo_hospedagem: reserva.tipoHospedagem } : {}),
    }]).then((res) => { if (!cancelled) setInfoCalc(Array.isArray(res) ? res[0] : res); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setInfoCarregando(false); });
    return () => { cancelled = true; };
  }, [editing, reserva.id, reserva.quarto, reserva.dataInicio, reserva.dataFim, reserva.diarias?.length, pessoas.length]); // eslint-disable-line

  // Em modo pernoite os dados vêm via props e mudam após cada ação na Recepção.
  // Re-sincroniza as listas internas sem remontar o modal (preserva aba e rolagem).
  useEffect(() => {
    if (!isOvernight) return;
    setPessoas(reserva.hospedes ?? []);
    setPagamentos(reserva.pagamentos ?? []);
  }, [isOvernight, reserva.id, (reserva.hospedes ?? []).length, (reserva.pagamentos ?? []).length, reserva.valorTotal]); // eslint-disable-line

  // ── Phone display mask ─────────────────────────────────────────────────────
  const fmtPhone = (v) => {
    const d = (v || '').replace(/\D/g, '').slice(0, 11);
    if (!d) return '';
    if (d.length <= 10) return d.replace(/(\d{2})(\d{4})(\d{0,4})/, '($1) $2-$3').replace(/-$/, '');
    return d.replace(/(\d{2})(\d{5})(\d{0,4})/, '($1) $2-$3').replace(/-$/, '');
  };

  // ── Pessoa search ──────────────────────────────────────────────────────────
  const handlePessoaQuery = (val) => {
    setPessoaQuery(val);
    clearTimeout(pessoaTimerRef.current);
    if (val.trim().length < 2) { setPessoaResults([]); return; }
    pessoaTimerRef.current = setTimeout(() => {
      setPessoaSearching(true);
      cadastroApi.listarPessoas({ termo: val.trim(), size: 8 })
        .then((res) => {
          const list = Array.isArray(res) ? res : (res?.content ?? []);
          setPessoaResults(list.map((p) => {
            const r = p.pessoa ?? p;
            return {
              ...r,
              bloqueado: r.status === 'BLOQUEADO',
              acompanhantes: (r.acompanhantes ?? []).map((a) => ({
                id: a.id, nome: a.nome, cpf: a.cpf ?? '',
                bloqueado: a.status === 'BLOQUEADO',
                idade: a.idade ?? null,
                data_nascimento: a.data_nascimento ?? '',
              })),
            };
          }));
        })
        .catch(() => {})
        .finally(() => setPessoaSearching(false));
    }, 300);
  };

  // Local-only — queued for save
  const handleAddPessoa = (p) => {
    if (pessoas.find((h) => h.id === p.id)) return;
    setPessoas((prev) => [...prev, {
      id: p.id, nome: p.nome, cpf: p.cpf ?? '',
      telefone: p.celular ?? p.telefone ?? '', email: p.email ?? '',
      // Aniversário real do hóspede — usado no /calcular-preco (preview). Sem isto o
      // buildGuestCalcParams enviava uma data mock (adulto de 18 anos).
      dataNascimento: p.data_nascimento ?? p.dataNascimento ?? '',
    }]);
    addOp({ type: 'addPessoa', pessoaId: p.id });
  };

  const handlePessoaResultClick = (p) => {
    if (p.bloqueado) return;
    if (p.acompanhantes?.length > 0) {
      setPendingPessoa({ titular: p, selected: new Set() });
    } else {
      handleAddPessoa(p);
      setShowAddPessoa(false); setPessoaQuery(''); setPessoaResults([]);
    }
  };

  const togglePendingAcomp = (id) => setPendingPessoa((prev) => {
    const next = new Set(prev.selected);
    next.has(id) ? next.delete(id) : next.add(id);
    return { ...prev, selected: next };
  });

  const confirmAddPessoas = (withCompanions) => {
    const toAdd = [pendingPessoa.titular];
    if (withCompanions) {
      pendingPessoa.titular.acompanhantes
        .filter((a) => !a.bloqueado && pendingPessoa.selected.has(a.id))
        .forEach((a) => toAdd.push(a));
    }
    toAdd.forEach((p) => handleAddPessoa(p));
    setPendingPessoa(null); setShowAddPessoa(false); setPessoaQuery(''); setPessoaResults([]);
  };

  // ── Caixa flutuante de resultados ────────────────────────────────────────
  // Mesma mecânica do picker do assistente: portal em position:fixed ancorado no
  // campo, para a lista não ficar presa ao scroll da aba. Aqui abre para baixo.
  const showPessoaDrop = pendingPessoa !== null || pessoaResults.length > 0;

  useEffect(() => {
    if (!showPessoaDrop) return;
    const maxH = pendingPessoa ? 320 : 260;
    const place = () => {
      const el = pessoaWrapRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      setPessoaDropStyle({
        position: 'fixed', zIndex: 99999,
        left: rect.left, top: rect.bottom + 4, width: rect.width,
        maxHeight: Math.min(maxH, window.innerHeight - rect.bottom - 12),
      });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [showPessoaDrop, pendingPessoa, pessoaResults.length]);

  useEffect(() => {
    if (!showPessoaDrop) return;
    const handlePointerDown = (e) => {
      if (pessoaWrapRef.current?.contains(e.target)) return;
      if (pessoaDropRef.current?.contains(e.target)) return;
      setPessoaResults([]); setPendingPessoa(null);
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [showPessoaDrop]);

  // Torna outra pessoa o titular: reordena (titular sempre no topo) e enfileira a operação.
  const handleSetTitular = (pessoaId) => {
    setPessoas((prev) => {
      const target = prev.find((h) => h.id === pessoaId);
      if (!target) return prev;
      const rest = prev.filter((h) => h.id !== pessoaId).map((h) => ({ ...h, titular: false }));
      return [{ ...target, titular: true }, ...rest];
    });
    setPendingOps((prev) => [
      ...prev.filter((o) => o.type !== 'setTitular'),
      { type: 'setTitular', pessoaId },
    ]);
    setHasChanges(true);
  };

  const handleRemovePessoa = (pessoaId) => {
    setPessoas((prev) => prev.filter((h) => h.id !== pessoaId));
    // If pessoa was added in this session (pending), just cancel that op
    setPendingOps((prev) => {
      const hadAdd = prev.some((o) => o.type === 'addPessoa' && o.pessoaId === pessoaId);
      if (hadAdd) return prev.filter((o) => !(o.type === 'addPessoa' && o.pessoaId === pessoaId));
      return [...prev, { type: 'removePessoa', pessoaId }];
    });
    setHasChanges(true);
  };

  // ── Pagamentos ─────────────────────────────────────────────────────────────
  // Local-only — queued for save
  const handleAddPagamento = (payment) => {
    const tp = tiposPagamento.find((t) => t.id === payment.tipo_pagamento?.id);
    const localId = `local-${Date.now()}`;
    const novo = {
      id:             localId,
      formaPagamento: tp?.descricao ?? '',
      nomePagador:    payment.nome_pagador ?? '',
      descricao:      payment.descricao ?? '',
      valor:          payment.valor ?? 0,
      cancelado:      false,
      // Mesmo formato de data_hora_registro do backend, para a linha já mostrar
      // data e hora antes de salvar. O GET depois substitui pelo valor real.
      dataRegistro:   new Date().toLocaleString('pt-BR'),
    };
    setPagamentos((prev) => [...prev, novo]);
    addOp({ type: 'addPagamento', localId, payment });
    // Volta direto para a lista; o pagamento só entra ao clicar em Salvar alterações.
    setShowPayModal(false);
  };
  const fecharPag = () => { setShowPayModal(false); setPagRegistrado(null); };
  const [pagInline, setPagInline] = useState(false);

  const handleConfirmCancelPagamento = () => {
    if (!cancelMotivo.trim()) return;
    // Mark cancelled locally
    setPagamentos((prev) => prev.map((p) =>
      p.id === cancelPagId
        ? { ...p, cancelado: true, motivoCancelamento: cancelMotivo.trim() }
        : p
    ));
    // If this is a locally-added payment (not yet saved), just remove both ops
    setPendingOps((prev) => {
      const hadAdd = prev.some((o) => o.type === 'addPagamento' && o.localId === cancelPagId);
      if (hadAdd) return prev.filter((o) => !(o.type === 'addPagamento' && o.localId === cancelPagId));
      return [...prev, { type: 'cancelPagamento', pagId: cancelPagId, motivo: cancelMotivo.trim() }];
    });
    setHasChanges(true);
    setCancelPagId(null);
    setCancelMotivo('');
  };

  // Descartar alterações: além de limpar a fila, as listas locais voltam ao que
  // veio da reserva — senão um pagamento não salvo continua aparecendo na view.
  const discardPendingOps = () => {
    setPendingOps([]);
    setHasChanges(false);
    setPessoas(reserva.hospedes ?? []);
    setPagamentos(reserva.pagamentos ?? []);
    setEditTipo(reserva.tipoHospedagem ?? '');
    setEditTipoManual(!!reserva.tipoHospedagem);
  };

  const handleSetTipo = (tipo) => {
    setEditTipo(tipo);
    setEditTipoManual(!!tipo);
    setHasChanges(true);
  };

  // ── Save all pending ops ────────────────────────────────────────────────────
  const handleSaveChanges = async () => {
    setSaving(true);
    const hasPessoaOps = pendingOps.some((o) => o.type === 'addPessoa' || o.type === 'removePessoa' || o.type === 'setTitular');
    const hasPagOps    = pendingOps.some((o) => o.type === 'addPagamento' || o.type === 'cancelPagamento');
    try {
      // Batch pessoa additions and removals into single calls each
      const addIds    = pendingOps.filter((o) => o.type === 'addPessoa').map((o) => o.pessoaId);
      const removeIds = pendingOps.filter((o) => o.type === 'removePessoa').map((o) => o.pessoaId);
      if (addIds.length)    await hospedagemApi.adicionarPessoas(reserva.id, addIds);
      if (removeIds.length) await hospedagemApi.removerPessoas(reserva.id, removeIds);
      // Troca de titular (após add/remove, para a pessoa já existir). Mantém só a última escolha.
      const titularOp = [...pendingOps].reverse().find((o) => o.type === 'setTitular');
      if (titularOp) await hospedagemApi.definirTitular(reserva.id, titularOp.pessoaId);

      const tipoMudou = editActiveTab === 'pessoas' && editTipo && editTipo !== reserva.tipoHospedagem;
      if (tipoMudou) {
        const cat   = categorias.find((c) => (c.quartos || []).map(String).includes(String(reserva.quarto)));
        const hIn   = (reserva.chegadaPrevista || '').split(' ')[1]?.slice(0, 5) || cat?.checkin || '14:00';
        const hMeia = reserva.meiaDiaria ? (reserva.saidaPrevista || '').split(' ')[1]?.slice(0, 5) : null;
        await reservaApi.editar(reserva.id, {
          tipo_hospedagem:    editTipo,
          quarto_id:          parseInt(reserva.quarto),
          data_hora_checkin:  `${toBrDate(reserva.dataInicio)} ${hIn}`,
          data_hora_checkout: `${toBrDate(reserva.dataFim)} ${cat?.checkout || '12:00'}`,
          ...(hMeia ? { hora_saida_meia_diaria: hMeia } : {}),
        });
      }

      // Payment ops (one at a time)
      const statusBackend = reserva.status === 'hospedado' ? 'PERNOITE_ATIVO' : 'RESERVA_ATIVA';
      for (const op of pendingOps) {
        if (op.type === 'addPagamento')
          await hospedagemApi.adicionarPagamentos(
            reserva.id,
            { pagamentos: [op.payment] },
            { quartoId: reserva.quarto, status: statusBackend },
          );
        else if (op.type === 'cancelPagamento')
          await reservaApi.cancelarPagamento(op.pagId, op.motivo);
      }

      setPendingOps([]);
      setHasChanges(false);

      if (hasPessoaOps || hasPagOps || tipoMudou) {
        // Os endpoints de pessoas recalculam diárias/valor_total no backend (e removem o
        // desconto vigente); os de pagamento devolvem id real, data/hora e funcionário.
        // Nos dois casos re-buscamos a reserva para a view refletir o que foi gravado.
        try {
          const upd = await hospedagemApi.buscarPorId(reserva.id);
          const normalized = normalizeReserva(upd);
          onSync?.(normalized);
          setPessoas(normalized.hospedes ?? []);
          setPagamentos(normalized.pagamentos ?? []);
        } catch {
          // Sem o GET, ao menos o pai fica com o que temos localmente.
          onSync?.({ ...reserva, pagamentos });
        }
      }
      onNotify?.(tr('Alterações salvas!'));
      if (inline) { setEditing(false); setEditActiveTab('dados'); }
    } catch (e) {
      onNotify?.(e?.message ?? tr('Erro ao salvar alterações.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  // ── Edit calc ─────────────────────────────────────────────────────────────
  const [editCalc,        setEditCalc]        = useState(null);
  const [editCalcLoading, setEditCalcLoading] = useState(false);
  const [origCalc,        setOrigCalc]        = useState(null);

  // ── Room availability for the edit dates ─────────────────────────────────────
  const [editAvailability, setEditAvailability] = useState(null); // Set<roomId> | null
  const [editAvailLoading, setEditAvailLoading] = useState(false);

  // Re-check availability via /disponibilidade/quartos whenever the edit dates change
  useEffect(() => {
    if (!editing || !editCheckin || !editCheckout) { setEditAvailability(null); setEditAvailLoading(false); return; }
    let cancelled = false;
    setEditAvailLoading(true);
    setEditAvailability(null);
    const brDate = (d) => toBrDate(formatDate(d));
    reservaApi.verificarDisponibilidade({
      data_entrada: brDate(editCheckin),
      data_saida:   brDate(editCheckout),
    }).then((results) => {
      if (cancelled) return;
      const avail = new Set(
        (Array.isArray(results) ? results : [])
          .filter((r) => r.disponivel)
          .map((r) => r.quarto_id ?? r.fk_quarto)
      );
      // This reservation occupies its own room for these dates, so the API reports it as
      // unavailable — keep it selectable so the user isn't blocked from their current room.
      avail.add(reserva.quarto);
      setEditAvailability(avail);
    }).catch(() => { if (!cancelled) setEditAvailability(null); })
      .finally(() => { if (!cancelled) setEditAvailLoading(false); });
    return () => { cancelled = true; };
  }, [editing, editCheckin, editCheckout]); // eslint-disable-line

  const editAvailableRooms = useMemo(() => {
    if (!editAvailability) return allRoomIds;
    return allRoomIds.filter((r) => editAvailability.has(r));
  }, [editAvailability, allRoomIds]);

  // ── Occupied nights for the selected room (real-time, from in-memory calendar) ──
  // Builds a Set<'yyyy-MM-dd'> of nights already taken by OTHER reservations in the
  // currently-selected room, so the inline calendar can block them as the user picks dates.
  // Só reservas confirmadas/ativas ocupam de fato o quarto — alinhado ao backend
  // (verificarDisponibilidadeLote bloqueia RESERVA_ATIVA/PERNOITE_ATIVO/DAY_USE_ATIVO, mas NÃO
  // RESERVA_SOLICITADA). Solicitações pendentes, ausentes, cancelados e finalizados não bloqueiam.
  const BLOCKING_STATUSES = useMemo(() => new Set(['confirmada', 'hospedado']), []);

  // The parent only keeps the current+next month in memory, so navigating the inline
  // calendar to other months would show no occupied nights. Lazily fetch reservations for
  // any month the user navigates to and accumulate them here.
  const [extraReservas, setExtraReservas] = useState([]);
  const fetchedMonthsRef = useRef(new Set());
  const handleEditMonthChange = useCallback((year, month0) => {
    const key = `${year}-${month0}`;
    if (fetchedMonthsRef.current.has(key)) return;
    fetchedMonthsRef.current.add(key);
    hospedagemApi.buscar({
      status: ['RESERVA_ATIVA', 'PERNOITE_ATIVO', 'PERNOITE_FINALIZADO'],
      mes: month0 + 1,
      ano: year,
    }).then((data) => {
      // /hospedagem/buscar returns a FLAT array of reservations (same as loadReservas).
      const items = Array.isArray(data) ? data : [];
      const seen = new Set();
      const norm = [];
      for (const r of items) {
        if (!seen.has(r.id)) { seen.add(r.id); norm.push(normalizeReserva(r)); }
      }
      const valid = norm.filter((r) => r.dataInicio);
      setExtraReservas((prev) => {
        const known = new Set(prev.map((r) => r.id));
        return [...prev, ...valid.filter((r) => !known.has(r.id))];
      });
    }).catch(() => { fetchedMonthsRef.current.delete(key); }); // allow retry on failure
  }, []);

  // Occupancy with midday semantics: a stay runs from MIDDAY of check-in to MIDDAY of
  // check-out. So per calendar day we track which half is taken:
  //   • check-in day      → afternoon busy  (pm / right half)
  //   • full middle nights → whole day busy (am + pm)
  //   • check-out day     → morning busy    (am / left half)
  // This lets back-to-back reservations share a day (one leaves in the morning, the next
  // arrives in the afternoon). Map<'yyyy-MM-dd', { am: boolean, pm: boolean }>.
  const occupancy = useMemo(() => {
    const room = editQuarto[0];
    const map = new Map();
    if (!room) return map;
    const dkey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const mark = (d, half) => {
      const k = dkey(d);
      const cur = map.get(k) || { am: false, pm: false };
      cur[half] = true;
      map.set(k, cur);
    };
    const seen = new Set();
    const all = [...reservas, ...extraReservas].filter((r) => (seen.has(r.id) ? false : seen.add(r.id)));
    for (const res of all) {
      if (String(res.quarto) !== String(room)) continue;
      if (res.id === reserva.id) continue;             // ignore the reservation being edited
      if (!BLOCKING_STATUSES.has(res.status)) continue; // ignora solicitações/ausentes/etc.
      if (!res.dataInicio || !res.dataFim) continue;
      const start = new Date(res.dataInicio + 'T00:00:00');
      const end   = new Date(res.dataFim    + 'T00:00:00');
      if (!(start < end)) continue;
      mark(start, 'pm');                               // check-in: afternoon busy
      const cur = new Date(start); cur.setDate(cur.getDate() + 1);
      while (cur < end) { mark(cur, 'am'); mark(cur, 'pm'); cur.setDate(cur.getDate() + 1); } // full nights
      mark(end, 'am');                                 // check-out: morning busy
    }
    return map;
  }, [reservas, extraReservas, editQuarto, reserva.id, BLOCKING_STATUSES]);

  // ── Limites de período pela ocupação do quarto ────────────────────────────
  // A estadia vai do meio-dia do check-in ao meio-dia do check-out, então uma
  // noite só é livre se a tarde do dia e a manhã do dia seguinte estiverem livres.
  // Mesma regra que o DatePicker aplica no modo range (maxEndForStart).
  const maxCheckoutFor = useCallback((start) => {
    if (!start || occupancy.size === 0) return null;
    const cur = new Date(start); cur.setHours(0, 0, 0, 0);
    for (let i = 0; i < 400; i++) {
      cur.setDate(cur.getDate() + 1);
      const o = occupancy.get(formatDate(cur));
      if (!o || (!o.am && !o.pm)) continue;
      // Obstáculo é outra entrada (só a tarde ocupada): ainda dá para sair de manhã.
      if (o.pm && !o.am) return new Date(cur);
      const prev = new Date(cur); prev.setDate(prev.getDate() - 1);
      return prev;
    }
    return null;
  }, [occupancy]);

  const maxCheckout = useMemo(() => maxCheckoutFor(editCheckin), [maxCheckoutFor, editCheckin]);

  const mudaCheckin = (d) => {
    setEditCheckin(d);
    const max = maxCheckoutFor(d);
    if (editCheckout && d && (editCheckout <= d || (max && editCheckout > max))) {
      setEditCheckout(null);
    }
  };

  // Dias cuja tarde já está ocupada não podem receber um check-in.
  const checkinBloqueados = useMemo(() => {
    const set = new Set();
    occupancy.forEach((o, k) => { if (o.pm) set.add(k); });
    return set;
  }, [occupancy]);

  // Preço original ("antes"). Sem arraste, o primeiro /calcular-preco do modo de
  // edição já roda com o quarto, as datas e as pessoas da reserva — é o próprio
  // "antes" — e é reaproveitado no efeito abaixo, evitando uma segunda chamada.
  useEffect(() => {
    if (!editing || !dragValues) return;
    let cancelled = false;
    setOrigCalc(null);
    reservaApi.calcularPreco([{
      fk_quarto:    parseInt(reserva.quarto),
      data_entrada: toBrDate(reserva.dataInicio),
      data_saida:   toBrDate(reserva.dataFim),
      ...buildGuestCalcParams(comCriancas(pessoas, reserva.idadesCriancas, reserva.dataInicio)),
      ...(reserva.tipoHospedagem ? { tipo_hospedagem: reserva.tipoHospedagem } : {}),
    }]).then((res) => { if (!cancelled) setOrigCalc(Array.isArray(res) ? res[0] : res); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [editing]);

  // Meia diária (saída tardia) na edição: começa como está gravada na reserva.
  const horaMeiaOrig = reserva.meiaDiaria ? (reserva.saidaPrevista?.split(' ')[1]?.slice(0, 5) ?? '') : '';
  const [editMeia,     setEditMeia]     = useState(!!reserva.meiaDiaria);
  const [editHoraMeia, setEditHoraMeia] = useState(horaMeiaOrig);
  const editCatCheckout = categorias.find((c) => (c.quartos || []).map(String).includes(String(editQuarto[0])))?.checkout || '12:00';
  // A tarde do dia do check-out precisa estar livre para o hóspede ficar até mais tarde.
  // A meia diária já gravada na reserva continua valendo enquanto o check-out não muda.
  const meiaJaGravada = !!reserva.meiaDiaria && !!editCheckout && formatDate(editCheckout) === reserva.dataFim;
  const meiaBloqueada = !!editCheckout && !!occupancy.get(formatDate(editCheckout))?.pm && !meiaJaGravada;
  const temMeiaEdit   = editMeia && !!editHoraMeia && editHoraMeia > editCatCheckout && !meiaBloqueada;
  const meiaMudou     = temMeiaEdit !== !!reserva.meiaDiaria || (temMeiaEdit && editHoraMeia !== horaMeiaOrig);

  const idadesDaEdicao = (ref) => editActiveTab !== 'reserva' ? (reserva.idadesCriancas ?? [])
    : criancasSemCadastro(editIdades, pessoas.filter((p) => !(reserva.hospedes ?? []).some((h) => h.id === p.id)), ref);

  useEffect(() => {
    if (!editing || !editQuarto[0] || !editCheckin || !editCheckout) return;
    let cancelled = false;
    setEditCalcLoading(true);
    setEditCalc(null);
    const brDate = (d) => toBrDate(formatDate(d));
    const tipoCalc = editTipo || reserva.tipoHospedagem;
    const itens = [{
      fk_quarto:    parseInt(editQuarto[0]),
      data_entrada: brDate(editCheckin),
      data_saida:   brDate(editCheckout),
      ...buildGuestCalcParams(comCriancas(pessoas, idadesDaEdicao(formatDate(editCheckin)), editCheckin)),
      ...(tipoCalc ? { tipo_hospedagem: tipoCalc } : {}),
    }];
    // Mesma regra da criação: a meia diária é metade da noite do dia do check-out.
    if (temMeiaEdit) {
      const dia = new Date(editCheckout); dia.setDate(dia.getDate() + 1);
      itens.push({ ...itens[0], data_entrada: brDate(editCheckout), data_saida: brDate(dia) });
    }
    reservaApi.calcularPreco(itens).then((res) => {
      if (cancelled) return;
      const lista = Array.isArray(res) ? res : [res];
      const calc  = lista[0];
      const meia  = temMeiaEdit ? lista[1] : null;
      const meiaValor = meia ? Math.round(((meia.valor_total ?? 0) / 2) * 100) / 100 : 0;
      if (!calc || meiaValor <= 0) { setEditCalc(calc); return; }
      const noite = meia.detalhes?.[0] ?? {};
      setEditCalc({
        ...calc,
        valor_total: (calc.valor_total ?? 0) + meiaValor,
        detalhes: [...(calc.detalhes ?? []), {
          ...noite,
          valor_final: meiaValor,
          valor_criancas: noite.valor_criancas != null ? noite.valor_criancas / 2 : null,
          criancas: noite.criancas?.map((c) => ({ ...c, valor: c.valor / 2 })) ?? null,
          meia_diaria: true,
        }],
      });
    })
      .catch(() => {})
      .finally(() => { if (!cancelled) setEditCalcLoading(false); });
    return () => { cancelled = true; };
  }, [editing, editQuarto[0], editCheckin, editCheckout, pessoas, temMeiaEdit, editTipo, editIdades, editActiveTab]); // eslint-disable-line

  // ── Edit save (quarto/datas/obs) ──────────────────────────────────────────
  const [editSaving,    setEditSaving]    = useState(false);
  // Observação sai da edição: muda direto da view, pelo botão "Alterar observação".
  const [obsAberta, setObsAberta] = useState(false);
  const [obsTexto,  setObsTexto]  = useState('');
  const [obsSaving, setObsSaving] = useState(false);

  const handleSaveObs = async () => {
    setObsSaving(true);
    try {
      const cat = categorias.find((c) => (c.quartos || []).map(String).includes(String(reserva.quarto)));
      await onUpdate(reserva.id, {
        quarto_id:          parseInt(reserva.quarto),
        status:             'RESERVA_ATIVA',
        data_hora_checkin:  `${toBrDate(reserva.dataInicio)} ${cat?.checkin || '14:00'}`,
        data_hora_checkout: `${toBrDate(reserva.dataFim)} ${cat?.checkout || '12:00'}`,
        observacao:         obsTexto.trim(),
        hora_saida_meia_diaria: reserva.meiaDiaria ? horaMeiaOrig : null,
        ...(reserva.valorTotal != null ? { valor_total: reserva.valorTotal } : {}),
      });
      setObsAberta(false);
    } finally {
      setObsSaving(false);
    }
  };

  const handleSaveEdit = async () => {
    setEditSaving(true);
    try {
      const valorTotal = editCalc?.valor_total ?? reserva.valorTotal;
      const editCat = categorias.find((c) => (c.quartos || []).map(String).includes(String(editQuarto[0])));
      const eci = editCat?.checkin || '14:00';
      const eco = editCat?.checkout || '12:00';
      await onUpdate(reserva.id, {
        quarto_id:          parseInt(editQuarto[0]),
        status:             'RESERVA_ATIVA',
        data_hora_checkin:  `${toBrDate(formatDate(editCheckin))} ${eci}`,
        data_hora_checkout: `${toBrDate(formatDate(editCheckout))} ${eco}`,
        observacao:         (reserva.observacao ?? '').trim(),
        hora_saida_meia_diaria: temMeiaEdit ? editHoraMeia : null,
        ...(valorTotal != null ? { valor_total: valorTotal } : {}),
      });
      setEditing(false);
    } finally {
      setEditSaving(false);
    }
  };

  const canSave = editQuarto.length > 0 && editCheckin && editCheckout && editCheckout > editCheckin;

  const hasChangedDatesOrRoom =
    editQuarto[0] !== String(reserva.quarto) ||
    (editCheckin  ? formatDate(editCheckin)  : '') !== reserva.dataInicio ||
    (editCheckout ? formatDate(editCheckout) : '') !== reserva.dataFim;

  const hasChangedData = hasChangedDatesOrRoom || meiaMudou;

  const carregaEdicao = () => {
    const a = novoPrecoToState(reserva.novoPreco);
    setEditIdades(reserva.idadesCriancas ?? []);
    setEditObs(reserva.observacao ?? '');
    setAjOn(!!a);
    setAjSinal(a?.sign ?? 'desconto');
    setAjModo(a?.mode ?? 'desconto');
    setAjValor(!a ? '' : a.mode === 'porcentagem' ? String(a.value) : maskBRL(String(Math.round(a.value * 100))));
  };
  useEffect(() => { if (!sincronizando && (!hasChanges || movendo)) carregaEdicao(); }, [sincronizando]); // eslint-disable-line

  const chaveAjuste = (a) => (a ? `${a.mode}|${a.mode === 'diaria' ? '' : a.sign}|${a.value}` : '');
  const reservaMudou = hasChangedData
    || JSON.stringify(editIdades) !== JSON.stringify(reserva.idadesCriancas ?? [])
    || editObs.trim() !== (reserva.observacao ?? '').trim()
    || chaveAjuste(editAdj) !== chaveAjuste(novoPrecoToState(reserva.novoPreco));
  useEffect(() => {
    if (editing && editActiveTab === 'reserva' && reservaMudou) setHasChanges(true);
  }, [editing, editActiveTab, reservaMudou]);

  const abrirEdicaoReserva = () => {
    setAcoesOpen(false);
    discardPendingOps();
    setMovendo(false);
    carregaEdicao();
    setEditQuarto([String(reserva.quarto)]);
    setEditCheckin(new Date(reserva.dataInicio + 'T00:00:00'));
    setEditCheckout(new Date(reserva.dataFim + 'T00:00:00'));
    setEditMeia(!!reserva.meiaDiaria);
    setEditHoraMeia(horaMeiaOrig);
    setOrigCalc(null);
    setShowPayModal(false);
    setEditActiveTab('reserva');
    setEditing(true);
  };

  // Sem arraste: o primeiro cálculo da edição vira o "antes", desde que quarto,
  // datas e pessoas ainda sejam os da reserva.
  useEffect(() => {
    if (!editing || dragValues || origCalc || !editCalc) return;
    if (hasChangedDatesOrRoom || meiaMudou || hasChanges) return;
    setOrigCalc(editCalc);
  }, [editing, editCalc, origCalc, hasChangedDatesOrRoom, hasChanges]); // eslint-disable-line

  const goBackFromEdit = (e) => {
    if (hasChanges) {
      const anchor = alvoDe(e);
      if (anchor) setBalao({ tipo: 'descartar', anchor }); else setShowDiscard(true);
      return;
    }
    setEditing(false); setEditActiveTab('dados');
  };

  const naoSalvo = hasChanges || (editing && hasChangedData);
  useEffect(() => {
    if (!naoSalvo) return undefined;
    const avisar = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, [naoSalvo]);

  return {
    isOvernight, limpezaBtnInfo, editing, setEditing, editQuarto, setEditQuarto, editCheckin,
    editCheckout, setEditCheckout, pendingOps, setPendingOps, editTipo, editActiveTab, setEditActiveTab,
    movendo, editIdades, setEditIdades, editObs, setEditObs, ajOn, setAjOn, ajSinal, setAjSinal, ajModo,
    setAjModo, ajValor, setAjValor, editAdj, pagRegistrado, setPagRegistrado, hasChanges, setHasChanges,
    showDiscard, setShowDiscard, saving, setSaving, handleClose, handleDiscard, pessoas, setPessoas,
    sincronizando, pessoaQuery, setPessoaQuery, pessoaResults, setPessoaResults, pessoaSearching,
    pendingPessoa, setPendingPessoa, pagamentos, setPagamentos, showPayModal, setShowPayModal,
    setCancelPagId, cancelMotivo, setCancelMotivo, viewPagamento, setViewPagamento, balao, setBalao,
    fecharBalao, setaRef, cancelMotivRes, setCancelMotivRes, pessoaWrapRef, pessoaDropRef, pessoaDropStyle, voucherLoading, setVoucherLoading, showVoucherChoice,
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
  };
}
