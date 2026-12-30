import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Minus, Plus, Loader2 } from 'lucide-react';
import { DatePicker } from '../../../../components/ui/DatePicker';
import { TimePicker } from '../../../../components/ui/TimePicker';
import { funcionarioApi, hospedagemApi, itemApi, recepcaoApi } from '../../../../services/api';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { fmtBRL, fmtRoom } from '../../utils/formatters';
import { fmtDateBR, formatDate } from '../../utils/dateUtils';
import { paraBr } from '../../utils/manutencao';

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
  manutencao: tr('Agendar manutenção'),
};

export function AcaoEstadia({ tipo, numero, reserva, quarto, tiposPagamento = [], onClose, onFeito, onNotify }) {
  const [salvando, setSalvando] = useState(false);
  const [funcs, setFuncs] = useState([]);
  const [funcId, setFuncId] = useState('');
  const [texto, setTexto] = useState('');
  const [responsavel, setResponsavel] = useState('');
  const [inicio, setInicio] = useState(() => `${formatDate(new Date())}T${new Date().toTimeString().slice(0, 5)}`);
  const [fim, setFim] = useState('');
  const [bloqueia, setBloqueia] = useState(true);
  const [falha, setFalha] = useState('');
  const [estoque, setEstoque] = useState([]);
  const [origem, setOrigem] = useState('quarto');
  const [categoria, setCategoria] = useState('');
  const [carrinho, setCarrinho] = useState({});
  const [pag, setPag] = useState({ modo: 'conta', tipo: '', nome: reserva?.titularNome ?? '' });

  useEffect(() => {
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
    const esc = (e) => { if (e.key === 'Escape' && !document.querySelector('[data-datepicker-pop]')) { e.stopPropagation(); if (!salvando) onClose(); } };
    window.addEventListener('keydown', esc, true);
    return () => window.removeEventListener('keydown', esc, true);
  }, [onClose, salvando]);

  const sv = quarto?.servico;
  const servico = sv && reserva && String(sv.id) === String(reserva.id) ? sv : null;
  const diaria = servico?.diarias?.find((d) => d.num === servico.diariaAtual) ?? servico?.diarias?.[servico.diarias.length - 1];
  const pendente = servico?.pagamentoPendente
    ?? Math.max(0, (reserva?.valorTotal ?? 0) - (reserva?.totalPago ?? 0));
  const antecipado = reserva && reserva.dataFim > formatDate(new Date());

  const disponiveis = origem === 'quarto'
    ? (quarto?.minibar ?? []).map((m) => ({ id: m.produtoId, nome: m.nome, preco: m.preco ?? 0, max: m.qtdAtual ?? 0 }))
    : (estoque.find((c) => String(c.id) === categoria)?.itens ?? []).map((i) => ({ id: i.id, nome: i.descricao ?? i.nome, preco: i.valor_venda ?? i.preco ?? 0, max: i.quantidade ?? Infinity }));
  const itens = Object.values(carrinho);
  const total = itens.reduce((s, i) => s + i.preco * i.qtd, 0);
  const chave = (i) => `${origem}-${i.id}`;
  const mudar = (i, qtd) => setCarrinho((c) => {
    const novo = { ...c };
    if (qtd <= 0) delete novo[chave(i)];
    else novo[chave(i)] = { ...i, qtd: Math.min(qtd, i.max) };
    return novo;
  });

  const invalido = ((tipo === 'cancelar' || tipo === 'manutencao') && !texto.trim())
    || (tipo === 'manutencao' && (!inicio || !fim || fim <= inicio))
    || (tipo === 'consumo' && (!itens.length || !diaria?.id || (pag.modo === 'pago' && (!pag.tipo || !pag.nome.trim()))));

  const confirmar = async (e) => {
    e.preventDefault();
    const limpeza = { funcionario: funcId ? { id: Number(funcId) } : undefined };
    setSalvando(true);
    setFalha('');
    try {
      let msg;
      if (tipo === 'consumo') {
        await recepcaoApi.adicionarConsumos(diaria.id, itens.map((i) => ({
          item: { id: i.id },
          quantidade: i.qtd,
          despesa_pessoal: pag.modo === 'pessoal',
          ...(pag.modo === 'pago' && { pagamento: { tipo_pagamento: { id: Number(pag.tipo) }, valor: i.preco * i.qtd, nome_pagador: pag.nome.trim() } }),
        })));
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
      } else if (tipo === 'limpeza') {
        await recepcaoApi.acionarLimpeza(Number(numero), limpeza);
        msg = tr('Limpeza acionada.');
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
      <div className={styles.qAcaoVeu} onMouseDown={(e) => { if (e.target === e.currentTarget && !salvando) onClose(); }}>
        <form className={styles.qAcao} data-tema={tipo} role="dialog" aria-modal="true" aria-label={TITULOS[tipo]} onSubmit={confirmar} aria-busy={salvando}>
          <header className={styles.qAptoCab}>
            <div><h2>{TITULOS[tipo]}</h2><span>{tr('Apartamento')} {fmtRoom(Number(numero))}{reserva?.titularNome ? ` · ${reserva.titularNome}` : ''}</span></div>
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
            {(tipo === 'manutencao' || tipo === 'cancelar') && (
              <label className={styles.qAcaoCampo}>{tipo === 'cancelar' ? tr('Motivo do cancelamento') : tr('Descrição do problema')}
                <textarea rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} />
              </label>
            )}
            {tipo === 'consumo' && (!diaria?.id ? (
              <p className={styles.qAptoAviso} role="alert">{tr('Diária atual não encontrada.')}</p>
            ) : (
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
                <label className={styles.qAcaoCampo}>{tr('Cobrança')}
                  <select value={pag.modo} onChange={(e) => setPag({ ...pag, modo: e.target.value })}>
                    <option value="conta">{tr('Lançar na conta da hospedagem')}</option>
                    <option value="pago">{tr('Pago agora')}</option>
                    <option value="pessoal">{tr('Despesa pessoal')}</option>
                  </select>
                </label>
                {pag.modo === 'pago' && (
                  <>
                    <label className={styles.qAcaoCampo}>{tr('Forma de pagamento')}
                      <select value={pag.tipo} onChange={(e) => setPag({ ...pag, tipo: e.target.value })}>
                        <option value="">{tr('Selecione...')}</option>
                        {tiposPagamento.map((t) => <option key={t.id} value={t.id}>{t.descricao}</option>)}
                      </select>
                    </label>
                    <label className={styles.qAcaoCampo}>{tr('Nome do pagador')}
                      <input value={pag.nome} onChange={(e) => setPag({ ...pag, nome: e.target.value })} />
                    </label>
                  </>
                )}
              </>
            ))}
            {falha && <p className={styles.qAptoAviso} role="alert">{falha}</p>}
          </fieldset>
          <footer className={styles.qAptoRodape}>
            <span>{tipo === 'consumo' ? `${tr('Total')}: ${fmtBRL(total)}` : ''}</span>
            <button type="submit" className={[styles.qBtn, styles.qBtnPrim, tipo === 'cancelar' ? styles.qAcaoPerigo : ''].join(' ')} disabled={salvando || invalido}>
              {salvando && <Loader2 size={15} className={styles.spin} aria-hidden="true" />}
              {salvando ? tr('Salvando…') : tipo === 'finalizar' && pendente > 0 ? tr('Finalizar com pagamento pendente') : TITULOS[tipo]}
            </button>
          </footer>
        </form>
      </div>
    </div>,
    document.getElementById('root'),
  );
}
