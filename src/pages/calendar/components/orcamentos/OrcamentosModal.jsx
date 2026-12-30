import { useState, useCallback, useEffect, useRef, useContext } from 'react';
import { ChevronRight, Plus, Pencil, Trash2, ChevronDown, Loader2, X, XCircle, FileDown, FileText, MoreVertical } from 'lucide-react';
import { Button } from '../../../../components/ui/Button';
import { gerarVoucherReserva } from '../../shared/gerarVoucherReserva';
import { DatePicker } from '../../../../components/ui/DatePicker';
import { userStorage, orcamentoApi } from '../../../../services/api';
import styles from '../../BookingCalendar.module.css';
import { comoBotao } from '../../utils/acessivel';
import { tr } from '../../../../i18n';
import { parseBrDate, toBrDate, diaSemana, formatDate, diffDays, fmtDateBR, calcAge } from '../../utils/dateUtils';
import { fmtBRL, fmtRoom, diariasTxt, rotuloTipo, maisRecentePrimeiro } from '../../utils/formatters';
import { mapStatus, normalizeReserva, meiaPorUltimo, groupDiarias, adicionalMenor, buildGuestCalcParams } from '../../utils/reservaUtils';
import { TIPOS_HOSPEDAGEM, TIPO_HOSPEDAGEM_LABEL, TIPO_POR_PESSOAS } from '../../constants/calendarConstants';
import { linhasMenores, LinhasDiariasGl, Esqueleto } from '../../shared/comum';
import { JanelaDirCtx, GavetaDir, GavetaLado, QuartosOrcamento, CabecalhoGaveta, RodapeOpcoes, Janela } from '../../shared/janelas/janelas';
import { Balao, BalaoAcoes } from '../../shared/balao';
import { CreateModal } from '../../shared/CreateModal/CreateModal';
import { CalendarButton } from '../../../../components/ui/CalendarButton';

