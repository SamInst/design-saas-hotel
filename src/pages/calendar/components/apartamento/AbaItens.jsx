import { useState } from 'react';
import { Plus, Minus, RotateCcw, Package, Loader2, ShoppingCart } from 'lucide-react';
import { itemApi, quartoApi } from '../../../../services/api';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { fmtBRL } from '../../utils/formatters';
import { descricaoConsumo } from '../../utils/consumo';

export function AbaItens({ quarto, tiposPagamento = [], onMudou, onNotify }) {
  const itens = quarto.minibar ?? [];
  const [salvando, setSalvando] = useState(false);
  const [estoque, setEstoque] = useState(null);
  const [novo, setNovo] = useState({ cat: '', item: '', atual: 1, padrao: 3 });
  const [venda, setVenda] = useState(null);
  const faltando = itens.filter((i) => i.qtdAtual < i.qtdBase);

  const executar = async (acao, msg) => {
    setSalvando(true);
    try {
      await acao();
      await onMudou();
      onNotify(msg);
      return true;
    } catch (e) {
      onNotify(e.message, 'error');
      return false;
    } finally {
      setSalvando(false);
    }
  };
  const repor = (lista) => executar(
    () => Promise.all(lista.map((i) => quartoApi.reporItem({ id: i.quartoItemId, quantidade: i.qtdBase - i.qtdAtual }))),
    tr('Itens repostos.'),
  );
  const vender = async (e) => {
    e.preventDefault();
    const { item } = venda;
    const ok = await executar(
      () => itemApi.consumir({
        item: { id: item.produtoId },
        quantidade: venda.qtd,
        despesa_pessoal: false,
        quarto: { id: quarto.id },
        pagamento: { tipo_pagamento: { id: Number(venda.tipo) }, valor: item.preco * venda.qtd, nome_pagador: venda.nome.trim(), descricao: descricaoConsumo(quarto.id, venda.nome, [{ nome: item.nome, qtd: venda.qtd }]) },
      }),
      tr('Venda registrada.'),
    );
    if (ok) setVenda(null);
  };
  const abrirAdicionar = async () => {
    setVenda(null);
    if (estoque) { setEstoque(null); return; }
    try {
      const r = await itemApi.estoque();
      setEstoque(r?.categorias ?? []);
    } catch (e) {
      onNotify(e.message, 'error');
    }
  };
  const adicionar = async (e) => {
    e.preventDefault();
    const ok = await executar(
      () => quartoApi.adicionarItem(quarto.id, { item: { id: Number(novo.item) }, quantidade_atual: Number(novo.atual), quantidade_padrao: Number(novo.padrao) }),
      tr('Item adicionado ao quarto.'),
    );
    if (ok) { setEstoque(null); setNovo({ cat: '', item: '', atual: 1, padrao: 3 }); }
  };
  const doEstoque = estoque?.find((c) => String(c.id) === novo.cat)?.itens ?? [];
  const noQuarto = new Set(itens.map((i) => i.produtoId));

  const quantidade = (campo, rotulo, minimo) => {
    const mudar = (v) => setNovo((n) => ({ ...n, [campo]: v }));
    return (
      <div className={styles.qItemQtd}>
        <span>{rotulo}</span>
        <div>
          <button type="button" disabled={Number(novo[campo]) <= minimo} onClick={() => mudar(Number(novo[campo]) - 1)} aria-label={`${tr('Diminuir')}: ${rotulo}`}><Minus size={16} aria-hidden="true" /></button>
          <input type="number" inputMode="numeric" min={minimo} value={novo[campo]} aria-label={rotulo} onChange={(e) => mudar(e.target.value)} />
          <button type="button" onClick={() => mudar(Number(novo[campo]) + 1)} aria-label={`${tr('Aumentar')}: ${rotulo}`}><Plus size={16} aria-hidden="true" /></button>
        </div>
      </div>
    );
  };

  return (
    <>
      <div className={styles.qAptoBarra}>
        <b>{itens.length === 1 ? tr('1 item no quarto') : tr('{{n}} itens no quarto', { n: itens.length })}</b>
        {faltando.length > 0 && <button type="button" className={styles.qBtn} disabled={salvando} onClick={() => repor(faltando)}><RotateCcw size={15} aria-hidden="true" /> {tr('Repor tudo')}</button>}
        {!estoque && <button type="button" className={[styles.qBtn, styles.qBtnPrim].join(' ')} onClick={abrirAdicionar}><Plus size={15} aria-hidden="true" /> {tr('Adicionar item')}</button>}
      </div>
      {estoque && (
        <form className={styles.qItemForm} onSubmit={adicionar} aria-label={tr('Adicionar item')}>
          <h3>{tr('Adicionar item')}</h3>
          <label>{tr('Categoria')}
            <select value={novo.cat} onChange={(e) => setNovo({ ...novo, cat: e.target.value, item: '' })}>
              <option value="">{tr('Selecione...')}</option>
              {estoque.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </label>
          <label>{tr('Item')}
            <select value={novo.item} disabled={!novo.cat} onChange={(e) => setNovo({ ...novo, item: e.target.value })}>
              <option value="">{tr('Selecione...')}</option>
              {doEstoque.map((i) => <option key={i.id} value={i.id} disabled={noQuarto.has(i.id)}>{i.descricao}</option>)}
            </select>
          </label>
          {quantidade('atual', tr('Qtd. atual'), 0)}
          {quantidade('padrao', tr('Qtd. padrão'), 1)}
          <footer>
            <button type="button" className={styles.qBtn} disabled={salvando} onClick={abrirAdicionar}>{tr('Cancelar')}</button>
            <button type="submit" className={[styles.qBtn, styles.qBtnPrim].join(' ')} disabled={!novo.item || salvando}>
              {salvando && <Loader2 size={15} className={styles.spin} aria-hidden="true" />}{tr('Adicionar')}
            </button>
          </footer>
        </form>
      )}
      {venda && (
        <form className={styles.qItemForm} onSubmit={vender} aria-label={tr('Venda avulsa')}>
          <h3>{tr('Venda avulsa')}: {venda.item.nome}</h3>
          <div className={styles.qItemQtd}>
            <span>{tr('Quantidade')}</span>
            <div>
              <button type="button" disabled={venda.qtd <= 1} onClick={() => setVenda({ ...venda, qtd: venda.qtd - 1 })} aria-label={tr('Diminuir')}><Minus size={16} aria-hidden="true" /></button>
              <input type="number" inputMode="numeric" min="1" max={venda.item.qtdAtual} value={venda.qtd} aria-label={tr('Quantidade')} onChange={(e) => setVenda({ ...venda, qtd: Math.min(venda.item.qtdAtual, Math.max(1, Number(e.target.value) || 1)) })} />
              <button type="button" disabled={venda.qtd >= venda.item.qtdAtual} onClick={() => setVenda({ ...venda, qtd: venda.qtd + 1 })} aria-label={tr('Aumentar')}><Plus size={16} aria-hidden="true" /></button>
            </div>
          </div>
          <label>{tr('Forma de pagamento')}
            <select value={venda.tipo} onChange={(e) => setVenda({ ...venda, tipo: e.target.value })}>
              <option value="">{tr('Selecione...')}</option>
              {tiposPagamento.map((t) => <option key={t.id} value={t.id}>{t.descricao}</option>)}
            </select>
          </label>
          <label className={styles.qItemLargo}>{tr('Nome do pagador')}
            <input value={venda.nome} onChange={(e) => setVenda({ ...venda, nome: e.target.value.toUpperCase() })} />
          </label>
          <footer>
            <b>{tr('Total')}: {fmtBRL(venda.item.preco * venda.qtd)}</b>
            <button type="button" className={styles.qBtn} disabled={salvando} onClick={() => setVenda(null)}>{tr('Cancelar')}</button>
            <button type="submit" className={[styles.qBtn, styles.qBtnPrim].join(' ')} disabled={salvando || !venda.tipo || !venda.nome.trim()}>
              {salvando && <Loader2 size={15} className={styles.spin} aria-hidden="true" />}{tr('Confirmar venda')}
            </button>
          </footer>
        </form>
      )}
      {itens.length === 0 ? (
        !estoque && <p className={styles.qAptoVazio}><Package size={22} aria-hidden="true" />{tr('Nenhum item no quarto')}</p>
      ) : (
        <ul className={styles.qAptoItens}>
          {itens.map((i) => (
            <li key={i.quartoItemId}>
              <span><b>{i.nome}</b><small>{[i.preco > 0 ? fmtBRL(i.preco) : null, i.qtdTotal != null ? `${i.qtdTotal} ${tr('un. disp.')}` : null].filter(Boolean).join(' · ')}</small></span>
              <em data-baixo={i.qtdAtual < i.qtdBase || undefined}>{i.qtdAtual}/{i.qtdBase}</em>
              <div className={styles.qItemAcoes}>
                {i.qtdAtual < i.qtdBase && <button type="button" className={styles.qBtn} disabled={salvando} onClick={() => repor([i])} aria-label={`${tr('Repor item')}: ${i.nome}`}><RotateCcw size={15} aria-hidden="true" /> {tr('Repor')}</button>}
                {i.qtdAtual > 0 && i.preco > 0 && <button type="button" className={styles.qBtn} disabled={salvando} onClick={() => { setEstoque(null); setVenda({ item: i, qtd: 1, tipo: '', nome: '' }); }} aria-label={`${tr('Vender')}: ${i.nome}`}><ShoppingCart size={15} aria-hidden="true" /> {tr('Vender')}</button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
