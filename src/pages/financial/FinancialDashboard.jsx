import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Plus, Download, X, LayoutDashboard } from 'lucide-react';

import { Select }           from '../../components/ui/Input';
import {
  Painel, Topo, Abas, Miolo, Rodape, Titulo, Cartao, Linha, Par, Campo, Marcar,
  Botao, Redondo, Busca, Item, Vazio,
}                           from '../../components/ui/Vidro';
import { Notification }     from '../../components/ui/Notification';
import { DatePicker }       from '../../components/ui/DatePicker';
import { PaymentModal }     from '../../components/ui/PaymentModal';
import { relatorioApi, enumApi, quartoApi, funcionarioApi, arquivoApi } from '../../services/api';
import { usePermissions } from '../../hooks/usePermissions';
import { relatorioDiaPdf, relatorioFiltroPdf } from './financeiroReport';
import { ComparativoBarras } from './FinanceCharts';


import styles from './FinancialDashboard.module.css';
import { tr, locale } from '../../i18n';

// ─── Money helpers ─────────────────────────────────────────────

const fmt = (v) =>
  Number(v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

// ─── Icon por forma de pagamento ───────────────────────────────
// Ícone do filtro — o mesmo SVG da tela de Cadastros; herda a cor do botão.
function FilterIcon({ size = 16 }) {
  return (
    <svg
      width={size} height={size} viewBox="0 0 487 511.954"
      fill="currentColor" fillRule="evenodd" clipRule="evenodd"
      shapeRendering="geometricPrecision"
      aria-hidden="true" focusable="false"
    >
      <path fillRule="nonzero" d="M0 52.894h146.098a70.42 70.42 0 0118.388-32.26C177.18 7.874 194.783 0 214.13 0c19.37 0 36.95 7.874 49.645 20.569s20.569 30.275 20.569 49.644c0 19.348-7.874 36.95-20.569 49.645-12.76 12.673-30.319 20.569-49.645 20.569-19.282 0-36.884-7.896-49.579-20.569-8.79-8.812-15.29-19.936-18.453-32.326H0V52.894zm392.096 201.698a35.528 35.528 0 00-10.404-25.172 35.526 35.526 0 00-25.172-10.404 35.562 35.562 0 00-25.171 10.404c-6.413 6.369-10.404 15.334-10.404 25.172 0 9.837 3.991 18.802 10.382 25.193 6.391 6.391 15.356 10.382 25.193 10.382 9.837 0 18.802-3.991 25.193-10.382a35.728 35.728 0 0010.383-25.193zm14.069-49.645a70.26 70.26 0 0118.409 32.326h62.405v34.637h-62.405a70.366 70.366 0 01-18.409 32.326c-12.761 12.673-30.319 20.569-49.645 20.569-19.282 0-36.884-7.896-49.579-20.569-12.738-12.76-20.634-30.362-20.634-49.644 0-19.326 7.896-36.885 20.569-49.58 12.694-12.76 30.297-20.634 49.644-20.634 19.369 0 36.95 7.874 49.645 20.569zM260.11 271.91H0v-34.637h260.11v34.637zM67.007 424.421a70.414 70.414 0 0118.388-32.26c12.694-12.76 30.297-20.634 49.644-20.634 19.369 0 36.95 7.874 49.645 20.569 12.694 12.694 20.569 30.275 20.569 49.644 0 19.347-7.875 36.95-20.569 49.645-12.76 12.672-30.319 20.569-49.645 20.569-19.282 0-36.884-7.897-49.579-20.569-8.79-8.813-15.29-19.937-18.453-32.326H0v-34.638h67.007zm42.839-7.852c-6.391 6.369-10.382 15.334-10.382 25.171s3.991 18.802 10.382 25.193c6.391 6.391 15.356 10.383 25.193 10.383 9.838 0 18.803-3.992 25.193-10.383a35.728 35.728 0 0010.383-25.193 35.525 35.525 0 00-35.576-35.576 35.654 35.654 0 00-25.193 10.405zm121.603 7.852h255.508v34.638H231.449v-34.638zM188.937 45.042c-6.391 6.369-10.382 15.334-10.382 25.171 0 9.838 3.991 18.802 10.382 25.193 6.391 6.391 15.356 10.383 25.193 10.383 9.838 0 18.802-3.992 25.193-10.383a35.725 35.725 0 0010.383-25.193 35.524 35.524 0 00-35.576-35.575 35.653 35.653 0 00-25.193 10.404zm121.603 7.852H487v34.638H310.54V52.894z" />
    </svg>
  );
}

// Mesmos ícones do histórico de hospedagem (Cadastros). Pendente fica com o relógio.


// Datas do back-end chegam como dd/mm/aaaa (dia) e dd/mm/aaaa hh:mm (lançamento).
const parseDia  = (s) => { const [d, m, y] = (s ?? '').split('/').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
const diaSemana = (s) => parseDia(s).toLocaleDateString(locale(), { weekday: 'long' });
const dataLonga = (s) => parseDia(s).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' });
const horaDe = (s) => (s ?? '').split(' ')[1] ?? '—';

// Campo da ficha — mesmo desenho dos dados cadastrais em Cadastros.
const fmtQuarto = (q) => tr('Quarto {{id}}', { id: q.id });

// ─────────────────────────────────────────────────────────────
export default function FinancialDashboard() {
  const { can, loggedUser } = usePermissions();

  const canNovoLancamento  = can('FINANCEIRO', 'NOVO RELATORIO');
  const canEditar          = can('FINANCEIRO', 'EDITAR RELATORIO');
  const canEditarPagamento = can('FINANCEIRO', 'EDITAR PAGAMENTO');
  const canFiltros         = can('FINANCEIRO', 'FILTROS');
  const canHistoricoSaldo  = can('FINANCEIRO', 'HISTORICO DO FLUXO DE CAIXA');
  const canDashboard       = can('FINANCEIRO', 'DASHBOARD');
  const canValorParcial    = can('FINANCEIRO', 'ACESSO AO CARD DE DINHEIRO');
  const canValorTotalDia   = can('FINANCEIRO', 'RECEITAS DO DIA');

  const [grupos,         setGrupos]         = useState([]);
  const [pagamentos,     setPagamentos]     = useState({});
  const [tiposPagamento, setTiposPagamento] = useState([]);
  const [quartos,        setQuartos]        = useState([]);
  const [funcionarios,   setFuncionarios]   = useState([]);
  const [loadingData,    setLoadingData]    = useState(true);
  const [isSubmitting,   setIsSubmitting]   = useState(false);
  const [notification,   setNotification]   = useState(null);
  const [searchTerm,     setSearchTerm]     = useState('');
  const [selDay,         setSelDay]         = useState(null);
  const [showFormas,     setShowFormas]     = useState(false);
  // Dashboard: total (segue os filtros da lista), por mês ou por semana.
  const [dashModo,       setDashModo]       = useState('total');
  const [dashRef,        setDashRef]        = useState(() => new Date());
  const [dashDados,      setDashDados]      = useState(null); // { pagamentos, grupos }
  const [dashLoading,    setDashLoading]    = useState(false);
  const [dashFil,        setDashFil]        = useState({ modo: 'data', data: null, ini: null, fim: null, registro: '', pag: '', quarto: '', func: '' });
  const [dashFiltroAberto, setDashFiltroAberto] = useState(false);
  const [semanasAbertas, setSemanasAbertas] = useState(false);
  const dashCabRef = useRef(null);
  const dashBtnRef = useRef(null);
  const buscaBtnRef = useRef(null);
  const [isDesktop,      setIsDesktop]      = useState(() => window.matchMedia('(min-width: 1024px)').matches);
  const [activeFilters,  setActiveFilters]  = useState({});

  // modais
  const [showPaymentAdd,  setShowPaymentAdd]  = useState(false);
  const [showFilter,      setShowFilter]      = useState(false);
  const [showDetail,      setShowDetail]      = useState(false);
  const [abaLanc,         setAbaLanc]         = useState('relatorio');
  const [showEdit,        setShowEdit]        = useState(false);
  const [editInicial,     setEditInicial]     = useState('');
  const [showPaymentEdit, setShowPaymentEdit] = useState(false);
  const [item,            setItem]            = useState(null);

  // histórico de alterações do lançamento aberto
  const [historico,   setHistorico]   = useState([]);
  const [loadingHist, setLoadingHist] = useState(false);

  // form add — o tipo é definido pelo botão (Receita/Despesa)
  const [addTipoRegistro, setAddTipoRegistro] = useState('ENTRADA');

  // form edit
  const [editTipoRegistro, setEditTipoRegistro] = useState('ENTRADA');
  const [editQuarto,       setEditQuarto]       = useState('');
  const [editPessoal,      setEditPessoal]      = useState(false);
  const [editPagamento,    setEditPagamento]    = useState(null);

  // filtros
  const [fStart,   setFStart]   = useState(null);
  const [fEnd,     setFEnd]     = useState(null);
  const [fValores, setFValores] = useState('');
  const [fPagId,   setFPagId]   = useState('');
  const [fQuarto,  setFQuarto]  = useState('');
  const [fFuncId,  setFFuncId]  = useState('');

  const showNotif = (message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3000);
  };
  const toApiDate = (d) => d ? d.toISOString().split('T')[0] : undefined;

  useEffect(() => {
    // só carrega dados auxiliares quando o usuário tem permissão de usá-los
    if (canNovoLancamento || canEditar || canEditarPagamento || canFiltros) {
      enumApi.tipoPagamento().then(setTiposPagamento).catch(() => {});
    }
    if (canNovoLancamento || canEditar || canFiltros) {
      quartoApi.listar({ size: 900 }).then(r => setQuartos(r?.content ?? [])).catch(() => {});
    }
    if (canFiltros) {
      funcionarioApi.listar({ size: 200, page: 0 }).then(r => setFuncionarios(r?.content ?? [])).catch(() => {});
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fetchData = async (filters = {}) => {
    setLoadingData(true);
    try {
      const res = await relatorioApi.listar({ size: 200, ...filters });
      const lista = res?.page?.content ?? [];
      setGrupos(lista);
      setPagamentos(res?.pagamentos ?? {});
      return lista;
    } catch {
      showNotif(tr('Erro ao carregar lançamentos.'), 'error');
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => { fetchData(); }, []);
  // Filtro flutuante: fecha ao clicar fora (o calendário do período abre
  // fora da página, num portal, então cliques lá não contam).
  const pageRef   = useRef(null);
  const filtroRef = useRef(null);
  useEffect(() => {
    if (!showFilter) return;
    const fora = (e) => {
      if (filtroRef.current?.contains(e.target)) return;
      if (!pageRef.current?.contains(e.target)) return;
      setShowFilter(false);
    };
    const esc = (e) => { if (e.key === 'Escape') setShowFilter(false); };
    document.addEventListener('mousedown', fora);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', fora); document.removeEventListener('keydown', esc); };
  }, [showFilter]);

  const abriuDashboard = useRef(false);
  useEffect(() => {
    if (abriuDashboard.current || !canDashboard || !isDesktop) return;
    abriuDashboard.current = true;
    setShowFormas(true);
  }, [canDashboard, isDesktop]);
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const on = (e) => setIsDesktop(e.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  // ── ADD ───────────────────────────────────────────────────
  const abrirNovo = (tipo) => { setShowFormas(false); setShowDetail(false); setAddTipoRegistro(tipo); setShowPaymentAdd(true); };
  const openNovaReceita = () => abrirNovo('ENTRADA');
  const openNovaDespesa = () => abrirNovo('SAIDA');

  // Cria o lançamento direto a partir do PaymentModal (modal único)
  const handleAddFromPayment = async (pag) => {
    setIsSubmitting(true);
    try {
      const sign  = addTipoRegistro === 'SAIDA' ? -1 : 1;
      const valor = Math.abs(pag.valor) * sign;
      const { _arquivo, _arquivoRemov, _quarto, _despesaInterna, ...pagamentoBody } = pag;
      const relatorio = pagamentoBody.descricao?.trim() || null;
      const desconto  = pagamentoBody.desconto
        ? {
            ...(pagamentoBody.desconto._uuid ? { id: pagamentoBody.desconto._uuid } : {}),
            funcionario: { id: loggedUser?.id },
            porcentagem: pagamentoBody.desconto.porcentagem,
            valor:       pagamentoBody.desconto.valor,
          }
        : undefined;
      const body = {
        funcionario:     { id: loggedUser?.id },
        relatorio,
        tipo_registro:   addTipoRegistro,
        despesa_pessoal: !!_despesaInterna,
        pagamento:       { ...pagamentoBody, valor, funcionario: { id: loggedUser?.id }, desconto },
        ...(_quarto ? { quarto: { id: Number(_quarto) } } : {}),
      };
      await relatorioApi.criar(body, _arquivo ?? null);
      showNotif(tr('Lançamento adicionado!'));
      fetchData(activeFilters);
    } catch (e) {
      showNotif(e.message || tr('Erro ao adicionar.'), 'error');
    } finally {
      setIsSubmitting(false);
      setShowPaymentAdd(false);
    }
  };

  // ── EDIT ──────────────────────────────────────────────────
  const handleEdit = async () => {
    if (!item) return;
    setIsSubmitting(true);
    try {
      const sign  = editTipoRegistro === 'SAIDA' ? -1 : 1;
      const valor = Math.abs(editPagamento?.valor ?? 0) * sign;
      const { _arquivo: _arqEdit, _arquivoRemov: _remov, ...editPagamentoBody } = editPagamento ?? {};
      const descricao = editPagamentoBody.descricao?.trim() || null;
      const descontoId = editPagamentoBody.desconto?._uuid ?? editPagamentoBody.desconto?.uuid;
      const desconto  = editPagamentoBody.desconto
        ? {
            ...(descontoId ? { uuid: descontoId } : {}),
            pagamento:   { uuid: editPagamentoBody.uuid },
            funcionario: { id: loggedUser?.id },
            porcentagem: editPagamentoBody.desconto.porcentagem,
            valor:       editPagamentoBody.desconto.valor,
          }
        : undefined;
      const body = {
        id:              item.id,
        descricao,
        despesa_pessoal: editPessoal,
        pagamento:       editPagamento
          ? { ...editPagamentoBody, valor, funcionario: { id: loggedUser?.id }, desconto }
          : undefined,
        ...(editQuarto ? { quarto: { id: Number(editQuarto) } } : {}),
      };
      await relatorioApi.atualizar(body, _arqEdit ?? null);
      setShowEdit(false);
      setShowPaymentEdit(false);
      showNotif(tr('Lançamento editado!'));
      // Gaveta aberta: volta aos detalhes com o lançamento recarregado da lista.
      const lista = await fetchData(activeFilters);
      if (showDetail) {
        const atual = (lista ?? []).flatMap(g => g.relatorios ?? []).find(t => t.id === item.id);
        if (atual) openDetail(atual);
        else relatorioApi.buscar(item.id).then(openDetail).catch(() => {});
      }
    } catch (e) {
      showNotif(e.message || tr('Erro ao editar.'), 'error');
    } finally { setIsSubmitting(false); }
  };

  const openDetail = (t) => {
    setShowEdit(false);
    setItem(t);
    setShowPaymentAdd(false);
    setShowDetail(true); setAbaLanc("relatorio");
    setHistorico([]);
    setLoadingHist(true);
    relatorioApi.historico(t.id)
      .then(h => setHistorico(Array.isArray(h) ? h : []))
      .catch(() => setHistorico([]))
      .finally(() => setLoadingHist(false));
  };
  const openEdit   = async () => {
    if (!item) return;
    let full = item;
    try { full = await relatorioApi.buscar(item.id); } catch (_) { /* usa item parcial */ }
    const ini = {
      tipo:      full.valor >= 0 ? 'ENTRADA' : 'SAIDA',
      quarto:    String(full.quarto?.id ?? ''),
      pessoal:   full.despesa_pessoal ?? false,
      pagamento: full.pagamento ?? null,
    };
    setEditTipoRegistro(ini.tipo);
    setEditQuarto(ini.quarto);
    setEditPessoal(ini.pessoal);
    setEditPagamento(ini.pagamento);
    setEditInicial(JSON.stringify(ini));
    // Na gaveta (desktop, com o dia aberto) a edição abre no lugar dos detalhes.
    setShowEdit(true);
  };

  // ── FILTROS ───────────────────────────────────────────────
  const applyFilter = () => {
    const f = {};
    if (fStart)   f.data_inicio       = toApiDate(fStart);
    if (fEnd)     f.data_fim          = toApiDate(fEnd);
    if (fValores) f.registro          = fValores;
    if (fPagId)   f.tipo_pagamento_id = Number(fPagId);
    if (fQuarto)  f.quarto_id         = Number(fQuarto);
    if (fFuncId)  f.funcionario_id    = Number(fFuncId);
    setActiveFilters(f);
    setSelDay(null);
    setShowFilter(false);
    fetchData(f);
  };

  const clearFilter = () => {
    setFStart(null); setFEnd(null); setFValores(''); setFPagId(''); setFQuarto(''); setFFuncId('');
    setActiveFilters({});
    setSelDay(null);
    setShowFilter(false);
    fetchData();
  };

  // ── DASHBOARD: período por mês, semana ou ano, ou personalizado ──
  const isoLocal = (d) => toApiDate(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())));
  const dm = (d) => d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  const iniSemana = (ref) => {
    const ini = new Date(ref); ini.setHours(0, 0, 0, 0);
    ini.setDate(ini.getDate() - ((ini.getDay() + 6) % 7));
    return ini;
  };
  const rotuloSemana = (ini) => {
    const fim = new Date(ini); fim.setDate(ini.getDate() + 6);
    return `${dm(ini)} – ${dm(fim)}/${fim.getFullYear()}`;
  };
  const dashCustom = (() => {
    if (dashFil.modo === 'data') return dashFil.data ? { ini: dashFil.data, fim: dashFil.data } : null;
    return dashFil.ini || dashFil.fim ? { ini: dashFil.ini, fim: dashFil.fim } : null;
  })();
  const dashExtra = {};
  if (dashFil.registro) dashExtra.registro = dashFil.registro;
  if (dashFil.pag)      dashExtra.tipo_pagamento_id = Number(dashFil.pag);
  if (dashFil.quarto)   dashExtra.quarto_id = Number(dashFil.quarto);
  if (dashFil.func)     dashExtra.funcionario_id = Number(dashFil.func);
  const dashNFiltros = Object.keys(dashExtra).length + (dashCustom ? 1 : 0);
  const dashPeriodo = (() => {
    if (dashCustom) {
      const { ini, fim } = dashCustom;
      const rotulo = ini && fim ? (isoLocal(ini) === isoLocal(fim) ? ini.toLocaleDateString('pt-BR') : `${ini.toLocaleDateString('pt-BR')} – ${fim.toLocaleDateString('pt-BR')}`)
        : ini ? tr('A partir de {{data}}', { data: ini.toLocaleDateString('pt-BR') }) : tr('Até {{data}}', { data: fim.toLocaleDateString('pt-BR') });
      return { ini, fim, rotulo, custom: true };
    }
    if (dashModo === 'mes') {
      const ini = new Date(dashRef.getFullYear(), dashRef.getMonth(), 1);
      const fim = new Date(dashRef.getFullYear(), dashRef.getMonth() + 1, 0);
      const nome = ini.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
      return { ini, fim, rotulo: nome.charAt(0).toUpperCase() + nome.slice(1) };
    }
    if (dashModo === 'semana') {
      const ini = iniSemana(dashRef);
      const fim = new Date(ini); fim.setDate(ini.getDate() + 6);
      return { ini, fim, rotulo: rotuloSemana(ini) };
    }
    if (dashModo === 'ano') {
      const a = dashRef.getFullYear();
      return { ini: new Date(a, 0, 1), fim: new Date(a, 11, 31), rotulo: String(a) };
    }
    return null;
  })();
  const dashPorPeriodo = !!dashPeriodo || dashNFiltros > 0;
  const dashParams = dashPorPeriodo ? {
    size: 200,
    ...(dashPeriodo ? {} : activeFilters),
    ...dashExtra,
    ...(dashPeriodo?.ini ? { data_inicio: isoLocal(dashPeriodo.ini) } : {}),
    ...(dashPeriodo?.fim ? { data_fim: isoLocal(dashPeriodo.fim) } : {}),
  } : null;
  const dashChave = dashParams ? JSON.stringify(dashParams) : '';
  const moverDash = (n) => setDashRef((d) => {
    const x = new Date(d);
    if (dashModo === 'mes') x.setMonth(x.getMonth() + n, 1);
    else if (dashModo === 'ano') x.setFullYear(x.getFullYear() + n, 0, 1);
    else x.setDate(x.getDate() + 7 * n);
    return x;
  });
  const proximasSemanas = (() => {
    const base = iniSemana(dashRef);
    return Array.from({ length: 12 }, (_, i) => { const d = new Date(base); d.setDate(base.getDate() + 7 * i); return d; });
  })();
  const setDF = (k, v) => setDashFil((f) => ({ ...f, [k]: v }));
  const limparDashFiltro = () => setDashFil({ modo: 'data', data: null, ini: null, fim: null, registro: '', pag: '', quarto: '', func: '' });

  useEffect(() => {
    if (!showFormas || !dashChave) return;
    let vivo = true;
    setDashLoading(true);
    relatorioApi.listar(JSON.parse(dashChave))
      .then((res) => { if (vivo) setDashDados({ pagamentos: res?.pagamentos ?? {}, grupos: res?.page?.content ?? [] }); })
      .catch(() => { if (vivo) setDashDados({ pagamentos: {}, grupos: [] }); })
      .finally(() => { if (vivo) setDashLoading(false); });
    return () => { vivo = false; };
  }, [showFormas, dashChave]);

  useEffect(() => {
    if (!semanasAbertas && !dashFiltroAberto) return;
    const fora = (e) => {
      if (dashCabRef.current?.contains(e.target)) return;
      if (!pageRef.current?.contains(e.target)) return;
      setSemanasAbertas(false); setDashFiltroAberto(false);
    };
    document.addEventListener('mousedown', fora);
    return () => document.removeEventListener('mousedown', fora);
  }, [semanasAbertas, dashFiltroAberto]);

  // ── RESUMO ────────────────────────────────────────────────
  const total = pagamentos?.TOTAL ?? { receitas: 0, despesas: 0, lucro: 0 };
  const methodEntries = Object.entries(pagamentos).filter(([k]) => k !== 'TOTAL');

  // Rótulo do período (usa o filtro; sem filtro mostra a data de hoje)
  const brDate = (iso) => {
    if (!iso) return '';
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
  };
  const periodoLabel = (() => {
    const totalTx = methodEntries.reduce((acc, [, v]) => acc + (v.amount ?? 0), 0);
    const totalTxLabel = tr('Total de transações: {{totalTx}}', { totalTx });
    const ini = activeFilters.data_inicio;
    const fim = activeFilters.data_fim;
    let periodo = '';
    if (ini && fim)   periodo = ini === fim ? brDate(ini) : `${brDate(ini)} – ${brDate(fim)}`;
    else if (ini)     periodo = tr('A partir de {{data}}', { data: brDate(ini) });
    else if (fim)     periodo = tr('Até {{data}}', { data: brDate(fim) });
    return periodo ? `${totalTxLabel} · ${periodo}` : totalTxLabel;
  })();
  // Mesmo dado, sem o separador com ponto: só o período, ou a contagem quando não há período.
  const periodoTexto = (() => {
    const ini = activeFilters.data_inicio;
    const fim = activeFilters.data_fim;
    if (ini && fim) return ini === fim ? brDate(ini) : tr('de {{ini}} a {{fim}}', { ini: brDate(ini), fim: brDate(fim) });
    if (ini) return tr('A partir de {{data}}', { data: brDate(ini) });
    if (fim) return tr('Até {{data}}', { data: brDate(fim) });
    const n = methodEntries.reduce((acc, [, v]) => acc + (v.amount ?? 0), 0);
    return n === 1 ? tr('1 lançamento') : tr('{{n}} lançamentos', { n });
  })();


  // ── BUSCA LOCAL ───────────────────────────────────────────
  const visibleGrupos = grupos.map(g => ({
    ...g,
    _items: (g.relatorios ?? []).filter(t =>
      !searchTerm ||
      (t.relatorio ?? '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (t.pagamento?.nome_pagador ?? '').toLowerCase().includes(searchTerm.toLowerCase())
    ),
  })).filter(g => g._items.length > 0);

  const nFilters = Object.keys(activeFilters).length;

  // ── RELATÓRIOS PDF ────────────────────────────────────────
  const filtrosResumo = () => {
    const parts = [];
    if (activeFilters.data_inicio || activeFilters.data_fim) {
      parts.push({ type: 'periodo', label: tr('Período'), value: `${activeFilters.data_inicio ? brDate(activeFilters.data_inicio) : '…'} a ${activeFilters.data_fim ? brDate(activeFilters.data_fim) : '…'}` });
    }
    if (activeFilters.registro) {
      parts.push({ type: 'registro', label: tr('Tipo'), value: activeFilters.registro === 'ENTRADA' ? tr('Entradas') : tr('Saídas') });
    }
    if (activeFilters.tipo_pagamento_id) {
      const tp = tiposPagamento.find(t => t.id === activeFilters.tipo_pagamento_id);
      parts.push({ type: 'pagamento', label: tr('Pagamento'), value: tp?.descricao ?? activeFilters.tipo_pagamento_id });
    }
    if (activeFilters.quarto_id) {
      const q = quartos.find(x => x.id === activeFilters.quarto_id);
      parts.push({ type: 'quarto', label: tr('Quarto'), value: q ? fmtQuarto(q) : activeFilters.quarto_id });
    }
    if (activeFilters.funcionario_id) {
      const f = funcionarios.find(x => x.id === activeFilters.funcionario_id);
      parts.push({ type: 'funcionario', label: tr('Funcionário'), value: f?.pessoa?.nome ?? activeFilters.funcionario_id });
    }
    return parts;
  };
  // Remove um único filtro (mantém os demais) e recarrega
  const removeFiltro = (type) => {
    const f = { ...activeFilters };
    switch (type) {
      case 'periodo':     delete f.data_inicio; delete f.data_fim; setFStart(null); setFEnd(null); break;
      case 'registro':    delete f.registro;          setFValores(''); break;
      case 'pagamento':   delete f.tipo_pagamento_id; setFPagId('');   break;
      case 'quarto':      delete f.quarto_id;         setFQuarto('');  break;
      case 'funcionario': delete f.funcionario_id;    setFFuncId('');  break;
      default: break;
    }
    setActiveFilters(f);
    setSelDay(null);
    fetchData(f);
  };

  // O PDF reproduz a tela: mesmos grupos visíveis (busca aplicada) e as mesmas
  // seções que a permissão do usuário libera.
  const permissoesRelatorio = {
    saldo:     canHistoricoSaldo,
    totaisDia: canValorTotalDia,
    dashboard: canDashboard,
    caixa:     canDashboard || canValorParcial,
  };
  const usuarioRelatorio = loggedUser?.pessoa?.nome ?? '';

  const baixarRelatorioFiltro = () =>
    relatorioFiltroPdf({
      grupos: visibleGrupos,
      total,
      pagamentos,
      filtros: filtrosResumo(),
      periodo: periodoLabel,
      permissoes: permissoesRelatorio,
      usuario: usuarioRelatorio,
    });

  const baixarRelatorioDia = (grupo) =>
    relatorioDiaPdf(grupo, { permissoes: permissoesRelatorio, usuario: usuarioRelatorio });

  // Helpers para exibir pagamento chips nos formulários

  // ── Dia aberto no livro-caixa ─────────────────────────────
  const diaAberto = visibleGrupos.find(g => g.data === selDay) ?? null;

  // No desktop, sem dia escolhido, abre o mais recente.
  useEffect(() => {
    if (!isDesktop || loadingData) return;
    if (!diaAberto && visibleGrupos.length) setSelDay(visibleGrupos[0].data);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDesktop, loadingData, grupos, searchTerm]);

  const abrirDia = (data) => { setShowFormas(false); setShowDetail(false); setShowPaymentAdd(false); setSelDay(data); };
  const abrirFormas = () => { setShowDetail(false); setShowPaymentAdd(false); setShowFormas(true); };

  const valorFinal = (t) => {
    const bruto = Math.abs(t.pagamento?.valor ?? t.valor);
    const d = t.pagamento?.desconto;
    return d ? bruto - (d.porcentagem > 0 ? bruto * (d.porcentagem / 100) : (d.valor ?? 0)) : bruto;
  };

  // Saldo do caixa ao fim do dia: o saldo em dinheiro do último lançamento do dia.
  const saldoFechamento = (g) => {
    const lista = (g.relatorios ?? []).filter(t => t.valor_historico_dinheiro != null);
    if (!lista.length) return null;
    const ultimo = lista.reduce((a, t) => (horaDe(t.data_hora_registro) > horaDe(a.data_hora_registro) ? t : a));
    return ultimo.valor_historico_dinheiro;
  };

  const verSaldoCaixa = canDashboard || canValorParcial;

  const valorTag = (t) => {
    const isExp = t.valor < 0;
    return <span className={[styles.fxValor, isExp ? styles.vOut : styles.vIn].join(' ')}>{isExp ? '−' : '+'}{fmt(valorFinal(t))}</span>;
  };

  const carregandoTxt = <Vazio>{tr('Carregando...')}</Vazio>;

  // ── Receita por forma de pagamento ─────────────────────────
  const posFiltro = (ref = dashBtnRef) => {
    const r = ref.current?.getBoundingClientRect();
    return r ? { top: r.bottom + 10, right: Math.max(12, window.innerWidth - r.right) } : undefined;
  };
  const renderFormas = () => {
    const fechar = () => setShowFormas(false);
    const ini = activeFilters.data_inicio;
    const fim = activeFilters.data_fim;
    const porPeriodo = dashPorPeriodo;
    const dPag     = porPeriodo ? (dashDados?.pagamentos ?? {}) : pagamentos;
    const dGrupos  = porPeriodo ? (dashDados?.grupos ?? []) : grupos;
    const totalD        = dPag?.TOTAL ?? { receitas: 0, despesas: 0, lucro: 0 };
    const entradas      = Object.entries(dPag ?? {}).filter(([k]) => k !== 'TOTAL');
    const carregando    = porPeriodo ? (dashLoading || !dashDados) : loadingData;
    const periodoTitulo = dashPeriodo ? dashPeriodo.rotulo : (ini || fim) ? periodoTexto : tr('Todos os dias listados');
    const saldoCx = verSaldoCaixa && dGrupos.length ? saldoFechamento(dGrupos[0]) : null;
    return (
      <>
      <Painel>
        <Topo titulo={tr('Dashboard financeiro')} sub={periodoTitulo} onVoltar={isDesktop ? undefined : fechar} onFechar={isDesktop ? fechar : undefined}
          fim={
            <div className={styles.fxCab} ref={dashCabRef}>
              <Abas rotulo={tr('Período')} aba={dashModo} onAba={(k) => { setDashModo(k); setDashRef(new Date()); setSemanasAbertas(false); }}
                itens={[['total', tr('Total')], ['mes', tr('Mensal')], ['semana', tr('Semanal')], ['ano', tr('Anual')]]} />
              {dashPeriodo && !dashPeriodo.custom && (
                <div className={styles.fxNav}>
                  <Redondo onClick={() => moverDash(-1)} aria-label={tr('Anterior')}><ChevronLeft size={16} /></Redondo>
                  {dashModo === 'semana' ? (
                    <button type="button" className={styles.fxNavMeio} aria-expanded={semanasAbertas} onClick={() => setSemanasAbertas(v => !v)}>{dashPeriodo.rotulo}</button>
                  ) : <b className={styles.fxNavMeio}>{dashPeriodo.rotulo}</b>}
                  <Redondo onClick={() => moverDash(1)} aria-label={tr('Próximo')}><ChevronRight size={16} /></Redondo>
                  {dashModo === 'semana' && semanasAbertas && (
                    <div className={[styles.fxPop, styles.fxPopSemanas].join(' ')}>
                      <Cartao>
                        {proximasSemanas.map((d, i) => (
                          <Item key={i} titulo={rotuloSemana(d)} sub={i === 0 ? tr('Semana selecionada') : undefined} ativo={i === 0}
                            onClick={() => { setDashRef(d); setSemanasAbertas(false); }} />
                        ))}
                      </Cartao>
                    </div>
                  )}
                </div>
              )}
              {canFiltros && (
                <button type="button" ref={dashBtnRef} className={[styles.fxFiltroBtn, styles.fxFiltroDash, (dashNFiltros > 0 || dashFiltroAberto) ? styles.fxFiltroOn : ''].join(' ')}
                  onClick={() => { setDashFiltroAberto(v => !v); setSemanasAbertas(false); }} title={tr('Filtros')} aria-label={tr('Filtros')} aria-expanded={dashFiltroAberto}>
                  <FilterIcon size={16} />
                </button>
              )}
              {canFiltros && dashFiltroAberto && (
                createPortal(<div className={[styles.fxPop, styles.fxPopFiltro].join(' ')} style={posFiltro()}>
                  <Cartao>
                    <Campo label={tr('Data')}>
                      <Select value={dashFil.modo} onChange={e => setDF('modo', e.target.value)}>
                        <option value="data">{tr('Data específica')}</option>
                        <option value="periodo">{tr('Período específico')}</option>
                      </Select>
                    </Campo>
                    <Campo label={dashFil.modo === 'data' ? tr('Dia') : tr('Período')}>
                      <div className={styles.fxCompacto}>
                        {dashFil.modo === 'data' ? (
                          <DatePicker sobrio align="end" placement="bottom" value={dashFil.data} onChange={(d) => setDF('data', d)} placeholder={tr('Selecione a data...')} />
                        ) : (
                          <DatePicker mode="range" sobrio align="end" placement="bottom" startDate={dashFil.ini} endDate={dashFil.fim}
                            onRangeChange={({ start, end }) => setDashFil((f) => ({ ...f, ini: start, fim: end }))}
                            placeholder={tr('Selecione o período...')} />
                        )}
                      </div>
                    </Campo>
                    <Campo label={tr('Tipo de valor')}>
                      <Select value={dashFil.registro} onChange={e => setDF('registro', e.target.value)}>
                        <option value="">{tr('Todos')}</option>
                        <option value="ENTRADA">{tr('Receitas')}</option>
                        <option value="SAIDA">{tr('Despesas')}</option>
                      </Select>
                    </Campo>
                    <Campo label={tr('Tipo de pagamento')}>
                      <Select value={dashFil.pag} onChange={e => setDF('pag', e.target.value)}>
                        <option value="">{tr('Todos')}</option>
                        {tiposPagamento.map(tp => <option key={tp.id} value={tp.id}>{tp.descricao}</option>)}
                      </Select>
                    </Campo>
                    <Campo label={tr('Quarto')}>
                      <Select value={dashFil.quarto} onChange={e => setDF('quarto', e.target.value)}>
                        <option value="">{tr('Todos')}</option>
                        {quartos.map(q => <option key={q.id} value={q.id}>{fmtQuarto(q)}</option>)}
                      </Select>
                    </Campo>
                    <Campo label={tr('Funcionário')}>
                      <Select value={dashFil.func} onChange={e => setDF('func', e.target.value)}>
                        <option value="">{tr('Todos')}</option>
                        {funcionarios.map(f => <option key={f.id} value={f.id}>{f.pessoa?.nome}</option>)}
                      </Select>
                    </Campo>
                    <div className={styles.fxAcoesCartao}>
                      <Botao onClick={limparDashFiltro}>{tr('Limpar')}</Botao>
                      <Botao variante="primario" onClick={() => setDashFiltroAberto(false)}>{tr('Concluir')}</Botao>
                    </div>
                  </Cartao>
                </div>, document.getElementById('root') ?? document.body)
              )}
            </div>
          } />
        <Miolo>
          {carregando ? carregandoTxt : (<>
            <Cartao>
              <Par colunas={saldoCx != null ? 4 : 3}>
                <Linha label={tr('Faturamento')}><span className={styles.vIn}>{fmt(totalD.receitas)}</span></Linha>
                <Linha label={tr('Despesas')}><span className={styles.vOut}>{fmt(Math.abs(totalD.despesas))}</span></Linha>
                <Linha label={tr('Lucro')}><span className={totalD.lucro < 0 ? styles.vOut : undefined}>{fmt(totalD.lucro)}</span></Linha>
                {saldoCx != null && <Linha label={tr('Saldo do caixa')}><span className={saldoCx < 0 ? styles.vOut : undefined}>{fmt(saldoCx)}</span></Linha>}
              </Par>
            </Cartao>
            <div className={styles.charts}>
              <ComparativoBarras entries={entradas} total={totalD.receitas} />
            </div>
            <Titulo>{tr('Faturamento por forma de pagamento')}</Titulo>
            {entradas.length === 0 ? <Vazio>{tr('Nenhum lançamento registrado.')}</Vazio> : (
              <Cartao>
                <div className={styles.fxTabCab}>
                  <span>{tr('Forma')}</span><span>{tr('Lançamentos')}</span><span>{tr('Faturamento')}</span><span>{tr('Despesas')}</span><span>{tr('Lucro')}</span><span>%</span>
                </div>
                {entradas.map(([m, v], i) => {
                  const pct = totalD.receitas > 0 ? (v.receitas / totalD.receitas) * 100 : 0;
                  return (
                    <div key={m} className={[styles.fxTabLinha, i % 2 ? styles.fxZebra : ''].join(' ')}><Par colunas={6}>
                      <Linha label={tr('Forma')}>{m}</Linha>
                      <Linha label={tr('Lançamentos')}>{v.amount ?? 0}</Linha>
                      <Linha label={tr('Faturamento')}>{fmt(v.receitas)}</Linha>
                      <Linha label={tr('Despesas')}>{fmt(Math.abs(v.despesas ?? 0))}</Linha>
                      <Linha label={tr('Lucro')}>{fmt(v.lucro ?? 0)}</Linha>
                      <Linha label="%">{Math.round(pct)}%</Linha>
                    </Par></div>
                  );
                })}
              </Cartao>
            )}
          </>)}
        </Miolo>
      </Painel>
      </>
    );
  };

  // ── Movimento do dia ───────────────────────────────────────
  const renderDia = (g) => {
    const entrada = g.total_entrada_dia ?? 0;
    const saida   = Math.abs(g.total_saida_dia ?? 0);
    const lucro   = g.lucro_total_dia ?? 0;
    const saldoCx = verSaldoCaixa ? saldoFechamento(g) : null;
    return (
      <Painel>
        <Topo titulo={dataLonga(g.data)} sub={diaSemana(g.data)} onVoltar={isDesktop ? undefined : () => setSelDay(null)}
          fim={(canValorTotalDia || saldoCx != null) && (
            <div className={styles.fxStats}><Cartao>
              <Par colunas={(canValorTotalDia ? 3 : 0) + (saldoCx != null ? 1 : 0)} modelo={canValorTotalDia ? undefined : "minmax(0, 1fr)"}>
                {canValorTotalDia && <>
                <Linha label={tr('Faturamento')}><span className={styles.vIn}>{fmt(entrada)}</span></Linha>
                <Linha label={tr('Despesas')}><span className={styles.vOut}>{fmt(saida)}</span></Linha>
                <Linha label={tr('Lucro do dia')}><span className={lucro < 0 ? styles.vOut : undefined}>{fmt(lucro)}</span></Linha>
                </>}
                {saldoCx != null && <Linha label={tr('Saldo do caixa')}><span className={saldoCx < 0 ? styles.vOut : undefined}>{fmt(saldoCx)}</span></Linha>}
              </Par>
            </Cartao></div>
          )} />
        <Miolo>
          <Cartao>
            <div className={[styles.fxLanc, styles.fxLancCab, canHistoricoSaldo ? styles.fxLancSaldo : ''].join(' ')}>
              <span>{tr('Hora')}</span><span>{tr('Descrição')}</span><span>{tr('Forma de pagamento')}</span><span className={styles.fxDir}>{tr('Valor')}</span>
              {canHistoricoSaldo && <span className={styles.fxDir}>{tr('Saldo do caixa')}</span>}
            </div>
            {g._items.map(t => (
              <button key={t.id} type="button" onClick={() => openDetail(t)}
                className={[styles.fxLanc, styles.fxLancLinha, canHistoricoSaldo ? styles.fxLancSaldo : '', (showDetail && item?.id === t.id) ? styles.fxAtivo : ''].join(' ')}>
                <span>{horaDe(t.data_hora_registro)}</span>
                <b>{t.relatorio ?? '—'}</b>
                <span>{t.pagamento?.tipo_pagamento?.descricao ?? '—'}</span>
                <span className={styles.fxDir}>{valorTag(t)}</span>
                {canHistoricoSaldo && <span className={styles.fxDir}>{fmt(t.valor_historico_dinheiro ?? 0)}</span>}
              </button>
            ))}
          </Cartao>
        </Miolo>
        {canValorTotalDia && (
          <Rodape>
            <Botao onClick={() => baixarRelatorioDia(g)}><Download size={14} /> {tr('Relatório do dia')}</Botao>
          </Rodape>
        )}
      </Painel>
    );
  };

  // ── Lançamento: detalhes e edição no mesmo painel ──────────
  const renderLancamento = () => {
    const pag     = item.pagamento;
    const metDesc = pag?.tipo_pagamento?.descricao;
    const isExp   = item.valor < 0;
    const sinal   = isExp ? '−' : '+';
    const bruto   = Math.abs(pag?.valor ?? item.valor);
    const d       = pag?.desconto;
    const desc    = d ? (d.porcentagem > 0 ? bruto * (d.porcentagem / 100) : (d.valor ?? 0)) : 0;
    const fechar  = () => setShowDetail(false);

    if (showEdit) {
      const alterado = JSON.stringify({ tipo: editTipoRegistro, quarto: editQuarto, pessoal: editPessoal, pagamento: editPagamento }) !== editInicial;
      return (
        <Painel>
          <Topo titulo={tr('Editar lançamento')} onVoltar={() => setShowEdit(false)} />
          <Miolo>
            <Cartao>
              <Campo label={tr('Tipo')}>
                <Select value={editTipoRegistro} onChange={e => setEditTipoRegistro(e.target.value)}>
                  <option value="ENTRADA">{tr('Receita (+)')}</option>
                  <option value="SAIDA">{tr('Despesa (−)')}</option>
                </Select>
              </Campo>
              <Campo label={tr('Quarto')}>
                <Select value={editQuarto} onChange={e => setEditQuarto(e.target.value)}>
                  <option value="">{tr('Nenhum')}</option>
                  {quartos.map(q => <option key={q.id} value={q.id}>{fmtQuarto(q)}</option>)}
                </Select>
              </Campo>
              <Marcar label={tr('Despesa interna do Hotel')} checked={editPessoal} onChange={setEditPessoal} />
            </Cartao>
            <Titulo>{tr('Pagamento')}</Titulo>
            {canEditarPagamento ? (
              <PaymentModal
                key={item?.id}
                inline compacto open semRodape
                onClose={() => setShowEdit(false)}
                onConfirm={pg => setEditPagamento(pg)}
                onChange={pg => setEditPagamento(pg)}
                tiposPagamento={tiposPagamento}
                initialPayment={editPagamento}
                defaultValor={Math.abs(editPagamento?.valor ?? 0)}
                tipoRegistro={editTipoRegistro}
                loggedUser={loggedUser}
                canAplicarDesconto={false}
              />
            ) : editPagamento ? (
              <Cartao>
                <Linha label={tr('Forma')}>{editPagamento.tipo_pagamento?.descricao}</Linha>
                <Linha label={tr('Valor')}>{fmt(Math.abs(editPagamento.valor ?? 0))}</Linha>
                <Linha label={tr('Pagador')}>{editPagamento.nome_pagador}</Linha>
              </Cartao>
            ) : <Vazio>{tr('Sem pagamento definido.')}</Vazio>}
          </Miolo>
          {alterado && (
            <Rodape>
              <Botao variante="primario" carregando={isSubmitting} onClick={handleEdit}>{tr('Salvar alterações')}</Botao>
            </Rodape>
          )}
        </Painel>
      );
    }

    return (
      <Painel>
        <Topo onVoltar={isDesktop ? undefined : fechar} onFechar={isDesktop ? fechar : undefined}>
          <Abas rotulo={tr('Lançamento')} aba={abaLanc} onAba={setAbaLanc} itens={[['relatorio', tr('Relatório')], ['historico', tr('Histórico de alterações')]]} />
        </Topo>
        <Miolo>
          {abaLanc === 'relatorio' && (<>
          <Cartao>
            <Par modelo="minmax(0, 1fr)"><Linha label={tr('Descrição')}>{item.relatorio ?? '—'}</Linha></Par>
            <Par colunas={3}>
              <Linha label={tr('Valor')}><span className={isExp ? styles.vOut : styles.vIn}>{sinal}{fmt(bruto - desc)}</span></Linha>
              <Linha label={tr('Tipo')}>{item.despesa_pessoal ? tr('Despesa interna') : isExp ? tr('Despesa') : tr('Receita')}</Linha>
              <Linha label={tr('Quarto')}>{item.quarto ? fmtQuarto(item.quarto) : ''}</Linha>
            </Par>
            {(canHistoricoSaldo || item.editado) && (
              <Par colunas={2}>
                  {canHistoricoSaldo && <Linha label={tr('Saldo do caixa')}>{fmt(item.valor_historico_dinheiro ?? 0)}</Linha>}
                  {item.editado && <Linha label={tr('Editado')}>{tr('Sim')}</Linha>}
                </Par>
            )}
          </Cartao>

          <Titulo>{tr('Pagamento')}</Titulo>
          <Cartao>
            <Par colunas={3}>
              <Linha label={tr('Forma')}>{metDesc}</Linha>
              <Linha label={tr('Pagador')}>{pag?.nome_pagador}</Linha>
              <Linha label={tr('Comprovante')}>{pag?.path_arquivo ? (
                <Botao onClick={() => arquivoApi.abrir(pag.path_arquivo)}><Download size={13} /> {tr('Ver comprovante')}</Botao>
              ) : ''}</Linha>
            </Par>
            <Linha label="UUID">{pag?.uuid}</Linha>
          </Cartao>

          {d && (<>
            <Titulo>{tr('Desconto')}</Titulo>
            <Cartao>
              <Par colunas={3}>
                <Linha label={tr('Valor bruto')}>{`${sinal}${fmt(bruto)}`}</Linha>
                <Linha label={tr('Desconto')}>{`−${fmt(desc)}${d.porcentagem > 0 ? ` (${d.porcentagem}%)` : ''}`}</Linha>
                <Linha label={tr('Valor final')}>{`${sinal}${fmt(bruto - desc)}`}</Linha>
              </Par>
              <Par colunas={2}>
                <Linha label={tr('Autorizado por')}>{d.funcionario?.nome}</Linha>
                <Linha label={tr('Data / Hora')}>{d.data_hora_registro}</Linha>
              </Par>
            </Cartao>
          </>)}

          <Titulo>{tr('Registro')}</Titulo>
          <Cartao>
            <Par colunas={2}>
              <Linha label={tr('Registrado por')}>{item.funcionario?.nome}</Linha>
              <Linha label={tr('Data / Hora')}>{item.data_hora_registro}</Linha>
            </Par>
          </Cartao>

          </>)}

          {abaLanc === 'historico' && (<>
          {loadingHist ? carregandoTxt : historico.length === 0 ? (
            <Vazio>{tr('Nenhuma alteração registrada.')}</Vazio>
          ) : historico.map(h => (
            <Cartao key={h.id}>
              <Linha label={h.funcionario?.nome ?? '—'}>{h.data_hora}</Linha>
              {(h.alteracoes ?? []).map((a, i) => (
                <Linha key={i} label={a.campo}>{`${a.de ?? '—'} → ${a.para ?? '—'}`}</Linha>
              ))}
            </Cartao>
          ))}
          </>)}
        </Miolo>
        {canEditar && (
          <Rodape><Botao variante="primario" onClick={openEdit}>{tr('Editar')}</Botao></Rodape>
        )}
      </Painel>
    );
  };

  // ── Nova receita / despesa ─────────────────────────────────
  const renderNovo = () => {
    const fechar = () => setShowPaymentAdd(false);
    const despesa = addTipoRegistro === 'SAIDA';
    return (
      <Painel>
        <Topo titulo={despesa ? tr('Nova despesa') : tr('Nova receita')} onVoltar={isDesktop ? undefined : fechar} onFechar={isDesktop ? fechar : undefined} />
        <Miolo>
          <PaymentModal
            key={addTipoRegistro}
            inline compacto open
            onClose={fechar}
            onConfirm={handleAddFromPayment}
            tiposPagamento={tiposPagamento}
            tipoRegistro={addTipoRegistro}
            quartos={quartos}
            despesaInternaEnabled={despesa}
            isSubmitting={isSubmitting}
            loggedUser={loggedUser}
            canAplicarDesconto={false}
          />
        </Miolo>
      </Painel>
    );
  };

  const painelDireita = () => {
    if (showPaymentAdd) return renderNovo();
    if (showDetail && item) {
      if (!isDesktop) return renderLancamento();
      return <>{baseDireita()}<div className={styles.fxGaveta}>{renderLancamento()}</div></>;
    }
    return baseDireita();
  };

  const baseDireita = () => {
    if (showFormas) return renderFormas();
    if (loadingData) return isDesktop ? <Painel><Miolo topo>{carregandoTxt}</Miolo></Painel> : null;
    if (diaAberto) return renderDia(diaAberto);
    if (isDesktop && visibleGrupos.length > 0) return <Painel><Miolo topo><Vazio>{tr('Escolha um dia para ver os lançamentos.')}</Vazio></Miolo></Painel>;
    return null;
  };

  // ─────────────────────────────────────────────────────────
  return (
    <div className={styles.page} ref={pageRef}>
      <div className={styles.container}>
        <main className={[styles.fxSplit, (diaAberto || showFormas || showPaymentAdd || (showDetail && item)) ? styles.fxListaOculta : ''].join(' ')}>

          <div className={styles.fxLista}>
            <Painel>
              <Miolo topo>
                {canNovoLancamento && (
                  <div className={styles.fxDuplo}>
                    <Botao variante="primario" onClick={openNovaReceita}><Plus size={15} /> {tr('Nova receita')}</Botao>
                    <Botao variante="perigo" onClick={openNovaDespesa}><Plus size={15} /> {tr('Nova despesa')}</Botao>
                  </div>
                )}

                <div className={styles.fxBusca} ref={filtroRef}>
                  <Busca value={searchTerm} onChange={setSearchTerm} placeholder={tr('Buscar por descrição ou pagador')}
                    fim={canFiltros && (
                      <button type="button" ref={buscaBtnRef} className={[styles.fxFiltroBtn, (nFilters > 0 || showFilter) ? styles.fxFiltroOn : ''].join(' ')}
                        onClick={() => setShowFilter(v => !v)} title={tr('Filtros')} aria-label={tr('Filtros')} aria-expanded={showFilter}>
                        <FilterIcon size={16} />
                      </button>
                    )} />
                  {canFiltros && showFilter && createPortal(<div className={[styles.fxPop, styles.fxPopFiltro].join(' ')} style={posFiltro(buscaBtnRef)}>
                    <Cartao>
                      <Campo label={tr('Período')}>
                        <div className={styles.fxCompacto}><DatePicker mode="range" sobrio align="end" placement="bottom" startDate={fStart} endDate={fEnd}
                          onRangeChange={({ start, end }) => { setFStart(start); setFEnd(end); }}
                          placeholder={tr('Selecione o período...')} /></div>
                      </Campo>
                      <Campo label={tr('Tipo de valor')}>
                        <Select value={fValores} onChange={e => setFValores(e.target.value)}>
                          <option value="">{tr('Todos')}</option>
                          <option value="ENTRADA">{tr('Entradas')}</option>
                          <option value="SAIDA">{tr('Saídas')}</option>
                        </Select>
                      </Campo>
                      <Campo label={tr('Tipo de pagamento')}>
                        <Select value={fPagId} onChange={e => setFPagId(e.target.value)}>
                          <option value="">{tr('Todos')}</option>
                          {tiposPagamento.map(tp => <option key={tp.id} value={tp.id}>{tp.descricao}</option>)}
                        </Select>
                      </Campo>
                      <Campo label={tr('Quarto')}>
                        <Select value={fQuarto} onChange={e => setFQuarto(e.target.value)}>
                          <option value="">{tr('Todos')}</option>
                          {quartos.map(q => <option key={q.id} value={q.id}>{fmtQuarto(q)}</option>)}
                        </Select>
                      </Campo>
                      <Campo label={tr('Funcionário')}>
                        <Select value={fFuncId} onChange={e => setFFuncId(e.target.value)}>
                          <option value="">{tr('Todos')}</option>
                          {funcionarios.map(f => <option key={f.id} value={f.id}>{f.pessoa?.nome}</option>)}
                        </Select>
                      </Campo>
                      <div className={styles.fxAcoesCartao}>
                        <Botao onClick={clearFilter}>{tr('Limpar')}</Botao>
                        <Botao variante="primario" onClick={applyFilter}>{tr('Aplicar')}</Botao>
                      </div>
                    </Cartao>
                  </div>, document.getElementById('root') ?? document.body)}
                </div>

                {canFiltros && nFilters > 0 && (
                  <div className={styles.fxChips}>
                    {filtrosResumo().map(p => (
                      <Botao key={p.type} onClick={() => removeFiltro(p.type)}
                        title={tr('Remover filtro: {{label}}', { label: p.label })}>
                        {p.label}: {p.value} <X size={12} />
                      </Botao>
                    ))}
                    <Botao onClick={baixarRelatorioFiltro}><Download size={13} /> {tr('Relatório PDF')}</Botao>
                    <Botao onClick={clearFilter}>{tr('Limpar filtros')}</Botao>
                  </div>
                )}

                <Titulo>
                  {loadingData ? tr('Carregando...')
                    : visibleGrupos.length === 1 ? tr('1 dia com lançamentos')
                    : tr('{{n}} dias com lançamentos', { n: visibleGrupos.length })}
                </Titulo>
                {canDashboard && methodEntries.length > 0 && (
                  <Botao className={showFormas ? styles.fxAtivo : undefined} onClick={abrirFormas}><LayoutDashboard size={15} /> {tr('Dashboard financeiro')}</Botao>
                )}

                {loadingData ? carregandoTxt : visibleGrupos.length === 0 ? (
                  <Vazio>
                    {searchTerm ? tr('Nenhum lançamento encontrado para "{{search}}".', { search: searchTerm })
                      : nFilters > 0 ? tr('Nenhum lançamento com esses filtros.')
                      : tr('Nenhum lançamento registrado.')}
                  </Vazio>
                ) : (
                  <Cartao>
                    {visibleGrupos.map((g) => {
                      const lucro = g.lucro_total_dia ?? 0;
                      const ativo = !showFormas && !showPaymentAdd && diaAberto?.data === g.data;
                      return (
                        <Item key={g.data} ativo={ativo} titulo={g.data}
                          sub={`${diaSemana(g.data)} · ${g._items.length === 1 ? tr('1 lançamento') : tr('{{n}} lançamentos', { n: g._items.length })}`}
                          fim={<>
                            {canValorTotalDia && <span className={[styles.fxValor, lucro < 0 ? styles.vOut : ''].join(' ')}>{fmt(lucro)}</span>}
                            <ChevronRight size={16} />
                          </>}
                          onClick={() => abrirDia(g.data)} />
                      );
                    })}
                  </Cartao>
                )}
              </Miolo>
            </Painel>
          </div>

          <div className={styles.fxDetalhe}>{painelDireita()}</div>
        </main>
      </div>

      <Notification notification={notification} />
    </div>
  );
}
