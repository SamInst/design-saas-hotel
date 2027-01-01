import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Minus, Plus, Loader2 } from 'lucide-react';
import { DatePicker } from '../../../../components/ui/DatePicker';
import { TimePicker } from '../../../../components/ui/TimePicker';
import { funcionarioApi, hospedagemApi, itemApi, recepcaoApi, reservaApi } from '../../../../services/api';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { fmtBRL, fmtRoom } from '../../utils/formatters';
import { fmtDateBR, formatDate } from '../../utils/dateUtils';
import { descricaoConsumo, resumoConsumo } from '../../utils/consumo';
import { totalComConsumo } from '../../utils/saldo';
import { paraBr, paraIso } from '../../utils/manutencao';

const comoData = (iso) => (iso.slice(0, 10) ? new Date(`${iso.slice(0, 10)}T00:00:00`) : null);

function DataHora({ rotulo, valor, onChange, minimo }) {
  const [data = '', hora = ''] = valor.split('T');
  return (
    <fieldset className={styles.qAcaoDataHora}>
      <legend>{rotulo}</legend>
      <DatePicker sobrio mode="single" value={comoData(valor)} minDate={minimo ? comoData(minimo) : undefined} placeholder={tr('Data')}
        onChange={(d) => onChange(d ? `${formatDate(d)}T${hora || '12:00'}` : '')} />
      <TimePicker value={hora} onChange={(h) => data && onChange(`${data}T${h}`)} disabled={!data} label={`${rotulo}: ${tr('Hora')}`} />
    </fieldset>
  );
}

const TITULOS = {
  consumo: tr('Adicionar consumo'),
  finalizar: tr('Finalizar hospedagem'),
  cancelar: tr('Cancelar hospedagem'),
  limpeza: tr('Acionar limpeza'),
  cancelarReserva: tr('Cancelar reserva'),
  manutencao: tr('Agendar manutenção'),
};