// ─── Orçamentos Modal ─────────────────────────────────────────────────────────
export function OrcamentosModal({ onClose, categorias = [], tiposPagamento = [], reservas = [], roomDescMap = {}, onSave, onSelectReserva, onNotify, onAlterado, naAba = false, onCount, buscaExterna }) {
  const [search,      setSearch]      = useState('');
  const [orcamentos,  setOrcamentos]  = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [expanded,    setExpanded]    = useState(new Set()); // Set de IDs expandidos
  const [editOrc,     setEditOrc]     = useState(null);      // orçamento sendo editado
  const [editNome,    setEditNome]    = useState('');
  const [editHosp,    setEditHosp]    = useState([]);
  const [editErro,    setEditErro]    = useState('');
  const [editSaving,  setEditSaving]  = useState(false);
  const [showCreate,    setShowCreate]    = useState(false); // abre CreateModal como Novo Orçamento
  const [cancelOrc,     setCancelOrc]     = useState(null);  // orçamento a cancelar
  const [cancelAnchor,  setCancelAnchor]  = useState(null);  // com âncora: confirma no balão
  const [cancelMotivo,  setCancelMotivo]  = useState('');
  const [cancelSaving,  setCancelSaving]  = useState(false);
  const [openMenuId,    setOpenMenuId]    = useState(null);  // id do orçamento com menu aberto
  const [orcAberto,     setOrcAberto]     = useState(null);
  const dirOrc = useContext(JanelaDirCtx);
  const timerRef  = useRef(null);
  const menuRef   = useRef(null);
  const [orcCalcs, setOrcCalcs] = useState({});

  useEffect(() => {
    const orc = orcamentos.find((o) => o.id === orcAberto);
    const hosp = (orc?.hospedagens ?? []).filter((h) => (h.quarto_id ?? h.quarto?.id) && h.data_hora_checkin && h.data_hora_checkout);
    if (!dirOrc || !hosp.length) { setOrcCalcs({}); return; }
    let cancelled = false;
    orcamentoApi.calcularPreco(hosp.map((h) => ({
      fk_quarto:    h.quarto_id ?? h.quarto?.id,
      data_entrada: toBrDate(parseBrDate(h.data_hora_checkin)),
      data_saida:   toBrDate(parseBrDate(h.data_hora_checkout)),
      ...buildGuestCalcParams((h.pessoas_orcamento ?? []).map((p) => ({ dataNascimento: p.data_nascimento }))),
      ...(h.tipo_hospedagem ? { tipo_hospedagem: h.tipo_hospedagem } : {}),
    }))).then((res) => {
      if (cancelled) return;
      const lista = Array.isArray(res) ? res : [res];
      setOrcCalcs(Object.fromEntries(hosp.map((h, i) => [h.id, lista[i]]).filter(([, c]) => c)));
    }).catch(() => { if (!cancelled) setOrcCalcs({}); });
    return () => { cancelled = true; };
  }, [dirOrc, orcAberto, orcamentos]);

  // Fecha o menu ao clicar fora
  useEffect(() => {
    const h = (e) => { if (!menuRef.current?.contains(e.target)) setOpenMenuId(null); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const fetchOrcamentos = useCallback((nome = '') => {
    setLoading(true);
    const params = nome.trim() ? { nomeSolicitante: nome.trim() } : {};
    orcamentoApi.buscar(params)
      .then((data) => setOrcamentos((Array.isArray(data) ? data : [])
        .sort((a, b) => maisRecentePrimeiro({ data: a.data_hora_registro, id: a.id }, { data: b.data_hora_registro, id: b.id }))))
      .catch(() => setOrcamentos([]))
      .finally(() => setLoading(false));
  }, []);

  // Busca inicial
  useEffect(() => { fetchOrcamentos(); }, []); // eslint-disable-line
  useEffect(() => { if (!loading && !search.trim()) {
    const hoje = formatDate(new Date());
    onCount?.(orcamentos.filter((o) => {
      const hs = o.hospedagens ?? [];
      const canc = o.status != null ? (o.status + '').toUpperCase() === 'ORCAMENTO_CANCELADO' : hs.length > 0 && hs.every((h) => mapStatus(h) === 'cancelado');
      return !canc && !hs.some((h) => { const co = parseBrDate(h.data_hora_checkout); return co && co < hoje; });
    }).length);
  } }, [orcamentos, loading]); // eslint-disable-line

  const handleSearch = (val) => {
    setSearch(val);
    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => fetchOrcamentos(val), 400);
  };
  useEffect(() => { if (naAba && buscaExterna != null && buscaExterna !== search) handleSearch(buscaExterna); }, [buscaExterna]); // eslint-disable-line

  const toggleExpand = (id) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  // ── Editar nome do orçamento ───────────────────────────────────────────────
  const openEditOrc = (e, orc) => {
    e.stopPropagation();
    setEditOrc(orc);
    setEditNome(orc.nome_solicitante ?? '');
    setEditErro('');
    setEditHosp((orc.hospedagens ?? []).map((h, i) => ({
      key: h.id ?? `n${i}`,
      quarto: String(h.quarto_id ?? h.quarto?.id ?? ''),
      tipo: h.tipo_hospedagem ?? '',
      ini: parseBrDate(h.data_hora_checkin),
      fim: parseBrDate(h.data_hora_checkout),
      horaIni: String(h.data_hora_checkin ?? '').split(' ')[1] ?? '14:00',
      horaFim: String(h.data_hora_checkout ?? '').split(' ')[1] ?? '12:00',
      obs: h.observacao ?? '',
      pessoas: (h.pessoas_orcamento ?? []).map((p, k) => ({ key: p.id ?? `p${k}`, nome: p.nome ?? '', nasc: parseBrDate(p.data_nascimento) })),
    })));
  };

  const fecharEdicao = () => { setEditOrc(null); setEditNome(''); setEditHosp([]); setEditErro(''); };
  const setHosp = (key, patch) => setEditHosp((l) => l.map((h) => (h.key === key ? { ...h, ...patch } : h)));
  const setPessoa = (key, pk, patch) => setEditHosp((l) => l.map((h) => (h.key === key ? { ...h, pessoas: h.pessoas.map((p) => (p.key === pk ? { ...p, ...patch } : p)) } : h)));
  const addApto = () => setEditHosp((l) => {
    const base = l[l.length - 1];
    return [...l, { key: `n${Date.now()}`, quarto: '', tipo: '', ini: base?.ini ?? '', fim: base?.fim ?? '', horaIni: base?.horaIni ?? '14:00', horaFim: base?.horaFim ?? '12:00', obs: '', pessoas: [{ key: `p${Date.now()}`, nome: '', nasc: '' }] }];
  });
  const editValido = !!editNome.trim() && (editHosp.length === 0 || editHosp.every((h) => h.quarto && h.ini && h.fim && h.ini < h.fim && h.pessoas.length > 0 && h.pessoas.every((p) => p.nome.trim() && p.nasc && p.nasc <= formatDate(new Date()))));


  const handleSaveEditNome = async () => {
    if (!editOrc || !editValido) return;
    setEditSaving(true); setEditErro('');
    try {
      if (!editHosp.length) {
        await orcamentoApi.editar({ id: editOrc.id, nome_solicitante: editNome.trim() });
      } else {
        const calc = await orcamentoApi.calcularPreco(editHosp.map((h) => ({
          fk_quarto: Number(h.quarto),
          data_entrada: toBrDate(h.ini),
          data_saida: toBrDate(h.fim),
          ...buildGuestCalcParams(h.pessoas.map((p) => ({ dataNascimento: p.nasc }))),
          ...(h.tipo ? { tipo_hospedagem: h.tipo } : {}),
        })));
        const lista = Array.isArray(calc) ? calc : [calc];
        await orcamentoApi.editar({
          id: editOrc.id,
          nome_solicitante: editNome.trim(),
          hospedagens: editHosp.map((h, k) => ({
            quarto_id: Number(h.quarto),
            status: 'ORCAMENTO',
            data_hora_checkin: `${toBrDate(h.ini)} ${h.horaIni}`,
            data_hora_checkout: `${toBrDate(h.fim)} ${h.horaFim}`,
            pessoas_orcamento: h.pessoas.map((p) => ({ nome: p.nome.trim(), data_nascimento: toBrDate(p.nasc) })),
            ...(h.obs.trim() ? { observacao: h.obs.trim() } : {}),
            valor_total: lista[k]?.valor_total ?? 0,
            ...(h.tipo ? { tipo_hospedagem: h.tipo } : {}),
          })),
        });
      }
      fecharEdicao();
      fetchOrcamentos(search);
      onAlterado?.();
    } catch (err) {
      setEditErro(err?.message || tr('Não foi possível salvar o orçamento.'));
    } finally {
      setEditSaving(false);
    }
  };

  // ── Gerar voucher do orçamento ─────────────────────────────────────────────
  const handleVoucher = (e, orc) => {
    e.stopPropagation();
    const _u = userStorage.get();
    const hospedagens = orc.hospedagens ?? [];
    const displayPeriodos = hospedagens.map((h) => {
      const checkin  = parseBrDate(h.data_hora_checkin);
      const checkout = parseBrDate(h.data_hora_checkout);
      const roomId   = String(h.quarto_id ?? h.quarto?.id ?? '');
      const pessoas  = (h.pessoas_orcamento ?? []).map((p) => ({ id: p.id, nome: p.nome }));
      return { checkin, checkout, rooms: [roomId], roomHospedes: { [roomId]: pessoas } };
    });
    const precosCalc = {};
    hospedagens.forEach((h, i) => {
      const roomId = String(h.quarto_id ?? h.quarto?.id ?? '');
      precosCalc[`${roomId}_${i}`] = { valor_total: h.valor_total ?? 0, detalhes: [], sazonalidades_aplicadas: [] };
    });
    gerarVoucherReserva({
      tipo: 'individual', periodoMode: 'unico',
      displayPeriodos, precosCalc, quartosObs: {}, roomDescMap: {},
      userName: _u?.pessoa?.nome ?? _u?.nome ?? '',
      solicitante: { nome: orc.nome_solicitante ?? '', cpf: '' },
      pagamentos: [],
      isOrcamento: true,
    });
  };

  // Hospedagem do orçamento abre na view da reserva — só quando já tem pessoa.
  const verHosp = (orc, h) => {
    if (!onSelectReserva || !(h.pessoas_orcamento ?? []).length) return;
    onSelectReserva(reservas.find((r) => r.id === h.id)
      ?? normalizeReserva({ ...h, orcamento_info: { id: orc.id, nome_solicitante: orc.nome_solicitante } }));
  };

  // ── Cancelar orçamento ────────────────────────────────────────────────────
  const openCancelOrc = (e, orc, anchor = null) => {
    e.stopPropagation();
    setCancelOrc(orc);
    setCancelAnchor(anchor);
    setCancelMotivo('');
  };
  const fecharCancelOrc = () => { setCancelOrc(null); setCancelAnchor(null); setCancelMotivo(''); };

  // Excluir: apaga o orçamento de vez (só cotação), depois da confirmação no balão.
  const handleConfirmCancel = async () => {
    if (!cancelOrc) return;
    setCancelSaving(true);
    try {
      await orcamentoApi.excluir(cancelOrc.id);
      setOrcamentos((prev) => prev.filter((o) => o.id !== cancelOrc.id));
      setOrcAberto((a) => (a === cancelOrc.id ? null : a));
      onNotify?.(tr('Orçamento excluído.'));
      fecharCancelOrc();
    } catch (e) {
      onNotify?.(e?.message ?? tr('Erro ao excluir o orçamento.'), 'error');
    } finally {
      setCancelSaving(false);
    }
  };

  return (
    <>
    {/* CreateModal como Novo Orçamento — renderizado sobre o modal de lista */}
    {showCreate && (
      <CreateModal
        forceOrcamento
        reservas={reservas}
        categorias={categorias}
        tiposPagamento={tiposPagamento}
        roomDescMap={roomDescMap}
        onClose={() => setShowCreate(false)}
        onSave={async (result) => {
          setShowCreate(false);
          fetchOrcamentos(search); // atualiza a lista após criar
          onSave?.(result);
        }}
        onNotify={() => {}}
      />
    )}

    <Janela open={!showCreate || !!dirOrc} onClose={onClose} size="md" hideHeader={naAba}
      title={naAba ? null : <><FileText size={15} /> {tr('Orçamentos')}{!loading && orcamentos.length > 0 && <span className={styles.janelaChip}>{orcamentos.length} {orcamentos.length === 1 ? tr('orçamento') : tr('orçamentos')}</span>}</>}
      acaoTopo={naAba ? null :
        <CalendarButton as={Button} variant="primary" baseVariant="primary" className={[styles.btnSolid, styles.btnPrimary, styles.btnTopo].join(' ')} onClick={() => setShowCreate(true)}>
          <Plus size={14} /> {tr('Novo')}
        </CalendarButton>
      }
    >
      {naAba ? (loading ? <Esqueleto /> : orcamentos.length === 0 ? (
        <p className={styles.sideVazio}>
          {search ? tr('Nenhum orçamento encontrado para "{{search}}".', { search }) : tr('Nenhum orçamento cadastrado.')}
        </p>
      ) : (() => {
        const todayISO = formatDate(new Date());
        const itens = orcamentos.map((orc) => {
          const hospedagens = orc.hospedagens ?? [];
          const total = hospedagens.reduce((s, h) => s + (h.valor_total ?? 0), 0);
          const cancelado = (orc.status != null
            ? (orc.status + '').toUpperCase() === 'ORCAMENTO_CANCELADO'
            : hospedagens.length > 0 && hospedagens.every((h) => mapStatus(h) === 'cancelado'));
          const vencido = !cancelado && hospedagens.some((h) => { const co = parseBrDate(h.data_hora_checkout); return co && co < todayISO; });
          return { orc, n: hospedagens.length, total, cancelado, vencido };
        });
        const abertos = itens.filter((i) => !i.cancelado && !i.vencido);
        const linha = ({ orc, n, total, cancelado, vencido }) => (
          <button key={orc.id} type="button" data-orc={orc.id}
            className={[styles.lbOrc, cancelado || vencido ? styles.lbOrcFim : '', orcAberto === orc.id ? styles.lbRowAtivo : ''].join(' ')}
            onClick={() => setOrcAberto(orcAberto === orc.id ? null : orc.id)}>
            <span className={styles.lbInfo}>
              <b className={styles.lbNome}>{orc.nome_solicitante}</b>
              <span className={styles.lbMeta}>
                {(orc.data_hora_registro ?? '').replace(/^(\d{2}\/\d{2})\/\d{4}\s+(\d{2}:\d{2}).*$/, `$1 ${tr('às')} $2`)}
                {n > 0 && <> · {n} {tr('hospedagem')}{n !== 1 ? 's' : ''}</>}
              </span>
            </span>
            <span className={styles.lbValor}>
              <b className={cancelado ? styles.lbRiscado : undefined}>{fmtBRL(total)}</b>
              {cancelado && <small>{tr('Cancelado')}</small>}
              {vencido && <small className={styles.lbVencido}>{tr('Vencido')}</small>}
            </span>
          </button>
        );
        return (
          <>
            {abertos.length === 0 ? <p className={styles.sideVazio}>{tr('Nenhum orçamento em aberto.')}</p> : (
              <section className={styles.lbSecao}>
                <div className={styles.lbSecaoHead}><h2>{tr('Em aberto')}</h2><span className={styles.lbQtd}>{abertos.length}</span></div>
                {abertos.map(linha)}
              </section>
            )}
          </>
        );
      })()) : loading ? (
        <Esqueleto />
      ) : orcamentos.length === 0 ? (
        <div className={styles.emptyState}>
          {search ? tr('Nenhum orçamento encontrado para "{{search}}".', { search }) : tr('Nenhum orçamento cadastrado.')}
        </div>
      ) : dirOrc ? (
        <div className={styles.dayRoomList}>
          {orcamentos.map((orc) => {
            const hospedagens = orc.hospedagens ?? [];
            const grandTotal  = hospedagens.reduce((s, h) => s + (h.valor_total ?? 0), 0);
            const isCancelado = (orc.status != null
              ? (orc.status + '').toUpperCase() === 'ORCAMENTO_CANCELADO'
              : hospedagens.length > 0 && hospedagens.every((h) => mapStatus(h) === 'cancelado'));
            const todayISO  = formatDate(new Date());
            const isExpired = !isCancelado && hospedagens.length > 0 && hospedagens.some((h) => {
              const co = parseBrDate(h.data_hora_checkout);
              return co && co < todayISO;
            });
            return (
              <div key={orc.id} data-orc={orc.id} {...comoBotao} aria-expanded={orcAberto === orc.id} className={[styles.dayRoomRow, orcAberto === orc.id ? styles.dayRoomRowAtivo : '', isCancelado ? styles.orcListGroupCancelado : ''].join(' ')}
                onClick={() => setOrcAberto(orcAberto === orc.id ? null : orc.id)}>
                <div className={styles.searchDropInfo}>
                  <div className={styles.searchDropName}>
                    {orc.nome_solicitante}
                    {isCancelado && <span className={[styles.orcStatusPill, styles.orcStatusPillCancelado].join(' ')}>{tr('Cancelado')}</span>}
                    {isExpired && <span className={[styles.orcStatusPill, styles.orcStatusPillVencido].join(' ')}>{tr('Vencido')}</span>}
                  </div>
                  <div className={styles.searchDropMeta}>
                    {orc.data_hora_registro}
                    {hospedagens.length > 0 && <> · {hospedagens.length} {tr('hospedagem')}{hospedagens.length !== 1 ? 's' : ''}</>}
                    {grandTotal > 0 && <> · {fmtBRL(grandTotal)}</>}
                  </div>
                </div>
                <ChevronRight size={15} style={{ color: 'var(--text-2)', flexShrink: 0 }} />
              </div>
            );
          })}
        </div>
      ) : (
        <div className={styles.orcListRoot}>
          {orcamentos.map((orc) => {
            const isOpen      = expanded.has(orc.id);
            const hospedagens = orc.hospedagens ?? [];
            const grandTotal  = hospedagens.reduce((s, h) => s + (h.valor_total ?? 0), 0);

            // Cancelado: status explícito no orçamento OU todas as hospedagens canceladas
            const isCancelado = (orc.status != null
              ? (orc.status + '').toUpperCase() === 'ORCAMENTO_CANCELADO'
              : hospedagens.length > 0 && hospedagens.every((h) => mapStatus(h) === 'cancelado'));

            // Vencido: alguma hospedagem com checkout anterior a hoje — não pode ser aprovado
            const todayISO = formatDate(new Date());
            const isExpired = !isCancelado && hospedagens.length > 0 && hospedagens.some((h) => {
              const co = parseBrDate(h.data_hora_checkout);
              return co && co < todayISO;
            });

            return (
              <div key={orc.id} data-orc={orc.id} className={[
                styles.orcListGroup,
                isCancelado ? styles.orcListGroupCancelado : '',
                isExpired ? styles.orcListGroupExpired : '',
              ].join(' ')}>

                {/* ── Linha cabeçalho ── */}
                <div className={styles.orcListRowWrap}>
                  <button className={[styles.orcListRow, dirOrc && orcAberto === orc.id ? styles.orcListRowAtivo : ''].join(' ')}
                    onClick={() => (dirOrc ? setOrcAberto(orcAberto === orc.id ? null : orc.id) : toggleExpand(orc.id))}>
                    <div className={styles.orcListInfo}>
                      <span className={styles.orcListNameRow}>
                        <span className={styles.orcListName}>{orc.nome_solicitante}</span>
                        {isCancelado && <span className={[styles.orcStatusPill, styles.orcStatusPillCancelado].join(' ')}>{tr('Cancelado')}</span>}
                        {isExpired && <span className={[styles.orcStatusPill, styles.orcStatusPillVencido].join(' ')}>{tr('Vencido')}</span>}
                      </span>
                      <span className={styles.orcListMeta}>
                        {orc.data_hora_registro}
                        {hospedagens.length > 0 && (
                          <> · <b>{hospedagens.length}</b> {tr('hospedagem')}{hospedagens.length !== 1 ? 's' : ''}</>
                        )}
                        {grandTotal > 0 && <> · {fmtBRL(grandTotal)}</>}
                      </span>
                    </div>
                    {dirOrc ? <ChevronRight size={15} style={{ flexShrink: 0, color: 'var(--text-2)' }} /> : <ChevronDown size={14} style={{ flexShrink: 0, color: 'var(--text-2)', transition: 'transform 0.18s', transform: isOpen ? 'rotate(180deg)' : '' }} />}
                  </button>

                  {/* FAB de ações — oculto quando cancelado */}
                  {!isCancelado && (
                    <div
                      className={styles.orcMenuWrap}
                      ref={openMenuId === orc.id ? menuRef : null}
                    >
                      <CalendarButton variant="ghost"
                        className={[styles.orcMenuTrigger, openMenuId === orc.id ? styles.orcMenuTriggerActive : ''].join(' ')}
                        title={tr('Ações')}
                        onClick={(e) => { e.stopPropagation(); setOpenMenuId(openMenuId === orc.id ? null : orc.id); }}
                      >
                        <MoreVertical size={14} />
                      </CalendarButton>

                      {openMenuId === orc.id && (
                        <div className={styles.orcMenuDrop}>
                          <CalendarButton variant="ghost" className={styles.orcMenuItem} onClick={(e) => { setOpenMenuId(null); openEditOrc(e, orc); }}>
                            <Pencil size={12} /> {tr('Editar')}
                          </CalendarButton>
                          <CalendarButton variant="ghost" className={styles.orcMenuItem} onClick={(e) => { setOpenMenuId(null); handleVoucher(e, orc); }}>
                            <FileDown size={12} /> {tr('Gerar PDF')}
                          </CalendarButton>
                          <div className={styles.orcMenuDivider} />
                          <CalendarButton variant="destructive" className={[styles.orcMenuItem, styles.orcMenuItemDanger].join(' ')} onClick={(e) => { setOpenMenuId(null); openCancelOrc(e, orc, document.querySelector(`[data-orc="${orc.id}"]`)); }}>
                            <Trash2 size={12} /> {tr('Excluir')}
                          </CalendarButton>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* ── Hospedagens expandidas ── */}
                {isOpen && (
                  <div className={styles.orcHospList}>
                    {hospedagens.map((h) => {
                      const st       = mapStatus(h);
                      const pessoas  = h.pessoas_orcamento ?? [];
                      const checkin  = parseBrDate(h.data_hora_checkin);
                      const checkout = parseBrDate(h.data_hora_checkout);
                      const dias     = checkin && checkout ? diffDays(checkin, checkout) : 0;
                      const motivo   = h.motivo_cancelamento?.motivo_cancelamento ?? null;
                      const quartoId = h.quarto_id ?? h.quarto?.id ?? null;

                      return (
                        <div
                          key={h.id} {...comoBotao}
                          className={[styles.orcHospItem, st === 'cancelado' ? styles.orcHospItemCancelado : ''].join(' ')}
                          onClick={() => verHosp(orc, h)}
                          style={(h.pessoas_orcamento ?? []).length ? undefined : { cursor: 'default' }}
                        >
                          {/* ── Banda de período escura ── */}
                          <div className={styles.orcHospBand}>
                            <span className={styles.orcHospBandPeriod}>
                              {fmtDateBR(checkin)} → {fmtDateBR(checkout)}
                            </span>
                            <span className={styles.orcHospBandDiarias}>{diariasTxt(dias)}</span>
                          </div>

                          {/* Quarto */}
                          {quartoId && (
                            <div className={styles.orcHospRoomLabel}>
                              {tr('Apartamento')} {fmtRoom(quartoId)}
                            </div>
                          )}

                          {/* Pessoas — lista vertical sem chips */}
                          {pessoas.length > 0 && (
                            <div className={styles.orcHospPessoasList}>
                              {pessoas.map((p) => {
                                const age = calcAge(p.data_nascimento);
                                return (
                                  <div key={p.id} className={styles.orcHospPessoaRow}>
                                    <span className={styles.orcHospPessoaNome}>{p.nome}</span>
                                    {age !== null && <span className={styles.orcHospPessoaAge}>{age} {tr('anos')}</span>}
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Valor total */}
                          {h.valor_total > 0 && (
                            <div className={styles.orcHospFooter}>
                              <span className={styles.orcHospValor}>{tr('Total:')} {fmtBRL(h.valor_total)}</span>
                            </div>
                          )}

                          {/* Observação */}
                          {h.observacao && (
                            <div className={styles.orcHospObs}>{h.observacao}</div>
                          )}

                          {/* Motivo cancelamento */}
                          {motivo && (
                            <div className={styles.orcHospCancelReason}>
                              <XCircle size={11} style={{ flexShrink: 0 }} />
                              {motivo}
                              {h.motivo_cancelamento?.data_hora_registro && (
                                <span style={{ color: 'var(--text-2)', marginLeft: 4 }}>
                                  · {h.motivo_cancelamento.data_hora_registro}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Janela>

    {/* ── Orçamento aberto: conteúdo na direita ── */}
    {dirOrc && (() => {
      const orc = orcamentos.find((o) => o.id === orcAberto);
      if (!orc) return null;
      const hospedagens = orc.hospedagens ?? [];
      const grandTotal  = hospedagens.reduce((s, h) => s + (h.valor_total ?? 0), 0);
      const isCancelado = (orc.status != null
        ? (orc.status + '').toUpperCase() === 'ORCAMENTO_CANCELADO'
        : hospedagens.length > 0 && hospedagens.every((h) => mapStatus(h) === 'cancelado'));
      const todayISO  = formatDate(new Date());
      const isExpired = !isCancelado && hospedagens.some((h) => { const co = parseBrDate(h.data_hora_checkout); return co && co < todayISO; });
      const inicios   = hospedagens.map((h) => parseBrDate(h.data_hora_checkin)).filter(Boolean).sort();
      const fins      = hospedagens.map((h) => parseBrDate(h.data_hora_checkout)).filter(Boolean).sort();
      const nPessoas  = hospedagens.reduce((s, h) => s + (h.pessoas_orcamento ?? []).length, 0);
      const ev = { stopPropagation() {} };
      return (
        <GavetaDir classe={[styles.rvGavetaComRodape, styles.rvGavetaGrupo, styles.grpNovo].join(' ')} footer={isCancelado ? null : <div className={styles.grpRodape}><RodapeOpcoes itens={[
          { label: tr('Editar'), icon: <Pencil size={15} />, onClick: () => openEditOrc(ev, orc) },
          { label: tr('Excluir'), icon: <Trash2 size={14} />, danger: true, divider: true, onClick: (_, anchor) => openCancelOrc(ev, orc, anchor) },
        ]} />
          <CalendarButton variant="primary" type="button" className={[styles.bkBtn, styles.bkPrimario].join(" ")} style={{ marginLeft: "auto" }} onClick={() => handleVoucher(ev, orc)}><FileDown size={15} /> {tr("Gerar PDF")}</CalendarButton>
        </div>}>
          <div className={[styles.rcCard, isCancelado ? styles.rvCancelado : ''].join(' ')}>
            {(() => {
              const blocos = Object.values(hospedagens.reduce((acc, h) => {
                const ci = parseBrDate(h.data_hora_checkin); const co = parseBrDate(h.data_hora_checkout);
                const k = `${ci}|${co}`;
                (acc[k] ??= { inicio: ci, fim: co, itens: [] }).itens.push(h);
                return acc;
              }, {})).sort((a, b) => (a.inicio < b.inicio ? -1 : a.inicio > b.inicio ? 1 : a.fim < b.fim ? -1 : 1));
              const multi = blocos.length > 1;
              const ini = blocos[0]?.inicio; const fim = blocos[0]?.fim;
              const ativos = hospedagens.filter((h) => mapStatus(h) !== 'cancelado');
              const qid = (h) => h.quarto_id ?? h.quarto?.id ?? null;
              const par = (a, b) => (
                <div className={styles.glPar}>
                  {[a, b].map(([k, v]) => <div key={k} className={styles.nrRotulo}><span>{k}</span><b>{v}</b></div>)}
                </div>
              );
              return (
                <>
                  <CabecalhoGaveta titulo={tr('Orçamento')}
                    chips={[isCancelado && { txt: tr('Cancelado'), red: true }, isExpired && { txt: tr('Vencido'), red: true }]}
                    onClose={() => setOrcAberto(null)} />

                  <div className={[styles.rcSection, styles.grpCorpo].join(' ')}>
                    <div className={styles.nrResumo}>
                      <div className={styles.glDatas}>
                        <div className={styles.nrRotulo}><span>{tr('Nome do grupo')}</span><b>{orc.nome_solicitante || '—'}</b></div>
                        {par([tr('ID'), `#${orc.id}`], [tr('Pessoas'), nPessoas])}
                        {par([tr('Apartamentos'), hospedagens.length], [tr('Períodos'), blocos.length])}
                      </div>
                      {hospedagens.length === 0 && <p className={styles.sideVazio}>{tr('Nenhuma hospedagem neste orçamento.')}</p>}
                      {blocos.map((pr) => {
                        const itens = pr.itens.filter((h) => mapStatus(h) !== 'cancelado');
                        if (!itens.length) return null;
                        const n = pr.inicio && pr.fim ? diffDays(pr.inicio, pr.fim) : 0;
                        const totalPeriodo = itens.reduce((t, h) => t + (h.valor_total ?? 0), 0);
                        const linhas = itens.map((h) => {
                          const pes = h.pessoas_orcamento ?? [];
                          const idades = pes.map((x) => calcAge(x.data_nascimento)).filter((i) => i !== null && i < 18);
                          const tp = h.tipo_hospedagem || TIPO_POR_PESSOAS[pes.length] || null;
                          const calc = orcCalcs[h.id];
                          const det = meiaPorUltimo(calc?.detalhes);
                          const vals = det.map((d) => (d.valor_final ?? 0) - adicionalMenor(d));
                          const iguais = vals.length > 0 && vals.every((v) => Math.abs(v - vals[0]) < 0.005);
                          const dif = calc ? (h.valor_total ?? 0) - det.reduce((t, d) => t + (d.valor_final ?? 0), 0) : 0;
                          return {
                            key: h.id,
                            quarto: qid(h) ? fmtRoom(qid(h)) : '—',
                            hospedagem: tp ? rotuloTipo(tp) : '—',
                            total: fmtBRL(h.valor_total ?? 0),
                            detalhe: (
                              <>
                                <div className={styles.nrRotulo}><span>{tr('Diárias')}</span><b>{calc ? (iguais ? `${vals.length}x ${fmtBRL(vals[0])}` : fmtBRL(vals.reduce((t, v) => t + v, 0))) : n > 0 ? `${n}x ${fmtBRL((h.valor_total ?? 0) / n)}` : '—'}</b></div>
                                {idades.length > 0 && <div className={styles.nrRotulo}><span>{tr('Menores de idade')}</span><b>{idades.length} ({idades.join(', ')} {tr('anos')})</b></div>}
                                {det.some((d) => d.sazonalidade) && <div className={styles.glExtra}><LinhasDiariasGl grupos={groupDiarias(det)} /></div>}
                                {linhasMenores(det).map((m) => <div key={m.k} className={styles.nrRotulo}><span>{m.rotulo}</span><b style={{ whiteSpace: 'nowrap' }}>{m.valor}</b></div>)}
                                {Math.abs(dif) >= 0.005 && <div className={styles.nrRotulo}><span>{dif < 0 ? tr('Desconto') : tr('Acréscimo')}</span><b>{dif < 0 ? '− ' : '+ '}{fmtBRL(Math.abs(dif))}</b></div>}
                              </>
                            ),
                          };
                        });
                        return (
                          <div key={`${pr.inicio}|${pr.fim}`} className={styles.glBloco}>
                            <div className={styles.glDatas}>
                              {par([tr('Check-in'), `${toBrDate(pr.inicio)} · ${diaSemana(pr.inicio)}`], [tr('Check-out'), `${toBrDate(pr.fim)} · ${diaSemana(pr.fim)}`])}
                              {par([tr('Diárias'), n], [tr('Total'), fmtBRL(totalPeriodo)])}
                              <QuartosOrcamento linhas={linhas} />
                            </div>
                          </div>
                        );
                      })}
                      {ativos.length > 1 && (
                        <div className={styles.glDatas}>
                          <div className={[styles.nrRotulo, styles.glTotal].join(' ')}><span>{tr('Total geral')}</span><b>{fmtBRL(grandTotal)}</b></div>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </GavetaDir>
      );
    })()}

    {/* ── Modal: editar nome do orçamento ── */}
    <GavetaLado open={!!editOrc} onClose={fecharEdicao} size="sm"
      title={<><Pencil size={14} /> {tr('Editar Orçamento')}</>}
      footer={
        <div className={styles.footerRight}>
          <CalendarButton as={Button} variant="outline" baseVariant="secondary" onClick={fecharEdicao}>{tr('Cancelar')}</CalendarButton>
          <CalendarButton as={Button} variant="primary" baseVariant="primary" disabled={!editValido || editSaving} onClick={handleSaveEditNome}>
            {editSaving && <Loader2 size={13} className={styles.spin} />} {tr('Salvar')}
          </CalendarButton>
        </div>
      }
    >
      <div className={styles.glDatas}>
        <label className={styles.nrRotulo}>
          <span>{tr('Nome do grupo')}</span>
          <input className={[styles.glCampo, styles.glCampoCheio].join(' ')} value={editNome} autoFocus
            onChange={(e) => setEditNome(e.target.value.toUpperCase())} placeholder={tr('NOME DO GRUPO')} />
        </label>
      </div>
      {editHosp.map((h, idx) => (
        <div key={h.key} className={styles.edApto}>
          <div className={styles.edAptoCab}>
            <b>{tr('Apartamento')} {h.quarto ? fmtRoom(h.quarto) : idx + 1}</b>
            {editHosp.length > 1 && (
              <CalendarButton variant="ghost" type="button" className={styles.edRemover} onClick={() => setEditHosp((l) => l.filter((x) => x.key !== h.key))} aria-label={tr('Remover')}><Trash2 size={14} /></CalendarButton>
            )}
          </div>
          <div className={styles.glDatas}>
            <label className={styles.nrRotulo}>
              <span>{tr('Apartamento')}</span>
              <select value={h.quarto} onChange={(e) => setHosp(h.key, { quarto: e.target.value })}>
                <option value="">{tr('Selecione')}</option>
                {categorias.flatMap((c) => c.quartos).map((q) => <option key={q} value={String(q)}>{fmtRoom(q)}</option>)}
              </select>
            </label>
            <label className={styles.nrRotulo}>
              <span>{tr('Hospedagem')}</span>
              <select value={h.tipo} onChange={(e) => setHosp(h.key, { tipo: e.target.value })}>
                <option value="">{tr('Automática')}</option>
                {TIPOS_HOSPEDAGEM.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                {h.tipo && !TIPO_HOSPEDAGEM_LABEL[h.tipo] && <option value={h.tipo}>{h.tipo}</option>}
              </select>
            </label>
            <div className={styles.glPar}>
              <div className={styles.nrRotulo}><span>{tr('Check-in')}</span><div className={styles.dateCompact}><DatePicker sobrio mode="single" value={h.ini ? new Date(`${h.ini}T00:00:00`) : null} placeholder={tr('Escolher data')} onChange={(d) => setHosp(h.key, { ini: d ? formatDate(d) : '' })} /></div></div>
              <div className={styles.nrRotulo}><span>{tr('Check-out')}</span><div className={styles.dateCompact}><DatePicker sobrio mode="single" value={h.fim ? new Date(`${h.fim}T00:00:00`) : null} minDate={h.ini ? new Date(`${h.ini}T00:00:00`) : undefined} placeholder={tr('Escolher data')} onChange={(d) => setHosp(h.key, { fim: d ? formatDate(d) : '' })} /></div></div>
            </div>
            <label className={styles.nrRotulo}>
              <span>{tr('Observação')}</span>
              <input className={styles.glCampo} value={h.obs} onChange={(e) => setHosp(h.key, { obs: e.target.value })} />
            </label>
          </div>
          <div className={styles.edPessoas}>
            <small>{tr('Pessoas')}</small>
            {h.pessoas.map((p) => (
              <div key={p.key} className={styles.edPessoa}>
                <input className={styles.edNome} value={p.nome} aria-label={tr('Nome')} placeholder={tr('Nome')} onChange={(e) => setPessoa(h.key, p.key, { nome: e.target.value })} />
                <DatePicker sobrio mode="single" value={p.nasc ? new Date(`${p.nasc}T00:00:00`) : null} maxDate={new Date()} placeholder={tr('Data de nascimento')} onChange={(d) => setPessoa(h.key, p.key, { nasc: d ? formatDate(d) : '' })} />
                {h.pessoas.length > 1 && (
                  <CalendarButton variant="ghost" type="button" className={styles.edRemover} onClick={() => setHosp(h.key, { pessoas: h.pessoas.filter((x) => x.key !== p.key) })} aria-label={tr('Remover')}><X size={14} /></CalendarButton>
                )}
              </div>
            ))}
            <CalendarButton variant="secondary" type="button" className={styles.edAdd} onClick={() => setHosp(h.key, { pessoas: [...h.pessoas, { key: `p${Date.now()}`, nome: '', nasc: '' }] })}><Plus size={14} /> {tr('Adicionar pessoa')}</CalendarButton>
          </div>
        </div>
      ))}
      {editHosp.length > 0 && <CalendarButton variant="secondary" type="button" className={styles.edAdd} onClick={addApto}><Plus size={14} /> {tr('Adicionar apartamento')}</CalendarButton>}
      {editErro && <p className={styles.edErro} role="alert">{editErro}</p>}
    </GavetaLado>

    {/* ── Cancelar orçamento: balão de decisão (gaveta) ou modal ── */}
    {cancelOrc && cancelAnchor && (
      <Balao anchor={cancelAnchor} onClose={fecharCancelOrc}>
        <p className={styles.balaoMsg}>
          {tr('Excluir o orçamento de')} <b>{cancelOrc.nome_solicitante}</b>? {tr('Ele será apagado e esta ação não pode ser desfeita.')}
        </p>
        <BalaoAcoes onCancelar={fecharCancelOrc} cancelarTxt={tr('Voltar')} perigo
          confirmar={cancelSaving ? <Loader2 size={13} className={styles.spin} /> : tr('Excluir')}
          disabled={cancelSaving} onConfirmar={handleConfirmCancel} />
      </Balao>
    )}
    </>
  );
}
