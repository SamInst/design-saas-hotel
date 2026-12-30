import { ChevronLeft, ChevronRight, Plus, Pencil, Trash2, ChevronDown, Loader2, X, Check, DollarSign, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { FormField, Input } from '../../../../components/ui/Input';
import { DatePicker } from '../../../../components/ui/DatePicker';
import { TimePicker } from '../../../../components/ui/TimePicker';
import { PaymentModal } from '../../../../components/ui/PaymentModal';
import { maskBRL, parseBRL } from '../../../recepcao/shared/helpers';
import { computeAdjustedTotal, describeAdjustment } from '../../../../components/ui/PriceAdjustmentModal';
import { gerarVoucherReserva, ADJ_OBS_PREFIX } from '../gerarVoucherReserva';
import { reservaApi, userStorage, orcamentoApi, hospedagemApi } from '../../../../services/api';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { toBrDate, diaSemana, diaSemanaLonga, formatDate, diffDays, fmtDateBR, calcAge, fmtDiaMes } from '../../utils/dateUtils';
import { fmtBRL, fmtRoom, fmtCpf, diariasTxt, rotuloTipo } from '../../utils/formatters';
import { isPagamentoPendente, criancasSemCadastro, meiaPorUltimo, groupDiarias, sazTexto, diariaSubs, adicionalMenor, somaAdicional, temMenor, somaMin, caretNoFim, tiposDoQuarto, sugerirTipo, opcoesTipo } from '../../utils/reservaUtils';
import { useCreateModal } from './useCreateModal';
import { cruzaEstadia, periodoTexto } from '../../utils/manutencao';
import { TabelaPagamentosCriar, HospedesResumo, SazAntes, linhasMenores, LinhasDiariasGl, TipoHospedagemSelect, Dica } from '../comum';
import { GavetaLado, JanelaGaveta } from '../janelas/janelas';
import { AptosMulti, SemCadastroHospedesPicker, RoomHospedesPicker } from '../pickers/pickers';
import { CalendarButton } from '../../../../components/ui/CalendarButton';

// ─── Create Reservation Modal ─────────────────────────────────────────────────
export function CreateModal({ manutencoes = [], initialRoom, initialStart, initialEnd, initialAvailable, reservas, onClose, onSave, onNotify, categorias, tiposPagamento, roomDescMap = {}, forceOrcamento = false, forceSolicitacao = false, forcePernoite = false, initialGrupo = null, confirmar = null, initialSelecoes = null, onKind = null }) {
  const {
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
  } = useCreateModal({ initialRoom, initialStart, initialEnd, initialAvailable, reservas, categorias, forceOrcamento, forceSolicitacao, forcePernoite, initialGrupo, confirmar, initialSelecoes });

  // Base original (sem ajuste) de uma hospedagem a partir dos detalhes calculados.
  const aplicarAjuste = (key, result, raw) => {
    const { baseTotal } = baseForKey(key);
    setPriceAdj((prev) => ({ ...prev, [key]: raw }));
    setPrecosCalc((prev) => (prev[key]
      ? { ...prev, [key]: { ...prev[key], valor_total: result.valorTotal } }
      : prev));
    setQuartosObs((prev) => {
      const atual = prev[key] || '';
      const semNota = atual
        .split('\n')
        .filter((l) => !l.trim().startsWith(ADJ_OBS_PREFIX))
        .join('\n')
        .trim();
      const mudou = Math.abs(result.valorTotal - baseTotal) >= 0.005;
      if (!mudou) return { ...prev, [key]: semNota };
      const nota = `${ADJ_OBS_PREFIX} ${describeAdjustment(raw)} (novo total ${fmtBRL(result.valorTotal)})`;
      return { ...prev, [key]: semNota ? `${semNota}\n${nota}` : nota };
    });
  };

  const quartoLinhas = ({ q, pi, rKey, hospQ, detalhado = true }) => {
    const calc = precosCalc[rKey];
    const tipoQ = tipoDe(q, pi);
    const vals = (calc?.detalhes || []).map((d) => d.valor_final ?? 0);
    const adj = priceAdj[rKey];
    const isDiariaAdj = adj?.mode === 'diaria';
    const novoValor = isDiariaAdj ? Math.max(0, Math.round((Number(adj.value) || 0) * 100) / 100) : null;
    const diff = (calc?.valor_total ?? 0) - vals.reduce((s2, v) => s2 + v, 0);
    const temAdj = !!(calc && adj && !isDiariaAdj && Math.abs(diff) >= 0.005);
    const sk = (w, h = 14) => <span className={styles.sk} style={{ width: w, height: h, display: 'inline-block' }} />;
    return (
      <>
        <div className={styles.nrRotulo}>
          <span>{tr('Quarto')} {fmtRoom(parseInt(q))}</span>
          <b>{tipoQ ? rotuloTipo(tipoQ).toUpperCase() : '—'}</b>
        </div>
        {hospQ.map((h) => (
          <div key={h.id} className={styles.nrRotulo}>
            <span>{h.nome}</span>
            <small>{h.cpf ? fmtCpf(h.cpf) : '—'}</small>
          </div>
        ))}
        {detalhado && calc && groupDiarias(calc.detalhes, isDiariaAdj ? () => novoValor : null).map((g) => (
          <div key={g.key} className={styles.nrRotulo}>
            <span>{[g.meia ? tr('Meia diária') : null, `${g.qtd}x ${g.qtd > 1 ? tr('Diárias') : tr('Diária')}`].filter(Boolean).join(' · ')}</span>
            <b style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: g.saz ? '#b45309' : undefined }}>
              {g.acr != null && <s style={{ color: 'var(--soft)', fontWeight: 400 }}>{fmtBRL(g.valorOriginal - g.acr)}</s>}
              {g.saz && <Dica aviso destaque={g.saz} texto={tr('Sazonalidade é um acréscimo ou desconto automático na diária em datas especiais, como feriados, fins de semana e alta temporada. Ela é configurada nos preços de cada categoria.')} />}
              {fmtBRL(g.valor)}
            </b>
          </div>
        ))}
        {detalhado && temAdj && (
          <div className={styles.nrRotulo}>
            <span>{describeAdjustment(adj)}</span>
            <b>{diff < 0 ? '− ' : '+ '}{fmtBRL(Math.abs(diff))}</b>
          </div>
        )}
        {(!detalhado || (calcLoading && !calc) || (calc && (vals.length > 1 || temAdj))) ? (
          <div className={styles.nrRotulo}>
            <span>{tr('Total')}</span>
            <b>{calc ? fmtBRL(calc.valor_total ?? 0) : sk(80)}</b>
          </div>
        ) : null}
      </>
    );
  };

  const linhaEmpresa = () => (
    <label className={styles.nrRotulo}>
      <span>{tr('Hospedar como empresa')}<Dica texto={tr('Escolha a empresa e, na etapa de hóspedes, a busca mostrará apenas as pessoas vinculadas a ela.')} /></span>
      <input type="checkbox" checked={hospEmpresa} onChange={(e) => alternarEmpresa(e.target.checked)} />
    </label>
  );

  const nomeGrupoLinha = () => (tipo !== 'grupo' || isOrcamento || isSolicitacao || isOrcSemCadastro || (grupoVinculado != null && !hospEmpresa)) ? null : (
    <>
      <div className={[styles.nrRotulo, styles.glEmpresaLinha].join(' ')}>
        {hospEmpresa && !empresaHosp ? (
          <input className={[styles.glCampo, styles.glCampoCheio].join(' ')} aria-label={tr('Empresa')} placeholder={tr('Buscar empresa pela razão social ou CNPJ')} value={empresaSel ? empresaSel.nome : empresaBusca} disabled={!!empresaSel} onChange={(e) => setEmpresaBusca(e.target.value)} />
        ) : grupoVinculado != null ? (
          <b>{empresaHosp?.nome}</b>
        ) : (
          <span className={styles.glCampoReq}>
            <input className={[styles.glCampo, styles.glCampoCheio].join(' ')} aria-label={tr('Nome do grupo')}
              value={grupoResponsavel} onChange={(e) => setGrupoResponsavel(e.target.value.toUpperCase())} />
            {!grupoResponsavel && <span className={styles.glCampoReqPh} aria-hidden="true">{tr('Nome do grupo')}<i className={styles.glReq}> *</i></span>}
          </span>
        )}
        {hospEmpresa && empresaHosp && (
          <CalendarButton variant="ghost" type="button" className={styles.rcCloseBtn} aria-label={tr('Remover empresa')} onClick={() => setEmpresaHosp(null)}><X size={16} /></CalendarButton>
        )}
        {hospEmpresa && (empresaLoad || empresaSel) && <Loader2 size={16} className={styles.spin} aria-label={tr('Carregando')} />}
      </div>
      {hospEmpresa && !empresaHosp && empresaRes.map((e) => (
        <button key={e.id} type="button" className={styles.glOpcaoEmp} onClick={() => escolherEmpresa(e)}>{e.nome}</button>
      ))}
    </>
  );

  const formaDoPagCm = (p) => p.formaPagamento ?? p.tipo_pagamento?.descricao
    ?? tiposPagamento.find((t) => t.id === p.tipo_pagamento?.id)?.descricao;

  const ajusteLinhas = (rKey, rotulo = null, novoTotalAbaixo = true) => {
    const rCalc = precosCalc[rKey];
    const aplicaVivo = (sinal, modo, texto) => {
      const { baseTotal, baseDiarias } = baseForKey(rKey);
      const num = modo === 'porcentagem' ? (Number(texto) || 0) : parseBRL(texto);
      if (texto === '' || !(num > 0) || (modo === 'diaria' && baseDiarias.length === 0)) {
        aplicarAjuste(rKey, { valorTotal: baseTotal }, null);
        return;
      }
      const res = computeAdjustedTotal({ baseTotal, baseDiarias, mode: modo, sign: sinal, value: num, selecionadas: null });
      aplicarAjuste(rKey, res, { mode: modo, sign: sinal, value: num, selecionadas: null });
    };
    return (
      <>
        <label className={styles.nrRotulo}>
          <span>{rotulo ? `${tr('Alterar valor')} · ${rotulo}` : tr('Alterar valor')}</span>
          <input type="checkbox" checked={pagAba === `d:${rKey}`} disabled={!rCalc}
            onChange={(ev) => {
              setPagAba(ev.target.checked ? `d:${rKey}` : null);
              const ap = priceAdj[rKey];
              if (ev.target.checked && ap) {
                setAdSinal(ap.sign ?? 'desconto'); setAdModo(ap.mode ?? 'desconto');
                setAdValor(ap.mode === 'porcentagem' ? String(ap.value ?? '') : maskBRL(String(Math.round((ap.value ?? 0) * 100))));
              } else {
                setAdSinal('desconto'); setAdModo('desconto'); setAdValor('');
                if (!ev.target.checked && ap) aplicaVivo('desconto', 'desconto', '');
              }
            }} />
        </label>
        {pagAba === `d:${rKey}` && (() => {
          const { baseTotal, baseDiarias } = baseForKey(rKey);
          const num = adModo === 'porcentagem' ? (Number(adValor) || 0) : parseBRL(adValor);
          const res = computeAdjustedTotal({ baseTotal, baseDiarias, mode: adModo, sign: adSinal, value: num, selecionadas: null });
          return (
            <>
              <div className={styles.nrRotulo} data-motivo={adModo === 'diaria' ? tr('No modo por diária não há desconto ou adicional.') : undefined}><span>{tr('Tipo')}</span>
                <select aria-label={tr('Tipo')} value={adSinal} disabled={adModo === 'diaria'} onChange={(e) => { setAdSinal(e.target.value); aplicaVivo(e.target.value, adModo, adValor); }}>
                  <option value="desconto">{tr('Desconto (−)')}</option>
                  <option value="adicional">{tr('Adicional (+)')}</option>
                </select>
              </div>
              <div className={styles.nrRotulo}><span>{tr('Forma')}</span>
                <select aria-label={tr('Forma')} value={adModo} onChange={(e) => { setAdModo(e.target.value); setAdValor(''); aplicaVivo(adSinal, e.target.value, ''); }}>
                  <option value="desconto">{tr('Valor (R$)')}</option>
                  <option value="porcentagem">{tr('Porcentagem (%)')}</option>
                  <option value="diaria">{tr('Novo valor da diária (R$)')}</option>
                </select>
              </div>
              <div className={styles.nrRotulo}><span>{adModo === 'porcentagem' ? tr('Porcentagem (%)') : tr('Valor')}<i className={styles.glReq} aria-hidden="true"> *</i></span>
                {adModo === 'porcentagem'
                  ? <input className={styles.glCampo} type="number" min="0" step="1" placeholder={tr('Ex.: 10')} value={adValor} aria-label={tr('Valor')} onChange={(e) => { setAdValor(e.target.value); aplicaVivo(adSinal, adModo, e.target.value); }} />
                  : <input className={styles.glCampo} inputMode="numeric" placeholder={tr('R$ 0,00')} value={adValor} aria-label={tr('Valor')} onFocus={caretNoFim} onClick={caretNoFim} onChange={(e) => { const v = maskBRL(e.target.value); setAdValor(v); aplicaVivo(adSinal, adModo, v); }} />}
              </div>
              {novoTotalAbaixo && <div className={styles.nrRotulo}><span>{tr('Novo total')}</span><b>{fmtBRL(res.valorTotal)}</b></div>}
            </>
          );
        })()}
      </>
    );
  };

  const ajusteBloco = (rKey, rotulo = null) => <div className={styles.glDatas}>{ajusteLinhas(rKey, rotulo)}</div>;

  const pagamentosBloco = ({ chave, pags, adicionar, remover, total, pend, pronto, nomePadrao }) => {
    const formaDoPag = formaDoPagCm;
    const editarPag = (pg) => {
      remover(pg);
      const d = pg._desc || '';
      setPgTipo(String(pg.tipo_pagamento?.id ?? ''));
      setPgNome(pg.nome_pagador || '');
      setPgDescSel(d === tr('Sinal de 50%') ? '50' : d === tr('Pagamento integral') ? 'int' : d ? 'outro' : '');
      setPgDesc(d === tr('Sinal de 50%') || d === tr('Pagamento integral') ? '' : d);
      const l = pg._local || '';
      setPgLocalSel(l === tr('Pagamento presencial') ? 'pres' : l === tr('Pagamento on-line') ? 'on' : l ? 'outro' : '');
      setPgLocal(l === tr('Pagamento presencial') || l === tr('Pagamento on-line') ? '' : l);
      setPgValor(maskBRL(String(Math.round((pg.valor ?? 0) * 100))));
      setNovoPag(chave);
    };
    return (
      <>
        {pags.length > 0 && (
          <div className={styles.glBloco}>
            <h3 className={styles.glCab}>{tr('Pagamentos')}</h3>
            {pags.map((pg) => (
              <div key={pg._localId} className={styles.glDatas}>
                <div className={styles.nrRotulo}>
                  <span>{tr('Valor')}</span>
                  <b>{fmtBRL(pg.valor ?? 0)}</b>
                </div>
                <div className={styles.nrRotulo}><span>{tr('Tipo de pagamento')}</span><b>{formaDoPag(pg) || '—'}</b></div>
                <div className={styles.nrRotulo}><span>{tr('Nome do pagador')}</span><b>{pg.nome_pagador || '—'}</b></div>
                <div className={styles.nrRotulo}><span>{tr('Descrição')}</span><b>{pg._desc || '—'}</b></div>
                <div className={styles.nrRotulo}><span>{tr('Local')}</span><b>{pg._local || '—'}</b></div>
                <div className={styles.nrRotulo}>
                  <span>{tr('Ações')}</span>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <CalendarButton variant="ghost" type="button" className={styles.nrLixo} style={{ color: 'inherit' }} aria-label={tr('Editar pagamento')} title={tr('Editar pagamento')}
                      onClick={() => editarPag(pg)}>
                      <Pencil size={16} />
                    </CalendarButton>
                    <CalendarButton variant="ghost" type="button" className={styles.nrLixo} aria-label={tr('Remover pagamento')} title={tr('Remover pagamento')}
                      onClick={() => remover(pg)}>
                      <Trash2 size={16} />
                    </CalendarButton>
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
        {(novoPag === chave || pags.length === 0) ? (() => {
          const v = parseBRL(pgValor);
          const ok = !!pgTipo && !!pgNome.trim() && v > 0 && v <= pend + 0.005;
          const descTxt = pgDescSel === '50' ? tr('Sinal de 50%') : pgDescSel === 'int' ? tr('Pagamento integral') : pgDescSel === 'outro' ? pgDesc.trim() : '';
          const localTxt = pgLocalSel === 'pres' ? tr('Pagamento presencial') : pgLocalSel === 'on' ? tr('Pagamento on-line') : pgLocalSel === 'outro' ? pgLocal.trim() : '';
          return (
            <div className={styles.glBloco}>
              <h3 className={styles.glCab}>{tr('Adicionar pagamento')}</h3>
              <div className={styles.glDatas}>
                <div className={styles.nrRotulo}><span>{tr('Tipo de pagamento')}<i className={styles.glReq} aria-hidden="true"> *</i></span>
                  <select aria-label={tr('Tipo de pagamento')} value={pgTipo} onChange={(e) => setPgTipo(e.target.value)}>
                    <option value="">{tr('Selecionar')}</option>
                    {tiposPagamento.map((tp) => <option key={tp.id} value={tp.id}>{tp.descricao}</option>)}
                  </select>
                </div>
                <div className={styles.nrRotulo}><span>{tr('Descrição')}</span>
                  <select aria-label={tr('Descrição')} value={pgDescSel} onChange={(e) => { const k = e.target.value; setPgDescSel(k); const alvo = k === '50' ? total * 0.5 : k === 'int' ? total : 0; setPgValor(maskBRL(String(Math.round(Math.min(alvo, pend) * 100)))  || maskBRL('0')); }}>
                    <option value="">{tr('Selecionar')}</option>
                    <option value="50">{tr('Sinal de 50%')}</option>
                    <option value="int">{tr('Pagamento integral')}</option>
                    <option value="outro">{tr('Outro')}</option>
                  </select>
                </div>
                {pgDescSel === 'outro' && (
                  <div className={styles.nrRotulo}><span>{tr('Outra descrição')}</span>
                    <input className={styles.glCampo} placeholder={tr('Digite a descrição')} aria-label={tr('Descrição')} value={pgDesc} onChange={(e) => setPgDesc(e.target.value.toUpperCase())} />
                  </div>
                )}
                <div className={styles.nrRotulo}><span>{tr('Nome do pagador')}<i className={styles.glReq} aria-hidden="true"> *</i></span>
                  <input className={styles.glCampo} placeholder={tr('Nome completo')} value={pgNome} aria-label={tr('Pagador')} onChange={(e) => setPgNome(e.target.value.toUpperCase())} />
                </div>
                <div className={styles.nrRotulo}><span>{tr('Local')}</span>
                  <select aria-label={tr('Local')} value={pgLocalSel} onChange={(e) => setPgLocalSel(e.target.value)}>
                    <option value="">{tr('Selecionar')}</option>
                    <option value="pres">{tr('Pagamento presencial')}</option>
                    <option value="on">{tr('Pagamento on-line')}</option>
                    <option value="outro">{tr('Outro')}</option>
                  </select>
                </div>
                {pgLocalSel === 'outro' && (
                  <div className={styles.nrRotulo}><span>{tr('Outro local')}</span>
                    <input className={styles.glCampo} placeholder={tr('Digite o local')} value={pgLocal} aria-label={tr('Local')} onChange={(e) => setPgLocal(e.target.value)} />
                  </div>
                )}
                <div className={styles.nrRotulo}><span>{tr('Valor')}<i className={styles.glReq} aria-hidden="true"> *</i></span>
                  <input className={styles.glCampo} inputMode="numeric" placeholder={tr('R$ 0,00')} value={pgValor} aria-label={tr('Valor')} onFocus={caretNoFim} onClick={caretNoFim} onChange={(e) => setPgValor(maskBRL(e.target.value) || maskBRL('0'))} />
                </div>
                <div className={styles.glAcaoLinha}>
                  <CalendarButton variant="primary" type="button" className={styles.glAplicar} disabled={!ok}
                    data-faltam={ok ? undefined : [!pgTipo && tr('Escolha o tipo de pagamento'), !pgNome.trim() && tr('Informe o nome do pagador'), v <= 0 && tr('Informe um valor maior que zero'), v > pend + 0.005 && tr('O valor não pode passar do pendente')].filter(Boolean).map((x) => `• ${x}`).join('\n')}
                    onClick={() => {
                      const entry = {
                        _localId: Date.now(), _criadoEm: new Date().toLocaleString('pt-BR'),
                        tipo_pagamento: { id: Number(pgTipo) }, nome_pagador: pgNome.trim(),
                        descricao: [descTxt, localTxt].filter(Boolean).join(' · ') || undefined,
                        _desc: descTxt, _local: localTxt, valor: v,
                      };
                      adicionar(entry);
                      setNovoPag(null);
                      setPgValor(maskBRL('0')); setPgTipo(''); setPgDescSel(''); setPgDesc(''); setPgLocalSel(''); setPgLocal('');
                    }}>
                    {tr('Confirmar')}
                  </CalendarButton>
                </div>
              </div>
            </div>
          );
        })() : (
          <CalendarButton variant="secondary" type="button" className={styles.glAdd} disabled={!pronto || pend < 0.005}
            data-faltam={!pronto ? tr('Aguarde o cálculo dos valores') : pend < 0.005 ? tr('Não há valor pendente') : undefined}
            onClick={() => { setNovoPag(chave); setPgNome(nomePadrao); }}>
            <Plus size={16} strokeWidth={2.5} /> {tr('Adicionar pagamento')}
          </CalendarButton>
        )}

      </>
    );
  };

  const baseForKey = (rKey) => {
    const calc = precosCalc[rKey];
    const baseDiarias = (calc?.detalhes || []).map((d) => ({ valor: d.valor_final ?? 0 }));
    const baseTotal = baseDiarias.length
      ? baseDiarias.reduce((s, d) => s + d.valor, 0)
      : (calc?.valor_total ?? 0);
    return { baseTotal, baseDiarias };
  };

  // Monta o snapshot novo_preco para o corpo de criação (apenas se houver ajuste).
  const buildNovoPreco = (rKey) => {
    const adj = priceAdj[rKey];
    if (!adj) return null;
    const { baseTotal, baseDiarias } = baseForKey(rKey);
    const { valorTotal, requestFields } = computeAdjustedTotal({ baseTotal, baseDiarias, ...adj });
    return { ...requestFields, valor_total: valorTotal };
  };

  // Diárias com o mesmo valor viram uma linha só: "Diárias · 2 adultos ··· 3x R$ 120,00".
  // No modo "Por diária" o valor ajustado substitui o original (que fica riscado);
  // nos demais modos o ajuste vira uma linha única no fim. O total fica no box "Total".
  const renderRoomDiarias = (calc, adjKey, guestLabel, pagoIntegral = false) => {
    const adj = priceAdj[adjKey];
    const isDiariaAdj = adj?.mode === 'diaria';
    const novoValor = isDiariaAdj ? Math.max(0, Math.round((Number(adj.value) || 0) * 100) / 100) : null;
    const base = (calc.detalhes || []).reduce((s, d) => s + (d.valor_final ?? 0), 0);
    const diff = (calc.valor_total ?? 0) - base;
    const grupos = groupDiarias(calc.detalhes, isDiariaAdj ? () => novoValor : null);
    return (
      <>
        {grupos.map((g, gi) => (
          <div key={g.key} className={[styles.rcDiariaRow, pagoIntegral ? styles.rcDiariaPago : ''].join(' ')}>
            <span>
              {g.meia ? tr('Meia diária') : g.qtd > 1 ? tr('Diárias') : tr('Diária')}
              {diariaSubs(g, guestLabel) && (
                <span className={styles.rcDiariaSub}> · {diariaSubs(g, guestLabel)}</span>
              )}
            </span>
            <span className={styles.rcDiariaVal}>
              {/* Selo uma vez só, na última diária, para não repetir em cada linha. */}
              {pagoIntegral && gi === grupos.length - 1 && (
                <span className={styles.rcDiariaTag}>{tr('(Pago 100%)')}</span>
              )}
              {isDiariaAdj && <span className={styles.rcDiariaOld}>{fmtBRL(g.valorOriginal)}</span>}
              {g.qtd > 1 && <span className={styles.rcDiariaMult}>{g.qtd}{tr('x')} </span>}
              {fmtBRL(g.valor)}
            </span>
          </div>
        ))}
        {adj && !isDiariaAdj && Math.abs(diff) >= 0.005 && (
          <div className={styles.rcDiariaRow}>
            <span className={styles.rcDiariaSub}>{describeAdjustment(adj)}</span>
            <span className={styles.rcDiariaVal} style={{ color: diff < 0 ? 'var(--emerald)' : '#f97316' }}>
              {diff > 0 ? '+' : ''}{fmtBRL(diff)}
            </span>
          </div>
        )}
      </>
    );
  };

  // Pagamento por apartamento: resumo financeiro do quarto no desenho da view da reserva.
  const renderRoomResumo = (calc, adjKey, guestLabel, pago, onPagar) => {
    const adj = priceAdj[adjKey];
    const isDiariaAdj = adj?.mode === 'diaria';
    const novoValor = isDiariaAdj ? Math.max(0, Math.round((Number(adj.value) || 0) * 100) / 100) : null;
    const base   = (calc.detalhes || []).reduce((acc, d) => acc + (d.valor_final ?? 0), 0);
    const total  = calc.valor_total ?? 0;
    const diff   = total - base;
    const grupos = groupDiarias(calc.detalhes, isDiariaAdj ? () => novoValor : null);
    const pend   = Math.max(0, total - pago);
    const pct    = total > 0 ? Math.min(100, Math.round((pago / total) * 100)) : 0;
    const quitado = total > 0 && pago >= total - 0.005;
    return (
      <aside className={[styles.finResumo, styles.finResumoView, styles.finResumoQuarto].join(' ')}>
        <div className={[styles.finCab, styles.finCabAcao].join(' ')}>
          <h4 className={styles.finTit}>{tr('Resumo financeiro')}</h4>
        </div>
        {grupos.map((g) => {
          const subs = diariaSubs({ ...g, saz: null }, guestLabel);
          return (
            <div key={g.key} className={styles.finLinha}>
              <span className={styles.finLinhaTxt}>
                {g.qtd > 1
                  ? tr('{{qtd}} diárias × {{valor}}', { qtd: g.qtd, valor: fmtBRL(g.valor) })
                  : g.meia ? tr('Meia diária') : grupos.length > 1 ? tr('{{n}}ª Diária', { n: g.numeros[0] }) : tr('Diária')}
                {subs && <small className={styles.finSub}>{subs}</small>}
                {g.saz && <small className={styles.finSub}>{sazTexto(g.saz, g.valorOriginal, g.acr, g.qtd)}</small>}
              </span>
              <b>{g.saz && <SazAntes valor={g.valorOriginal} acr={g.acr} qtd={g.qtd} />}{fmtBRL(g.valor * g.qtd)}</b>
            </div>
          );
        })}
        {adj && !isDiariaAdj && Math.abs(diff) >= 0.005 && (
          <div className={styles.finLinha}><span>{describeAdjustment(adj)}</span><b>{diff > 0 ? '+' : ''}{fmtBRL(diff)}</b></div>
        )}
        <hr className={styles.finSep} />
        <div className={[styles.finLinha, styles.finTotal].join(' ')}><span>{tr('Total')}</span><b>{fmtBRL(total)}</b></div>
        {pago > 0.005 && (
          <div className={[styles.finLinha, styles.finPago].join(' ')}><span>{tr('Pago')}</span><b>{fmtBRL(pago)}</b></div>
        )}
        {total > 0 && (
          <div className={styles.finProg}>
            <div className={styles.finProgBarra}><span style={{ width: `${pct}%` }} /></div>
            <div className={styles.finProgLeg}><span>{pct}%</span><span>{tr('Total de {{total}}', { total: fmtBRL(total) })}</span></div>
          </div>
        )}
        {quitado ? (
          <p className={styles.finQuitado}><Check size={15} /> {tr('Pago integralmente')}</p>
        ) : pend > 0.005 && (
          <div className={styles.finPendGrande}><span>{tr('Pendente')}</span><b>{fmtBRL(pend)}</b></div>
        )}
        <div className={styles.finAcaoRodape}>
          <CalendarButton variant="secondary" type="button" className={styles.rvSecBtn} disabled={calcLoading} onClick={onPagar}>
            {tr('+ Adicionar pagamento')}
          </CalendarButton>
        </div>
      </aside>
    );
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const cleanPags = (pags) => pags.map(({ _localId, _criadoEm, ...pg }) => pg);

      if (isSolicitacao) {
        // ── POST /reserva/solicitar — sem PDF ─────────────────────────────────
        const isoToBrLocal = (s) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s.split('-').reverse().join('/') : s);

        const buildSolBody = (quartoId, ci, co, hospedesOrc, obs, periodoIdx) => {
          const valorTotal = precosCalc[`${quartoId}_${periodoIdx}`]?.valor_total;
          const ct = roomCatTimes(quartoId);
          return {
            quarto_id:          parseInt(quartoId),
            status:             'RESERVA_SOLICITADA',
            data_hora_checkin:  `${toBrDate(ci)} ${ct.checkin}`,
            data_hora_checkout: `${toBrDate(co)} ${ct.checkout}`,
            pessoas_orcamento:  hospedesOrc.map((h) => ({
              nome: h.nome,
              ...(h.dataNascimento ? { data_nascimento: isoToBrLocal(h.dataNascimento) } : {}),
            })),
            ...(obs?.trim() ? { observacao: obs.trim() } : {}),
            ...(valorTotal !== undefined ? { valor_total: valorTotal } : {}),
            tipo_hospedagem:    tipoDe(quartoId, periodoIdx),
          };
        };

        const bodies = [];
        if (periodoMode === 'multiplos') {
          for (const [pi, p] of periodos.entries()) {
            const ci = formatDate(p.checkin);
            const co = formatDate(p.checkout);
            for (const q of p.rooms) bodies.push(buildSolBody(q, ci, co, p.roomHospedesOrc?.[q] || [], quartosObs[`${q}_${pi}`], pi));
          }
        } else {
          for (const q of quartos) bodies.push(buildSolBody(q, checkinStr, checkoutStr, quartoHospedesOrc[q] || [], quartosObs[`${q}_0`], 0));
        }
        // Responsável do grupo: o primeiro hóspede informado.
        const responsavel = bodies.flatMap((b) => b.pessoas_orcamento).find((p) => p.nome?.trim())?.nome?.trim();
        if (bodies.length > 1 && responsavel) bodies[0].grupo_descricao = responsavel;
        await reservaApi.solicitarLote(bodies);
        await onSave?.({ _isSolicitacao: true });
        return;
      }

      if (isOrcamento) {
        // ── Novo endpoint POST /orcamento ─────────────────────────────────────
        const isoToBrLocal = (s) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s.split('-').reverse().join('/') : s);

        const buildHospedagem = (quartoId, dataEntrada, dataSaida, periodoIdx, registeredGuests = [], orcGuests = []) => {
          const valorTotal = precosCalc[`${quartoId}_${periodoIdx}`]?.valor_total ?? undefined;
          const obs = quartosObs[`${quartoId}_${periodoIdx}`]?.trim();
          // Pessoas para orçamento: sem cadastro usa orcGuests, com cadastro usa nomes dos hospedes registrados
          const pessoasOrc = isOrcSemCadastro
            ? orcGuests.map((h) => ({
                nome: h.nome,
                ...(h.dataNascimento ? { data_nascimento: isoToBrLocal(h.dataNascimento) } : {}),
              }))
            : registeredGuests.map((h) => ({
                nome: h.nome,
                ...(h.dataNascimento ? { data_nascimento: isoToBrLocal(h.dataNascimento) } : {}),
              }));
          const ct = roomCatTimes(quartoId);
          return {
            quarto_id:         parseInt(quartoId),
            status:            'ORCAMENTO',
            data_hora_checkin:  `${toBrDate(dataEntrada)} ${ct.checkin}`,
            data_hora_checkout: `${toBrDate(dataSaida)} ${ct.checkout}`,
            pessoas_orcamento:  pessoasOrc,
            tipo_hospedagem:    tipoDe(quartoId, periodoIdx),
            ...(valorTotal !== undefined ? { valor_total: valorTotal } : {}),
            ...(obs ? { observacao: obs } : {}),
          };
        };

        const displayPeriodos = periodoMode === 'unico'
          ? [{ rooms: quartos, checkin: checkinStr, checkout: checkoutStr, roomHospedes: quartoHospedes, roomHospedesOrc: quartoHospedesOrc }]
          : periodos.map((p) => ({ ...p, checkin: formatDate(p.checkin), checkout: formatDate(p.checkout) }));

        let hospedagensBody;
        if (periodoMode === 'multiplos') {
          hospedagensBody = periodos.flatMap((p, pi) =>
            p.rooms.map((q) => buildHospedagem(q, formatDate(p.checkin), formatDate(p.checkout), pi, p.roomHospedes?.[q] || [], p.roomHospedesOrc?.[q] || []))
          );
        } else {
          hospedagensBody = quartos.map((q) => buildHospedagem(q, checkinStr, checkoutStr, 0, quartoHospedes[q] || [], quartoHospedesOrc[q] || []));
        }

        // Chama orcamentoApi.criar diretamente
        const result = await orcamentoApi.criar({
          nome_solicitante: nomeSolicitante.trim(),
          hospedagens:      hospedagensBody,
        });

        // Gera PDF do orçamento
        const _user = userStorage.get();
        const _userName = _user?.pessoa?.nome ?? _user?.nome ?? '';
        gerarVoucherReserva({
          tipo, periodoMode, displayPeriodos, precosCalc, quartosObs, roomDescMap,
          userName: _userName,
          solicitante: { nome: nomeSolicitante.trim() },
          isOrcamento: true,
        });

        // Notifica o componente pai para atualizar o estado com o resultado
        await onSave({ _isOrcamento: true, orcamento: result });
        return;
      }

      // ── PUT /reserva/ativar — nova reserva ativa ─────────────────────────────
      // includePagamentos=false when pagModo==='unico' and this is not the first body;
      // the backend links the first body's payment to all others via pagamentoUnico.
      const buildReservaBody = (quartoId, dataEntrada, dataSaida, hospedes, periodoIdx, includePagamentos = true) => {
        const rKey = `${quartoId}_${periodoIdx}`;
        const roomPags = includePagamentos
          ? (pagModo === 'unico' ? cleanPags(pagUnico) : cleanPags(quartosPag[rKey] || []))
          : [];
        const valorTotal = precosCalc[rKey]?.valor_total ?? undefined;
        const pessoasIds = (hospedes || [])
          .filter((h) => h.id && !String(h.id).startsWith('tmp-'))
          .map((h) => parseInt(h.id));
        const novoPreco = buildNovoPreco(rKey);
        const empresaId = (hospedes || []).find((h) => h._empresa?.id)?._empresa.id ?? null;
        const ct = roomCatTimes(quartoId);
        // Quando há meia diária encerrando no dia do check-in, usa a hora definida pelo funcionário.
        const ciHora = (periodoMode === 'unico' && checkinHour && (halfDailyMinCheckin || checkinHour !== checkinCatHora)) ? checkinHour : ct.checkin;
        // Meia diária: vai só a hora de saída. O checkout da hospedagem segue com a hora da
        // categoria — é o back-end que monta a diária extra e reajusta o período depois.
        const horaMeia = (periodoMode === 'unico' && meiaDiaria && horaSaidaMeia > ct.checkout)
          ? horaSaidaMeia
          : null;
        const hospedagemId = hospedagemIdDe(quartoId);
        return {
          ...(hospedagemId ? { hospedagem_id: hospedagemId } : {}),
          quarto_id:          parseInt(quartoId),
          status:             forcePernoite ? 'PERNOITE_ATIVO' : 'RESERVA_ATIVA',
          data_hora_checkin:  `${toBrDate(dataEntrada)} ${ciHora}`,
          data_hora_checkout: `${toBrDate(dataSaida)} ${ct.checkout}`,
          tipo_hospedagem:    tipoDe(quartoId, periodoIdx),
          ...(horaMeia ? { hora_saida_meia_diaria: horaMeia } : {}),
          ...(valorTotal !== undefined ? { valor_total: valorTotal } : {}),
          ...(pessoasIds.length ? { pessoas: pessoasIds } : {}),
          ...(roomPags.length   ? { pagamentos: roomPags } : {}),
          ...(quartosObs[rKey]?.trim() ? { observacao: quartosObs[rKey].trim() } : {}),
          ...(novoPreco ? { novo_preco: novoPreco } : {}),
          ...(grupoVinculado != null ? { grupo_id: grupoVinculado } : {}),
          ...(grupoResponsavel.trim() ? { grupo_descricao: grupoResponsavel.trim() } : {}),
          ...(empresaId ? { empresa_id: empresaId } : {}),
          ...(tipo !== 'grupo' && !isOrcamento && idadesCriancas.length ? { idades_criancas: criancasSemCadastro(idadesCriancas, hospedes, toBrDate(dataEntrada).split('/').reverse().join('-')) } : {}),
        };
      };

      // Meia diária no dia do check-in: exige hora de entrada e não pode ser antes do término dela.
      if (halfDailyMinCheckin && (!checkinHour || checkinHour < halfDailyMinCheckin)) {
        onNotify?.(tr('A hora de check-in deve ser após o término da meia diária ({{halfDailyMinCheckin}}).', { halfDailyMinCheckin }), 'error');
        setSaving(false);
        return;
      }

      const allBodies = [];
      if (periodoMode === 'multiplos') {
        for (const [pi, p] of periodos.entries()) {
          const ci = formatDate(p.checkin);
          const co = formatDate(p.checkout);
          for (const q of p.rooms) {
            // pagamentoUnico: only the very first body globally carries pagamentos
            allBodies.push(buildReservaBody(q, ci, co, p.roomHospedes?.[q] || [], pi, pagModo !== 'unico' || allBodies.length === 0));
          }
        }
      } else {
        for (const [qi, q] of quartos.entries()) {
          allBodies.push(buildReservaBody(q, checkinStr, checkoutStr, quartoHospedes[q] || [], 0, pagModo !== 'unico' || qi === 0));
        }
      }
      const res = forcePernoite
        ? await hospedagemApi.criarPernoite(allBodies, pagModo === 'unico' ? true : null)
        : await reservaApi.criarAtiva(allBodies, pagModo === 'unico' ? true : null);
      const allResults = Array.isArray(res) ? res : (res ? [res] : []);
      await onSave(forcePernoite ? { _isPernoite: true, results: allResults.filter(Boolean) } : { _isReserva: true, results: allResults.filter(Boolean) });
    } catch (e) {
      onNotify?.(e?.message || tr('Erro ao salvar reserva.'), 'error');
    } finally { setSaving(false); }
  };

  const resumoSimples = tipo === 'simples' && periodoMode === 'unico' && !isSolicitacao && !isOrcamento && quartos.length === 1;
  const resumoGrupo = tipo === 'grupo' && !isSolicitacao && !isOrcamento;
  const qtdPessoasQuarto = (q) => (quartoHospedes[q]?.length || 0) + (quartoHospedesOrc[q]?.length || 0);
  const aptosFaltando = quartos.filter((q) => !qtdPessoasQuarto(q) || !quartosTipo[q]).length;
  const periodosEscolhidos = [[checkinStr, checkoutStr], ...periodos.map((p) => (p.checkin && p.checkout ? [formatDate(p.checkin), formatDate(p.checkout)] : []))].filter(([a, b]) => a && b);
  const emManutencao = manutencoes.filter((x) => x.bloqueia !== false && periodosEscolhidos.some(([a, b]) => cruzaEstadia(x, a, b)));
  const quartoFixoOcupado = quartoFixo && !!(checkinStr && checkoutStr) && !availLoading && !availableRooms.some((r) => String(r) === String(initialRoom));
  const podeAvancar = curId === 'tipo' ? tipo != null && !(forceOrcamento && !isSolicitacao && !nomeSolicitante.trim())
    : curId === 'periodo' ? !!(checkinStr && checkoutStr && dias > 0) && quartos.length > 0 && !quartoFixoOcupado && (tipo === 'grupo' || quartos.every((q) => quartosTipo[q])) && (tipo !== 'grupo' || isOrcamento || isSolicitacao || grupoVinculado != null || !!grupoResponsavel.trim())
    : curId === 'mpPeriodos' ? periodos.length > 0 && periodos.every((p, i) => periodoValido(p) && periodoRepetido(i) < 0) && (isOrcSemCadastro || grupoVinculado != null || !!grupoResponsavel.trim())
    : curId === 'mpAptos' ? periodos.every((p) => p.rooms.length > 0) && mpPares.length >= 2
    : curId === 'hospedes' || curId === 'dados' || curId === 'mpHospedes' ? canNext2
    : true;
  const faltam = (podeAvancar ? [] : curId === 'tipo' ? [
    tipo == null && tr('Escolha o tipo de reserva'),
    forceOrcamento && !isSolicitacao && !nomeSolicitante.trim() && (tipo === 'grupo' ? tr('Informe o nome do grupo') : tr('Informe o nome do solicitante')),
  ] : curId === 'periodo' ? [
    !(tipo !== 'grupo' || isOrcamento || isSolicitacao || grupoVinculado != null || !!grupoResponsavel.trim()) && tr('Informe o nome do grupo'),
    !checkinStr && tr('Defina o check-in'),
    !checkoutStr && tr('Defina o check-out'),
    checkinStr && checkoutStr && quartos.length === 0 && tr('Escolha o apartamento'),
    quartoFixoOcupado && (emManutencao.some((x) => String(x.quarto.id) === String(initialRoom)) ? tr('Apartamento em manutenção neste período') : tr('Apartamento ocupado neste período')),
    tipo !== 'grupo' && quartos.length > 0 && !quartos.every((q) => quartosTipo[q]) && tr('Escolha o tipo de hospedagem'),
  ] : curId === 'mpPeriodos' ? [
    !isOrcSemCadastro && grupoVinculado == null && !grupoResponsavel.trim() && tr('Informe o nome do grupo'),
    !(periodos.length > 0 && periodos.every((p, i) => periodoValido(p) && periodoRepetido(i) < 0)) && tr('Preencha todos os períodos, sem datas repetidas'),
  ] : curId === 'mpAptos' ? [
    !periodos.every((p) => p.rooms.length > 0) && tr('Escolha apartamentos em todos os períodos'),
    mpPares.length < 2 && tr('Um grupo precisa de 2 ou mais apartamentos'),
  ] : [
    !hasGuestsForAllRooms && tr('Adicione ao menos um hóspede em cada apartamento'),
    !hasTipoForAllRooms && tr('Escolha o tipo de hospedagem de cada apartamento'),
    semCadastroDraft && tr('Conclua o cadastro do hóspede em andamento'),
    periodoMode !== 'unico' && mpFormDirty && tr('Confirme as alterações do período'),
  ]).filter(Boolean);
  const faltamFinal = [
    faltaResponsavel && tr('Informe o responsável pelo grupo'),
    !canNext2 && tr('Complete os dados dos hóspedes'),
  ].filter(Boolean);
  const subtitulo = tipo == null ? tr('Escolha o tipo para começar')
    : [
        forcePernoite ? (tipo === 'grupo' ? tr('Pernoite em grupo') : tr('Pernoite simples')) : tipo === 'grupo' ? tr('Reserva em grupo') : tr('Reserva simples'),
        tipo === 'grupo' && periodoMode === 'multiplos' ? (periodos.length > 1 ? tr('{{n}} períodos', { n: periodos.length }) : tr('períodos diferentes')) : null,
        step > stepNo('periodo') && stepNo('periodo') && quartos.length ? (quartos.length === 1 ? `${tr('Apt.')} ${fmtRoom(parseInt(quartos[0]))}` : tr('{{n}} apartamentos', { n: quartos.length })) : null,
        step > stepNo('periodo') && stepNo('periodo') && checkinStr && checkoutStr ? `${fmtDiaMes(checkinStr)} → ${fmtDiaMes(checkoutStr)}` : null,
      ].filter(Boolean).join(' · ');
  const tituloGaveta = conf ? tr('Aprovar solicitação') : forcePernoite ? tr('Novo pernoite') : isSolicitacao ? tr('Nova solicitação') : forceOrcamento ? tr('Novo orçamento') : tr('Nova reserva');

  return (
    <JanelaGaveta open onClose={onClose} size="lg" criando={saving}
      criandoTxt={forceOrcamento ? tr('Criando orçamento…') : isSolicitacao ? tr('Criando solicitação…') : tr('Criando reserva…')}
      bodyStyle={{ padding: '16px 22px' }}
      title={<span className={styles.nrTitulo}><b>{tituloGaveta}</b>
        <small>{tipo == null ? tr('Escolha o tipo para começar') : forcePernoite ? (tipo === 'grupo' ? tr('Pernoite em grupo') : tr('Pernoite simples')) : tipo === 'grupo' ? tr('Reserva em grupo') : tr('Reserva simples')}</small>
      </span>}
      footer={
        <div className={styles.nrRodape}>
          {step > (quartoFixo ? 2 : 1) && <CalendarButton variant="outline" type="button" className={styles.nrVoltar} onClick={() => { setStep((s) => s - 1); if (step === (PAGS_STEP || PAG_STEP || SUMMARY_STEP)) { setPrecosCalc({}); setObsOpen({}); setPriceAdj({}); setAdjModalKey(null); } }}>{tr('Voltar')}</CalendarButton>}
          {curId === 'hospedes' && tipo === 'grupo' && aptosFaltando > 0 && (
            <span className={styles.nrFaltam}>{aptosFaltando === 1 ? tr('Falta 1 apartamento') : tr('Faltam {{n}} apartamentos', { n: aptosFaltando })}</span>
          )}
          {curId === 'mpHospedes' && mpAptosFaltando > 0 && (
            <span className={styles.nrFaltam}>{mpAptosFaltando === 1 ? tr('Falta 1 apartamento') : tr('Faltam {{n}} apartamentos', { n: mpAptosFaltando })}</span>
          )}
          {step < STEPS.length ? (
            <CalendarButton variant="primary" type="button" className={styles.nrContinuar} disabled={!podeAvancar} data-faltam={faltam.length ? faltam.map((x) => `• ${x}`).join('\n') : undefined}
              onClick={step === (PAGS_STEP || PAG_STEP || SUMMARY_STEP) - 1 ? handleGoToResumo : () => setStep((s) => s + 1)}>
              {tr('Continuar')}
            </CalendarButton>
          ) : (
            <CalendarButton variant="primary" type="button" className={styles.nrContinuar} disabled={saving || calcLoading || !canNext2 || faltaResponsavel} data-faltam={faltamFinal.length ? faltamFinal.map((x) => `• ${x}`).join('\n') : undefined}
              title={faltaResponsavel ? tr('Informe o responsável pelo grupo') : undefined} onClick={handleSave}>
              {saving && <Loader2 size={13} className={styles.spin} />}
              {forcePernoite ? tr('Criar pernoite') : isSolicitacao ? tr('Criar solicitação') : forceOrcamento ? tr('Gerar orçamento') : tr('Criar reserva')}
            </CalendarButton>
          )}
        </div>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
      <div className={styles.nrEtapas}>
        <div className={styles.nrLinha} role="progressbar" aria-valuemin={1} aria-valuemax={STEPS.length} aria-valuenow={step} aria-label={tr('Etapa {{a}} de {{b}}', { a: step, b: STEPS.length })}>
          <i style={{ width: `${(step / STEPS.length) * 100}%` }} />
        </div>
        <div className={styles.nrEtapaTxt}>
          <b>{STEPS[step - 1]}</b>
          <span>{tr('Etapa {{a}} de {{b}}', { a: step, b: STEPS.length })}</span>
        </div>
      </div>
      {emManutencao.length > 0 && (
        <div className={styles.qAvisoManut} role="alert">
          <b>{tr('Em manutenção neste período')}</b>
          {emManutencao.map((x) => <span key={x.id}>{tr('Apartamento')} {fmtRoom(x.quarto.id)}: {periodoTexto(x)}</span>)}
        </div>
      )}

      {/* ── Step content (scrollable) ── */}
      <div className={styles.nrCorpo}>

      {step === SUMMARY_STEP && !resumoSimples && !resumoGrupo && !isOrcSemCadastro && (
        <>
          <h2 className={styles.nrSecTit}>{tr('Reserva')}</h2>
          <div className={styles.nrKv}>
            <div><span>{tr('Tipo')}</span><b>{tipo === 'grupo' ? tr('Reserva em grupo') : tr('Reserva simples')}{isSolicitacao ? tr(' · Solicitação') : isOrcamento ? tr(' · Orçamento') : ''}</b></div>
            {tipo === 'grupo' && <div><span>{tr('Datas')}</span><b>{periodoMode === 'unico' ? tr('Período único') : tr('Períodos diferentes')}</b></div>}
            {hasPagStep && <div><span>{tr('Pagamento')}</span><b>{pagModo === 'unico' ? tr('Único para o grupo') : tr('Individual por quarto')}</b></div>}
          </div>
        </>
      )}

      {/* ── Etapa 1: tipo (e, no grupo, como são as datas) ── */}
      {curId === 'tipo' && (
        <div className={styles.nrPasso}>
          <div className={styles.nrTiles}>
          {(forcePernoite ? [
            { v: 'simples', titulo: tr('Pernoite simples'), desc: tr('Um apartamento, entrando hoje, com uma ou várias pessoas.') },
            { v: 'grupo',   titulo: tr('Pernoite em grupo'), desc: tr('Dois ou mais apartamentos entrando hoje, com a mesma saída.') },
          ] : [
            { v: 'simples', titulo: tr('Reserva simples'), desc: tr('Um apartamento, um período, com uma ou várias pessoas.') },
            { v: 'grupo',   titulo: tr('Reserva em grupo'), desc: tr('Dois ou mais apartamentos, com período único ou períodos diferentes.') },
          ]).map((o) => (
            <button key={o.v} type="button" aria-pressed={tipo === o.v}
              className={[styles.nrOpcao, tipo === o.v ? styles.nrOpcaoOn : ''].join(' ')}
              onClick={() => { setTipo(o.v); if (o.v !== 'grupo') { setPeriodoMode('unico'); setPagModo('por_quarto'); } if (o.v === 'grupo') setPagModo('unico'); if (o.v !== 'grupo' && !isSolicitacao) setQuartos((q) => q.slice(0, 1)); }}>
              <span className={styles.nrOpcaoTxt}><b>{o.titulo}</b><small>{o.desc}</small></span>
            </button>
          ))}
          </div>
          {tipo == null && <span className={styles.nrDica}>{tr('A escolha é obrigatória e define as próximas etapas.')}</span>}
          {tipo === 'grupo' && hasPeriodoStep && (
            <>
              <h2 className={[styles.nrSecTit, styles.nrSecTitEspaco].join(' ')}>{tr('Como são as datas do grupo?')}</h2>
              <div className={styles.nrTiles} role="radiogroup" aria-label={tr('Como são as datas do grupo?')}>
                {[
                  { v: 'unico',     titulo: tr('Período único'),       desc: tr('Todos os apartamentos entram e saem nas mesmas datas.') },
                  { v: 'multiplos', titulo: tr('Períodos diferentes'), desc: tr('Cada período tem suas datas e seus apartamentos.') },
                ].map((o) => (
                  <button key={o.v} type="button" role="radio" aria-checked={periodoMode === o.v} aria-pressed={periodoMode === o.v}
                    className={[styles.nrOpcao, periodoMode === o.v ? styles.nrOpcaoOn : ''].join(' ')}
                    onClick={() => setPeriodoMode(o.v)}>
                    <span className={styles.nrOpcaoTxt}><b>{o.titulo}</b><small>{o.desc}</small></span>
                  </button>
                ))}
              </div>
            </>
          )}
          {forceOrcamento && (
            <FormField label={tipo === 'grupo' ? tr('Nome do Grupo') : tr('Nome do Solicitante')}>
              <input
                aria-label={tr('Buscar hóspede...')}
                className={styles.formInput}
                type="text"
                placeholder={tipo === 'grupo' ? tr('Ex: FAMÍLIA SILVA') : tr('Ex: JOÃO SILVA')}
                value={nomeSolicitante}
                onChange={(e) => setNomeSolicitante(e.target.value.toUpperCase())}
                style={{ textTransform: 'uppercase' }}
                autoFocus
              />
            </FormField>
          )}
        </div>
      )}

      {/* ── Período & Hóspedes (solicitação) ─────────────────────────────── */}
      {['dados', 'periodo', 'apto', 'hospedes', 'mpPeriodos', 'mpAptos', 'mpHospedes'].includes(curId) && (
        <div className={styles.nrPasso}>
          {/* Vincular esta(s) reserva(s) a um grupo já existente (opcional).
              Aberto pelo painel de grupos, o grupo já vem definido e não muda. */}
          {(curId === 'periodo' || curId === 'dados' || curId === 'mpPeriodos') && !(periodoMode === 'unico' && curId === 'periodo') && !isOrcSemCadastro && gruposExistentes.length > 0 && (
            <>
              <div className={styles.glDatas}>
                <div className={styles.nrRotulo} style={{ anchorName: '--grupoLinha' }} data-motivo={initialGrupo != null ? tr('Reserva iniciada pelo painel do grupo.') : undefined}>
                  <span>{tr('Grupo')}<Dica texto={tr('Vincula esta reserva a um grupo já existente, para que fiquem juntas e com pagamento em conjunto.')} /></span>
                  <select className={styles.glSelLargo} aria-label={tr('Grupo da reserva')}
                    value={grupoVinculado ?? ''}
                    disabled={initialGrupo != null}
                    onChange={(e) => setGrupoVinculado(e.target.value ? Number(e.target.value) : null)}>
                    {initialGrupo == null && <option value="">{tipo === 'grupo' ? tr('Não vincular a um grupo') : tr('Não pertence a um grupo')}</option>}
                    {gruposExistentes.map((g) => (
                      <option key={g.grupo_id} value={g.grupo_id}>
                        #{g.grupo_id} · {g.descricao || (g.titulares || '').split(',')[0].trim() || tr('Sem nome')} ({g.count} {tr('apto')}{g.count !== 1 ? 's' : ''})
                      </option>
                    ))}
                  </select>
                </div>
                {curId === 'mpPeriodos' && <>{linhaEmpresa()}{nomeGrupoLinha()}</>}
              </div>
            </>
          )}

          {periodoMode === 'unico' && curId === 'periodo' && (
            <>
              <div className={styles.glQuatro}>
              <div className={styles.glDatas}>
                {/* Pernoite: check-in travado em hoje (só leitura). */}
                <div className={styles.nrRotulo}>
                  <span>{tr('Check-in')}<i className={styles.glReq} aria-hidden="true"> *</i></span>
                  <div className={styles.dateCompact}>
                    <DatePicker sobrio mode="single" value={checkin}
                      readOnly={forcePernoite}
                      onChange={forcePernoite ? undefined : (d) => {
                        setCheckin(d);
                        setQuartos([]); setQuartoHospedes({}); setQuartoHospedesOrc({});
                        // check-out anterior/igual ao novo check-in deixa de ser válido
                        if (checkout && d && checkout <= d) setCheckout(null);
                      }}
                      placeholder={tr('Data de check-in')} minDate={new Date()} />
                  </div>
                </div>
                <div className={styles.nrRotulo} data-motivo={!checkin ? tr('Defina o check-in primeiro.') : undefined}>
                  <span>{tr('Check-out')}<i className={styles.glReq} aria-hidden="true"> *</i></span>
                  <div className={styles.dateCompact}>
                    <DatePicker sobrio mode="single" value={checkout}
                      onChange={(d) => {
                        if (forcePernoite) setCheckin(new Date());
                        setCheckout(d);
                        if (!quartoFixo) { setQuartos([]); setQuartoHospedes({}); setQuartoHospedesOrc({}); }
                        setMeiaDiaria(false); setHoraSaidaMeia('');
                      }}
                      placeholder={checkin ? tr('Data de check-out') : tr('Defina o check-in primeiro')}
                      disabled={!checkin}
                      minDate={checkin ? new Date(checkin.getTime() + 86400000) : new Date(Date.now() + 86400000)}
                      markedDate={checkin} />
                  </div>
                </div>
                {checkinStr && checkoutStr && dias > 0 && (
                  <div className={styles.glDica}>{diariasTxt(dias)} · {diaSemanaLonga(checkinStr)} a {diaSemanaLonga(checkoutStr)}</div>
                )}
              </div>
              <div className={styles.glDatas}>
                <div className={styles.nrRotulo} data-motivo={tipo !== 'grupo' && (!checkinStr || !checkoutStr) ? tr('Defina o check-in e o check-out primeiro.') : undefined}>
                  <span>{tr('Apartamento')}<i className={styles.glReq} aria-hidden="true"> *</i></span>
                  {tipo === 'grupo' ? (
                    <AptosMulti value={quartos}
                      onChange={(v) => { setQuartos(v); setQuartoHospedes((prev) => { const n = {}; v.forEach((q) => { n[q] = prev[q] || []; }); return n; }); }}
                      availableRooms={availableRooms} categorias={categorias}
                      disabled={!checkinStr || !checkoutStr || quartoFixo} loading={availLoading} />
                  ) : (
                    <select aria-label={tr('Apartamento')} value={quartos[0] ?? ''}
                      disabled={!checkinStr || !checkoutStr || quartoFixo || availLoading}
                      onChange={(e) => { const v = e.target.value ? [e.target.value] : []; setQuartos(v); setQuartoHospedes((prev) => { const n = {}; v.forEach((q) => { n[q] = prev[q] || []; }); return n; }); }}>
                      <option value="">{checkinStr && checkoutStr ? tr('Escolher') : '—'}</option>
                      {categorias.map((c) => {
                        return c.quartos.length > 0 && (
                          <optgroup key={c.id} label={c.nome}>
                            {c.quartos.map((q) => {
                              const livre = availableRooms.includes(q) || String(q) === String(quartos[0]);
                              return <option key={q} value={String(q)} disabled={!livre}>{fmtRoom(q)} · {livre ? tr('Livre') : tr('Ocupado')}</option>;
                            })}
                          </optgroup>
                        );
                      })}
                    </select>
                  )}
                </div>
                {tipo !== 'grupo' && (
                  <div className={styles.nrRotulo} data-motivo={quartos[0] == null ? tr('Escolha o apartamento primeiro.') : undefined}>
                    <span>{tr('Tipo')}<i className={styles.glReq} aria-hidden="true"> *</i><Dica texto={tr('O tipo de hospedagem vale só para os adultos. Os menores de idade são calculados à parte, no campo Menores de idade.')} /></span>
                    <select aria-label={tr('Tipo de hospedagem')} value={quartos[0] != null ? (quartosTipo[quartos[0]] ?? '') : ''} disabled={quartos[0] == null}
                      onChange={(e) => { const v = e.target.value || undefined; const q = quartos[0]; setQuartosTipo((prev) => ({ ...prev, [q]: v })); setTipoManual((prev) => ({ ...prev, [q]: !!v })); }}>
                      <option value="">{tr('Selecionar')}</option>
                      {quartos[0] != null && opcoesTipo(tiposDoQuarto(categorias, quartos[0]), quartosTipo[quartos[0]]).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                    </select>
                  </div>
                )}
                {tipo !== 'grupo' && !isOrcSemCadastro && (
                  <>
                  <div className={styles.nrRotulo}>
                    <span>{tr('Menores de idade')}<Dica texto={tr('Calculados à parte do tipo de hospedagem, pelas regras de criança da categoria do quarto. Informe a idade de cada um.')} /></span>
                    <div className={styles.glStep}>
                      <CalendarButton variant="ghost" type="button" disabled={idadesCriancas.length === 0} onClick={() => setIdadesCriancas((l) => l.slice(0, -1))} aria-label={tr('Diminuir')}>−</CalendarButton>
                      <b>{idadesCriancas.length}</b>
                      <CalendarButton variant="ghost" type="button" disabled={idadesCriancas.length >= 20} onClick={() => setIdadesCriancas((l) => [...l, 0])} aria-label={tr('Aumentar')}>+</CalendarButton>
                    </div>
                  </div>
                  {idadesCriancas.map((idade, i) => (
                    <div key={i} className={styles.nrRotulo}>
                      <span>{tr('Idade da criança {{n}}', { n: i + 1 })}</span>
                      <select aria-label={tr('Idade da criança {{n}}', { n: i + 1 })} value={idade}
                        onChange={(e) => setIdadesCriancas((l) => l.map((x, k) => (k === i ? Number(e.target.value) : x)))}>
                        {Array.from({ length: 18 }, (_, a) => (
                          <option key={a} value={a}>{a === 0 ? tr('Menos de 1 ano') : `${a} ${a === 1 ? tr('ano') : tr('anos')}`}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                  </>
                )}
                {tipo !== 'grupo' && !isOrcSemCadastro && (
                  <div className={styles.nrRotulo} data-motivo={quartos[0] == null || !quartosTipo[quartos[0]] ? tr('Escolha o apartamento e o tipo de hospedagem primeiro.') : undefined}>
                    <span>{tr('Horário previsto de chegada')}<Dica texto={tr('Hora em que o hóspede deve chegar. Já vem preenchida com o horário padrão de check-in da categoria do quarto.')} /></span>
                    <div className={styles.glHora}>
                      <TimePicker value={checkinHour} onChange={setCheckinHour} disabled={quartos[0] == null || !quartosTipo[quartos[0]]} />
                    </div>
                  </div>
                )}
                {!isOrcSemCadastro && gruposExistentes.length > 0 && (
                  <div className={styles.nrRotulo} style={{ anchorName: '--grupoLinha' }} data-motivo={initialGrupo != null ? tr('Reserva iniciada pelo painel do grupo.') : undefined}>
                    <span>{tr('Grupo')}<Dica texto={tr('Vincula esta reserva a um grupo já existente, para que fiquem juntas e com pagamento em conjunto.')} /></span>
                    <select className={styles.glSelLargo} aria-label={tr('Grupo da reserva')} value={grupoVinculado ?? ''}
                      disabled={initialGrupo != null}
                      title={initialGrupo != null ? tr('Reserva iniciada pelo painel do grupo') : undefined}
                      onChange={(e) => setGrupoVinculado(e.target.value ? Number(e.target.value) : null)}>
                      {initialGrupo == null && <option value="">{tipo === 'grupo' ? tr('Não vincular a um grupo') : tr('Nenhum')}</option>}
                      {gruposExistentes.map((g) => (
                        <option key={g.grupo_id} value={g.grupo_id}>
                          #{g.grupo_id} · {g.descricao || (g.titulares || '').split(',')[0].trim() || tr('Sem nome')}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {tipo === 'grupo' && !isOrcSemCadastro && gruposExistentes.length > 0 && checkinStr && checkoutStr && dias > 0 && linhaEmpresa()}
                {!isOrcSemCadastro && gruposExistentes.length > 0 && nomeGrupoLinha()}
              </div>
              </div>
              {tipo !== 'grupo' && !isOrcSemCadastro && quartos[0] != null && (
                <div className={styles.glDatas}>
                  <div className={[styles.nrRotulo, styles.glEmpresaLinha].join(' ')}>
                    <textarea className={styles.glObs} rows={1} aria-label={tr('Observação')}
                      placeholder={tr('Observação (opcional)')}
                      ref={(el) => { if (el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`; } }}
                      value={quartosObs[`${quartos[0]}_0`] || ''}
                      onChange={(e) => { const k = `${quartos[0]}_0`; setQuartosObs((prev) => ({ ...prev, [k]: e.target.value })); }} />
                  </div>
                </div>
              )}
              {checkinStr && checkoutStr && dias > 0 && (!isOrcSemCadastro) && !(tipo === 'grupo' && gruposExistentes.length > 0) && (
                <div className={styles.glDatas}>
                  {!isOrcSemCadastro && tipo !== 'grupo' && (
                    <label className={styles.nrRotulo}>
                      <span>{tr('Meia diária no checkout')}<Dica texto={tr('Permite sair após o horário padrão de check-out cobrando metade da diária.')} /></span>
                      <input type="checkbox" checked={meiaDiaria}
                        onChange={(e) => {
                          setMeiaDiaria(e.target.checked);
                          if (!e.target.checked) setHoraSaidaMeia('');
                        }} />
                    </label>
                  )}
                  {!isOrcSemCadastro && meiaDiaria && (
                    <div className={styles.nrRotulo}>
                      <span>{tr('Hora de saída')}<Dica texto={tr('Horário combinado de saída. Deve ser depois do check-out padrão da categoria.')} /></span>
                      <div className={styles.glHora}>
                        <TimePicker value={horaSaidaMeia} onChange={setHoraSaidaMeia} min={somaMin(checkoutCatHora, 1)} max={somaMin(checkoutCatHora, 720)} />
                      </div>
                    </div>
                  )}
                  {!isOrcSemCadastro && linhaEmpresa()}
                  {gruposExistentes.length === 0 && nomeGrupoLinha()}
                  {!isOrcSemCadastro && hospEmpresa && !(tipo === 'grupo' && !isOrcSemCadastro) && (
                    <div className={[styles.nrRotulo, styles.glEmpresaLinha].join(' ')}>
                      {empresaHosp ? (
                        <>
                          <b>{empresaHosp.nome}</b>
                          <CalendarButton variant="ghost" type="button" className={styles.rcCloseBtn} aria-label={tr('Remover empresa')} onClick={() => setEmpresaHosp(null)}><X size={16} /></CalendarButton>
                        </>
                      ) : (
                        <input className={[styles.glCampo, styles.glCampoCheio].join(' ')} aria-label={tr('Empresa')} placeholder={tr('Buscar empresa pela razão social ou CNPJ')} value={empresaBusca} onChange={(e) => setEmpresaBusca(e.target.value)} />
                      )}
                      {empresaLoad && <Loader2 size={16} className={styles.spin} aria-label={tr('Carregando')} />}
                    </div>
                  )}
                  {!isOrcSemCadastro && hospEmpresa && !empresaHosp && !(tipo === 'grupo' && !isOrcSemCadastro) && empresaRes.map((e) => (
                    <button key={e.id} type="button" className={styles.glOpcaoEmp} onClick={() => escolherEmpresa(e)}>{e.nome}</button>
                  ))}
                </div>
              )}
              {checkout && !isOrcSemCadastro && meiaDiaria && (
                <span className={temMeiaDiaria ? styles.meiaDiariaAviso : styles.meiaDiariaHint}>
                  {temMeiaDiaria
                    ? tr('Meio valor da diária de {{v0}}', { v0: fmtDateBR(checkoutStr) })
                    : tr('Informe uma hora após o checkout da categoria ({{checkoutCatHora}})', { checkoutCatHora })}
                </span>
              )}
            </>
          )}

          {periodoMode === 'unico' && curId === 'periodo' && checkinStr && checkoutStr && dias > 0 && (
            <>
              {quartoFixoOcupado && (
                <span className={styles.mpPerErro}><AlertTriangle size={13} /> {tr('O Apt. {{n}} não está livre até {{d}}. Escolha outra data de saída.', { n: fmtRoom(parseInt(initialRoom)), d: fmtDiaMes(checkoutStr) })}</span>
              )}
              {halfDailyMinCheckin && (
                <div className={styles.avisoBox}>
                  <span className={styles.avisoBoxIcon}><AlertTriangle size={16} /></span>
                  <div className={styles.avisoBoxBody}>
                    <span className={styles.avisoBoxTitle}>
                      {tr('Hora de check-in (meia diária anterior)')}
                    </span>
                    <p className={styles.avisoBoxText}>
                      {tr('Há uma meia diária encerrando às')} <b>{halfDailyMinCheckin}</b> {tr('no dia do check-in. Defina a hora de entrada — não pode ser anterior a esse horário.')}
                    </p>
                    <div style={{ maxWidth: 150 }}>
                      <TimePicker value={checkinHour} onChange={setCheckinHour} />
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {isOrcSemCadastro && periodoMode === 'unico' && curId === 'hospedes' && (
            <div className={styles.glBloco}>
              {checkinStr && checkoutStr && <h3 className={styles.glCab}>{fmtDiaMes(checkinStr)} → {fmtDiaMes(checkoutStr)}</h3>}
              {quartos.map((q) => (
                <SemCadastroHospedesPicker key={q} titulo={`${tr('Quarto')} ${fmtRoom(parseInt(q))}`}
                  tipo={quartosTipo[q]} opcoes={tiposDoQuarto(categorias, q)}
                  onTipo={(v) => { setQuartosTipo((prev) => ({ ...prev, [q]: v })); setTipoManual((prev) => ({ ...prev, [q]: !!v })); }}
                  value={quartoHospedesOrc[q] || []}
                  onChange={(v) => setQuartoHospedesOrc((prev) => ({ ...prev, [q]: v }))} />
              ))}
            </div>
          )}

          {!isOrcSemCadastro && periodoMode === 'unico' && curId === 'hospedes' && (() => {
            if (tipo === 'grupo') {
              return (
                <div className={styles.glBloco}>
                  {checkinStr && checkoutStr && <h3 className={styles.glCab}>{fmtDiaMes(checkinStr)} → {fmtDiaMes(checkoutStr)}</h3>}
                  {quartos.map((q) => {
                    const setTipoQ = (v) => { setQuartosTipo((prev) => ({ ...prev, [q]: v })); setTipoManual((prev) => ({ ...prev, [q]: !!v })); };
                    const tipoQ = quartosTipo[q] ?? '';
                    const seletorTipo = (
                      <select aria-label={tr('Tipo de hospedagem')} value={tipoQ} onChange={(e) => setTipoQ(e.target.value || undefined)}>
                        <option value="">{tr('Tipo')}</option>
                        {opcoesTipo(tiposDoQuarto(categorias, q), tipoQ).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                      </select>
                    );
                    return (
                      <div key={q} className={styles.glQuartoHosp}>
                        {isOrcSemCadastro ? (
                          <>
                            <div className={styles.glDatas}>
                              <div className={styles.nrRotulo}>
                                <span>{tr('Quarto')} {fmtRoom(parseInt(q))}</span>
                                {seletorTipo}
                              </div>
                            </div>
                            <SemCadastroHospedesPicker tipo={quartosTipo[q]} value={quartoHospedesOrc[q] || []}
                              onChange={(v) => setQuartoHospedesOrc((prev) => ({ ...prev, [q]: v }))}
                              onDraftChange={setSemCadastroDraft} />
                          </>
                        ) : (
                          <RoomHospedesPicker lista compacto
                            cabecalho={<><span>{tr('Quarto')} {fmtRoom(parseInt(q))}</span>{seletorTipo}</>}
                            value={quartoHospedes[q] || []}
                            onChange={(v) => setQuartoHospedes((prev) => ({ ...prev, [q]: v }))}
                            empresaMode={false} vinculados={vincEmpresa} />
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            }
            const idx = Math.min(hospIdx, Math.max(quartos.length - 1, 0));
            const q = quartos[idx];
            if (q == null) return null;
            const setTipoQ = (v) => { setQuartosTipo((prev) => ({ ...prev, [q]: v })); setTipoManual((prev) => ({ ...prev, [q]: !!v })); };
            return (
              <>
                {quartos.length > 1 && (
                  <div className={styles.nrSub}>
                    <div className={styles.nrSubTopo}>
                      <span className={styles.nrSubTxt}>
                        <b>{tr('Apt.')} {fmtRoom(parseInt(q))}</b>
                      </span>
                      <CalendarButton variant="ghost" type="button" className={styles.nrSubVoltar} disabled={idx === 0}
                        onClick={() => setHospIdx(idx - 1)} aria-label={tr('Apartamento anterior')}><ChevronLeft size={14} strokeWidth={2.5} /></CalendarButton>
                      <CalendarButton variant="secondary" type="button" className={styles.nrSubProx} disabled={idx >= quartos.length - 1}
                        onClick={() => setHospIdx(idx + 1)}>{tr('Próximo quarto')}<ChevronRight size={14} strokeWidth={2.5} /></CalendarButton>
                    </div>
                    <div className={styles.nrBarra} role="img" aria-label={tr('Apartamento {{a}} de {{b}}', { a: idx + 1, b: quartos.length })}>
                      {quartos.map((_, i) => <span key={i} className={i <= idx ? styles.nrBarraOn : ''} />)}
                    </div>
                  </div>
                )}
                {isOrcSemCadastro ? (
                  <SemCadastroHospedesPicker tipo={quartosTipo[q]} key={q}
                    value={quartoHospedesOrc[q] || []}
                    onChange={(v) => setQuartoHospedesOrc((prev) => ({ ...prev, [q]: v }))}
                    onDraftChange={setSemCadastroDraft}
                    extra={tipo === 'grupo' ? <TipoHospedagemSelect compacto opcoes={tiposDoQuarto(categorias, q)} vazio={tr('Selecionar')} value={quartosTipo[q]} onChange={setTipoQ} /> : null} />
                ) : (
                  <RoomHospedesPicker key={q} lista
                    value={quartoHospedes[q] || []}
                    onChange={(v) => setQuartoHospedes((prev) => ({ ...prev, [q]: v }))}
                    empresaMode={false} vinculados={vincEmpresa}
                    extra={tipo === 'grupo' ? <TipoHospedagemSelect compacto opcoes={tiposDoQuarto(categorias, q)} vazio={tr('Selecionar')} value={quartosTipo[q]} onChange={setTipoQ} /> : null} />
                )}
              </>
            );
          })()}

          {curId === 'mpPeriodos' && (
            <>
              {!(!isOrcSemCadastro && gruposExistentes.length > 0) && (
                <div className={styles.glBloco}>
                  <div className={styles.glDatas}>
                    {!isOrcSemCadastro && linhaEmpresa()}
                    {nomeGrupoLinha()}
                  </div>
                </div>
              )}
              <div className={styles.mpPerLista}>
                {periodos.map((p, i) => {
                  const ci = p.checkin ? formatDate(p.checkin) : '';
                  const co = p.checkout ? formatDate(p.checkout) : '';
                  const n = ci && co ? diffDays(ci, co) : 0;
                  return (
                    <div key={i} className={[styles.mpPer, styles.glBloco].join(' ')}>
                      <h3 className={styles.glCab}>{tr('Período')} {i + 1}</h3>
                      <div className={styles.mpPerLinha} style={i < 2 ? { gridTemplateColumns: 'minmax(0, 1fr)' } : undefined}>
                        <div className={styles.glDatas}>
                        <div className={styles.nrRotulo}>
                          <span>{tr('Check-in')}<i className={styles.glReq} aria-hidden="true"> *</i></span>
                          <div className={styles.dateCompact}>
                            <DatePicker sobrio mode="single" value={p.checkin}
                              onChange={(d) => mudaDatasPeriodo(i, 'checkin', d)}
                              placeholder={tr('Data de check-in')} minDate={new Date()} />
                          </div>
                        </div>
                        <div className={styles.nrRotulo}>
                          <span>{tr('Check-out')}<i className={styles.glReq} aria-hidden="true"> *</i></span>
                          <div className={styles.dateCompact}>
                            <DatePicker sobrio mode="single" value={p.checkout}
                              onChange={(d) => mudaDatasPeriodo(i, 'checkout', d)}
                              placeholder={p.checkin ? tr('Data de check-out') : tr('Defina o check-in primeiro')}
                              disabled={!p.checkin}
                              minDate={p.checkin ? new Date(p.checkin.getTime() + 86400000) : new Date(Date.now() + 86400000)}
                              markedDate={p.checkin} />
                          </div>
                        </div>
                        </div>
                        {i >= 2 && (
                          <CalendarButton variant="ghost" type="button" className={[styles.mpPerLixo, styles.nrLixo].join(' ')}
                            onClick={() => setPeriodos((ps) => ps.filter((_, j) => j !== i))}
                            title={tr('Remover período')} aria-label={tr('Remover período {{n}}', { n: i + 1 })}>
                            <Trash2 size={16} />
                          </CalendarButton>
                        )}
                      </div>
                      {periodoRepetido(i) >= 0 ? (
                        <span className={[styles.mpPerErro, styles.glErro].join(' ')}>{tr('Mesmas datas do período {{n}}. Escolha outras datas ou adicione os apartamentos ao período {{n}}.', { n: periodoRepetido(i) + 1 })}</span>
                      ) : n > 0 && <span className={styles.glDicaTxt}>{diariasTxt(n)} · {diaSemanaLonga(ci)} a {diaSemanaLonga(co)}</span>}
                    </div>
                  );
                })}
              </div>
              <CalendarButton variant="secondary" type="button" className={styles.glAdd} style={{ width: "auto", padding: "0 18px", alignSelf: "flex-end", marginLeft: "auto" }} onClick={() => setPeriodos((ps) => [...ps, novoPeriodo()])}>
                <Plus size={15} /> {tr('Adicionar período')}
              </CalendarButton>
            </>
          )}

          {curId === 'mpAptos' && (
            <>
              {periodos.map((p, i) => {
                const ci = formatDate(p.checkin); const co = formatDate(p.checkout);
                return (
                  <div key={i} className={styles.glBloco}>
                    <h3 className={styles.glCab}>{tr('Período')} {i + 1} · {fmtDiaMes(ci)} → {fmtDiaMes(co)}</h3>
                    <div className={styles.glDatas}>
                      <div className={styles.nrRotulo}>
                        <span>{tr('Apartamentos')}<i className={styles.glReq} aria-hidden="true"> *</i></span>
                        <AptosMulti value={p.rooms}
                          onChange={(v) => mudaPeriodo(i, (o) => ({
                            ...o, rooms: v,
                            roomHospedes:    Object.fromEntries(v.map((q) => [q, o.roomHospedes?.[q] || []])),
                            roomHospedesOrc: Object.fromEntries(v.map((q) => [q, o.roomHospedesOrc?.[q] || []])),
                          }))}
                          availableRooms={aptosLivresPeriodo(i)}
                          categorias={categorias}
                          loading={mpDisp[chaveDatas(p)] === 'loading'} />
                      </div>
                    </div>
                  </div>
                );
              })}
              <span className={styles.glDicaTxt}>{tr('Cada campo abre a lista de apartamentos livres no período. Um grupo precisa de 2 ou mais no total.')}</span>
            </>
          )}

          {isOrcSemCadastro && curId === 'mpHospedes' && periodos.map((p, pi) => (
            <div key={pi} className={styles.glBloco}>
              <h3 className={styles.glCab}>{tr('Período')} {pi + 1} · {fmtDiaMes(formatDate(p.checkin))} → {fmtDiaMes(formatDate(p.checkout))}</h3>
              {p.rooms.map((q) => (
                <SemCadastroHospedesPicker key={q} titulo={`${tr('Quarto')} ${fmtRoom(parseInt(q))}`}
                  tipo={p.roomTipo?.[q]} opcoes={tiposDoQuarto(categorias, q)}
                  onTipo={(v) => mudaPeriodo(pi, (o) => ({ ...o, roomTipo: { ...(o.roomTipo || {}), [q]: v }, tipoManual: { ...(o.tipoManual || {}), [q]: !!v } }))}
                  value={p.roomHospedesOrc?.[q] || []}
                  onChange={(v) => mudaPeriodo(pi, (o) => ({ ...o, roomHospedesOrc: { ...(o.roomHospedesOrc || {}), [q]: v } }))} />
              ))}
            </div>
          ))}

          {!isOrcSemCadastro && curId === 'mpHospedes' && Object.entries(mpPares.reduce((acc, { pi, q }) => { (acc[pi] ??= []).push(q); return acc; }, {})).map(([piStr, qs]) => {
            const pi = Number(piStr);
            const p = periodos[pi];
            return (
              <div key={pi} className={styles.glBloco}>
                <h3 className={styles.glCab}>{tr('Período')} {pi + 1} · {fmtDiaMes(formatDate(p.checkin))} → {fmtDiaMes(formatDate(p.checkout))}</h3>
                {qs.map((q) => {
                  const setHosp = (campo, v) => mudaPeriodo(pi, (o) => {
                    const n = { ...o, [campo]: { ...(o[campo] || {}), [q]: v } };
                    if (!o.tipoManual?.[q]) n.roomTipo = { ...(o.roomTipo || {}), [q]: sugerirTipo((n.roomHospedes?.[q]?.length || 0) + (n.roomHospedesOrc?.[q]?.length || 0)) };
                    return n;
                  });
                  const setTipoQ = (v) => mudaPeriodo(pi, (o) => ({ ...o, roomTipo: { ...(o.roomTipo || {}), [q]: v }, tipoManual: { ...(o.tipoManual || {}), [q]: !!v } }));
                  const tipoQ = p.roomTipo?.[q] ?? '';
                  return (
                    <div key={q} className={styles.glQuartoHosp}>
                      {isOrcSemCadastro ? (
                        <>
                          <div className={styles.glDatas}>
                            <div className={styles.nrRotulo}>
                              <span>{tr('Quarto')} {fmtRoom(parseInt(q))}</span>
                              <select aria-label={tr('Tipo de hospedagem')} value={tipoQ} onChange={(e) => setTipoQ(e.target.value || undefined)}>
                                <option value="">{tr('Selecionar')}</option>
                                {opcoesTipo(tiposDoQuarto(categorias, q), tipoQ).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                              </select>
                            </div>
                          </div>
                        <SemCadastroHospedesPicker tipo={tipoQ} value={p.roomHospedesOrc?.[q] || []}
                          onChange={(v) => setHosp('roomHospedesOrc', v)}
                          onDraftChange={setSemCadastroDraft} />
                        </>
                      ) : (
                        <RoomHospedesPicker lista compacto
                          cabecalho={(
                            <>
                              <span>{tr('Quarto')} {fmtRoom(parseInt(q))}</span>
                              <select aria-label={tr('Tipo de hospedagem')} value={tipoQ} onChange={(e) => setTipoQ(e.target.value || undefined)}>
                                <option value="">{tr('Tipo')}</option>
                                {opcoesTipo(tiposDoQuarto(categorias, q), tipoQ).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                              </select>
                            </>
                          )}
                          value={p.roomHospedes?.[q] || []}
                          onChange={(v) => setHosp('roomHospedes', v)}
                          empresaMode={false} vinculados={vincEmpresa} />
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}

        </div>
      )}

      {/* ── Step 3: Modo de Pagamento ─────────────────────────────────────── */}
      {hasPagStep && step === PAG_STEP && (() => {
        const periodosPag = periodoMode === 'unico'
          ? [{ rooms: quartos, checkin, checkout, roomHospedes: quartoHospedes }]
          : periodos;
        const aptosPag = periodosPag.flatMap((p, pi) => p.rooms.map((q) => ({ q, pi, rKey: `${q}_${pi}`, p })));
        const ehPago = (pg) => !isPagamentoPendente(formaDoPagCm(pg));
        const somaPag = (arr) => arr.filter(ehPago).reduce((t, pg) => t + (pg.valor ?? 0), 0);
        const totalGrupo = aptosPag.reduce((t, a) => t + (precosCalc[a.rKey]?.valor_total ?? 0), 0);
        const prontoGrupo = aptosPag.length > 0 && aptosPag.every((a) => precosCalc[a.rKey]);
        const carregandoGp = calcLoading && !prontoGrupo;
        const skG = (w, h = 14) => <span className={styles.sk} style={{ width: w, height: h, display: 'inline-block' }} />;
        const totaisCard = (total, pago, carreg) => {
          const pend = Math.max(0, total - pago);
          return (
            <div className={styles.glDatas}>
              <div className={styles.nrRotulo}><span>{tr('Total')}</span><b>{carreg ? skG(100, 18) : fmtBRL(total)}</b></div>
              <div className={styles.nrRotulo}><span>{tr('Pago')}</span><b>{fmtBRL(pago)}</b></div>
              <div className={[styles.nrRotulo, styles.glTotal].join(' ')}>
                <span>{tr('Pendente')}</span>
                <b className={pend < 0.005 && !carreg && total > 0 ? styles.glOk : styles.glPend}>{carreg ? skG(120, 22) : fmtBRL(pend)}</b>
              </div>
            </div>
          );
        };
        const modos = [
          { v: 'unico',      titulo: tr('Pagamento único para o grupo') },
          { v: 'por_quarto', titulo: tr('Pagamento individual por quarto') },
        ];
        const nomeGrupoPad = (grupoResponsavel || '').trim() || allHospedes[0]?.nome?.toUpperCase() || '';
        return (
          <div className={styles.nrPasso}>
            <div className={styles.glDatas} role="radiogroup" aria-label={tr('Como o grupo vai pagar?')}>
              {modos.map((o) => (
                <label key={o.v} className={styles.nrRotulo}>
                  <span>{o.titulo}</span>
                  <input type="checkbox" role="radio" aria-checked={pagModo === o.v} checked={pagModo === o.v}
                    onChange={() => { setPagModo(o.v); setPagAba(null); setNovoPag(null); }} />
                </label>
              ))}
            </div>
            {pagModo === 'unico' ? (
              <>
                {periodosPag.map((p, pi) => (
                  <div key={pi} className={styles.glBloco}>
                    {periodoMode === 'multiplos' && <h3 className={styles.glCab}>{tr('Período')} {pi + 1} - {fmtDiaMes(formatDate(p.checkin))} → {fmtDiaMes(formatDate(p.checkout))}</h3>}
                    {p.rooms.map((q) => {
                      const rKey = `${q}_${pi}`;
                      return (
                        <div key={rKey} className={styles.glDatas}>
                          {quartoLinhas({ q, pi, rKey, hospQ: (p.roomHospedes || {})[q] || [] })}
                          {ajusteLinhas(rKey)}
                        </div>
                      );
                    })}
                  </div>
                ))}
                {pagamentosBloco({
                  chave: 'grupo', pags: pagUnico, total: totalGrupo, pend: Math.max(0, totalGrupo - somaPag(pagUnico)), pronto: prontoGrupo,
                  nomePadrao: nomeGrupoPad,
                  adicionar: (e) => setPagUnico((prev) => [...prev, e]),
                  remover: (pg) => setPagUnico((prev) => prev.filter((x) => x._localId !== pg._localId)),
                })}
                {totaisCard(totalGrupo, somaPag(pagUnico), carregandoGp)}
              </>
            ) : aptosPag.map((a) => {
              const calcQ = precosCalc[a.rKey];
              const pagsQ = quartosPag[a.rKey] || [];
              const totalQ = calcQ?.valor_total ?? 0;
              const pagoQ = somaPag(pagsQ);
              return (
                <div key={a.rKey} className={styles.glBloco}>
                  <h3 className={styles.glCab}>{periodoMode === 'multiplos' ? `${tr('Período')} ${a.pi + 1} · ` : ''}{tr('Apt.')} {fmtRoom(parseInt(a.q))}</h3>
                  <div className={styles.glDatas}>
                    {quartoLinhas({ q: a.q, pi: a.pi, rKey: a.rKey, hospQ: (a.p.roomHospedes || {})[a.q] || [] })}
                    {ajusteLinhas(a.rKey)}
                  </div>
                  {pagamentosBloco({
                    chave: a.rKey, pags: pagsQ, total: totalQ, pend: Math.max(0, totalQ - pagoQ), pronto: !!calcQ,
                    nomePadrao: ((a.p.roomHospedes || {})[a.q] || [])[0]?.nome?.toUpperCase() || allHospedes[0]?.nome?.toUpperCase() || '',
                    adicionar: (e) => setQuartosPag((prev) => ({ ...prev, [a.rKey]: [...(prev[a.rKey] || []), e] })),
                    remover: (pg) => setQuartosPag((prev) => ({ ...prev, [a.rKey]: (prev[a.rKey] || []).filter((x) => x._localId !== pg._localId) })),
                  })}
                  {totaisCard(totalQ, pagoQ, calcLoading && !calcQ)}
                </div>
              );
            })}
          </div>
        );
      })()}

      {/* ── Resumo & Pagamentos ───────────────────────────────────────────── */}
      {curId === 'pagamentos' && (() => {
        const q = quartos[0];
        const rKey = `${q}_0`;
        const rCalc = precosCalc[rKey];
        const formaDoPag = (p) => p.formaPagamento ?? p.tipo_pagamento?.descricao
          ?? tiposPagamento.find((t) => t.id === p.tipo_pagamento?.id)?.descricao;
        const pags = quartosPag[rKey] || [];
        const total = rCalc?.valor_total ?? 0;
        const pago = pags.filter((pg) => !isPagamentoPendente(formaDoPag(pg))).reduce((t, pg) => t + (pg.valor ?? 0), 0);
        const pend = Math.max(0, total - pago);
        const detVP = meiaPorUltimo(rCalc?.detalhes);
        const valVP = detVP.map((d) => (d.valor_final ?? 0) - adicionalMenor(d));
        const menorVP = somaAdicional(detVP);
        const ajuste = priceAdj[rKey];
        const totalOriginal = baseForKey(rKey).baseTotal;
        const diffValor = total - totalOriginal;
        const mudouValor = !!(ajuste && rCalc && Math.abs(diffValor) >= 0.005);
        const iguaisVP = valVP.length > 1 && valVP.every((v) => Math.abs(v - valVP[0]) < 0.005);
        const temSazVP = detVP.some((d) => d.sazonalidade);
        const carregando = calcLoading && !rCalc;
        const sk = (w, h = 14) => <span className={styles.sk} style={{ width: w, height: h, display: 'inline-block' }} />;
        return (
          <div className={styles.nrResumo}>
            <div className={styles.glDatas}>
              {!carregando && (valVP.length > 1 || temMenor(detVP)) && (
                <div className={styles.nrRotulo}>
                  <span>{valVP.length > 1 ? tr('Diárias') : tr('Diária')}</span>
                  <b>{valVP.length === 1 ? fmtBRL(valVP[0]) : iguaisVP ? `${valVP.length}x ${fmtBRL(valVP[0])}` : menorVP > 0 ? fmtBRL(valVP.reduce((t, v) => t + v, 0)) : diariasTxt(valVP.length)}</b>
                </div>
              )}
              {!carregando && temSazVP && <div className={styles.glExtra}><LinhasDiariasGl grupos={groupDiarias(detVP)} /></div>}
              {!carregando && linhasMenores(detVP).map((m) => <div key={m.k} className={styles.nrRotulo}><span>{m.rotulo}</span><b style={{ whiteSpace: 'nowrap' }}>{m.valor}</b></div>)}
              <div className={styles.nrRotulo}><span>{tr('Total')}</span><b>{carregando ? sk(100, 18) : mudouValor ? <s style={{ color: 'var(--soft)', fontWeight: 400 }}>{fmtBRL(totalOriginal)}</s> : fmtBRL(total)}</b></div>
              {!carregando && mudouValor && <>
                <div className={styles.nrRotulo}>
                  <span>{diffValor < 0 ? tr('Desconto') : tr('Acréscimo')} {tr('por')} {ajuste.mode === 'porcentagem' ? tr('porcentagem ({{v}}%)', { v: ajuste.value }) : ajuste.mode === 'diaria' ? tr('novo valor da diária') : tr('valor fixo')}</span>
                  <b style={{ whiteSpace: 'nowrap' }}>{diffValor < 0 ? '− ' : '+ '}{fmtBRL(Math.abs(diffValor))}</b>
                </div>
                <div className={styles.nrRotulo}><span>{tr('Novo total')}</span><b style={{ color: '#0a66c2', fontSize: 17 }}>{fmtBRL(total)}</b></div>
              </>}
              <div className={styles.nrRotulo}><span>{tr('Pago')}</span><b>{fmtBRL(pago)}</b></div>
              <div className={[styles.nrRotulo, styles.glTotal].join(' ')}>
                <span>{tr('Pendente')}</span>
                <b className={pend < 0.005 && rCalc ? styles.nrRsQuitado : styles.glPend}>{carregando ? sk(120, 22) : fmtBRL(pend)}</b>
              </div>
            </div>
            <div className={styles.glDatas}>{ajusteLinhas(rKey, null, false)}</div>
            {pagamentosBloco({
              chave: rKey, pags, total, pend, pronto: !!rCalc,
              nomePadrao: (quartoHospedes[q] || [])[0]?.nome?.toUpperCase() || allHospedes[0]?.nome?.toUpperCase() || '',
              adicionar: (e) => setQuartosPag((prev) => ({ ...prev, [rKey]: [...(prev[rKey] || []), e] })),
              remover: (pg) => setQuartosPag((prev) => ({ ...prev, [rKey]: (prev[rKey] || []).filter((x) => x._localId !== pg._localId) })),
            })}
          </div>
        );
      })()}

      {step === SUMMARY_STEP && (() => {
        // Build the periods list for display
        const displayPeriodos = periodoMode === 'unico'
          ? [{ rooms: quartos, checkin, checkout, roomHospedes: quartoHospedes, roomHospedesOrc: quartoHospedesOrc }]
          : periodos;


        // Financial totals
        const grandTotal   = Object.values(precosCalc).reduce((s, c) => s + (c?.valor_total ?? 0), 0);
        const formaDoPag   = (p) => p.formaPagamento ?? p.tipo_pagamento?.descricao
          ?? tiposPagamento.find((t) => t.id === p.tipo_pagamento?.id)?.descricao;
        const totalPago    = (pagModo === 'unico' ? pagUnico : Object.values(quartosPag).flat())
          .filter((p) => !isPagamentoPendente(formaDoPag(p)))
          .reduce((s, p) => s + (p.valor ?? 0), 0);
        const pendente     = Math.max(0, grandTotal - totalPago);
        // Pagamento por quarto → valores e pagamentos vivem no card de cada apartamento.
        // Pagamento único / orçamento / solicitação → um card de totais no topo.
        const perRoomPag = !isOrcamento && !isSolicitacao && pagModo === 'por_quarto';
        const totalAptos = displayPeriodos.reduce((s, p) => s + (p.rooms?.length ?? 0), 0);

        return (
          <div className={styles.step3Root}>

            {resumoSimples ? (() => {
              const q      = quartos[0];
              const rKey   = `${q}_0`;
              const rCalc  = precosCalc[rKey];
              const hosp   = quartoHospedes[q] || [];
              const pags   = quartosPag[rKey] || [];
              const total  = rCalc?.valor_total ?? 0;
              const det    = meiaPorUltimo(rCalc?.detalhes);
              const base   = rCalc ? baseForKey(rKey).baseTotal : 0;
              const ajuste = rCalc ? Math.round((total - base) * 100) / 100 : 0;
              const valores = det.map((d) => (d.valor_final ?? 0) - adicionalMenor(d));
              const menor   = somaAdicional(det);
              const iguais  = valores.length > 0 && valores.every((v) => Math.abs(v - valores[0]) < 0.005);
              const pago    = pags.filter((pg) => !isPagamentoPendente(formaDoPag(pg))).reduce((s, pg) => s + (pg.valor ?? 0), 0);
              const pend    = Math.max(0, total - pago);
              const grupoNome = grupoVinculado == null ? tr('Sem grupo')
                : (() => { const g = gruposExistentes.find((x) => x.grupo_id === grupoVinculado); return g ? (g.descricao || (g.titulares || '').split(',')[0].trim() || `${tr('Grupo')} #${g.grupo_id}`) : `${tr('Grupo')} #${grupoVinculado}`; })();
              const carregando = calcLoading && !rCalc;
              const sk = (w, h = 14) => <span className={styles.sk} style={{ width: w, height: h, display: 'inline-block' }} />;
              return (
                <div className={styles.nrResumo}>
                  <div className={styles.glDatas}>
                    <div className={styles.nrRotulo}><span>{tr('Check-in')}</span><b>{fmtDateBR(checkinStr)} · {diaSemana(checkinStr)}</b></div>
                    <div className={styles.nrRotulo}><span>{tr('Check-out')}</span><b>{fmtDateBR(checkoutStr)} · {diaSemana(checkoutStr)}</b></div>
                    <div className={styles.nrRotulo}><span>{tr('Quantidade de diárias')}</span><b>{dias}</b></div>
                    <div className={styles.nrRotulo}><span>{tr('Apartamento')}</span><b>{fmtRoom(parseInt(q))}</b></div>
                    <div className={styles.nrRotulo}><span>{tr('Hospedagem')}</span><b>{rotuloTipo(quartosTipo[q])}</b></div>
                    <div className={styles.nrRotulo}><span>{tr('Tipo')}</span><b>{forcePernoite ? tr('Pernoite') : tr('Reserva simples')}</b></div>
                    <div className={styles.nrRotulo}><span>{tr('Grupo')}</span><b>{grupoNome}</b></div>
                  </div>

                  <div className={styles.glBloco}>
                    <h3 className={styles.glCab}>{tr('Hóspedes')}</h3>
                    <div className={styles.glDatas}>
                      {hosp.map((h) => (
                        <div key={h.id} className={styles.nrRotulo}>
                          <span>{h.nome}</span>
                          <small>{h.cpf ? fmtCpf(h.cpf) : '—'}</small>
                        </div>
                      ))}
                      {tipo !== 'grupo' && !isOrcamento && criancasSemCadastro(idadesCriancas, hosp, checkinStr).map((idade, i) => (
                        <div key={`c${i}`} className={styles.nrRotulo}>
                          <span>{tr('Criança {{n}}', { n: i + 1 })}</span>
                          <small>{idade === 0 ? tr('Menos de 1 ano') : `${idade} ${idade === 1 ? tr('ano') : tr('anos')}`}</small>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className={styles.glBloco}>
                    <h3 className={styles.glCab}>
                      {tr('Valores')}
                    </h3>
                    <div className={styles.glDatas}>
                      <div className={styles.nrRotulo}>
                        <span>{tr('Diárias')}</span>
                        <b>{carregando ? sk(96) : (() => {
                          const antes = det.map((d) => (d.valor_final ?? 0) - adicionalMenor(d) - (d.sazonalidade && Math.abs(d.acrescimo_sazonalidade ?? 0) >= 0.005 ? d.acrescimo_sazonalidade : 0));
                          const temSaz = antes.some((v, i) => Math.abs(v - valores[i]) >= 0.005);
                          const antesIguais = antes.every((v) => Math.abs(v - antes[0]) < 0.005);
                          if (iguais) return <>{valores.length} × {temSaz && antesIguais && <s className={styles.rcDiariaOld}>{fmtBRL(antes[0])}</s>}{fmtBRL(valores[0])}</>;
                          return <>{temSaz && <s className={styles.rcDiariaOld}>{fmtBRL(base - menor - valores.reduce((a, v) => a + v, 0) + antes.reduce((a, v) => a + v, 0))}</s>}{fmtBRL(base - menor)}</>;
                        })()}</b>
                      </div>
                      {!carregando && det.some((d) => d.sazonalidade) && <div className={styles.glExtra}><LinhasDiariasGl grupos={groupDiarias(det)} /></div>}
                      {!carregando && linhasMenores(det).map((m) => <div key={m.k} className={styles.nrRotulo}><span>{m.rotulo}</span><b style={{ whiteSpace: 'nowrap' }}>{m.valor}</b></div>)}
                      {Math.abs(ajuste) >= 0.005 && (
                        <div className={styles.nrRotulo}>
                          <span>{ajuste < 0 ? tr('Desconto') : tr('Acréscimo')}</span>
                          <b>{ajuste < 0 ? '− ' : '+ '}{fmtBRL(Math.abs(ajuste))}</b>
                        </div>
                      )}
                      <div className={[styles.nrRotulo, styles.glTotal].join(' ')}>
                        <span>{tr('Total')}</span>
                        <b>{carregando ? sk(100, 18) : fmtBRL(total)}</b>
                      </div>
                    </div>
                  </div>

                  <div className={styles.glBloco}>
                    <h3 className={styles.glCab}>
                      {tr('Pagamentos')}
                    </h3>
                    {pags.length === 0 && (
                      <div className={styles.glDatas}><div className={styles.glDica}>{tr('Nenhum pagamento adicionado.')}</div></div>
                    )}
                    {pags.map((pg) => (
                      <div key={pg._localId} className={styles.glDatas}>
                        <div className={styles.nrRotulo}><span>{tr('Valor')}</span><b>{fmtBRL(pg.valor ?? 0)}</b></div>
                        <div className={styles.nrRotulo}><span>{tr('Tipo de pagamento')}</span><b>{formaDoPag(pg) || '—'}</b></div>
                        <div className={styles.nrRotulo}><span>{tr('Nome do pagador')}</span><b>{pg.nome_pagador || '—'}</b></div>
                        <div className={styles.nrRotulo}><span>{tr('Descrição')}</span><b>{pg._desc ?? pg.descricao ?? '—'}</b></div>
                        <div className={styles.nrRotulo}><span>{tr('Local')}</span><b>{pg._local || '—'}</b></div>
                      </div>
                    ))}
                    <div className={styles.glDatas}>
                      <div className={[styles.nrRotulo, styles.glTotal].join(' ')}>
                        <span>{tr('Pendente')}</span>
                        <b className={pend < 0.005 && rCalc ? styles.glOk : styles.glPend}>{carregando ? sk(120, 22) : fmtBRL(pend)}</b>
                      </div>
                      {rCalc && total > 0 && pend < 0.005 && <div className={[styles.glDica, styles.glOk].join(' ')}><CheckCircle2 size={14} /> {tr('Pagamento total efetuado')}</div>}
                    </div>
                  </div>

                </div>
              );
            })() : resumoGrupo ? (() => {
              const carregandoG = calcLoading && Object.keys(precosCalc).length === 0;
              const sk = (w, h = 14) => <span className={styles.sk} style={{ width: w, height: h, display: 'inline-block' }} />;
              const aptos = displayPeriodos.flatMap((p, pi) => p.rooms.map((q) => {
                const ci = p.checkin ? formatDate(p.checkin) : checkinStr;
                const co = p.checkout ? formatDate(p.checkout) : checkoutStr;
                const rKey = `${q}_${pi}`;
                const calc = precosCalc[rKey];
                const vals = (calc?.detalhes || []).map((d) => d.valor_final ?? 0);
                const iguais = vals.length > 0 && vals.every((v) => Math.abs(v - vals[0]) < 0.005);
                const nPes = ((p.roomHospedes || {})[q] || []).length;
                const nomes = ((p.roomHospedes || {})[q] || []).map((h) => (h.nome || '').trim()).filter(Boolean);
                return { q, pi, rKey, ci, co, calc, vals, iguais, nPes, nomes, tipoQ: tipoDe(q, pi) };
              }));
              const unico = pagModo === 'unico';
              const pagsGrupo = unico
                ? pagUnico.map((pg) => ({ pg, rKey: null }))
                : aptos.flatMap((a) => (quartosPag[a.rKey] || []).map((pg) => ({ pg, rKey: a.rKey, q: a.q })));
              const pendG = Math.max(0, grandTotal - totalPago);
              const quitadoG = grandTotal > 0 && pendG < 0.005;
              const grupoNome = grupoVinculado != null
                ? (() => { const g = gruposExistentes.find((x) => x.grupo_id === grupoVinculado); return g ? (g.descricao || (g.titulares || '').split(',')[0].trim() || `${tr('Grupo')} #${g.grupo_id}`) : `${tr('Grupo')} #${grupoVinculado}`; })()
                : `${grupoResponsavel.trim() || tr('Novo grupo')} · ${tr('novo')}`;
              const remover = ({ pg, rKey }) => (rKey == null
                ? setPagUnico((prev) => prev.filter((x) => x._localId !== pg._localId))
                : setQuartosPag((prev) => ({ ...prev, [rKey]: (prev[rKey] || []).filter((x) => x._localId !== pg._localId) })));
              const periodosRes = Object.values(aptos.reduce((acc, a) => {
                const k = `${a.ci}|${a.co}`;
                (acc[k] ??= { ci: a.ci, co: a.co, itens: [] }).itens.push(a);
                return acc;
              }, {})).sort((x, y) => (x.ci < y.ci ? -1 : x.ci > y.ci ? 1 : x.co < y.co ? -1 : 1));
              return (
                <div className={styles.nrResumo}>
                  <div className={styles.glDatas}>
                    <div className={styles.nrRotulo}><span>{tr('Grupo')}</span><b>{grupoNome}</b></div>
                    <div className={styles.nrRotulo}><span>{tr('Pagamento')}</span><b>{unico ? tr('Único para o grupo') : tr('Individual por quarto')}</b></div>
                  </div>

                  {periodosRes.map((pr, pIdx) => (
                    <div key={`${pr.ci}|${pr.co}`} className={styles.glBloco}>
                      <h3 className={styles.glCab}>{tr('Período')} {pIdx + 1} - {fmtDiaMes(pr.ci)} → {fmtDiaMes(pr.co)}</h3>
                      {pr.itens.map((a) => {
                        const hospQ = ((displayPeriodos[a.pi]?.roomHospedes) || {})[a.q] || [];
                        return (
                          <div key={a.rKey} className={styles.glDatas}>
                            {quartoLinhas({ q: a.q, pi: a.pi, rKey: a.rKey, hospQ, detalhado: false })}
                          </div>
                        );
                      })}
                    </div>
                  ))}

                  <div className={styles.glBloco}>
                    <h3 className={styles.glCab}>{tr('Pagamentos')}</h3>
                    {pagsGrupo.length === 0 && (
                      <div className={styles.glDatas}><div className={styles.glDica}>{tr('Nenhum pagamento adicionado.')}</div></div>
                    )}
                    {pagsGrupo.map((it) => (
                      <div key={it.pg._localId} className={styles.glDatas}>
                        {it.q != null && <div className={styles.nrRotulo}><span>{tr('Quarto')}</span><b>{fmtRoom(parseInt(it.q))}</b></div>}
                        <div className={styles.nrRotulo}><span>{tr('Valor')}</span><b>{fmtBRL(it.pg.valor ?? 0)}</b></div>
                        <div className={styles.nrRotulo}><span>{tr('Tipo de pagamento')}</span><b>{formaDoPag(it.pg) || '—'}</b></div>
                        <div className={styles.nrRotulo}><span>{tr('Nome do pagador')}</span><b>{it.pg.nome_pagador || '—'}</b></div>
                        <div className={styles.nrRotulo}><span>{tr('Descrição')}</span><b>{it.pg._desc ?? it.pg.descricao ?? '—'}</b></div>
                        <div className={styles.nrRotulo}><span>{tr('Local')}</span><b>{it.pg._local || '—'}</b></div>
                      </div>
                    ))}
                    <div className={styles.glDatas}>
                      <div className={styles.nrRotulo}><span>{tr('Total')}</span><b>{carregandoG ? sk(100, 18) : fmtBRL(grandTotal)}</b></div>
                      <div className={[styles.nrRotulo, styles.glTotal].join(' ')}>
                        <span>{tr('Pendente')}</span>
                        <b className={quitadoG ? styles.glOk : styles.glPend}>{carregandoG ? sk(120, 22) : fmtBRL(pendG)}</b>
                      </div>
                      {quitadoG && <div className={[styles.glDica, styles.glOk].join(' ')}><CheckCircle2 size={14} /> {tr('Pagamento total efetuado')}</div>}
                    </div>
                  </div>
                </div>
              );
            })() : isOrcSemCadastro ? (() => {
              const sk = (w, h = 14) => <span className={styles.sk} style={{ width: w, height: h, display: 'inline-block' }} />;
              const aptos = displayPeriodos.flatMap((p, pi) => p.rooms.map((q) => {
                const ci = p.checkin ? formatDate(p.checkin) : checkinStr;
                const co = p.checkout ? formatDate(p.checkout) : checkoutStr;
                const rKey = `${q}_${pi}`;
                const pes = (p.roomHospedesOrc || {})[q] || [];
                const idades = pes.filter((h) => !(h._adulto || (calcAge(h.dataNascimento) ?? 18) >= 18)).map((h) => calcAge(h.dataNascimento) ?? 0);
                return { q, rKey, ci, co, calc: precosCalc[rKey], idades, tipoQ: tipoDe(q, pi) };
              }));
              const carregando = calcLoading && Object.keys(precosCalc).length === 0;
              const nomeSol = isOrcamento ? nomeSolicitante : ((displayPeriodos[0]?.roomHospedesOrc || {})[displayPeriodos[0]?.rooms?.[0]] || [])[0]?.nome;
              return (
                <div className={styles.nrResumo}>
                  <div className={styles.glDatas}>
                    <div className={styles.nrRotulo}><span>{tr('Tipo')}</span><b>{isOrcamento ? tr('Orçamento') : tr('Solicitação')} · {tipo === 'grupo' ? tr('Reserva em grupo') : tr('Reserva simples')}</b></div>
                    <div className={styles.nrRotulo}><span>{isOrcamento && tipo === 'grupo' ? tr('Nome do Grupo') : tr('Nome do Solicitante')}</span><b>{nomeSol || '—'}</b></div>
                  </div>
                  {aptos.map((a) => {
                    const det = meiaPorUltimo(a.calc?.detalhes);
                    const vals = det.map((d) => (d.valor_final ?? 0) - adicionalMenor(d));
                    const iguais = vals.length > 0 && vals.every((v) => Math.abs(v - vals[0]) < 0.005);
                    const adj = priceAdj[a.rKey];
                    const base = det.reduce((t, d) => t + (d.valor_final ?? 0), 0);
                    const diff = adj && a.calc ? (a.calc.valor_total ?? 0) - base : 0;
                    return (
                      <div key={a.rKey} className={styles.glBloco}>
                        <h3 className={styles.glCab}>{tr('Quarto')} {fmtRoom(parseInt(a.q))}</h3>
                        <div className={styles.glDatas}>
                          <div className={styles.nrRotulo}><span>{tr('Check-in')}</span><b>{fmtDateBR(a.ci)} · {diaSemana(a.ci)}</b></div>
                          <div className={styles.nrRotulo}><span>{tr('Check-out')}</span><b>{fmtDateBR(a.co)} · {diaSemana(a.co)}</b></div>
                          <div className={styles.nrRotulo}><span>{tr('Quantidade de diárias')}</span><b>{diffDays(a.ci, a.co)}</b></div>
                          <div className={styles.nrRotulo}><span>{tr('Hospedagem')}</span><b>{rotuloTipo(a.tipoQ)}</b></div>
                          {a.idades.length > 0 && <div className={styles.nrRotulo}><span>{tr('Menores de idade')}</span><b>{a.idades.length} ({a.idades.map((i) => (i === 0 ? tr('menos de 1 ano') : `${i} ${i === 1 ? tr('ano') : tr('anos')}`)).join(', ')})</b></div>}
                        </div>
                        <div className={styles.glDatas}>
                          <div className={styles.nrRotulo}><span>{tr('Diárias')}</span><b>{carregando ? sk(96) : iguais ? `${vals.length}x ${fmtBRL(vals[0])}` : fmtBRL(vals.reduce((t, v) => t + v, 0))}</b></div>
                          {det.some((d) => d.sazonalidade) && <div className={styles.glExtra}><LinhasDiariasGl grupos={groupDiarias(det)} /></div>}
                          {linhasMenores(det).map((m) => <div key={m.k} className={styles.nrRotulo}><span>{m.rotulo}</span><b style={{ whiteSpace: 'nowrap' }}>{m.valor}</b></div>)}
                          {Math.abs(diff) >= 0.005 && <div className={styles.nrRotulo}><span>{diff < 0 ? tr('Desconto') : tr('Acréscimo')}</span><b>{diff < 0 ? '− ' : '+ '}{fmtBRL(Math.abs(diff))}</b></div>}
                          <div className={[styles.nrRotulo, styles.glTotal].join(' ')}><span>{tr('Total')}</span><b>{carregando ? sk(100, 18) : fmtBRL(a.calc?.valor_total ?? 0)}</b></div>
                        </div>
                        <div className={styles.glDatas}>{ajusteLinhas(a.rKey)}</div>
                      </div>
                    );
                  })}
                  {aptos.length > 1 && (
                    <div className={styles.glDatas}>
                      <div className={[styles.nrRotulo, styles.glTotal].join(' ')}><span>{tr('Total geral')}</span><b>{carregando ? sk(100, 18) : fmtBRL(grandTotal)}</b></div>
                    </div>
                  )}
                </div>
              );
            })() : (<>
            {/* ── Card de totais da reserva — some quando os valores são por apartamento.
                   Pagamentos, valor de cada apartamento e totais na mesma lista. ── */}
            {!perRoomPag && (() => {
              const quitado = grandTotal > 0 && totalPago >= grandTotal - 0.005;
              const pct     = grandTotal > 0 ? Math.min(100, Math.round((totalPago / grandTotal) * 100)) : 0;
              const comPag  = !isOrcamento && !isSolicitacao;
              return (
              <aside className={[styles.finResumo, styles.finResumoView, styles.finResumoCriar].join(' ')}>
                <div className={[styles.finCab, styles.finCabAcao].join(' ')}>
                  <h4 className={styles.finTit}>
                    {isOrcamento ? tr('Orçamento') : isSolicitacao ? tr('Solicitação') : tr('Resumo financeiro')}
                  </h4>
                  {comPag && totalAptos <= 1 && (
                    <CalendarButton variant="secondary" type="button" className={[styles.rvSecBtn, styles.finCabSec].join(' ')} disabled={calcLoading} onClick={() => setShowPagModal(true)}>
                      {tr('+ Registrar pagamento')}
                    </CalendarButton>
                  )}
                </div>

                {/* Responsável do grupo (obrigatório) — identifica o grupo na lista e ao
                    vincular novas reservas. O registro de pagamento fica ao lado dele. */}
                {totalAptos > 1 && comPag && (
                  <div className={styles.respLinha}>
                    <FormField label={<>{tr('Responsável pelo grupo')}<i className={styles.glReq}> *</i></>}>
                      <Input placeholder={tr('Nome de quem responde pelo grupo')} aria-label={tr('Nome do responsável')}
                        value={grupoResponsavel}
                        onChange={(e) => setGrupoResponsavel(e.target.value.toUpperCase())} />
                    </FormField>
                    <CalendarButton variant="secondary" type="button" className={styles.rvSecBtn} disabled={calcLoading} onClick={() => setShowPagModal(true)}>
                      {tr('+ Registrar pagamento')}
                    </CalendarButton>
                  </div>
                )}

                {/* Uma linha por apartamento — as diárias ficam no card de cada um */}
                {displayPeriodos.flatMap((p, pi) => p.rooms.map((q) => {
                  const rKey = `${q}_${pi}`;
                  return (
                    <div key={rKey} className={styles.finLinha}>
                      <span className={styles.finLinhaTxt}>
                        {tr('Apartamento')} {fmtRoom(parseInt(q))}
                      </span>
                      <b>
                        {calcLoading && !precosCalc[rKey]
                          ? <span className={styles.sk} style={{ width: 72, display: 'inline-block' }} />
                          : fmtBRL(precosCalc[rKey]?.valor_total ?? 0)}
                      </b>
                    </div>
                  );
                }))}

                <hr className={styles.finSep} />
                <div className={[styles.finLinha, styles.finTotal].join(' ')}>
                  <span>{tr('Total')}</span>
                  <b>{calcLoading ? <span className={styles.sk} style={{ width: 90, height: 16, display: 'inline-block' }} /> : fmtBRL(grandTotal)}</b>
                </div>

                {comPag && totalPago > 0.005 && (
                  <div className={[styles.finLinha, styles.finPago].join(' ')}><span>{tr('Pago')}</span><b>{fmtBRL(totalPago)}</b></div>
                )}

                {comPag && grandTotal > 0 && (
                  <div className={styles.finProg}>
                    <div className={styles.finProgBarra}><span style={{ width: `${pct}%` }} /></div>
                    <div className={styles.finProgLeg}>
                      <span>{pct}%</span>
                      <span>{tr('Total de {{total}}', { total: fmtBRL(grandTotal) })}</span>
                    </div>
                  </div>
                )}
                {comPag && (quitado ? (
                  <p className={styles.finQuitado}><Check size={15} /> {tr('Pago integralmente')}</p>
                ) : pendente > 0.005 && (
                  <div className={styles.finPendGrande}><span>{tr('Pendente')}</span><b>{fmtBRL(pendente)}</b></div>
                ))}
              </aside>
              );
            })()}

            {perRoomPag && totalAptos > 1 && (
              <div className={styles.respSolo}>
                <FormField label={<>{tr('Responsável pelo grupo')}<i className={styles.glReq}> *</i></>}>
                  <Input placeholder={tr('Nome de quem responde pelo grupo')} aria-label={tr('Nome do responsável')}
                    value={grupoResponsavel}
                    onChange={(e) => setGrupoResponsavel(e.target.value.toUpperCase())} />
                </FormField>
              </div>
            )}

            {!perRoomPag && !isOrcamento && !isSolicitacao && pagUnico.length > 0 && (
              <div className={[styles.rcSection, styles.criarPagSec].join(' ')}>
                <div className={styles.rcSectionHead}><span className={styles.rcSectionLabel}>{tr('Pagamentos')}</span></div>
                <TabelaPagamentosCriar lista={pagUnico} tiposPagamento={tiposPagamento}
                  onRemover={(pg) => setPagUnico((prev) => prev.filter((x) => x._localId !== pg._localId))} />
              </div>
            )}

            {/* ── Períodos + quartos + hóspedes ── */}
            {displayPeriodos.map((p, pi) => {
              const ci = p.checkin ? formatDate(p.checkin) : checkinStr;
              const co = p.checkout ? formatDate(p.checkout) : checkoutStr;
              const d2 = ci && co ? diffDays(ci, co) : 0;
              const pPessoas = p.rooms.reduce((acc, q) => acc + (
                ((isOrcSemCadastro ? p.roomHospedesOrc : p.roomHospedes) || {})[q]?.length ?? 0
              ), 0);
              return (
                <div key={pi} className={styles.step3PeriodoBlock}>
                  {/* Período + seus apartamentos no mesmo card; o cabeçalho fica fixo no topo */}
                  <div className={styles.step3PeriodoCard}>
                    <div className={styles.step3PeriodoHead}>
                    {periodoMode === 'multiplos' && (
                      <span className={styles.step3PeriodoBandLabel}>{tr('Período')} {pi + 1}</span>
                    )}
                    <div className={styles.rcPeriodRow}>
                      <div className={styles.ovDateCell}>
                        <div className={styles.ovDateLabel}>{tr('Check-in')}</div>
                        <div className={styles.ovDateValue}>{fmtDateBR(ci)}</div>
                      </div>
                      <div className={styles.ovDateArrow}>
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                          <line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" />
                        </svg>
                      </div>
                      <div className={[styles.ovDateCell, styles.ovDateCellRight].join(' ')}>
                        <div className={styles.ovDateLabel}>{tr('Check-out')}</div>
                        <div className={styles.ovDateValue}>{fmtDateBR(co)}</div>
                      </div>
                    </div>
                    </div>
                    <div className={styles.step3PeriodoRooms}>
                  {p.rooms.map((q) => {
                    const qHosp    = (p.roomHospedes || {})[q] || [];
                    const qHospOrc = (p.roomHospedesOrc || {})[q] || [];
                    const rKey   = `${q}_${pi}`;
                    const rCalc  = precosCalc[rKey];
                    const rPags  = quartosPag[rKey] || [];
                    // Pago/Pendente deste apartamento (só existem no pagamento por quarto).
                    const rPago = rPags
                      .filter((pg) => !isPagamentoPendente(formaDoPag(pg)))
                      .reduce((s, pg) => s + (pg.valor ?? 0), 0);
                    const rPend = Math.max(0, (rCalc?.valor_total ?? 0) - rPago);
                    // "2 adultos · 1 criança" — repetido em cada linha de diária.
                    const rHosp     = isOrcSemCadastro ? qHospOrc : qHosp;
                    const nAdultos  = rHosp.filter((h) => { const a = calcAge(h.dataNascimento); return a === null || a >= 18; }).length;
                    const nCriancas = rHosp.length - nAdultos;
                    const guestLabel = [
                      nAdultos  ? `${nAdultos} ${nAdultos === 1 ? tr('adulto') : tr('adultos')}`       : '',
                      nCriancas ? `${nCriancas} ${nCriancas === 1 ? tr('criança') : tr('crianças')}`   : '',
                    ].filter(Boolean).join(' · ');
                    // Uma única diária que já vale o total: a linha da diária ("Diária ··· R$ 120,00")
                    // repete o valor, então o "Total" é omitido. Com desconto que muda o total,
                    // mais de uma diária ou qualquer outro valor, o Total volta a aparecer.
                    const detalhesR   = rCalc?.detalhes || [];
                    const adjR        = priceAdj[rKey];
                    const valorUnicoR = detalhesR.length === 1
                      ? (adjR?.mode === 'diaria'
                          ? Math.max(0, Math.round((Number(adjR.value) || 0) * 100) / 100)
                          : (detalhesR[0].valor_final ?? 0))
                      : null;
                    const rTotalCalc    = rCalc?.valor_total ?? 0;
                    // Pagamento único é acerto do grupo: o apartamento só fica verde
                    // quando ele mesmo foi quitado, no modo por quarto.
                    const quartoQuitado = perRoomPag && rTotalCalc > 0 && rPago >= rTotalCalc - 0.005;
                    const totalRedundante = valorUnicoR !== null
                      && Math.abs((rCalc?.valor_total ?? 0) - valorUnicoR) < 0.005;
                    const aberto = !!roomOpen[rKey];
                    return (
                      <div key={q} className={[styles.step3RoomRow, aberto ? styles.step3RoomRowOpen : ''].join(' ')}>

                        {/* Cabeçalho — botão de expandir à esquerda, ações à direita */}
                        <div className={styles.rcHead}>
                          <div className={styles.rcHeadLeft}>
                            <div className={styles.rcHeadTop}>
                              <button type="button" className={styles.rcToggleBtn}
                                title={aberto ? tr('Ocultar detalhes') : tr('Mostrar detalhes')}
                                aria-expanded={aberto}
                                onClick={() => setRoomOpen((prev) => ({ ...prev, [rKey]: !prev[rKey] }))}>
                                <ChevronDown size={16} className={aberto ? styles.rcToggleOpen : undefined} />
                              </button>
                              <span className={styles.rcTitle}>{tr('Apartamento')} {fmtRoom(parseInt(q))}</span>
                            </div>
                          </div>
                          {/* Recolhido: o total do apartamento fica à direita */}
                          {!aberto && rCalc && (
                            <span className={styles.rcHeadTotal}>{fmtBRL(rCalc.valor_total ?? 0)}</span>
                          )}
                          {/* Ações só aparecem com o apartamento expandido */}
                          {aberto && (
                            <div className={styles.rcHeadActions}>
                              <CalendarButton variant="secondary" type="button" className={styles.rvSecBtn}
                                disabled={!rCalc}
                                onClick={() => setAdjModalKey(rKey)}>
                                {priceAdj[rKey] ? tr('Desconto aplicado') : tr('+ Desconto')}
                              </CalendarButton>
                            </div>
                          )}
                        </div>

                        {aberto && (<>
                        {/* Hóspedes — sem linha antes das diárias */}
                        <div className={[styles.rcSection, styles.rcSectionNoLine].join(' ')}>
                          {(isOrcSemCadastro ? qHospOrc : qHosp).length > 0
                            ? <HospedesResumo lista={isOrcSemCadastro ? qHospOrc : qHosp} rotuloTitular={isSolicitacao ? tr('Solicitante') : tr('Titular')} />
                            : <div className={styles.pagEmpty}>{tr('Sem hóspedes vinculados')}</div>}
                        </div>

                        {/* Diárias — uma linha por diária, sem repetir o detalhamento */}
                        {(rCalc || calcLoading) && (
                          <div className={[styles.rcSection, styles.rcSectionNoLine].join(' ')}>
                            {calcLoading && !rCalc && (
                              <div className={styles.rcSectionLabel}>{tr('Calculando…')}</div>
                            )}

                            {/* Pagamento por apartamento: resumo financeiro do quarto e, abaixo, os pagamentos */}
                            {perRoomPag && rCalc && (<>
                              {renderRoomResumo(rCalc, rKey, guestLabel, rPago, () => { setShowPagModalRoom(rKey); setShowPagModal(true); })}
                              {rPags.length > 0 && (
                                <div className={styles.criarPagQuarto}>
                                  <div className={styles.rcSectionHead}><span className={styles.rcSectionLabel}>{tr('Pagamentos')}</span></div>
                                  <TabelaPagamentosCriar lista={rPags} tiposPagamento={tiposPagamento}
                                    onRemover={(pg) => setQuartosPag((prev) => ({ ...prev, [rKey]: (prev[rKey] || []).filter((x) => x._localId !== pg._localId) }))} />
                                </div>
                              )}
                            </>)}

                            {/* Diárias logo acima dos totais */}
                            {!perRoomPag && rCalc && renderRoomDiarias(rCalc, rKey, guestLabel, quartoQuitado)}

                            {/* Totais. O valor já pago aparece na lista de pagamentos acima,
                                então aqui só Total + Pendente (ou "Total pago" se quitado). */}
                            {!perRoomPag && rCalc && (() => {
                              const rTotal  = rCalc.valor_total ?? 0;
                              const quitado = perRoomPag && rPago > 0 && rPend < 0.005;
                              // Quitado com diária única que vale o total: pagamento + diária já contam tudo.
                              const showQuitado = quitado && !totalRedundante;
                              const showTotal   = !quitado && !totalRedundante;
                              const showPend    = !quitado && perRoomPag;
                              if (!showQuitado && !showTotal && !showPend) return null;
                              return (
                                <div className={styles.rcResumoList}>
                                  {showQuitado && (
                                    <div className={[styles.rcResumoRow, styles.rcResumoGreen].join(' ')}>
                                      <span>{tr('Total pago')}</span><span>{fmtBRL(rPago)}</span>
                                    </div>
                                  )}
                                  {showTotal && (
                                    <div className={styles.rcResumoRow}>
                                      <span>{tr('Total')}</span><span>{fmtBRL(rTotal)}</span>
                                    </div>
                                  )}
                                  {showPend && (
                                    <div className={[styles.rcResumoRow, styles.rcResumoDanger].join(' ')}>
                                      <span>{tr('Pendente')}</span><span>{fmtBRL(rPend)}</span>
                                    </div>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        )}

                        {/* Observação */}
                        {obsOpen[rKey] || quartosObs[rKey] ? (
                          <div className={styles.rcSection}>
                            <textarea className={styles.obsTextarea} rows={2}
                              placeholder={tr('Observação para este apartamento (opcional)...')} aria-label={tr('Observação')}
                              value={quartosObs[rKey] || ''}
                              onChange={(e) => setQuartosObs((prev) => ({ ...prev, [rKey]: e.target.value }))} />
                          </div>
                        ) : (
                          <div className={styles.rcObsToggleLinha}>
                            <CalendarButton variant="secondary" type="button" className={styles.rvSecBtn}
                              onClick={() => setObsOpen((prev) => ({ ...prev, [rKey]: true }))}>
                              {tr('+ Adicionar observação')}
                            </CalendarButton>
                          </div>
                        )}
                        </>)}
                      </div>
                    );
                  })}
                    </div>{/* end step3PeriodoRooms */}
                  </div>{/* end step3PeriodoCard */}
                </div>
              );
            })}

            </>)}
          </div>
        );
      })()}

      </div>{/* end scrollable step content */}
      </div>{/* end outer flex column */}

      {/* Payment modal */}
      {(() => {
        const grandTotalModal = Object.values(precosCalc).reduce((s, c) => s + (c?.valor_total ?? 0), 0);
        // showPagModalRoom holds the composite rKey `${roomId}_${periodoIdx}` (per-room mode)
        const [roomId, roomPi] = showPagModalRoom != null ? showPagModalRoom.split('_') : [null, null];
        let pagVTotal, pagVPago;
        const formaDoPag = (p) => p.formaPagamento ?? p.tipo_pagamento?.descricao
          ?? tiposPagamento.find((t) => t.id === p.tipo_pagamento?.id)?.descricao;
        const somaPagos = (arr) => arr.filter((p) => !isPagamentoPendente(formaDoPag(p))).reduce((s, p) => s + (p.valor ?? 0), 0);
        if (pagModo === 'unico') {
          pagVTotal = grandTotalModal || null;
          pagVPago  = somaPagos(pagUnico);
        } else {
          pagVTotal = showPagModalRoom != null ? (precosCalc[showPagModalRoom]?.valor_total ?? null) : null;
          pagVPago  = showPagModalRoom != null
            ? somaPagos(quartosPag[showPagModalRoom] || [])
            : null;
        }
        const fecharPagCriar = () => { setShowPagModal(false); setShowPagModalRoom(null); };
        return showPagModal && (
          <GavetaLado onClose={fecharPagCriar}
            title={<><DollarSign size={15} /> {tr('Registrar pagamento')}{roomId !== null ? ` · ${tr('Apartamento')} ${fmtRoom(parseInt(roomId))}` : ''}</>}>
          <PaymentModal
            inline compacto
            open={showPagModal}
            onClose={fecharPagCriar}
            onConfirm={addPagamento}
            tiposPagamento={tiposPagamento}
            titularNome={(() => {
              if (roomId === null) return allHospedes[0]?.nome || null;
              if (periodoMode === 'multiplos') {
                return periodos[Number(roomPi)]?.roomHospedes?.[roomId]?.[0]?.nome || allHospedes[0]?.nome || null;
              }
              return (quartoHospedes[roomId] || [])[0]?.nome || allHospedes[0]?.nome || null;
            })()}
            lastPayerName={(() => {
              const pool = pagModo === 'unico'
                ? pagUnico
                : (quartosPag[showPagModalRoom] || []);
              return pool.at(-1)?.nome_pagador ?? null;
            })()}
            quartoNumero={roomId !== null ? fmtRoom(parseInt(roomId)) : null}
            canAplicarDesconto={false}
            valorTotal={pagVTotal}
            valorPago={pagVPago}
          />
          </GavetaLado>
        );
      })()}
    </JanelaGaveta>
  );
}
