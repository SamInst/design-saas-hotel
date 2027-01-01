import { useState, useEffect, useRef } from 'react';
import { Plus, Trash2, Loader2, X, AlertTriangle, CalendarDays, Tag, MessageSquare } from 'lucide-react';
import { DatePicker } from '../../../../components/ui/DatePicker';
import { TimePicker } from '../../../../components/ui/TimePicker';
import { CalendarButton } from '../../../../components/ui/CalendarButton';
import { maskBRL, parseBRL } from '../../../recepcao/shared/helpers';
import { computeAdjustedTotal, describeAdjustment } from '../../../../components/ui/PriceAdjustmentModal';
import { gerarVoucherReserva, ADJ_OBS_PREFIX } from '../gerarVoucherReserva';
import { reservaApi, userStorage, orcamentoApi, hospedagemApi } from '../../../../services/api';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { toBrDate, diaSemanaLonga, fmtDiaMes } from '../../utils/dateUtils';
import { fmtBRL, fmtRoom, diariasTxt } from '../../utils/formatters';
import { isPagamentoPendente, criancasSemCadastro, groupDiarias, somaMin, tiposDoQuarto, opcoesTipo } from '../../utils/reservaUtils';
import { cruzaEstadia, periodoTexto } from '../../utils/manutencao';
import { useCreateModal } from './useCreateModal';
import { JanelaGaveta } from '../janelas/janelas';
import { PagamentoGl } from '../pagamento';
import { AptosMulti, SemCadastroHospedesPicker, RoomHospedesPicker } from '../pickers/pickers';

const Campo = ({ rotulo, obrigatorio = false, largo = false, curto = false, children }) => (
  <div className={[styles.cadCampo, largo ? styles.cadLargo : '', curto ? styles.cadCurto : ''].join(' ')}>
    <span>{rotulo}{obrigatorio && <i aria-hidden="true"> *</i>}</span>
    {children}
  </div>
);

