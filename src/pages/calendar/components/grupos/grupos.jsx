import { useState, useCallback, useEffect, useMemo, Fragment, useContext } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, Plus, Pencil, X, Users, Search, CalendarDays, Check, FileText, DollarSign, AlertTriangle } from 'lucide-react';
import { Button } from '../../../../components/ui/Button';
import { Modal } from '../../../../components/ui/Modal';
import { FormField, Input } from '../../../../components/ui/Input';
import { DatePicker } from '../../../../components/ui/DatePicker';
import { PaymentModal } from '../../../../components/ui/PaymentModal';
import { hospedagemApi, arquivoApi, relatorioApi } from '../../../../services/api';
import { usePermissions } from '../../../../hooks/usePermissions';
import styles from '../../BookingCalendar.module.css';
import { comoBotao } from '../../utils/acessivel';
import { tr } from '../../../../i18n';
import { toBrDate, diaSemana, formatDate, diffDays, fmtDateBR, fmtDiaMes } from '../../utils/dateUtils';
import { fmtBRL, fmtRoom, fmtCpf, diariasTxt, rotuloTipo, grupoColor } from '../../utils/formatters';
import { isPagamentoPendente, normalizeReserva, ocupComValorCriancas } from '../../utils/reservaUtils';
import { TIPO_POR_PESSOAS, STATUS_LABEL } from '../../constants/calendarConstants';
import { SazAntes, Esqueleto, BalaoTopo } from '../../shared/comum';
import { JanelaCtx, JanelaDirCtx, RodapeOpcoes, Janela } from '../../shared/janelas/janelas';
import { PagamentoCardGl, PagamentoGl } from '../../shared/pagamento';
import { LbTopo } from '../listas/listas';
import { BuscaFechar } from '../listas/StatusFilterModal';
import { CalendarButton } from '../../../../components/ui/CalendarButton';

// ─── Grupos Modal ─────────────────────────────────────────────────────────────
/** Conteúdo de um grupo — reservas, totais e ações. Abre por cima da listagem,
 *  que continua aberta atrás: fechar aqui volta para a lista. */
