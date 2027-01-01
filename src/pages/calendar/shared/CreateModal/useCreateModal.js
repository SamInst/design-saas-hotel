import { useState, useEffect, useRef, useMemo } from 'react';
import { reservaApi, cadastroApi, orcamentoApi, hospedagemApi } from '../../../../services/api';
import { tr } from '../../../../i18n';
import { toBrDate, formatDate, addDays, diffDays } from '../../utils/dateUtils';
import { comCriancas, criancasSemCadastro, buildGuestCalcParams, sugerirTipo } from '../../utils/reservaUtils';

const dia = (iso) => (iso ? new Date(`${iso}T00:00:00`) : null);
const diaSeguinte = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
const periodoVazio = (id, checkin = null, checkout = null) => ({ id, checkin, checkout, rooms: [], roomHospedes: {}, roomHospedesOrc: {}, roomTipo: {}, tipoManual: {} });

export function useCreateModal({ initialRoom, initialStart, initialEnd, initialAvailable, reservas, categorias, forceOrcamento, forceSolicitacao, forcePernoite, initialGrupo, confirmar, initialSelecoes }) {
  const conf = confirmar?.reservas?.length ? confirmar : null;
  const selIni = initialSelecoes?.length ? initialSelecoes : null;
  const isSolicitacao = forceSolicitacao;
  const isOrcamento = forceOrcamento;
  const isOrcSemCadastro = isOrcamento || isSolicitacao;
  const quartoFixo = forcePernoite && !!initialRoom;

  const [nomeSolicitante, setNomeSolicitante] = useState('');

  const [periodoMode, setPeriodoMode] = useState('unico');
  const [quartos, setQuartos] = useState(initialRoom ? [String(initialRoom)] : []);
  const [checkin, setCheckin] = useState(() => (forcePernoite ? new Date() : dia(initialStart)));
  const [checkout, setCheckout] = useState(() => dia(initialEnd) ?? (forcePernoite ? diaSeguinte(new Date()) : (initialStart ? diaSeguinte(dia(initialStart)) : null)));
  const [quartoHospedes, setQuartoHospedes] = useState({});
  const [quartoHospedesOrc, setQuartoHospedesOrc] = useState({});
  const [quartosTipo, setQuartosTipo] = useState({});
  const [tipoManual, setTipoManual] = useState({});
  const [periodos, setPeriodos] = useState([]);
  const proximoId = useRef(1);

  const totalAptos = periodoMode === 'unico' ? quartos.length : periodos.reduce((n, p) => n + p.rooms.length, 0);
  const tipo = totalAptos > 1 ? 'grupo' : 'simples';

  const [hospEmpresa, setHospEmpresa] = useState(false);
  const [empresaHosp, setEmpresaHosp] = useState(null);
  const [empresaBusca, setEmpresaBusca] = useState('');
  const [empresaRes, setEmpresaRes] = useState([]);
  const [empresaLoad, setEmpresaLoad] = useState(false);
  useEffect(() => {
    const t = empresaBusca.trim();
    if (!hospEmpresa || empresaHosp || t.length < 2) { setEmpresaRes([]); return undefined; }
    const h = setTimeout(async () => {
      setEmpresaLoad(true);
      try {
        const res = await cadastroApi.listarEmpresas({ termo: t, size: 8, page: 0 });
        setEmpresaRes((Array.isArray(res) ? res : (res.content ?? [])).map((e) => ({ id: e.id, nome: e.razao_social ?? e.razaoSocial ?? e.nome_fantasia ?? e.nomeFantasia ?? '' })));
      } catch { setEmpresaRes([]); }
      finally { setEmpresaLoad(false); }
    }, 300);
    return () => clearTimeout(h);
  }, [empresaBusca, hospEmpresa, empresaHosp]);
  const escolherEmpresa = async (e) => {
    setEmpresaRes([]); setEmpresaBusca(''); setEmpresaLoad(true);
    try {
      const res = await cadastroApi.buscarEmpresaPorId(e.id);
      const emp = res?.content?.[0] ?? res;
      const vinc = [...new Map((emp.pessoas_vinculadas ?? emp.pessoasVinculadas ?? []).map((p) => [p.id, p])).values()].map((p) => ({
        id: p.id, nome: p.nome, cpf: p.cpf ?? '', dataNascimento: p.data_nascimento ?? '',
        bloqueado: p.status === 'BLOQUEADO', _empresa: { id: e.id, nome: e.nome },
      }));
      setEmpresaHosp({ id: e.id, nome: e.nome, vinculados: vinc });
    } catch { setEmpresaHosp({ id: e.id, nome: e.nome, vinculados: [] }); }
    finally { setEmpresaLoad(false); }
  };
  const alternarEmpresa = (on) => { setHospEmpresa(on); if (!on) { setEmpresaHosp(null); setEmpresaBusca(''); setEmpresaRes([]); } };
  const vincEmpresa = hospEmpresa && empresaHosp ? empresaHosp.vinculados : null;

  const [grupoVinculado, setGrupoVinculado] = useState(conf?.grupoId ?? initialGrupo);
  const [grupoResponsavel, setGrupoResponsavel] = useState(conf?.descricao ?? '');
  const [gruposExistentes, setGruposExistentes] = useState([]);
  useEffect(() => {
    if (isOrcSemCadastro) return undefined;
    let cancel = false;
    hospedagemApi.listarGrupos()
      .then((list) => { if (!cancel) setGruposExistentes(Array.isArray(list) ? list : []); })
      .catch(() => { if (!cancel) setGruposExistentes([]); });
    return () => { cancel = true; };
  }, [isOrcSemCadastro]);

  const checkinStr = checkin ? formatDate(checkin) : '';
  const checkoutStr = checkout ? formatDate(checkout) : '';
  const dias = checkinStr && checkoutStr ? diffDays(checkinStr, checkoutStr) : 0;

  const allRoomIds = useMemo(() => categorias.flatMap((c) => c.quartos), [categorias]);
  const categoriaDe = (q) => categorias.find((c) => (c.quartos || []).map(String).includes(String(q)));
  const roomCatTimes = (q) => {
    const cat = categoriaDe(q);
    return { checkin: cat?.checkin || '14:00', checkout: cat?.checkout || '12:00' };
  };

  const [idadesCriancas, setIdadesCriancas] = useState([]);
  const [horarios, setHorarios] = useState({});
  const mudaHorario = (rKey, campos) => setHorarios((p) => ({ ...p, [rKey]: { ...p[rKey], ...campos } }));
  const saidaMeiaAnterior = (q, ci) => {
    let max = null;
    for (const r of (reservas || [])) {
      if (!r.meiaDiaria || r.dataFim !== ci || String(r.quarto) !== String(q)) continue;
      const hr = (r.saidaPrevista || '').split(' ')[1]?.slice(0, 5);
      if (hr && (!max || hr > max)) max = hr;
    }
    return max;
  };

  const [apiAvailability, setApiAvailability] = useState(null);
  const [availLoading, setAvailLoading] = useState(false);
  useEffect(() => {
    if (!checkinStr || !checkoutStr || !allRoomIds.length) { setApiAvailability(null); setAvailLoading(false); return undefined; }
    let cancelled = false;
    setAvailLoading(true);
    setApiAvailability(null);
    reservaApi.verificarDisponibilidade({ data_entrada: toBrDate(checkinStr), data_saida: toBrDate(checkoutStr) })
      .then((results) => {
        if (!cancelled) setApiAvailability(new Set((Array.isArray(results) ? results : []).filter((r) => r.disponivel).map((r) => r.quarto_id ?? r.fk_quarto)));
      })
      .catch(() => { if (!cancelled) setApiAvailability(null); })
      .finally(() => { if (!cancelled) setAvailLoading(false); });
    return () => { cancelled = true; };
  }, [checkinStr, checkoutStr]); // eslint-disable-line

  const temOrcamento = (r, ci, co) => isOrcamento && reservas.some((res) => res.status === 'orcamento' && res.quarto === r && res.dataInicio < co && res.dataFim > ci);
  const ocupadoLocal = (r, ci, co) => reservas.some((res) => res.status !== 'orcamento' && res.quarto === r && res.dataInicio < co && res.dataFim > ci);

  const availableRooms = useMemo(() => {
    if (!checkinStr || !checkoutStr) return initialAvailable || allRoomIds;
    const livre = apiAvailability ? (r) => apiAvailability.has(r) : (r) => !ocupadoLocal(r, checkinStr, checkoutStr);
    return allRoomIds.filter((r) => livre(r) && !temOrcamento(r, checkinStr, checkoutStr));
  }, [checkinStr, checkoutStr, reservas, initialAvailable, allRoomIds, apiAvailability, isOrcamento]); // eslint-disable-line

  const confIdPorQuarto = useMemo(
    () => Object.fromEntries((conf?.reservas ?? []).filter((r) => r.quarto != null).map((r) => [String(r.quarto), r.id])),
    [conf]);
  const hospedagemIdDe = (q) => confIdPorQuarto[String(q)] ?? (conf?.reservas.length === 1 ? conf.reservas[0].id : undefined);

  const aplicarFaixas = (itens, montar) => {
    const faixas = [...new Set(itens.map((x) => montar.chave(x)))];
    if (faixas.length === 1) {
      const [ci, co] = faixas[0].split('|');
      setQuartos([...new Set(itens.map(montar.quarto).filter((q) => q != null).map(String))]);
      setCheckin(dia(ci));
      setCheckout(dia(co));
      return;
    }
    setPeriodoMode('multiplos');
    setPeriodos(faixas.map((f, i) => {
      const [ci, co] = f.split('|');
      const rooms = [...new Set(itens.filter((x) => montar.chave(x) === f).map(montar.quarto).filter((q) => q != null).map(String))];
      return { ...periodoVazio(i, dia(ci), dia(co)), rooms };
    }));
    proximoId.current = faixas.length;
  };

  useEffect(() => {
    if (!conf) return;
    const tipos = Object.fromEntries(conf.reservas.filter((r) => r.tipoHospedagem).map((r) => [String(r.quarto), r.tipoHospedagem]));
    const manual = Object.fromEntries(Object.keys(tipos).map((q) => [q, true]));
    aplicarFaixas(conf.reservas, { chave: (r) => `${r.dataInicio}|${r.dataFim}`, quarto: (r) => r.quarto });
    setQuartosTipo(tipos);
    setTipoManual(manual);
    setPeriodos((ps) => ps.map((p) => ({
      ...p,
      roomTipo: Object.fromEntries(p.rooms.filter((q) => tipos[q]).map((q) => [q, tipos[q]])),
      tipoManual: Object.fromEntries(p.rooms.filter((q) => tipos[q]).map((q) => [q, true])),
    })));
  }, []); // eslint-disable-line

  useEffect(() => {
    if (selIni) aplicarFaixas(selIni, { chave: (x) => `${x.start}|${x.end}`, quarto: (x) => x.room });
  }, []); // eslint-disable-line

  useEffect(() => {
    setQuartosTipo((prev) => {
      const next = { ...prev };
      quartos.forEach((q) => {
        if (!tipoManual[q]) next[q] = sugerirTipo((quartoHospedes[q]?.length || 0) + (quartoHospedesOrc[q]?.length || 0));
      });
      return next;
    });
  }, [quartos, quartoHospedes, quartoHospedesOrc, tipoManual]);

  const mudaPeriodo = (i, fn) => setPeriodos((ps) => ps.map((p, j) => (j === i ? fn(p) : p)));
  const adicionarPeriodo = () => setPeriodos((ps) => [...ps, periodoVazio(proximoId.current++)]);
  const periodoValido = (p) => p.checkin && p.checkout && formatDate(p.checkout) > formatDate(p.checkin);
  const chaveDatas = (p) => (periodoValido(p) ? `${formatDate(p.checkin)}|${formatDate(p.checkout)}` : null);
  const periodoRepetido = (i) => {
    const k = chaveDatas(periodos[i]);
    return k ? periodos.findIndex((p, j) => j < i && chaveDatas(p) === k) : -1;
  };

  const datasDiferentes = () => {
    setPeriodos([
      { ...periodoVazio(0, checkin, checkout), rooms: quartos, roomHospedes: quartoHospedes, roomHospedesOrc: quartoHospedesOrc, roomTipo: quartosTipo, tipoManual },
      periodoVazio(proximoId.current++),
    ]);
    setPeriodoMode('multiplos');
  };
  const mesmaData = () => {
    const juntar = (campo) => Object.assign({}, ...[...periodos].reverse().map((p) => p[campo]));
    setQuartos([...new Set(periodos.flatMap((p) => p.rooms))]);
    setQuartoHospedes(juntar('roomHospedes'));
    setQuartoHospedesOrc(juntar('roomHospedesOrc'));
    setQuartosTipo(juntar('roomTipo'));
    setTipoManual(juntar('tipoManual'));
    setCheckin(periodos[0]?.checkin ?? null);
    setCheckout(periodos[0]?.checkout ?? null);
    setPeriodoMode('unico');
  };

  const [mpDisp, setMpDisp] = useState({});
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
    const k = chaveDatas(periodos[i]);
    if (!k) return [];
    const [ci, co] = k.split('|');
    const usados = periodos.flatMap((o, j) => {
      if (j === i || !chaveDatas(o)) return [];
      const [oi, oo] = chaveDatas(o).split('|');
      return oi < co && oo > ci ? o.rooms.map((r) => parseInt(r)) : [];
    });
    const disp = mpDisp[k];
    const livre = disp instanceof Set ? (r) => disp.has(r) : (r) => !ocupadoLocal(r, ci, co);
    return allRoomIds.filter((r) => livre(r) && !temOrcamento(r, ci, co) && !usados.includes(r));
  };

  const periodosView = periodoMode === 'unico'
    ? [{ id: 0, checkin: checkinStr, checkout: checkoutStr, rooms: quartos, roomHospedes: quartoHospedes, roomHospedesOrc: quartoHospedesOrc, roomTipo: quartosTipo }]
    : periodos.map((p) => ({ ...p, checkin: p.checkin ? formatDate(p.checkin) : '', checkout: p.checkout ? formatDate(p.checkout) : '' }));

  const aptos = periodosView.flatMap((p, pi) => p.rooms.map((q) => {
    const livres = periodoMode === 'unico' ? availableRooms : aptosLivresPeriodo(pi);
    const carregando = periodoMode === 'unico' ? availLoading : mpDisp[chaveDatas(periodos[pi])] === 'loading';
    const datasOk = !!(p.checkin && p.checkout && p.checkout > p.checkin);
    const rKey = `${q}_${p.id}`;
    const h = horarios[rKey] ?? {};
    const ct = roomCatTimes(q);
    const minChegada = datasOk ? saidaMeiaAnterior(q, p.checkin) : null;
    const saidaMeia = h.saida || ct.checkout;
    return {
      q: String(q), pi, rKey, minChegada, saidaMeia,
      chegada: h.chegada || minChegada || ct.checkin,
      meia: !!h.meia,
      temMeia: !!h.meia && saidaMeia > ct.checkout, checkin: p.checkin, checkout: p.checkout,
      noites: datasOk ? diffDays(p.checkin, p.checkout) : 0,
      hospedes: p.roomHospedes?.[q] || [],
      hospedesOrc: p.roomHospedesOrc?.[q] || [],
      tipo: p.roomTipo?.[q] ?? '',
      categoria: categoriaDe(q)?.nome ?? '',
      ocupado: datasOk && !carregando && confIdPorQuarto[String(q)] == null && !livres.some((r) => String(r) === String(q)),
    };
  }));

  const setHospedes = (a, lista) => {
    const campo = isOrcSemCadastro ? 'roomHospedesOrc' : 'roomHospedes';
    if (periodoMode === 'unico') {
      (isOrcSemCadastro ? setQuartoHospedesOrc : setQuartoHospedes)((prev) => ({ ...prev, [a.q]: lista }));
      return;
    }
    mudaPeriodo(a.pi, (o) => {
      const n = { ...o, [campo]: { ...o[campo], [a.q]: lista } };
      if (!o.tipoManual?.[a.q]) n.roomTipo = { ...o.roomTipo, [a.q]: sugerirTipo(lista.length) };
      return n;
    });
  };
  const setTipoApto = (a, v) => {
    if (periodoMode === 'unico') {
      setQuartosTipo((prev) => ({ ...prev, [a.q]: v }));
      setTipoManual((prev) => ({ ...prev, [a.q]: !!v }));
      return;
    }
    mudaPeriodo(a.pi, (o) => ({ ...o, roomTipo: { ...o.roomTipo, [a.q]: v }, tipoManual: { ...o.tipoManual, [a.q]: !!v } }));
  };

  const itensCalculo = aptos.flatMap((a) => {
    if (!a.noites || !a.tipo) return [];
    const base = isOrcSemCadastro ? a.hospedesOrc : a.hospedes;
    const guests = (tipo === 'grupo' || isOrcamento) ? base : comCriancas(base, criancasSemCadastro(idadesCriancas, base, a.checkin), a.checkin);
    const item = (entrada, saida) => ({
      fk_quarto: parseInt(a.q),
      data_entrada: toBrDate(entrada),
      data_saida: toBrDate(saida),
      ...buildGuestCalcParams(guests),
      tipo_hospedagem: a.tipo,
    });
    const linhas = [{ key: a.rKey, item: item(a.checkin, a.checkout) }];
    if (!isOrcSemCadastro && a.temMeia) {
      linhas.push({ key: a.rKey, meia: true, item: item(a.checkout, addDays(a.checkout, 1)) });
    }
    return linhas;
  });
  const assinatura = JSON.stringify(itensCalculo);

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

  const [precos, setPrecos] = useState({ assinatura: '[]', valores: {}, erro: null });
  const [tentativa, setTentativa] = useState(0);
  const pedido = useRef(0);
  useEffect(() => {
    const n = ++pedido.current;
    if (!itensCalculo.length) { setPrecos({ assinatura, valores: {}, erro: null }); return undefined; }
    const t = setTimeout(async () => {
      try {
        const calcular = isOrcamento ? orcamentoApi.calcularPreco : reservaApi.calcularPreco;
        const res = await calcular(itensCalculo.map((x) => x.item));
        if (n !== pedido.current) return;
        const valores = {};
        const meias = {};
        (Array.isArray(res) ? res : []).forEach((r, i) => {
          const ix = itensCalculo[i];
          if (ix) (ix.meia ? meias : valores)[ix.key] = r;
        });
        Object.entries(meias).forEach(([k, m]) => { valores[k] = comMeiaDiaria(valores[k], m); });
        setPrecos({ assinatura, valores, erro: null });
      } catch (e) {
        if (n === pedido.current) setPrecos({ assinatura, valores: {}, erro: e?.message || tr('Não foi possível calcular o preço.') });
      }
    }, 300);
    return () => clearTimeout(t);
  }, [assinatura, tentativa]); // eslint-disable-line

  const calculando = precos.assinatura !== assinatura;
  const recalcular = () => { setPrecos((p) => ({ ...p, assinatura: null, erro: null })); setTentativa((x) => x + 1); };

  return {
    conf, isSolicitacao, isOrcamento, isOrcSemCadastro, quartoFixo, tipo, totalAptos,
    nomeSolicitante, setNomeSolicitante,
    periodoMode, datasDiferentes, mesmaData, periodos, setPeriodos, mudaPeriodo, adicionarPeriodo, periodoValido, periodoRepetido,
    chaveDatas, mpDisp, aptosLivresPeriodo, periodosView, aptos, setHospedes, setTipoApto,
    quartos, setQuartos, setQuartoHospedes, setQuartoHospedesOrc,
    checkin, setCheckin, checkout, setCheckout, checkinStr, checkoutStr, dias,
    availableRooms, availLoading, roomCatTimes,
    hospEmpresa, empresaHosp, setEmpresaHosp, empresaBusca, setEmpresaBusca, empresaRes, empresaLoad, escolherEmpresa, alternarEmpresa, vincEmpresa,
    grupoVinculado, setGrupoVinculado, grupoResponsavel, setGrupoResponsavel, gruposExistentes,
    mudaHorario, idadesCriancas, setIdadesCriancas,
    hospedagemIdDe, precosCalc: precos.valores, erroCalculo: precos.erro, calculando, recalcular,
  };
}