export function CreateModal({ manutencoes = [], initialRoom, initialStart, initialEnd, initialAvailable, reservas, onClose, onSave, onNotify, categorias, tiposPagamento, roomDescMap = {}, forceOrcamento = false, forceSolicitacao = false, forcePernoite = false, initialGrupo = null, confirmar = null, initialSelecoes = null }) {
  const {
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
    hospedagemIdDe, precosCalc, erroCalculo, calculando, recalcular,
  } = useCreateModal({ initialRoom, initialStart, initialEnd, initialAvailable, reservas, categorias, forceOrcamento, forceSolicitacao, forcePernoite, initialGrupo, confirmar, initialSelecoes });

  const [saving, setSaving] = useState(false);
  const [ajustes, setAjustes] = useState({});
  const [obs, setObs] = useState({});
  const [abertos, setAbertos] = useState({});
  const [pagModo, setPagModo] = useState('unico');
  const [pagUnico, setPagUnico] = useState([]);
  const [quartosPag, setQuartosPag] = useState({});
  const [novoPag, setNovoPag] = useState(null);
  const comPagamento = !isOrcSemCadastro;

  const baseDe = (rKey) => {
    const calc = precosCalc[rKey];
    const baseDiarias = (calc?.detalhes || []).map((d) => ({ valor: d.valor_final ?? 0 }));
    const baseTotal = baseDiarias.length ? baseDiarias.reduce((s, d) => s + d.valor, 0) : (calc?.valor_total ?? 0);
    return { baseTotal, baseDiarias };
  };
  const ajusteDe = (rKey) => {
    const a = ajustes[rKey];
    if (!a || !precosCalc[rKey]) return null;
    const value = a.mode === 'porcentagem' ? (Number(a.texto) || 0) : parseBRL(a.texto);
    const { baseTotal, baseDiarias } = baseDe(rKey);
    if (!(value > 0) || (a.mode === 'diaria' && !baseDiarias.length)) return null;
    const raw = { mode: a.mode, sign: a.sign, value, selecionadas: null };
    return { raw, ...computeAdjustedTotal({ baseTotal, baseDiarias, ...raw }) };
  };
  const totalDe = (rKey) => ajusteDe(rKey)?.valorTotal ?? precosCalc[rKey]?.valor_total ?? 0;
  const obsDe = (rKey) => {
    const texto = (obs[rKey] || '').trim();
    const aj = ajusteDe(rKey);
    if (!aj || Math.abs(aj.valorTotal - baseDe(rKey).baseTotal) < 0.005) return texto;
    return [texto, `${ADJ_OBS_PREFIX} ${describeAdjustment(aj.raw)} (novo total ${fmtBRL(aj.valorTotal)})`].filter(Boolean).join('\n');
  };

  const total = aptos.reduce((s, a) => s + totalDe(a.rKey), 0);
  const precosProntos = aptos.length > 0 && !calculando && aptos.every((a) => precosCalc[a.rKey]);

  const porQuarto = comPagamento && tipo === 'grupo' && pagModo === 'por_quarto';
  const pagsDe = (rKey) => quartosPag[rKey] || [];
  const pagsGerais = tipo === 'grupo' ? pagUnico : [...pagUnico, ...(aptos[0] ? pagsDe(aptos[0].rKey) : [])];
  const pagamentos = porQuarto ? aptos.flatMap((a) => pagsDe(a.rKey).map((p) => ({ ...p, _alvo: a.rKey, _apto: a.q }))) : pagsGerais;
  const formaDe = (p) => tiposPagamento.find((t) => t.id === p.tipo_pagamento?.id)?.descricao;
  const somaPaga = (lista) => lista.filter((p) => !isPagamentoPendente(formaDe(p))).reduce((s, p) => s + (p.valor ?? 0), 0);
  const pago = somaPaga(pagamentos);
  const pendente = Math.max(0, total - pago);
  const pagoAMais = precosProntos && (porQuarto ? aptos.some((a) => somaPaga(pagsDe(a.rKey)) > totalDe(a.rKey) + 0.005) : pago > total + 0.005);
  const temPagamentos = pagUnico.length > 0 || Object.values(quartosPag).some((l) => l.length);

  const titular = aptos.flatMap((a) => (isOrcSemCadastro ? a.hospedesOrc : a.hospedes))[0]?.nome ?? '';
  const nomeGrupo = (grupoResponsavel.trim() || (hospEmpresa ? empresaHosp?.nome : '') || titular).toUpperCase();

  const periodosDatas = periodosView.filter((p) => p.checkin && p.checkout).map((p) => [p.checkin, p.checkout]);
  const emManutencao = manutencoes.filter((x) => x.bloqueia !== false && periodosDatas.some(([a, b]) => cruzaEstadia(x, a, b)));

  const datasOk = periodoMode === 'unico'
    ? dias > 0
    : periodos.every((p, i) => periodoValido(p) && periodoRepetido(i) < 0 && p.rooms.length > 0);
  const apt = (a) => `${tr('Apt.')} ${fmtRoom(parseInt(a.q))}`;
  const faltam = [
    isOrcamento && !nomeSolicitante.trim() && tr('Informe o nome do solicitante'),
    periodoMode === 'unico' && !checkinStr && tr('Defina o check-in'),
    periodoMode === 'unico' && !checkoutStr && tr('Defina o check-out'),
    periodoMode !== 'unico' && !datasOk && tr('Preencha as datas e os apartamentos de cada período, sem repetir datas'),
    !aptos.length && tr('Escolha o apartamento'),
    ...aptos.map((a) => a.ocupado && `${apt(a)}: ${emManutencao.some((x) => String(x.quarto.id) === a.q) ? tr('em manutenção neste período') : tr('ocupado neste período')}`),
    ...aptos.map((a) => !(isOrcSemCadastro ? a.hospedesOrc : a.hospedes).length && `${apt(a)}: ${isOrcSemCadastro ? tr('escolha o tipo de hospedagem') : tr('adicione um hóspede')}`),
    ...aptos.map((a) => !a.tipo && (isOrcSemCadastro ? a.hospedesOrc : a.hospedes).length > 0 && `${apt(a)}: ${tr('escolha o tipo de hospedagem')}`),
    ...aptos.map((a) => !isOrcSemCadastro && a.minChegada && a.chegada < a.minChegada && `${apt(a)}: ${tr('A hora de check-in deve ser após o término da meia diária ({{halfDailyMinCheckin}}).', { halfDailyMinCheckin: a.minChegada })}`),
    pagoAMais && tr('O valor pago é maior que o total'),
    erroCalculo,
  ].filter(Boolean);
  const pode = !faltam.length && precosProntos && !saving;

  const handleSave = async () => {
    if (!pode) return;
    setSaving(true);
    try {
      const isoToBr = (s) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s.split('-').reverse().join('/') : s);
      const pessoaOrc = (h) => ({ nome: h.nome, ...(h.dataNascimento ? { data_nascimento: isoToBr(h.dataNascimento) } : {}) });
      const corpoOrc = (a, status) => {
        const ct = roomCatTimes(a.q);
        const observacao = obsDe(a.rKey);
        return {
          quarto_id: parseInt(a.q),
          status,
          data_hora_checkin: `${toBrDate(a.checkin)} ${ct.checkin}`,
          data_hora_checkout: `${toBrDate(a.checkout)} ${ct.checkout}`,
          pessoas_orcamento: a.hospedesOrc.map(pessoaOrc),
          tipo_hospedagem: a.tipo,
          valor_total: totalDe(a.rKey),
          ...(observacao ? { observacao } : {}),
        };
      };

      if (isSolicitacao) {
        const bodies = aptos.map((a) => corpoOrc(a, 'RESERVA_SOLICITADA'));
        const responsavel = bodies.flatMap((b) => b.pessoas_orcamento).find((p) => p.nome?.trim())?.nome?.trim();
        if (bodies.length > 1 && responsavel) bodies[0].grupo_descricao = responsavel;
        await reservaApi.solicitarLote(bodies);
        await onSave?.({ _isSolicitacao: true });
        return;
      }

      if (isOrcamento) {
        const result = await orcamentoApi.criar({ nome_solicitante: nomeSolicitante.trim(), hospedagens: aptos.map((a) => corpoOrc(a, 'ORCAMENTO')) });
        const precosPdf = {};
        const obsPdf = {};
        aptos.forEach((a) => {
          precosPdf[`${a.q}_${a.pi}`] = { ...precosCalc[a.rKey], valor_total: totalDe(a.rKey) };
          obsPdf[`${a.q}_${a.pi}`] = obsDe(a.rKey);
        });
        const usuario = userStorage.get();
        gerarVoucherReserva({
          tipo, periodoMode, displayPeriodos: periodosView, precosCalc: precosPdf, quartosObs: obsPdf, roomDescMap,
          userName: usuario?.pessoa?.nome ?? usuario?.nome ?? '',
          solicitante: { nome: nomeSolicitante.trim() },
          isOrcamento: true,
        });
        await onSave({ _isOrcamento: true, orcamento: result });
        return;
      }

      const unico = tipo === 'grupo' && pagModo === 'unico';
      const limpar = (lista) => lista.map(({ _localId, _desc, _local, _alvo, _apto, ...p }) => p);
      const bodies = aptos.map((a, i) => {
        const ct = roomCatTimes(a.q);
        const pags = porQuarto ? pagsDe(a.rKey) : i === 0 ? pagsGerais : [];
        const pessoas = a.hospedes.filter((h) => h.id && !String(h.id).startsWith('tmp-')).map((h) => parseInt(h.id));
        const aj = ajusteDe(a.rKey);
        const empresaId = a.hospedes.find((h) => h._empresa?.id)?._empresa.id ?? null;
        const hospedagemId = hospedagemIdDe(a.q);
        const observacao = obsDe(a.rKey);
        const descricaoGrupo = conf?.descricao && grupoVinculado != null ? conf.descricao : (tipo === 'grupo' && grupoVinculado == null ? nomeGrupo : '');
        return {
          ...(hospedagemId ? { hospedagem_id: hospedagemId } : {}),
          quarto_id: parseInt(a.q),
          status: forcePernoite ? 'PERNOITE_ATIVO' : 'RESERVA_ATIVA',
          data_hora_checkin: `${toBrDate(a.checkin)} ${a.chegada}`,
          data_hora_checkout: `${toBrDate(a.checkout)} ${ct.checkout}`,
          tipo_hospedagem: a.tipo,
          ...(a.temMeia ? { hora_saida_meia_diaria: a.saidaMeia } : {}),
          valor_total: totalDe(a.rKey),
          ...(pessoas.length ? { pessoas } : {}),
          ...(pags.length ? { pagamentos: limpar(pags) } : {}),
          ...(observacao ? { observacao } : {}),
          ...(aj ? { novo_preco: { ...aj.requestFields, valor_total: aj.valorTotal } } : {}),
          ...(grupoVinculado != null ? { grupo_id: grupoVinculado } : {}),
          ...(descricaoGrupo ? { grupo_descricao: descricaoGrupo } : {}),
          ...(empresaId ? { empresa_id: empresaId } : {}),
          ...(tipo !== 'grupo' && idadesCriancas.length ? { idades_criancas: criancasSemCadastro(idadesCriancas, a.hospedes, a.checkin) } : {}),
        };
      });
      const res = forcePernoite
        ? await hospedagemApi.criarPernoite(bodies, unico ? true : null)
        : await reservaApi.criarAtiva(bodies, unico ? true : null);
      const results = (Array.isArray(res) ? res : (res ? [res] : [])).filter(Boolean);
      await onSave(forcePernoite ? { _isPernoite: true, results } : { _isReserva: true, results });
    } catch (e) {
      onNotify?.(e?.message || tr('Erro ao salvar reserva.'), 'error');
    } finally { setSaving(false); }
  };

  const pagAbertoRef = useRef(false);
  pagAbertoRef.current = !!novoPag;
  const salvarRef = useRef(handleSave);
  salvarRef.current = handleSave;
  useEffect(() => {
    const h = (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !pagAbertoRef.current) { e.preventDefault(); salvarRef.current(); } };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const mudarCheckin = (d) => {
    setCheckin(d);
    if (d && (!checkout || checkout <= d)) setCheckout(new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1));
  };
  const mudarCheckout = (d) => {
    if (forcePernoite) setCheckin(new Date());
    setCheckout(d);
  };
  const mudarNoites = (n) => {
    const base = checkin ?? new Date();
    if (!checkin) setCheckin(base);
    mudarCheckout(new Date(base.getFullYear(), base.getMonth(), base.getDate() + n));
  };
  const soQuartos = (v) => (prev) => Object.fromEntries(v.map((q) => [q, prev[q] || []]));
  const mudarQuartos = (v) => {
    setQuartos(v);
    setQuartoHospedes(soQuartos(v));
    setQuartoHospedesOrc(soQuartos(v));
  };

  const amanha = (d) => new Date(d.getTime() + 86400000);
  const datas = ({ ci, co, onCi, onCo, travaCi = false }) => (
    <>
      <Campo rotulo={tr('Check-in')} obrigatorio>
        <div className={styles.dateCompact}>
          <DatePicker sobrio mode="single" value={ci} readOnly={travaCi} onChange={travaCi ? undefined : onCi} placeholder={tr('Data de check-in')} minDate={new Date()} />
        </div>
      </Campo>
      <Campo rotulo={tr('Check-out')} obrigatorio>
        <div className={styles.dateCompact}>
          <DatePicker sobrio mode="single" value={co} onChange={onCo} placeholder={tr('Data de check-out')} minDate={amanha(ci ?? new Date())} markedDate={ci} />
        </div>
      </Campo>
    </>
  );

  const estadia = (
    <section className={styles.cadCard}>
      <header className={styles.cadCab}>
        <h3><CalendarDays size={16} aria-hidden="true" />{tr('Estadia')}</h3>
        {!forcePernoite && !initialRoom && (
          <button type="button" className={styles.cadLink} onClick={periodoMode === 'unico' ? datasDiferentes : mesmaData}>
            {periodoMode === 'unico' ? tr('Datas diferentes por apartamento') : tr('Usar as mesmas datas')}
          </button>
        )}
      </header>
      {periodoMode === 'unico' ? (
        <>
          <div className={styles.cadDatas}>
            {datas({ ci: checkin, co: checkout, onCi: mudarCheckin, onCo: mudarCheckout, travaCi: forcePernoite })}
            <Campo rotulo={tr('Diárias')} curto>
              <div className={styles.cadPasso}>
                <button type="button" disabled={dias <= 1} onClick={() => mudarNoites(dias - 1)} aria-label={tr('Diminuir')}>−</button>
                <b>{dias || '—'}</b>
                <button type="button" onClick={() => mudarNoites(dias + 1)} aria-label={tr('Aumentar')}>+</button>
              </div>
            </Campo>
            <Campo rotulo={tr('Apartamentos')} obrigatorio>
              <AptosMulti value={quartos} onChange={mudarQuartos} availableRooms={availableRooms} categorias={categorias}
                disabled={!dias || quartoFixo} loading={availLoading} />
            </Campo>
          </div>
          {dias > 0 && <p className={styles.cadNota}>{diariasTxt(dias)} · {diaSemanaLonga(checkinStr)} a {diaSemanaLonga(checkoutStr)}</p>}
        </>
      ) : (
        <>
          {periodos.map((p, i) => (
            <div key={p.id} className={styles.cadPeriodo}>
              <div className={styles.cadDatas}>
                {datas({
                  ci: p.checkin, co: p.checkout,
                  onCi: (d) => mudaPeriodo(i, (o) => ({ ...o, checkin: d, checkout: o.checkout && o.checkout > d ? o.checkout : amanha(d) })),
                  onCo: (d) => mudaPeriodo(i, (o) => ({ ...o, checkout: d })),
                })}
                <Campo rotulo={tr('Apartamentos')} obrigatorio>
                  <AptosMulti value={p.rooms} availableRooms={aptosLivresPeriodo(i)} categorias={categorias}
                    disabled={!periodoValido(p)} loading={mpDisp[chaveDatas(p)] === 'loading'}
                    onChange={(v) => mudaPeriodo(i, (o) => ({ ...o, rooms: v }))} />
                </Campo>
                {periodos.length > 2 && (
                  <button type="button" className={styles.cadIcone} onClick={() => setPeriodos((ps) => ps.filter((_, j) => j !== i))} aria-label={tr('Remover período {{n}}', { n: i + 1 })}><Trash2 size={16} /></button>
                )}
              </div>
              {periodoRepetido(i) >= 0 && <p className={styles.cadErro} role="alert">{tr('Mesmas datas do período {{n}}.', { n: periodoRepetido(i) + 1 })}</p>}
            </div>
          ))}
          <button type="button" className={styles.cadLink} onClick={adicionarPeriodo}><Plus size={14} /> {tr('Adicionar período')}</button>
        </>
      )}
      {!isOrcSemCadastro && (
        <div className={styles.cadGrade}>
          {tipo === 'grupo' && grupoVinculado == null && (
            <Campo rotulo={tr('Nome do grupo')} largo>
              <input value={grupoResponsavel} aria-label={tr('Nome do grupo')} placeholder={nomeGrupo || tr('Usa o nome do primeiro hóspede')}
                onChange={(e) => setGrupoResponsavel(e.target.value.toUpperCase())} />
            </Campo>
          )}
          {gruposExistentes.length > 0 && (
            <Campo rotulo={tr('Grupo existente')} largo>
              <select aria-label={tr('Grupo existente')} value={grupoVinculado ?? ''} disabled={initialGrupo != null}
                onChange={(e) => setGrupoVinculado(e.target.value ? Number(e.target.value) : null)}>
                {initialGrupo == null && <option value="">{tr('Nenhum')}</option>}
                {gruposExistentes.map((g) => (
                  <option key={g.grupo_id} value={g.grupo_id}>#{g.grupo_id} · {g.descricao || (g.titulares || '').split(',')[0].trim() || tr('Sem nome')}</option>
                ))}
              </select>
            </Campo>
          )}
          <label className={styles.cadMarca}>
            <input type="checkbox" checked={hospEmpresa} onChange={(e) => alternarEmpresa(e.target.checked)} />
            <span>{tr('Hospedar como empresa')}</span>
          </label>
          {hospEmpresa && (
            <Campo rotulo={tr('Empresa')} largo>
              {empresaHosp ? (
                <span className={styles.cadChip}>{empresaHosp.nome}
                  <button type="button" onClick={() => setEmpresaHosp(null)} aria-label={tr('Remover empresa')}><X size={14} /></button>
                </span>
              ) : (
                <div className={styles.cadBusca}>
                  <input value={empresaBusca} aria-label={tr('Empresa')} placeholder={tr('Razão social ou CNPJ')} onChange={(e) => setEmpresaBusca(e.target.value)} />
                  {empresaLoad && <Loader2 size={16} className={styles.spin} aria-label={tr('Carregando')} />}
                  {empresaRes.length > 0 && (
                    <ul>{empresaRes.map((e) => <li key={e.id}><button type="button" onClick={() => escolherEmpresa(e)}>{e.nome}</button></li>)}</ul>
                  )}
                </div>
              )}
            </Campo>
          )}
        </div>
      )}
    </section>
  );

  const seletorTipo = (a) => (
    <span className={styles.cadTipoBox}>
      <select className={styles.cadTipo} aria-label={tr('Tipo de hospedagem')} value={a.tipo} onChange={(e) => setTipoApto(a, e.target.value || undefined)}>
        <option value="">{tr('Tipo de hospedagem')}</option>
        {opcoesTipo(tiposDoQuarto(categorias, a.q), a.tipo).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </span>
  );

  const horariosDe = (a) => (
    <div className={styles.cadHoras}>
      <div className={styles.cadHorasLinha}>
        <div className={styles.cadHora}>
          <span>{tr('Chegada')}</span>
          <div className={styles.cadCampo}><TimePicker value={a.chegada} onChange={(v) => mudaHorario(a.rKey, { chegada: v })} min={a.minChegada ?? undefined} /></div>
        </div>
        {a.meia && (
          <div className={styles.cadHora}>
            <span>{tr('Saída')}</span>
            <div className={styles.cadCampo}><TimePicker value={a.saidaMeia} onChange={(v) => mudaHorario(a.rKey, { saida: v })} min={somaMin(roomCatTimes(a.q).checkout, 1)} max={somaMin(roomCatTimes(a.q).checkout, 720)} /></div>
          </div>
        )}
      </div>
      <label className={styles.cadMarca}>
        <input type="checkbox" checked={a.meia} onChange={(e) => mudaHorario(a.rKey, { meia: e.target.checked, saida: '' })} />
        <span title={tr('Meia diária no checkout')}>{tr('Meia diária')}</span>
      </label>
    </div>
  );

  const quarto = (a) => {
    const setTipoQ = (v) => setTipoApto(a, v);
    const simples = tipo !== 'grupo';
    const obsAberta = abertos[a.rKey] || !!obs[a.rKey];
    return (
      <section key={a.rKey} className={[styles.cadCard, a.ocupado ? styles.cadCardErro : ''].join(' ')}>
        <header className={styles.cadCab}>
          <h3>{apt(a)}<small>{a.categoria}{periodoMode !== 'unico' && a.noites ? ` · ${fmtDiaMes(a.checkin)} → ${fmtDiaMes(a.checkout)}` : ''}</small></h3>
        </header>
        {a.ocupado && <p className={styles.cadErro} role="alert"><AlertTriangle size={14} /> {tr('Não está livre neste período.')}</p>}
        {isOrcSemCadastro ? (
          <SemCadastroHospedesPicker tipo={a.tipo} opcoes={tiposDoQuarto(categorias, a.q)} onTipo={setTipoQ}
            value={a.hospedesOrc} onChange={(v) => setHospedes(a, v)} />
        ) : (
          <div className={styles.cadQuarto}>
            <div className={styles.cadEsq}>
              <RoomHospedesPicker lista compacto cabecalho={seletorTipo(a)}
            value={a.hospedes} onChange={(v) => setHospedes(a, v)} empresaMode={false} vinculados={vincEmpresa} />
            </div>
            {horariosDe(a)}
          </div>
        )}
        {simples && !isOrcSemCadastro && (
          <div className={styles.cadGrade}>
            <Campo rotulo={tr('Crianças sem cadastro')}>
              <div className={styles.cadPasso}>
                <button type="button" disabled={!idadesCriancas.length} onClick={() => setIdadesCriancas((l) => l.slice(0, -1))} aria-label={tr('Diminuir')}>−</button>
                <b>{idadesCriancas.length}</b>
                <button type="button" disabled={idadesCriancas.length >= 20} onClick={() => setIdadesCriancas((l) => [...l, 0])} aria-label={tr('Aumentar')}>+</button>
              </div>
            </Campo>
            {idadesCriancas.map((idade, i) => (
              <Campo key={i} rotulo={tr('Idade da criança {{n}}', { n: i + 1 })}>
                <select aria-label={tr('Idade da criança {{n}}', { n: i + 1 })} value={idade}
                  onChange={(e) => setIdadesCriancas((l) => l.map((x, k) => (k === i ? Number(e.target.value) : x)))}>
                  {Array.from({ length: 18 }, (_, n) => <option key={n} value={n}>{n === 0 ? tr('Menos de 1 ano') : `${n} ${n === 1 ? tr('ano') : tr('anos')}`}</option>)}
                </select>
              </Campo>
            ))}
          </div>
        )}
        {a.meia && !a.temMeia && <p className={styles.cadNota}>{tr('Informe uma hora após o checkout da categoria ({{checkoutCatHora}})', { checkoutCatHora: roomCatTimes(a.q).checkout })}</p>}
        {a.minChegada && !isOrcSemCadastro && <p className={styles.cadNota}>{tr('Há uma meia diária encerrando às')} {a.minChegada}.</p>}
        {obsAberta ? (
          <textarea className={styles.cadObs} rows={2} autoFocus={!obs[a.rKey]} aria-label={tr('Observação')} placeholder={tr('Observação (opcional)')}
            value={obs[a.rKey] || ''} onChange={(e) => setObs((p) => ({ ...p, [a.rKey]: e.target.value }))} />
        ) : (
          <button type="button" className={styles.cadLink} onClick={() => setAbertos((p) => ({ ...p, [a.rKey]: true }))}><MessageSquare size={14} /> {tr('Adicionar observação')}</button>
        )}
      </section>
    );
  };

  const ajuste = (a) => {
    const v = ajustes[a.rKey];
    const muda = (campos) => setAjustes((p) => ({ ...p, [a.rKey]: { ...p[a.rKey], ...campos } }));
    if (!v) {
      return (
        <button type="button" className={styles.cadLink} disabled={!precosCalc[a.rKey]} onClick={() => setAjustes((p) => ({ ...p, [a.rKey]: { sign: 'desconto', mode: 'desconto', texto: '' } }))}>
          <Tag size={14} /> {tr('Alterar valor')}
        </button>
      );
    }
    return (
      <div className={styles.cadAjuste}>
        <select aria-label={tr('Tipo')} value={v.sign} disabled={v.mode === 'diaria'} onChange={(e) => muda({ sign: e.target.value })}>
          <option value="desconto">{tr('Desconto (−)')}</option>
          <option value="adicional">{tr('Adicional (+)')}</option>
        </select>
        <select aria-label={tr('Forma')} value={v.mode} onChange={(e) => muda({ mode: e.target.value, texto: '' })}>
          <option value="desconto">{tr('Valor (R$)')}</option>
          <option value="porcentagem">{tr('Porcentagem (%)')}</option>
          <option value="diaria">{tr('Novo valor da diária (R$)')}</option>
        </select>
        <input autoFocus inputMode="numeric" aria-label={tr('Valor')} value={v.texto} placeholder={v.mode === 'porcentagem' ? '%' : tr('R$ 0,00')}
          onChange={(e) => muda({ texto: v.mode === 'porcentagem' ? e.target.value.replace(/[^\d.]/g, '') : maskBRL(e.target.value) })} />
        <button type="button" className={styles.cadIcone} aria-label={tr('Remover ajuste')} onClick={() => setAjustes((p) => { const n = { ...p }; delete n[a.rKey]; return n; })}><X size={16} /></button>
      </div>
    );
  };

  const valores = (
    <section className={styles.cadCard}>
      <header className={styles.cadCab}>
        <h3>{tr('Valores')}</h3>
        {calculando && aptos.length > 0 && <small><Loader2 size={13} className={styles.spin} /> {tr('Calculando…')}</small>}
      </header>
      {!aptos.length && <p className={styles.cadNota}>{tr('Escolha as datas e o apartamento para ver o preço.')}</p>}
      {aptos.map((a) => {
        const calc = precosCalc[a.rKey];
        const aj = ajusteDe(a.rKey);
        return (
          <div key={a.rKey} className={[styles.cadPreco, calculando ? styles.cadVelho : ''].join(' ')}>
            <div className={styles.cadLinha}><span>{apt(a)}</span><b>{calc ? fmtBRL(totalDe(a.rKey)) : '—'}</b></div>
            {calc && groupDiarias(calc.detalhes).map((g) => (
              <div key={g.key} className={styles.cadSub}>
                <span>{g.meia ? tr('Meia diária') : `${g.qtd} × ${fmtBRL(g.valor)}`}{g.saz ? ` · ${g.saz}` : ''}</span>
              </div>
            ))}
            {aj && <div className={styles.cadSub}><span>{describeAdjustment(aj.raw)}</span><s>{fmtBRL(baseDe(a.rKey).baseTotal)}</s></div>}
            {ajuste(a)}
          </div>
        );
      })}
      {erroCalculo && <button type="button" className={styles.cadLink} onClick={recalcular}>{tr('Tentar calcular novamente')}</button>}
      {aptos.length > 0 && (
        <dl className={styles.cadSaldos} aria-live="polite">
          <div className={styles.cadTotal}><dt>{tr('Total')}</dt><dd>{precosProntos ? fmtBRL(total) : '—'}</dd></div>
          {comPagamento && <>
            <div><dt>{tr('Pago')}</dt><dd>{fmtBRL(pago)}</dd></div>
            <div><dt>{tr('Pendente')}</dt><dd className={precosProntos && pendente < 0.005 ? styles.cadOk : styles.cadPend}>{precosProntos ? fmtBRL(pendente) : '—'}</dd></div>
          </>}
        </dl>
      )}
    </section>
  );

  const remPag = (pg) => {
    const fora = (l) => l.filter((x) => x._localId !== pg._localId);
    setPagUnico(fora);
    setQuartosPag((p) => Object.fromEntries(Object.entries(p).map(([k, l]) => [k, fora(l)])));
  };
  const alvos = porQuarto
    ? aptos.map((a) => ({ alvo: a.rKey, rotulo: apt(a), total: totalDe(a.rKey), pago: somaPaga(pagsDe(a.rKey)), nome: a.hospedes[0]?.nome || titular }))
    : [{ alvo: 'geral', rotulo: null, total, pago, nome: titular }];
  const alvoPag = alvos.find((x) => x.alvo === novoPag);
  const fecharPag = () => setNovoPag(null);
  const confirmarPag = (p) => {
    const entrada = { ...p, _localId: Date.now() };
    if (novoPag === 'geral') setPagUnico((l) => [...l, entrada]);
    else setQuartosPag((l) => ({ ...l, [novoPag]: [...(l[novoPag] || []), entrada] }));
    fecharPag();
  };

  const pagamento = comPagamento && (
    <section className={styles.cadCard}>
      <header className={styles.cadCab}><h3>{tr('Pagamentos')}</h3></header>
      {tipo === 'grupo' && (
        <div className={styles.cadSeg} role="group" aria-label={tr('Como o grupo vai pagar?')}>
          {[['unico', tr('Único para o grupo')], ['por_quarto', tr('Por apartamento')]].map(([v, l]) => (
            <button key={v} type="button" aria-pressed={pagModo === v} disabled={temPagamentos && pagModo !== v}
              title={temPagamentos && pagModo !== v ? tr('Remova os pagamentos para mudar') : undefined}
              onClick={() => setPagModo(v)}>{l}</button>
          ))}
        </div>
      )}
      {precosProntos && (
        <div className={styles.cadSit} data-sit={pagoAMais ? 'erro' : pendente < 0.005 ? 'quitado' : 'pendente'} role="status">
          <b>{pagoAMais ? tr('Valor pago maior que o total') : pendente < 0.005 ? tr('Reserva quitada') : pago > 0 ? tr('Pagamento parcial') : tr('Nada recebido ainda')}</b>
          <div className={styles.cadBarra} aria-hidden="true"><span style={{ width: `${total > 0 ? Math.min(100, (pago / total) * 100) : 0}%` }} /></div>
          <p>
            {pendente < 0.005
              ? tr('{{v}} serão registrados como pagos.', { v: fmtBRL(pago) })
              : pago > 0
                ? tr('Recebendo {{p}} agora. Ficam {{f}} pendentes.', { p: fmtBRL(pago), f: fmtBRL(pendente) })
                : tr('A reserva será criada com {{f}} pendentes.', { f: fmtBRL(pendente) })}
          </p>
        </div>
      )}
      {pagamentos.length > 0 && (
        <ul className={styles.cadPags}>
          {pagamentos.map((pg) => {
            const aguarda = isPagamentoPendente(formaDe(pg));
            return (
              <li key={pg._localId} data-aguarda={aguarda ? '' : undefined}>
                <div>
                  <b>{formaDe(pg) || '—'}</b>
                  <strong>{fmtBRL(pg.valor)}</strong>
                </div>
                <small>{pg._apto ? `${tr('Apt.')} ${fmtRoom(parseInt(pg._apto))} · ` : ''}{tr('Pago por')} {pg.nome_pagador}</small>
                <div>
                  <span>
                    {aguarda && <em data-aguarda="">{tr('Não abate o saldo')}</em>}
                    {String(pg.descricao || '').split(' · ').filter(Boolean).map((t) => <em key={t}>{t}</em>)}
                  </span>
                  <button type="button" className={styles.cadIcone} onClick={() => remPag(pg)} aria-label={tr('Remover pagamento')}><Trash2 size={15} /></button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {alvos.map((x) => x.total - x.pago > 0.005 && (
        <button key={x.alvo} type="button" className={styles.cadAdd} disabled={!precosProntos} onClick={() => setNovoPag(x.alvo)}>
          <Plus size={15} /> {x.rotulo ? `${tr('Pagamento')} · ${x.rotulo}` : tr('Adicionar pagamento')}{precosProntos ? ` · ${tr('falta')} ${fmtBRL(x.total - x.pago)}` : ''}
        </button>
      ))}
    </section>
  );

  const janelaPagamento = alvoPag && (
    <div className={styles.cadPagHost}>
      <div className={styles.qPagFundo} onKeyDown={(e) => { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); e.stopPropagation(); fecharPag(); } }}>
        <div className={styles.qPagModal} role="dialog" aria-modal="true" aria-label={tr('Novo pagamento')} tabIndex={-1}
          ref={(el) => { if (el && !el.contains(document.activeElement)) el.focus(); }}>
          <header>
            <h3>{tr('Novo pagamento')}{alvoPag.rotulo ? ` · ${alvoPag.rotulo}` : ''}</h3>
            <CalendarButton variant="ghost" type="button" onClick={fecharPag} aria-label={tr('Fechar')}><X size={16} /></CalendarButton>
          </header>
          <div className={styles.qPagCorpo}>
            <dl className={styles.qSaldos}>
              <div><dt>{tr('Total')}</dt><dd>{fmtBRL(alvoPag.total)}</dd></div>
              <div><dt>{tr('Pago')}</dt><dd>{fmtBRL(alvoPag.pago)}</dd></div>
              <div data-situacao="pendente"><dt>{tr('Pendente')}</dt><dd>{fmtBRL(Math.max(0, alvoPag.total - alvoPag.pago))}</dd></div>
            </dl>
            <PagamentoGl onClose={fecharPag} onConfirm={confirmarPag} tiposPagamento={tiposPagamento} titularNome={alvoPag.nome}
              lastPayerName={pagamentos.at(-1)?.nome_pagador ?? null} valorTotal={alvoPag.total} valorPago={alvoPag.pago} />
          </div>
        </div>
      </div>
    </div>
  );

  const titulo = conf ? tr('Aprovar solicitação') : forcePernoite ? tr('Novo pernoite') : isSolicitacao ? tr('Nova solicitação') : forceOrcamento ? tr('Novo orçamento') : tr('Nova reserva');
  const acao = forcePernoite ? tr('Criar pernoite') : isSolicitacao ? tr('Criar solicitação') : forceOrcamento ? tr('Gerar orçamento') : tr('Criar reserva');

  return (
    <JanelaGaveta open onClose={onClose} size="lg" criando={saving}
      criandoTxt={forceOrcamento ? tr('Criando orçamento…') : isSolicitacao ? tr('Criando solicitação…') : tr('Criando reserva…')}
      bodyStyle={{ padding: 0 }}
      title={<span className={styles.nrTitulo}><b>{titulo}</b>
        <small>{totalAptos > 1 ? tr('Grupo · {{n}} apartamentos', { n: totalAptos }) : tr('Reserva simples')}</small>
      </span>}
      footer={
        <div className={styles.cadRodape}>
          <p className={styles.cadFaltam} role="status">
            {faltam[0] ? <>{faltam[0]}{faltam.length > 1 && <small> {tr('+{{n}} pendências', { n: faltam.length - 1 })}</small>}</> : null}
          </p>
          <CalendarButton variant="primary" type="button" className={styles.cadSalvar} disabled={!pode} onClick={handleSave}
            title="Ctrl + Enter" data-faltam={faltam.length ? faltam.map((x) => `• ${x}`).join('\n') : undefined}>
            {(saving || (calculando && aptos.length > 0)) && <Loader2 size={15} className={styles.spin} />}{acao}
          </CalendarButton>
        </div>
      }
    >
      <div className={styles.cad} inert={alvoPag ? '' : undefined}>
        <div className={styles.cadColunas}>
          <div className={styles.cadColuna}>
            {isOrcamento && (
              <section className={styles.cadCard}>
                <Campo rotulo={totalAptos > 1 ? tr('Nome do grupo') : tr('Nome do solicitante')} obrigatorio largo>
                  <input autoFocus aria-label={tr('Nome do solicitante')} value={nomeSolicitante} onChange={(e) => setNomeSolicitante(e.target.value.toUpperCase())} />
                </Campo>
              </section>
            )}
            {estadia}
            {emManutencao.length > 0 && (
              <div className={styles.qAvisoManut} role="alert">
                <b>{tr('Em manutenção neste período')}</b>
                {emManutencao.map((x) => <span key={x.id}>{tr('Apartamento')} {fmtRoom(x.quarto.id)}: {periodoTexto(x)}</span>)}
              </div>
            )}
            {aptos.map(quarto)}
          </div>
          <div className={[styles.cadColuna, styles.cadLado].join(' ')}>
            {valores}
            {pagamento}
          </div>
        </div>
      </div>
      {janelaPagamento}
    </JanelaGaveta>
  );
}