// Detalhes de um pagamento, no desenho de recibo da view da reserva.
// Detalhes do pagamento no mesmo desenho do lançamento do Financeiro, só leitura.
export function DetalhePagamento({ p, onVoltar }) {
  const { can } = usePermissions();
  const canHistoricoSaldo = can('FINANCEIRO', 'HISTORICO DO FLUXO DE CAIXA');
  const [item,      setItem]      = useState(null);
  const [historico, setHistorico] = useState([]);
  const [loading,   setLoading]   = useState(true);
  const pagId = p.uuid ?? p.id;

  useEffect(() => {
    let vivo = true;
    setLoading(true); setItem(null); setHistorico([]);
    if (!pagId || String(pagId).startsWith('local-')) { setLoading(false); return undefined; }
    relatorioApi.buscarPorPagamento(pagId)
      .then((r) => {
        if (!vivo) return null;
        setItem(r ?? null);
        return r?.id ? relatorioApi.historico(r.id) : [];
      })
      .then((h) => { if (vivo && h) setHistorico(Array.isArray(h) ? h : []); })
      .catch(() => {})
      .finally(() => { if (vivo) setLoading(false); });
    return () => { vivo = false; };
  }, [pagId]);

  const pag     = item?.pagamento;
  const valorPg = pag?.valor ?? p.valor ?? 0;
  const isExp   = (item?.valor ?? valorPg) < 0;
  const sinal   = isExp ? '−' : '+';
  const bruto   = Math.abs(valorPg);
  const d       = pag?.desconto ?? p.desconto;
  const desc    = d ? (d.porcentagem > 0 ? bruto * (d.porcentagem / 100) : (d.valor ?? 0)) : 0;
  const path    = pag?.path_arquivo ?? p.pathArquivo;
  const cancelado = pag?.cancelado ?? p.cancelado;
  const linha   = (rot, val, mono = false) => (
    <div><span>{rot}</span><b className={mono ? styles.dlMono : undefined}>{val || '—'}</b></div>
  );
  const sk = (w) => <span className={styles.dlSk} style={{ width: w }} />;

  return (
    <div className={styles.dlPainel}>
      <header className={styles.dlHead}>
        <CalendarButton variant="outline" type="button" className={styles.dlVoltar} onClick={onVoltar} title={tr('Voltar')} aria-label={tr('Voltar')}>
          <ChevronLeft size={17} />
        </CalendarButton>
        <span className={styles.dlTit}>{tr('Detalhes do lançamento')}</span>
      </header>
      <div className={styles.dlCorpo}>
        <h5 className={[styles.dlSecao, styles.dlSecaoPrimeira].join(' ')}>{tr('Lançamento')}</h5>
        <div className={styles.dlLista}>
          <div className={styles.dlLinhaValor}>
            <span>{tr('Valor')}</span>
            <b className={[isExp ? styles.dlOut : styles.dlIn, cancelado ? styles.pagDetRiscado : ''].join(' ')}>{sinal}{fmtBRL(bruto - desc)}</b>
          </div>
          {loading ? <div>{sk('100%')}</div> : (<>
            {linha(tr('Tipo'), item?.despesa_pessoal ? tr('Despesa interna') : isExp ? tr('Despesa') : tr('Receita'))}
            {cancelado && linha(tr('Situação'), tr('Cancelado'))}
            {item?.editado && linha(tr('Editado'), tr('Sim'))}
            {linha(tr('Descrição'), item?.relatorio ?? p.descricao)}
            {linha(tr('Quarto'), item?.quarto ? tr('Quarto {{id}} - {{descricao}}', { id: item.quarto.id, descricao: item.quarto.descricao }) : '')}
            {canHistoricoSaldo && item && linha(tr('Saldo do caixa'), fmtBRL(item.valor_historico_dinheiro ?? 0))}
          </>)}
        </div>

        <h5 className={styles.dlSecao}>{tr('Pagamento')}</h5>
        <div className={styles.dlLista}>
          {linha(tr('Forma'), pag?.tipo_pagamento?.descricao ?? p.formaPagamento)}
          {linha(tr('Pagador'), pag?.nome_pagador ?? p.nomePagador)}
          {path && linha(tr('Comprovante'), (
            <CalendarButton variant="secondary" type="button" className={styles.pagArquivoLink} onClick={() => arquivoApi.abrir(path)}>
              <FileText size={13} /> {tr('Ver comprovante')}
            </CalendarButton>
          ))}
          {linha('UUID', pag?.uuid ?? p.uuid, true)}
        </div>

        {d && (<>
          <h5 className={styles.dlSecao}>{tr('Desconto')}</h5>
          <div className={styles.dlLista}>
            {linha(tr('Valor bruto'), `${sinal}${fmtBRL(bruto)}`)}
            {linha(tr('Desconto'), `−${fmtBRL(desc)}${d.porcentagem > 0 ? ` (${d.porcentagem}%)` : ''}`)}
            {linha(tr('Autorizado por'), d.funcionario?.nome)}
            {linha(tr('Data'), d.data_hora_registro)}
          </div>
        </>)}

        <h5 className={styles.dlSecao}>{tr('Registro')}</h5>
        <div className={styles.dlLista}>
          {linha(tr('Registrado por'), item?.funcionario?.nome ?? p.funcionario)}
          {linha(tr('Data'), item?.data_hora_registro ?? p.dataRegistro)}
        </div>

        {cancelado && (<>
          <h5 className={[styles.dlSecao, styles.pagDetSecaoCancel].join(' ')}>{tr('Cancelamento')}</h5>
          <div className={styles.dlLista}>
            {linha(tr('Cancelado por'), pag?.motivo_cancelamento?.funcionario?.nome ?? p.funcMotivo)}
            {linha(tr('Data'), pag?.motivo_cancelamento?.data_hora_registro ?? p.dataMotivo)}
            {linha(tr('Motivo'), pag?.motivo_cancelamento?.motivo_cancelamento ?? p.motivoCancelamento)}
          </div>
        </>)}

        <h5 className={styles.dlSecao}>{tr('Histórico de alterações')}</h5>
        {loading ? sk('60%') : historico.length === 0 ? (
          <p className={styles.dlVazio}>{tr('Nenhuma alteração registrada.')}</p>
        ) : (
          <div className={styles.dlLista}>
            {historico.map((h) => (
              <div key={h.id} className={styles.dlHist}>
                <span>{h.funcionario?.nome ?? '—'} · {h.data_hora}</span>
                {(h.alteracoes ?? []).map((a, i) => (
                  <small key={i}>{a.campo}: {a.de ?? '—'} → {a.para ?? '—'}</small>
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function GrupoDetalheModal({ grupo, refreshKey, tiposPagamento, onClose, onRenomeado, onSelectReserva, onNovaReservaGrupo, onNotify, onAprovarGrupo, onPeriodoAlterado }) {
  const naDireita = !!useContext(JanelaCtx);
  const dir = useContext(JanelaDirCtx);
  const gid = grupo.grupo_id;
  const [lista,     setLista]     = useState([]);
  const [resumo,    setResumo]    = useState(null);
  const [loading,   setLoading]   = useState(true);
  const [pagAberto, setPagAberto] = useState(false);
  const [pagVer,    setPagVer]    = useState(null);
  const [salvando,  setSalvando]  = useState(false);
  const [nomeEdit,  setNomeEdit]  = useState(null); // string em edição
  const [aba, setAba] = useState('resumo');

  const carregar = useCallback(() => {
    setLoading(true);
    Promise.all([
      hospedagemApi.buscarGrupo(gid).catch(() => []),
      hospedagemApi.resumoGrupo(gid).catch(() => null),
    ])
      .then(([membros, res]) => {
        setLista((Array.isArray(membros) ? membros : [])
          .map(normalizeReserva)
          .filter((r) => r.dataInicio)
          .sort((a, b) => a.quarto - b.quarto));
        if (res) setResumo(res);
      })
      .finally(() => setLoading(false));
  }, [gid]);

  useEffect(() => { carregar(); }, [carregar, refreshKey]);

  const registrarPagamento = async (payment) => {
    setSalvando(true);
    try {
      const { _arquivo, _arquivoRemov, _quarto, _despesaInterna, ...limpo } = payment;
      await hospedagemApi.adicionarPagamentoGrupo(gid, limpo);
      onNotify?.(tr('Pagamento registrado no grupo!'));
      setPagAberto(false);
      carregar();
    } catch (e) {
      onNotify?.(e?.message ?? tr('Erro ao registrar o pagamento.'), 'error');
    } finally { setSalvando(false); }
  };

  const salvarNome = async () => {
    const nome = (nomeEdit ?? '').trim();
    setNomeEdit(null);
    try {
      await hospedagemApi.renomearGrupo(gid, nome || null);
      onRenomeado?.(gid, nome || null);
    } catch (e) {
      onNotify?.(e?.message ?? tr('Erro ao renomear o grupo.'), 'error');
    }
  };

  // O mesmo lançamento é vinculado a todas as reservas do grupo, então ele chega
  // repetido nos membros: junta por id. Vale como pagamento do grupo quando o
  // vínculo traz o grupo (fk_grupo) ou quando aparece em mais de uma reserva.
  const pagamentosGrupo = useMemo(() => {
    const vezes = new Map();
    const porId = new Map();
    lista.forEach((r) => (r.pagamentos ?? []).forEach((p) => {
      vezes.set(p.id, (vezes.get(p.id) ?? 0) + 1);
      if (!porId.has(p.id)) porId.set(p.id, p);
    }));
    return [...porId.values()].filter((p) => p.grupoId != null || (vezes.get(p.id) ?? 0) > 1);
  }, [lista]);

  // Grupo de período único: todas as reservas ativas entram e saem no mesmo dia.
  // Nesse caso a nova reserva já abre com essas datas preenchidas.
  const periodoUnico = useMemo(() => {
    const ativas = lista.filter((r) => r.status !== 'cancelado' && r.status !== 'ausente');
    if (ativas.length === 0) return null;
    const { dataInicio, dataFim } = ativas[0];
    if (!dataInicio || !dataFim) return null;
    return ativas.every((r) => r.dataInicio === dataInicio && r.dataFim === dataFim)
      ? { dataInicio, dataFim }
      : null;
  }, [lista]);

  // Alterar período: 'grupo' (um período para todas), 'periodo' (cada período do grupo) ou 'reserva'.
  const [perAberto, setPerAberto] = useState(false);
  const [perModo,   setPerModo]   = useState('grupo');
  const [perUnico,  setPerUnico]  = useState({ ci: null, co: null });
  const [perBlocos, setPerBlocos] = useState({});
  const [perRes,    setPerRes]    = useState({});
  const [perSalvando, setPerSalvando] = useState(false);
  const editaveis = useMemo(() => lista.filter((r) => r.status === 'confirmada' || r.status === 'solicitada'), [lista]);
  const blocosAtuais = useMemo(() => Object.values(editaveis.reduce((acc, r) => {
    const k = `${r.dataInicio}|${r.dataFim}`;
    (acc[k] ??= { k, inicio: r.dataInicio, fim: r.dataFim, itens: [] }).itens.push(r);
    return acc;
  }, {})).sort((a, b) => (a.inicio < b.inicio ? -1 : a.inicio > b.inicio ? 1 : a.fim < b.fim ? -1 : 1)), [editaveis]);
  const isoData = (s) => (s ? new Date(`${s}T00:00:00`) : null);

  const abrirPeriodo = () => {
    const ci = editaveis.reduce((m, r) => (!m || r.dataInicio < m ? r.dataInicio : m), null);
    const co = editaveis.reduce((m, r) => (!m || r.dataFim > m ? r.dataFim : m), null);
    setPerUnico({ ci: isoData(ci), co: isoData(co) });
    setPerBlocos(Object.fromEntries(blocosAtuais.map((b) => [b.k, { ci: isoData(b.inicio), co: isoData(b.fim) }])));
    setPerRes(Object.fromEntries(editaveis.map((r) => [r.id, { ci: isoData(r.dataInicio), co: isoData(r.dataFim) }])));
    setPerModo(blocosAtuais.length > 1 ? 'periodo' : 'grupo');
    setPagAberto(false); setPagVer(null);
    setPerAberto(true);
  };

  const perNovoDe = (r) => {
    if (perModo === 'grupo') return perUnico;
    if (perModo === 'periodo') return perBlocos[`${r.dataInicio}|${r.dataFim}`] ?? {};
    return perRes[r.id] ?? {};
  };
  const perItens = editaveis.map((r) => {
    const n = perNovoDe(r);
    return { r, ci: n.ci ? formatDate(n.ci) : null, co: n.co ? formatDate(n.co) : null };
  });
  const perInvalido = perItens.some((x) => !x.ci || !x.co || x.co <= x.ci);
  const perMudadas = perItens.filter((x) => x.ci !== x.r.dataInicio || x.co !== x.r.dataFim);

  const salvarPeriodo = async () => {
    setPerSalvando(true);
    try {
      await hospedagemApi.alterarPeriodoGrupo(gid, perMudadas.map((x) => ({
        hospedagem_id: x.r.id, data_checkin: toBrDate(x.ci), data_checkout: toBrDate(x.co),
      })));
      onNotify?.(tr('Período do grupo alterado!'));
      setPerAberto(false);
      carregar();
      onPeriodoAlterado?.();
    } catch (e) {
      onNotify?.(e?.message ?? tr('Erro ao alterar o período.'), 'error');
    } finally { setPerSalvando(false); }
  };

  const camposData = (val, onChange) => (
    <div className={styles.edCampos}>
      <div className={styles.edCampo}>
        <span className={styles.edRot}>{tr('Entrada')}</span>
        <div className={styles.dateCompact}>
          <DatePicker mode="single" value={val.ci} sobrio placeholder={tr('Data de check-in')}
            onChange={(d) => onChange({ ...val, ci: d, co: val.co && d && val.co <= d ? null : val.co })} />
        </div>
      </div>
      <div className={styles.edCampo}>
        <span className={styles.edRot}>{tr('Saída')}</span>
        <div className={styles.dateCompact}>
          <DatePicker mode="single" value={val.co} sobrio minDate={val.ci ?? undefined} placeholder={tr('Data de check-out')}
            onChange={(d) => onChange({ ...val, co: d })} />
        </div>
      </div>
    </div>
  );
  const nomesRes = (r) => (r.hospedes?.length ? r.hospedes.map((h) => h.nome) : [r.titularNome]).filter(Boolean).join(', ');

  const titulo = grupo.descricao || (grupo.titulares || '').split(',')[0].trim() || `Grupo #${gid}`;
  const qtd    = grupo.count ?? grupo.quantidade ?? lista.length;

  if (dir) {
    const ativas   = lista.filter((r) => r.status !== 'cancelado');
    const inicio   = ativas.reduce((m, r) => (!m || r.dataInicio < m ? r.dataInicio : m), null);
    const fimGrupo = ativas.reduce((m, r) => (!m || r.dataFim > m ? r.dataFim : m), null);
    const nPessoas = ativas.reduce((s, r) => s + (r.hospedes?.length ?? (1 + (r.quantidadeAcompanhantes ?? 0))), 0);
    // Períodos diferentes: o resumo financeiro vem primeiro e as reservas são separadas por período.
    const porPeriodo = !periodoUnico && lista.length > 0
      ? Object.values(lista.reduce((acc, r) => {
          const k = `${r.dataInicio}|${r.dataFim}`;
          (acc[k] ??= { inicio: r.dataInicio, fim: r.dataFim, itens: [] }).itens.push(r);
          return acc;
        }, {})).sort((a, b) => (a.inicio < b.inicio ? -1 : a.inicio > b.inicio ? 1 : a.fim < b.fim ? -1 : 1))
      : null;
    // Pagamento único quando há lançamento do grupo; individual quando os pagamentos
    // estão só nas reservas. Sem nenhum pagamento, vale o desenho do pagamento único.
    const idsGrupo = new Set(pagamentosGrupo.map((p) => p.id));
    const pagsQuarto = (r) => (r.pagamentos ?? []).filter((p) => !p.cancelado && !idsGrupo.has(p.id));
    const pagUnicoGrupo = pagamentosGrupo.length > 0 || !lista.some((r) => pagsQuarto(r).length > 0);
    const finQuarto = (r) => {
      const pago = pagsQuarto(r).filter((p) => !isPagamentoPendente(p.formaPagamento)).reduce((s, p) => s + (p.valor ?? 0), 0);
      return { pago, pend: Math.max(0, (r.valorTotal ?? 0) - pago) };
    };
    const vivas = lista.filter((r) => r.status !== 'cancelado');
    const soma = vivas.reduce((s, r) => s + (r.valorTotal ?? 0), 0);
    const total = resumo?.total ?? soma;
    const pendente = Math.max(0, resumo?.pendente ?? vivas.reduce((s, r) => s + finQuarto(r).pend, 0));
    const pago = resumo?.pago ?? Math.max(0, total - pendente);
    const quitado = total > 0 && pendente <= 0.005;
    const periodos = porPeriodo ?? [{ inicio, fim: fimGrupo, itens: lista }];
    const todosPags = [...pagamentosGrupo, ...lista.flatMap((r) => pagsQuarto(r))];
    const iniciaisGrupo = String(titulo).split(/\s+/).filter(Boolean).map((p) => p[0]).filter((_, k, l) => k === 0 || k === l.length - 1).join('').toUpperCase();
    const abrirPagamento = () => { setPagVer(null); setPerAberto(false); setAba('pagamentos'); setPagAberto(true); };
    const trocaAba = (k) => { setAba(k); setPagAberto(false); setPagVer(null); };
    const opcoes = [
      ...(onAprovarGrupo && lista.some((r) => r.status === 'solicitada') ? [{
        label: tr('Aprovar grupo'), icon: <Check size={15} />,
        onClick: () => onAprovarGrupo(lista, gid, grupo.descricao ?? ''),
      }] : []),
      ...(editaveis.length > 0 ? [{ label: tr('Alterar período'), icon: <CalendarDays size={15} />, onClick: abrirPeriodo }] : []),
      ...(!quitado ? [{ label: tr('Pagamento do grupo'), icon: <DollarSign size={15} />, onClick: abrirPagamento }] : []),
      { label: tr('Nova reserva'), icon: <Plus size={15} />, onClick: () => onNovaReservaGrupo(gid, periodoUnico),
        title: periodoUnico ? tr('Já abre em {{v0}} → {{v1}}', { v0: fmtDateBR(periodoUnico.dataInicio), v1: fmtDateBR(periodoUnico.dataFim) }) : undefined },
      { label: tr('Responsável'), icon: <Pencil size={15} />, onClick: () => { setPerAberto(false); trocaAba('resumo'); setNomeEdit(grupo.descricao ?? ''); } },
    ];
    const rodape = perAberto ? (
      <div className={styles.bkRodape}>
        <CalendarButton variant="outline" type="button" className={styles.bkBtn} onClick={() => setPerAberto(false)}>{tr('Cancelar')}</CalendarButton>
        <CalendarButton variant="primary" aria-busy={perSalvando || perInvalido || perMudadas.length === 0} type="button" className={[styles.bkBtn, styles.bkPrimario].join(' ')} disabled={perSalvando || perInvalido || perMudadas.length === 0} onClick={salvarPeriodo}>
          {perSalvando ? tr('Salvando…') : tr('Salvar período')}
        </CalendarButton>
      </div>
    ) : (
      <div className={styles.bkRodape}>
        <div className={styles.bkOpcoes}><RodapeOpcoes itens={opcoes} /></div>
      </div>
    );
    const cartaoApto = (r) => {
      const fin = finQuarto(r);
      const cancelado = r.status === 'cancelado';
      const tp = r.tipoHospedagem || TIPO_POR_PESSOAS[r.hospedes?.length || 1];
      const pessoas = r.hospedes?.length ? r.hospedes : [{ nome: r.titularNome }];
      const diarias = cancelado ? [] : (r.diarias ?? []).reduce((acc, d) => {
        const porque = [d.meiaDiaria ? tr('Meia diária') : null, ocupComValorCriancas(d.ocupacao, d.valorCriancas)].filter(Boolean).join(' · ');
        const valor = d.valor ?? 0;
        const igual = acc.find((g) => g.porque === porque && g.saz === d.sazonalidade && g.acr === (d.acrescimoSaz ?? null) && Math.abs(g.valor - valor) < 0.005);
        if (igual) igual.qtd += 1;
        else acc.push({ porque, saz: d.sazonalidade, acr: d.acrescimoSaz ?? null, valor, qtd: 1, id: d.id ?? acc.length });
        return acc;
      }, []);
      return (
        <div key={r.id} className={styles.glDatas} style={cancelado ? { opacity: 0.55 } : undefined}>
          <button type="button" className={styles.bkAptoCab} onClick={() => onSelectReserva(r)} title={tr('Ver reserva')}>
            <b>{tr('Apt.')} {fmtRoom(r.quarto)}{tp ? ` · ${rotuloTipo(tp)}` : ''}</b>
            <span className={styles.bkEtiqueta} data-status={r.status}>{STATUS_LABEL[r.status] ?? r.status}</span>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
          {pessoas.map((h, i) => (
            <div key={h.id ?? i} className={styles.nrRotulo}>
              <span>{h.nome}</span>
              {h.cpf && <small>{fmtCpf(h.cpf)}</small>}
            </div>
          ))}
          {diarias.map((g) => (
            <div key={g.id} className={styles.nrRotulo}>
              <span>
                {[g.porque, diariasTxt(g.qtd)].filter(Boolean).join(' × ')}
                {g.saz && <small className={styles.bkSaz}><AlertTriangle size={13} aria-hidden="true" />{g.saz}</small>}
              </span>
              <b className={g.saz && g.acr != null ? styles.bkNovoValor : undefined}>{g.saz && <SazAntes valor={g.valor} acr={g.acr} qtd={g.qtd} />}{fmtBRL(g.valor * g.qtd)}</b>
            </div>
          ))}
          {!cancelado && <div className={[styles.nrRotulo, styles.glTotal].join(' ')}><span>{tr('Total')}</span><b>{fmtBRL(r.valorTotal ?? 0)}</b></div>}
          {!cancelado && !pagUnicoGrupo && (
            <div className={styles.glPar}>
              <div className={styles.nrRotulo}><span>{tr('Pago')}</span><b>{fmtBRL(fin.pago)}</b></div>
              <div className={styles.nrRotulo}><span style={{ color: '#b45309' }}>{tr('Pendente')}</span><b style={{ color: '#b45309' }}>{fmtBRL(fin.pend)}</b></div>
            </div>
          )}
        </div>
      );
    };
    return createPortal(
      <div className={[styles.bkFolha, styles.bkFolhaGrupo].join(' ')} role="dialog">
        <BalaoTopo />
        <header className={[styles.bkTopo, styles.bkTopoAbas].join(' ')}>
          {perAberto && <CalendarButton variant="ghost" type="button" className={styles.bkRedondoP} onClick={() => setPerAberto(false)} aria-label={tr('Voltar')}><ChevronLeft size={16} /></CalendarButton>}
          <div>
            {perAberto ? <h2>{tr('Alterar período')}</h2> : (
              <div className={styles.bkAbas} role="group" aria-label={tr('Seções do grupo')}>
                {[['resumo', tr('Resumo')], ['aptos', tr('Apartamentos')], ['pagamentos', tr('Pagamentos')]].map(([k, rot]) => (
                  <button key={k} type="button" aria-pressed={aba === k} onClick={() => trocaAba(k)}>{rot}</button>
                ))}
              </div>
            )}
          </div>
          <CalendarButton variant="ghost" type="button" className={[styles.rcCloseBtn, styles.bkRedondoP].join(' ')} onClick={onClose} aria-label={tr('Fechar')}><X size={16} /></CalendarButton>
        </header>
        <div className={styles.bkMiolo}>
          <div className={styles.bkConteudo}>
            {loading && lista.length === 0 ? <Esqueleto linhas={4} /> : perAberto ? (
              <div className={styles.gpCorpo}>
                <div className={styles.gpModos} role="group">
                  {[
                    ['grupo', blocosAtuais.length > 1 ? tr('Unificar em um período') : tr('Todo o grupo')],
                    ...(blocosAtuais.length > 1 ? [['periodo', tr('Por período')]] : []),
                    ['reserva', tr('Por reserva')],
                  ].map(([m, rot]) => (
                    <CalendarButton variant={perModo === m ? 'secondary' : 'ghost'} aria-pressed={perModo === m} key={m} type="button"
                      className={[styles.gpModo, perModo === m ? styles.gpModoAtivo : ''].join(' ')}
                      onClick={() => setPerModo(m)}>{rot}</CalendarButton>
                  ))}
                </div>

                {perModo === 'grupo' && (
                  <section className={styles.gpBloco}>
                    <p className={styles.gpAjuda}>
                      {blocosAtuais.length > 1
                        ? tr('Todas as {{n}} reservas passam a ter o mesmo período.', { n: editaveis.length })
                        : tr('O novo período vale para as {{n}} reservas do grupo.', { n: editaveis.length })}
                    </p>
                    {camposData(perUnico, setPerUnico)}
                  </section>
                )}

                {perModo === 'periodo' && blocosAtuais.map((b, i) => (
                  <section key={b.k} className={styles.gpBloco}>
                    <div className={styles.gpBlocoCab}>
                      <b>{tr('Período')} {i + 1}</b>
                      <span>{fmtDiaMes(b.inicio)} → {fmtDiaMes(b.fim)} · {b.itens.map((r) => fmtRoom(r.quarto)).join(', ')}</span>
                    </div>
                    {camposData(perBlocos[b.k] ?? {}, (v) => setPerBlocos((p) => ({ ...p, [b.k]: v })))}
                  </section>
                ))}

                {perModo === 'reserva' && editaveis.map((r) => (
                  <section key={r.id} className={styles.gpBloco}>
                    <div className={styles.gpBlocoCab}>
                      <b>{tr('Apt.')} {fmtRoom(r.quarto)}</b>
                      <span>{nomesRes(r)}</span>
                    </div>
                    {camposData(perRes[r.id] ?? {}, (v) => setPerRes((p) => ({ ...p, [r.id]: v })))}
                  </section>
                ))}

                {blocosAtuais.length > 1 && (
                  <CalendarButton variant="secondary" type="button" className={styles.gpAddPer}
                    onClick={() => { setPerAberto(false); onNovaReservaGrupo(gid, null); }}>
                    <Plus size={15} /> {tr('Adicionar período')}
                  </CalendarButton>
                )}

                {perMudadas.length > 0 && !perInvalido && (
                  <p className={styles.gpAjuda}>
                    {tr('{{n}} reserva(s) serão alteradas. As diárias e o valor são recalculados.', { n: perMudadas.length })}
                  </p>
                )}
              </div>
            ) : aba === 'resumo' ? (
              <div className={styles.bkResumo}>
                <div className={styles.bkPessoa}>
                  <span className={styles.bkAvatar}>{iniciaisGrupo}</span>
                  <div>
                    <b>{titulo}</b>
                    <small>{tr('Reserva em grupo')} · {tr('Grupo #')}{gid}</small>
                  </div>
                </div>
                {nomeEdit != null && (
                  <div className={styles.glDatas}>
                    <div className={styles.nrRotulo}>
                      <span>{tr('Responsável')}</span>
                      <input className={styles.glCampo} autoFocus aria-label={tr('Responsável')} value={nomeEdit} placeholder={tr('Nome de quem responde pelo grupo')}
                        onChange={(e) => setNomeEdit(e.target.value.toUpperCase())}
                        onKeyDown={(e) => { if (e.key === 'Enter') salvarNome(); if (e.key === 'Escape') { e.preventDefault(); setNomeEdit(null); } }} />
                    </div>
                    <div className={styles.bkPagRodape}>
                      <CalendarButton variant="outline" type="button" className={styles.bkPagMais} onClick={() => setNomeEdit(null)}>{tr('Cancelar')}</CalendarButton>
                      <CalendarButton variant="primary" type="button" className={styles.bkPagMais} onClick={salvarNome}>{tr('Salvar')}</CalendarButton>
                    </div>
                  </div>
                )}
                <div className={styles.glDatas}>
                  <div className={styles.glPar}>
                    <div className={styles.nrRotulo}><span>{tr('Apartamentos')}</span><b>{lista.map((r) => fmtRoom(r.quarto)).join(', ') || qtd}</b></div>
                    <div className={styles.nrRotulo}><span>{tr('Pessoas')}</span><b>{nPessoas}</b></div>
                  </div>
                  {porPeriodo ? porPeriodo.map((pr, i) => (
                    <div key={`${pr.inicio}|${pr.fim}`} className={styles.nrRotulo}>
                      <span>{tr('Período')} {i + 1}</span>
                      <b>{fmtDiaMes(pr.inicio)} → {fmtDiaMes(pr.fim)} · {diariasTxt(diffDays(pr.inicio, pr.fim))}</b>
                    </div>
                  )) : inicio && fimGrupo && (<>
                    <div className={styles.glPar}>
                      <div className={styles.nrRotulo}><span>{tr('Check-in')}</span><b>{toBrDate(inicio)} · {diaSemana(inicio)}</b></div>
                      <div className={styles.nrRotulo}><span>{tr('Check-out')}</span><b>{toBrDate(fimGrupo)} · {diaSemana(fimGrupo)}</b></div>
                    </div>
                    <div className={styles.nrRotulo}><span>{tr('Quantidade de diárias')}</span><b>{diffDays(inicio, fimGrupo)}</b></div>
                  </>)}
                  <div className={styles.nrRotulo}><span>{tr('Forma de cobrança')}</span><b>{pagUnicoGrupo ? tr('Pagamento único para o grupo') : tr('Pagamento individual por quarto')}</b></div>
                </div>
                <div className={styles.glDatas}>
                  <div className={[styles.nrRotulo, styles.glTotal].join(' ')}><span>{tr('Total')}</span><b>{fmtBRL(total)}</b></div>
                  <div className={styles.nrRotulo}><span>{tr('Pago')}</span><b>{fmtBRL(pago)}</b></div>
                  <div className={[styles.nrRotulo, styles.glTotal].join(' ')}><span>{tr('Pendente')}</span><b className={quitado ? styles.nrRsQuitado : styles.glPend}>{fmtBRL(pendente)}</b></div>
                </div>
              </div>
            ) : aba === 'aptos' ? (
              <>
                {lista.length === 0 && <p className={styles.bkVazio}>{tr('Nenhuma reserva neste grupo.')}</p>}
                {periodos.map((pr, i) => (
                  <Fragment key={`${pr.inicio}|${pr.fim}|${i}`}>
                    {porPeriodo && <h3 className={styles.glCab}>{tr('Período')} {i + 1} · {fmtDiaMes(pr.inicio)} → {fmtDiaMes(pr.fim)}</h3>}
                    {pr.itens.map(cartaoApto)}
                  </Fragment>
                ))}
              </>
            ) : (
              <div className={styles.bkPags}>
                {pagVer ? <DetalhePagamento key={pagVer.id} p={pagVer} onVoltar={() => setPagVer(null)} /> : (<>
                  <div className={styles.glDatas}>
                    <div className={styles.glPar}>
                      <div className={styles.nrRotulo}><span>{tr('Pago')}</span><b>{fmtBRL(pago)}</b></div>
                      <div className={styles.nrRotulo}><span style={{ color: '#b45309' }}>{tr('Pendente')}</span><b style={{ color: '#b45309' }}>{fmtBRL(pendente)}</b></div>
                    </div>
                  </div>
                  {pagAberto && !quitado ? (
                    <PagamentoGl onClose={() => setPagAberto(false)} onConfirm={registrarPagamento}
                      tiposPagamento={tiposPagamento} isSubmitting={salvando}
                      titularNome={lista[0]?.titularNome ?? null} valorTotal={total} valorPago={pago} />
                  ) : (<>
                    {todosPags.map((p) => <PagamentoCardGl key={p.id} p={p} onDetalhes={setPagVer} recolhivel={todosPags.length > 1} />)}
                    {todosPags.length === 0 && <p className={styles.bkVazio}>{tr('Nenhum pagamento registrado.')}</p>}
                    <div className={styles.bkAcao}><CalendarButton variant="primary" type="button" className={[styles.bkBtn, styles.bkPrimario].join(' ')} disabled={quitado} title={quitado ? tr('Pagamento total efetuado') : undefined} onClick={() => setPagAberto(true)}>{tr('Registrar pagamento')}</CalendarButton></div>
                  </>)}
                </>)}
              </div>
            )}
          </div>
        </div>
        <footer className={styles.bkPe}>{rodape}</footer>
      </div>,
      dir,
    );
  }

  return (
    <>
      <Janela open onClose={onClose} size="lg" hideHeader
        title={<><Users size={15} /> {titulo}<span className={styles.janelaChip}>{qtd} {tr('apartamento')}{qtd !== 1 ? 's' : ''}</span></>}
        footer={naDireita ? null : <div className={styles.footerRight}><CalendarButton as={Button} variant="outline" baseVariant="secondary" onClick={onClose}>{tr('← Voltar')}</CalendarButton></div>}
      >
        <div className={styles.rcCard} style={{ marginBottom: 14 }}>
          {!naDireita && <div className={styles.rcHead}>
            <div className={styles.rcHeadLeft}>
              <div className={styles.rcHeadTop}>
                <span className={styles.rcTitle}>{titulo}</span>
                <span className={styles.rcChip}>{qtd} {tr('apartamento')}{qtd !== 1 ? 's' : ''}</span>
              </div>
              <span className={styles.rcHeadMeta}>{tr('Grupo #')}{gid}</span>
            </div>
            <CalendarButton variant="ghost" type="button" className={styles.rcCloseBtn} onClick={onClose} aria-label={tr('Fechar')}>
              <X size={17} />
            </CalendarButton>
          </div>}

          <div className={styles.rcActions}>
            <CalendarButton variant="primary" type="button" className={[styles.rcBtn, styles.rcBtnPay].join(' ')}
              onClick={() => setPagAberto(true)}>
              <DollarSign size={14} /> {tr('Pagamento')}
            </CalendarButton>
            <CalendarButton variant="secondary" type="button" className={styles.rcBtn}
              title={periodoUnico ? tr('Já abre em {{v0}} → {{v1}}', { v0: fmtDateBR(periodoUnico.dataInicio), v1: fmtDateBR(periodoUnico.dataFim) }) : undefined}
              onClick={() => onNovaReservaGrupo(gid, periodoUnico)}>
              <Plus size={14} /> {tr('Nova reserva')}
            </CalendarButton>
            <CalendarButton variant="secondary" type="button" className={styles.rcBtn}
              title={tr('Renomear o responsável do grupo')}
              onClick={() => setNomeEdit(grupo.descricao ?? '')}>
              <Pencil size={14} /> {tr('Responsável')}
            </CalendarButton>
          </div>

          <div className={styles.rcSection}>
            {loading && lista.length === 0 ? (
              <Esqueleto linhas={3} />
            ) : lista.length === 0 ? (
              <div className={styles.pagEmpty}>{tr('Nenhuma reserva neste grupo.')}</div>
            ) : (
              <>
                <div className={styles.dayRoomList}>
                  {lista.map((r) => {
                    const dias     = diffDays(r.dataInicio, r.dataFim);
                    const nPessoas = r.hospedes?.length ?? (1 + (r.quantidadeAcompanhantes ?? 0));
                    return (
                      <div key={r.id} {...comoBotao}
                        className={[styles.dayRoomRow, r.status === 'finalizado' ? styles.dayRoomDone : ''].join(' ')}
                        onClick={() => onSelectReserva(r)}>
                        <div className={[styles.dayRoomBadge, styles[`dayRoomBadge_${r.status}`]].join(' ')}>{fmtRoom(r.quarto)}</div>
                        <div className={styles.searchDropInfo}>
                          <div className={styles.searchDropName}>{r.titularNome}</div>
                          <div className={styles.searchDropDates}>{fmtDateBR(r.dataInicio)} → {fmtDateBR(r.dataFim)}</div>
                          <div className={styles.searchDropMeta}>{diariasTxt(dias)} · {nPessoas} {tr('pessoa')}{nPessoas !== 1 ? 's' : ''}</div>
                        </div>
                        <span className={styles.rcHeadTotal}>{fmtBRL(r.valorTotal ?? 0)}</span>
                      </div>
                    );
                  })}
                </div>

                {pagamentosGrupo.length > 0 && (
                  <>
                    <div className={styles.rcSectionHead}>
                      <span className={styles.rcSectionLabel}>{tr('Pagamentos do grupo')}</span>
                    </div>
                    {pagamentosGrupo.map((p) => (
                      <div key={p.id} className={[styles.step3PagRow, p.cancelado ? styles.rvPayItemCancelado : ''].join(' ')}>
                        <div className={styles.step3PagRowTop}>
                          <span className={styles.step3PagDesc}>{p.descricao || p.formaPagamento || tr('Pagamento')}</span>
                          <span className={p.cancelado ? styles.pagCardValorCancelado : styles.step3PagVal}
                            style={{ marginLeft: 'auto', flexShrink: 0 }}>{fmtBRL(p.valor)}</span>
                        </div>
                        {(p.dataRegistro || p.formaPagamento) && (
                          <div className={styles.step3PagMeta}>{[p.dataRegistro, p.formaPagamento].filter(Boolean).join(' · ')}</div>
                        )}
                        {p.nomePagador && <div className={styles.step3PagMeta}>{p.nomePagador}</div>}
                        {p.funcionario && <div className={styles.step3PagMeta}>{tr('registrado por')} {p.funcionario}</div>}
                        {p.cancelado && <span className={styles.pagCardCanceladoBadge}>{tr('Cancelado')}</span>}
                      </div>
                    ))}
                  </>
                )}

                {resumo && (
                  <div className={styles.rcResumoList}>
                    {resumo.pendente > 0.005 ? (
                      <>
                        <div className={styles.rcResumoRow}>
                          <span>{tr('Total')}</span><span>{fmtBRL(resumo.total)}</span>
                        </div>
                        <div className={[styles.rcResumoRow, styles.rcResumoGreen].join(' ')}>
                          <span>{tr('Pago')}</span><span>{fmtBRL(resumo.pago)}</span>
                        </div>
                        <div className={[styles.rcResumoRow, styles.rcResumoDanger].join(' ')}>
                          <span>{tr('Pendente')}</span><span>{fmtBRL(resumo.pendente)}</span>
                        </div>
                      </>
                    ) : (
                      <div className={[styles.rcResumoRow, styles.rcResumoGreen].join(' ')}>
                        <span>{tr('Total pago')}</span><span>{fmtBRL(resumo.pago)}</span>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </Janela>

      {/* Responsável principal — grupo_reserva.descricao */}
      <Modal open={nomeEdit != null} onClose={() => setNomeEdit(null)} size="sm"
        title={tr('Responsável do grupo')}
        footer={
          <div className={styles.footerRight}>
            <CalendarButton as={Button} variant="outline" baseVariant="secondary" onClick={() => setNomeEdit(null)}>{tr('Cancelar')}</CalendarButton>
            <CalendarButton as={Button} variant="primary" baseVariant="primary" onClick={salvarNome}>{tr('Salvar')}</CalendarButton>
          </div>
        }
      >
        <FormField label={tr('Nome do responsável')}>
          <Input placeholder={tr('Nome de quem responde pelo grupo')} aria-label={tr('Nome do responsável')}
            value={nomeEdit ?? ''}
            onChange={(e) => setNomeEdit(e.target.value.toUpperCase())}
            onKeyDown={(e) => { if (e.key === 'Enter') salvarNome(); }} />
        </FormField>
        <p style={{ margin: '8px 0 0', fontSize: 12, color: 'var(--text-2)' }}>
          {tr('É por este nome que o grupo aparece na lista e ao vincular novas reservas.')}
        </p>
      </Modal>

      {/* Pagamento do grupo — um lançamento vinculado a todas as reservas */}
      <PaymentModal
        open={pagAberto}
        onClose={() => setPagAberto(false)}
        onConfirm={registrarPagamento}
        tiposPagamento={tiposPagamento}
        isSubmitting={salvando}
        canAplicarDesconto={false}
        titularNome={lista[0]?.titularNome ?? null}
        valorTotal={resumo?.total ?? null}
        valorPago={resumo?.pago ?? null}
      />
    </>
  );
}

/** Reservas em grupo: lista os grupos em aberto (o back-end esconde os que tiveram
 *  a última reserva finalizada). Abrir um grupo empilha o modal de conteúdo por
 *  cima — esta listagem continua aberta atrás. */
export function GruposModal({ onClose, refreshKey, tiposPagamento, onSelectReserva, onNovaReservaGrupo, onNotify, grupoInicial = null, onAprovarGrupo, onPeriodoAlterado }) {
  const naDireita = !!useContext(JanelaCtx);
  const dir = useContext(JanelaDirCtx);
  const [grupos,  setGrupos]  = useState([]);
  const [loading, setLoading] = useState(true);
  const [detalhe, setDetalhe] = useState(grupoInicial != null ? { grupo_id: grupoInicial } : null);
  const [busca, setBusca] = useState('');
  const [situacao, setSituacao] = useState('abertos');

  useEffect(() => {
    setLoading(true);
    hospedagemApi.listarGrupos(situacao)
      .then((list) => {
        const arr = Array.isArray(list) ? list : [];
        setGrupos(arr);
        setDetalhe((prev) => (prev ? { ...(arr.find((g) => g.grupo_id === prev.grupo_id) ?? {}), ...prev } : prev));
      })
      .catch(() => setGrupos([]))
      .finally(() => setLoading(false));
  }, [refreshKey, situacao]);

  const nomeGrupo = (g) => g.descricao || (g.titulares || '').split(',')[0].trim() || `Grupo #${g.grupo_id}`;
  const termo = busca.trim().toLowerCase();
  const gruposVis = termo
    ? grupos.filter((g) => [nomeGrupo(g), g.titulares, String(g.grupo_id)].some((t) => (t || '').toLowerCase().includes(termo)))
    : grupos;
  const rotPeriodos = (g) => (g.periodos ? ` · ${g.periodos > 1 ? tr('{{n}} períodos', { n: g.periodos }) : tr('Período único')}` : '');
  const rotSituacao = { abertos: tr('em aberto'), finalizados: tr('finalizados'), cancelados: tr('cancelados') };

  const aplicarNome = (gid, nome) => {
    setGrupos((prev) => prev.map((g) => (g.grupo_id === gid ? { ...g, descricao: nome } : g)));
    setDetalhe((prev) => (prev && prev.grupo_id === gid ? { ...prev, descricao: nome } : prev));
  };

  if (naDireita && dir && detalhe) {
    return (
      <GrupoDetalheModal key={detalhe.grupo_id}
        grupo={detalhe}
        refreshKey={refreshKey}
        tiposPagamento={tiposPagamento}
        onClose={() => (grupoInicial != null ? onClose() : setDetalhe(null))}
        onRenomeado={aplicarNome}
        onSelectReserva={onSelectReserva}
        onNovaReservaGrupo={onNovaReservaGrupo}
        onNotify={onNotify}
        onAprovarGrupo={onAprovarGrupo}
        onPeriodoAlterado={onPeriodoAlterado}
      />
    );
  }

  if (naDireita) {
    return (
      <Janela open onClose={onClose} hideHeader>
        <LbTopo titulo={tr('Grupos')}
          sub={loading ? '…' : `${gruposVis.length} ${rotSituacao[situacao]}`} onClose={onClose} />
        <div className={styles.nrSegmentos} role="group" aria-label={tr('Situação')}>
          {[['abertos', tr('Em aberto')], ['finalizados', tr('Finalizados')], ['cancelados', tr('Cancelados')]].map(([k, rot]) => (
            <button key={k} type="button" aria-pressed={situacao === k} onClick={() => setSituacao(k)}>{rot}</button>
          ))}
        </div>
        <div className="busca-linha busca-cheia" data-texto={busca ? '' : undefined}>
          <div className={styles.glBuscaCheia} data-busca="">
            <Search size={18} aria-hidden="true" />
            <input type="search" value={busca} placeholder={tr('Buscar grupo pelo nome...')} aria-label={tr('Buscar grupo pelo nome...')}
              onChange={(e) => setBusca(e.target.value)} />
            <BuscaFechar onLimpar={() => setBusca('')} />
          </div>
        </div>
        <div className={styles.glRola}>
          {loading ? <Esqueleto linhas={6} /> : gruposVis.length === 0 ? (
            <p className={styles.sideVazio}>{termo ? tr('Nenhum grupo encontrado.') : `${tr('Nenhum grupo')} ${rotSituacao[situacao]}.`}</p>
          ) : (
            <div className={styles.glGrupo}>
              {gruposVis.map((g) => {
                const qtd = g.count ?? g.quantidade ?? 0;
                return (
                  <button key={g.grupo_id} type="button" className={styles.glLinha} onClick={() => setDetalhe(g)}>
                    <i className={styles.glPonto} style={{ background: grupoColor(g.grupo_id) }} aria-hidden="true" />
                    <span className={styles.glInfo}>
                      <b>{nomeGrupo(g)}</b>
                      <span>{tr('Grupo #')}{g.grupo_id} · {qtd} {tr('apartamento')}{qtd !== 1 ? 's' : ''}{rotPeriodos(g)}</span>
                    </span>
                    <ChevronRight size={16} className={styles.lbSeta} />
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </Janela>
    );
  }

  return (
    <>
      <Janela open onClose={onClose} size="lg" hideHeader
        title={naDireita ? null : <><Users size={15} /> {tr('Reservas em grupo')}{!loading && grupos.length > 0 && <span className={styles.janelaChip}>{grupos.length} {tr('em aberto')}</span>}</>}
        footer={naDireita ? null : <div className={styles.footerRight}><CalendarButton as={Button} variant="outline" baseVariant="secondary" onClick={onClose}>{tr('Fechar')}</CalendarButton></div>}
      >
        {naDireita && (
          <LbTopo titulo={tr('Reservas em grupo')}
            sub={!loading && grupos.length > 0 ? `${grupos.length} ${tr('em aberto')}` : null} onClose={onClose} />
        )}
        {!naDireita && <div className={styles.rcCard} style={{ marginBottom: 14 }}>
          <div className={styles.rcHead}>
            <div className={styles.rcHeadLeft}>
              <div className={styles.rcHeadTop}>
                <span className={styles.rcTitle}>{tr('Reservas em grupo')}</span>
                {!loading && grupos.length > 0 && (
                  <span className={styles.rcChip}>{grupos.length} {tr('em aberto')}</span>
                )}
              </div>
            </div>
            <CalendarButton variant="ghost" type="button" className={styles.rcCloseBtn} onClick={onClose} aria-label={tr('Fechar')}>
              <X size={17} />
            </CalendarButton>
          </div>
        </div>}

        {loading ? (
          <Esqueleto />
        ) : grupos.length === 0 ? (
          <div className={styles.emptyState}>{tr('Nenhum grupo em aberto.')}</div>
        ) : (
          <div className={styles.dayRoomList}>
            {grupos.map((g) => {
              const qtd  = g.count ?? g.quantidade ?? 0;
              const nome = g.descricao || (g.titulares || '').split(',')[0].trim() || `Grupo #${g.grupo_id}`;
              return (
                <div key={g.grupo_id} {...comoBotao} className={styles.dayRoomRow} onClick={() => setDetalhe(g)}>
                  <div className={styles.searchDropInfo}>
                    <div className={styles.searchDropName}>{nome}</div>
                    <div className={styles.searchDropMeta}>{tr('Grupo #')}{g.grupo_id} · {qtd} {tr('apartamento')}{qtd !== 1 ? 's' : ''}{rotPeriodos(g)}</div>
                  </div>
                  <ChevronRight size={15} style={{ color: 'var(--text-2)', flexShrink: 0 }} />
                </div>
              );
            })}
          </div>
        )}
      </Janela>

      {detalhe && (
        <GrupoDetalheModal key={detalhe.grupo_id}
          grupo={detalhe}
          refreshKey={refreshKey}
          tiposPagamento={tiposPagamento}
          onClose={() => setDetalhe(null)}
          onRenomeado={aplicarNome}
          onSelectReserva={onSelectReserva}
          onNovaReservaGrupo={onNovaReservaGrupo}
          onNotify={onNotify}
          onAprovarGrupo={onAprovarGrupo}
          onPeriodoAlterado={onPeriodoAlterado}
        />
      )}
    </>
  );
}