export function AcaoEstadia({ tipo, numero, reserva, quarto, manutencao, tiposPagamento = [], onClose, onFeito, onNotify }) {
  const [salvando, setSalvando] = useState(false);
  const [funcs, setFuncs] = useState([]);
  const [funcId, setFuncId] = useState('');
  const [texto, setTexto] = useState(manutencao?.descricao ?? '');
  const [responsavel, setResponsavel] = useState(manutencao?.nome_responsavel ?? '');
  const [inicio, setInicio] = useState(() => (manutencao ? paraIso(manutencao.data_hora_inicio ?? manutencao.data_hora_registro) : `${formatDate(new Date())}T${new Date().toTimeString().slice(0, 5)}`));
  const [fim, setFim] = useState(() => paraIso(manutencao?.data_hora_fim));
  const [bloqueia, setBloqueia] = useState(manutencao?.bloqueia !== false);
  const titulo = manutencao ? tr('Editar manutenção') : TITULOS[tipo];
  const [falha, setFalha] = useState('');
  const [estoque, setEstoque] = useState([]);
  const [origem, setOrigem] = useState('quarto');
  const [categoria, setCategoria] = useState('');
  const [carrinho, setCarrinho] = useState({});
  const [pag, setPag] = useState({ tipo: '', local: '', nome: reserva?.titularNome ?? '' });
  const [pessoal, setPessoal] = useState(false);
  const soPagar = tipo === 'pagarConsumo';
  const [pagando, setPagando] = useState(soPagar);
  const voltar = soPagar ? onClose : () => setPagando(false);

  const [grupoPendente, setGrupoPendente] = useState(null);

  useEffect(() => {
    if (tipo === 'finalizar' && reserva?.grupo_id != null) {
      hospedagemApi.resumoGrupo(reserva.grupo_id).then((g) => setGrupoPendente(g?.pendente ?? 0)).catch((e) => onNotify(e.message, 'error'));
    }
    if (tipo === 'finalizar' || tipo === 'limpeza') {
      funcionarioApi.listar({ size: 100 })
        .then((r) => setFuncs(r?.content ?? (Array.isArray(r) ? r : [])))
        .catch((e) => onNotify(e.message, 'error'));
    }
    if (tipo === 'consumo') {
      itemApi.estoque().then((r) => setEstoque(r?.categorias ?? [])).catch((e) => onNotify(e.message, 'error'));
    }
  }, [tipo]);

  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape' && !document.querySelector('[data-datepicker-pop]')) { e.stopPropagation(); if (salvando) return; if (pagando) voltar(); else onClose(); } };
    window.addEventListener('keydown', esc, true);
    return () => window.removeEventListener('keydown', esc, true);
  }, [onClose, salvando, pagando]);

  const sv = quarto?.servico;
  const servico = sv && reserva && String(sv.id) === String(reserva.id) ? sv : null;
  const pendente = grupoPendente
    ?? servico?.pagamentoPendente
    ?? Math.max(0, totalComConsumo(reserva) - (reserva?.totalPago ?? 0));
  const antecipado = reserva && reserva.dataFim > formatDate(new Date());

  const disponiveis = origem === 'quarto'
    ? (quarto?.minibar ?? []).map((m) => ({ id: m.produtoId, nome: m.nome, preco: m.preco ?? 0, max: m.qtdAtual ?? 0 }))
    : (estoque.find((c) => String(c.id) === categoria)?.itens ?? []).map((i) => ({ id: i.id, nome: i.descricao ?? i.nome, preco: i.valor_venda ?? i.preco ?? 0, max: i.quantidade ?? Infinity }));
  const itens = Object.values(carrinho);
  const total = itens.reduce((s, i) => s + i.preco * i.qtd, 0);
  const aQuitar = soPagar ? resumoConsumo(reserva?.consumos ?? []).grupos.pendente : [];
  const cobrados = soPagar ? aQuitar.map((c) => ({ nome: c.descricao, qtd: c.quantidade, preco: c.valorUnitario })) : itens;
  const valorPagar = soPagar
    ? Math.min(aQuitar.reduce((s, c) => s + c.valorTotal, 0), reserva?.grupo_id != null ? Infinity : Math.max(0, totalComConsumo(reserva) - (reserva?.totalPago ?? 0)))
    : total;
  const chave = (i) => `${origem}-${i.id}`;
  const descricaoPag = [descricaoConsumo(numero, pag.nome, cobrados), pag.local].filter(Boolean).join(' · ');
  const mudar = (i, qtd) => setCarrinho((c) => {
    const novo = { ...c };
    if (qtd <= 0) delete novo[chave(i)];
    else novo[chave(i)] = { ...i, origem, qtd: Math.min(qtd, i.max) };
    return novo;
  });

  const invalido = ((tipo === 'cancelar' || tipo === 'cancelarReserva' || tipo === 'manutencao') && !texto.trim())
    || (tipo === 'finalizar' && reserva?.grupo_id != null && grupoPendente == null)
    || (tipo === 'manutencao' && (!inicio || !fim || fim <= inicio))
    || (tipo === 'consumo' && (!itens.length || !reserva?.id))
    || (soPagar && (!aQuitar.length || valorPagar <= 0));
  const pagInvalido = !pag.tipo || !pag.nome.trim();

  const confirmar = async (e) => {
    e.preventDefault();
    const limpeza = { funcionario: funcId ? { id: Number(funcId) } : undefined };
    setSalvando(true);
    setFalha('');
    try {
      let msg;
      if (soPagar) {
        await recepcaoApi.pagarConsumos(reserva.id, {
          pagamento: { tipo_pagamento: { id: Number(pag.tipo) }, valor: valorPagar, nome_pagador: pag.nome.trim(), descricao: descricaoPag },
          consumo_ids: aQuitar.map((c) => c.id),
        });
        msg = tr('Pagamento registrado!');
      } else if (tipo === 'consumo') {
        await recepcaoApi.adicionarConsumos(reserva.id, {
          ...(pagando && { pagamento: { tipo_pagamento: { id: Number(pag.tipo) }, valor: total, nome_pagador: pag.nome.trim(), descricao: descricaoPag } }),
          itens: itens.map((i) => ({
            item: { id: i.id },
            quantidade: i.qtd,
            despesa_pessoal: pessoal,
            ...(i.origem === 'quarto' && { quarto: { id: Number(numero) } }),
          })),
        });
        msg = tr('Consumo adicionado.');
      } else if (tipo === 'finalizar') {
        await (pendente > 0 ? hospedagemApi.finalizarPendente(reserva.id) : hospedagemApi.finalizar(reserva.id));
        try {
          await recepcaoApi.acionarLimpeza(Number(numero), limpeza);
          msg = tr('Hospedagem finalizada. Quarto em limpeza.');
        } catch (erro) {
          msg = `${tr('Hospedagem finalizada, mas a limpeza não foi acionada:')} ${erro.message}`;
        }
      } else if (tipo === 'cancelar') {
        await hospedagemApi.cancelar(reserva.id, { fk_hospedagem: reserva.id, motivo_cancelamento: texto.trim() });
        msg = tr('Hospedagem cancelada.');
      } else if (tipo === 'cancelarReserva') {
        await reservaApi.cancelar(reserva.id, texto.trim());
        msg = tr('Reserva cancelada.');
      } else if (tipo === 'limpeza') {
        await recepcaoApi.acionarLimpeza(Number(numero), limpeza);
        msg = tr('Limpeza acionada.');
      } else if (manutencao) {
        await recepcaoApi.atualizarManutencao(manutencao.id, { id: manutencao.id, quarto: { id: Number(numero) }, nome_responsavel: responsavel.trim(), descricao: texto.trim(), data_hora_inicio: paraBr(inicio), data_hora_fim: paraBr(fim), ativo: true, bloqueia });
        msg = tr('Manutenção atualizada.');
      } else {
        await recepcaoApi.criarManutencao({ quarto: { id: Number(numero) }, nome_responsavel: responsavel.trim() || undefined, descricao: texto.trim(), data_hora_inicio: paraBr(inicio), data_hora_fim: paraBr(fim), bloqueia });
        msg = tr('Manutenção agendada.');
      }
      onNotify(msg);
      await onFeito(tipo);
    } catch (erro) {
      setFalha(erro.message);
      setSalvando(false);
    }
  };

  return createPortal(
    <div className={styles.quadro}>
      {!soPagar && <div className={styles.qAcaoVeu} onMouseDown={(e) => { if (e.target === e.currentTarget && !salvando) onClose(); }}>
        <form className={styles.qAcao} inert={pagando ? '' : undefined} data-tema={tipo} role="dialog" aria-modal="true" aria-label={titulo} onSubmit={confirmar} aria-busy={salvando}>
          <header className={styles.qAptoCab}>
            <div><h2>{titulo}</h2><span>{tr('Apartamento')} {fmtRoom(Number(numero))}{reserva?.titularNome ? ` · ${reserva.titularNome}` : ''}</span></div>
            <button type="button" autoFocus disabled={salvando} onClick={onClose} aria-label={tr('Fechar')}><X size={18} aria-hidden="true" /></button>
          </header>
          <fieldset className={[styles.qAptoCorpo, styles.qAcaoCampos].join(' ')} disabled={salvando} inert={salvando ? '' : undefined}>
            {tipo === 'finalizar' && (
              <>
                {antecipado && <p className={styles.qAptoAviso}>{tr('Saída antecipada: a saída prevista é {{data}}.', { data: fmtDateBR(reserva.dataFim) })}</p>}
                {pendente > 0 && <p className={styles.qAptoAviso}>{tr('Há {{valor}} em aberto. Para receber antes, feche esta janela e use Receber pagamento.', { valor: fmtBRL(pendente) })}</p>}
              </>
            )}
            {(tipo === 'finalizar' || tipo === 'limpeza') && (
              <label className={styles.qAcaoCampo}>{tr('Responsável pela limpeza (opcional)')}
                <select value={funcId} onChange={(e) => setFuncId(e.target.value)}>
                  <option value="">{tr('Selecione...')}</option>
                  {funcs.map((f) => <option key={f.id} value={f.id}>{f.pessoa?.nome ?? f.nome}</option>)}
                </select>
              </label>
            )}
            {tipo === 'manutencao' && (
              <label className={styles.qAcaoCampo}>{tr('Responsável (opcional)')}
                <input value={responsavel} onChange={(e) => setResponsavel(e.target.value)} />
              </label>
            )}
            {tipo === 'manutencao' && (
              <>
                <DataHora rotulo={tr('Início')} valor={inicio} onChange={setInicio} />
                <DataHora rotulo={tr('Término')} valor={fim} onChange={setFim} minimo={inicio} />
                {fim && fim <= inicio && <p className={styles.qAptoAviso} role="alert">{tr('O término deve ser depois do início.')}</p>}
                <label className={styles.qAcaoMarca}>
                  <input type="checkbox" checked={bloqueia} onChange={(e) => setBloqueia(e.target.checked)} />
                  <span><b>{tr('Bloqueia o quarto para uso')}</b><small>{bloqueia ? tr('Não será possível reservar no período.') : tr('O quarto continua disponível para reservas.')}</small></span>
                </label>
              </>
            )}
            {(tipo === 'manutencao' || tipo === 'cancelar' || tipo === 'cancelarReserva') && (
              <label className={styles.qAcaoCampo}>{tipo !== 'manutencao' ? tr('Motivo do cancelamento') : tr('Descrição do problema')}
                <textarea rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} />
              </label>
            )}
            {tipo === 'consumo' && (
              <>
                <div className={[styles.qAptoFiltros, styles.qAcaoDois].join(' ')} role="group" aria-label={tr('Origem do item')}>
                  {[['quarto', tr('Do quarto')], ['estoque', tr('Do estoque')]].map(([id, rotulo]) => (
                    <button key={id} type="button" aria-pressed={origem === id} onClick={() => setOrigem(id)}>{rotulo}</button>
                  ))}
                </div>
                {origem === 'estoque' && (
                  <label className={styles.qAcaoCampo}>{tr('Categoria')}
                    <select value={categoria} onChange={(e) => setCategoria(e.target.value)}>
                      <option value="">{tr('Selecione...')}</option>
                      {estoque.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                    </select>
                  </label>
                )}
                <ul className={styles.qAptoItens}>
                  {disponiveis.map((i) => {
                    const qtd = carrinho[chave(i)]?.qtd ?? 0;
                    return (
                      <li key={i.id}>
                        <span><b>{i.nome}</b><small>{fmtBRL(i.preco)}{Number.isFinite(i.max) ? ` · ${i.max} ${tr('un. disp.')}` : ''}</small></span>
                        <span />
                        <span className={styles.qAcaoQtd}>
                          <button type="button" disabled={!qtd} onClick={() => mudar(i, qtd - 1)} aria-label={`${tr('Diminuir')}: ${i.nome}`}><Minus size={15} aria-hidden="true" /></button>
                          <b>{qtd}</b>
                          <button type="button" disabled={qtd >= i.max} onClick={() => mudar(i, qtd + 1)} aria-label={`${tr('Aumentar')}: ${i.nome}`}><Plus size={15} aria-hidden="true" /></button>
                        </span>
                      </li>
                    );
                  })}
                </ul>
                <label className={styles.qAcaoMarca}>
                  <input type="checkbox" checked={pessoal} onChange={(e) => setPessoal(e.target.checked)} />
                  <span><b>{tr('Despesa pessoal')}</b><small>{tr('Não é cobrada do hóspede.')}</small></span>
                </label>
              </>
            )}
            {falha && <p className={styles.qAptoAviso} role="alert">{falha}</p>}
          </fieldset>
          <footer className={styles.qAptoRodape}>
            <span>{tipo === 'consumo' ? `${tr('Total')}: ${fmtBRL(total)}` : ''}</span>
            <button type="submit" className={[styles.qBtn, tipo === 'consumo' && !pessoal ? '' : styles.qBtnPrim, tipo === 'cancelar' || tipo === 'cancelarReserva' ? styles.qAcaoPerigo : ''].join(' ')} disabled={salvando || invalido}>
              {salvando && <Loader2 size={15} className={styles.spin} aria-hidden="true" />}
              {salvando ? tr('Salvando…') : tipo === 'finalizar' && pendente > 0 ? tr('Finalizar com pagamento pendente') : manutencao ? tr('Salvar alterações') : tipo === 'consumo' ? (pessoal ? tr('Registrar despesa') : tr('Lançar na conta')) : titulo}
            </button>
            {tipo === 'consumo' && !pessoal && (
              <button type="button" className={[styles.qBtn, styles.qBtnPrim].join(' ')} disabled={salvando || invalido} onClick={() => { setFalha(''); setPagando(true); }}>{tr('Pagar agora')}</button>
            )}
          </footer>
        </form>
      </div>}
      {pagando && (
        <div className={styles.qAcaoVeu}>
          <form className={[styles.qAcao, styles.qAcaoAlto].join(' ')} role="dialog" aria-modal="true" aria-label={tr('Pagamento do consumo')} onSubmit={confirmar} aria-busy={salvando}>
            <header className={styles.qAptoCab}>
              <div><h2>{tr('Pagamento do consumo')}</h2><span>{tr('Apartamento')} {fmtRoom(Number(numero))}{reserva?.titularNome ? ` · ${reserva.titularNome}` : ''}</span></div>
              <button type="button" autoFocus disabled={salvando} onClick={voltar} aria-label={tr('Voltar')}><X size={18} aria-hidden="true" /></button>
            </header>
            <fieldset className={[styles.qAptoCorpo, styles.qAcaoCampos].join(' ')} disabled={salvando}>
              <div className={styles.qAcaoPag}>
                <label className={styles.qAcaoCampo} data-largo="">{tr('Valor')}
                  <input readOnly value={fmtBRL(valorPagar)} />
                </label>
                <label className={styles.qAcaoCampo}>{tr('Tipo de pagamento')}
                  <select value={pag.tipo} onChange={(e) => setPag({ ...pag, tipo: e.target.value })}>
                    <option value="">{tr('Selecione...')}</option>
                    {tiposPagamento.map((t) => <option key={t.id} value={t.id}>{t.descricao}</option>)}
                  </select>
                </label>
                <label className={styles.qAcaoCampo}>{tr('Local')}
                  <select value={pag.local} onChange={(e) => setPag({ ...pag, local: e.target.value })}>
                    <option value="">{tr('Selecionar')}</option>
                    <option value={tr('Pagamento presencial')}>{tr('Pagamento presencial')}</option>
                    <option value={tr('Pagamento on-line')}>{tr('Pagamento on-line')}</option>
                  </select>
                </label>
                <label className={styles.qAcaoCampo} data-largo="">{tr('Nome do pagador')}
                  <input value={pag.nome} onChange={(e) => setPag({ ...pag, nome: e.target.value.toUpperCase() })} />
                </label>
                <label className={styles.qAcaoCampo} data-largo="">{tr('Descrição')}
                  <textarea readOnly rows={3} value={descricaoConsumo(numero, pag.nome, cobrados)} />
                </label>
              </div>
              {falha && <p className={styles.qAptoAviso} role="alert">{falha}</p>}
            </fieldset>
            <footer className={styles.qAptoRodape}>
              <button type="button" className={styles.qBtn} disabled={salvando} onClick={voltar}>{tr('Voltar')}</button>
              <button type="submit" className={[styles.qBtn, styles.qBtnPrim].join(' ')} disabled={salvando || invalido || pagInvalido}>
                {salvando && <Loader2 size={15} className={styles.spin} aria-hidden="true" />}
                {salvando ? tr('Salvando…') : tr('Confirmar pagamento')}
              </button>
            </footer>
          </form>
        </div>
      )}
    </div>,
    document.getElementById('root'),
  );
}
