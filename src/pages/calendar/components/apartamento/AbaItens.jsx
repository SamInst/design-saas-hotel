import { useState } from 'react';
import { Plus, RotateCcw, Package } from 'lucide-react';
import { itemApi, quartoApi } from '../../../../services/api';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { fmtBRL } from '../../utils/formatters';

export function AbaItens({ quarto, onMudou, onNotify }) {
  const itens = quarto.minibar ?? [];
  const [salvando, setSalvando] = useState(false);
  const [estoque, setEstoque] = useState(null);
  const [novo, setNovo] = useState({ cat: '', item: '', atual: 1, padrao: 3 });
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
  const abrirAdicionar = async () => {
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

  return (
    <>
      <div className={styles.qAptoBarra}>
        <b>{itens.length === 1 ? tr('1 item no quarto') : tr('{{n}} itens no quarto', { n: itens.length })}</b>
        {faltando.length > 0 && <button type="button" className={styles.qBtn} disabled={salvando} onClick={() => repor(faltando)}><RotateCcw size={15} aria-hidden="true" /> {tr('Repor tudo')}</button>}
        <button type="button" className={[styles.qBtn, styles.qBtnPrim].join(' ')} aria-expanded={!!estoque} onClick={abrirAdicionar}><Plus size={15} aria-hidden="true" /> {tr('Adicionar item')}</button>
      </div>
      {estoque && (
        <form className={styles.qAptoForm} onSubmit={adicionar}>
          <label>{tr('Categoria')}
            <select value={novo.cat} onChange={(e) => setNovo({ ...novo, cat: e.target.value, item: '' })}>
              <option value="">{tr('Selecione...')}</option>
              {estoque.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </label>
          <label>{tr('Item')}
            <select value={novo.item} onChange={(e) => setNovo({ ...novo, item: e.target.value })}>
              <option value="">{tr('Selecione...')}</option>
              {doEstoque.map((i) => <option key={i.id} value={i.id} disabled={noQuarto.has(i.id)}>{i.descricao}</option>)}
            </select>
          </label>
          <label>{tr('Qtd. atual')}<input type="number" min="0" value={novo.atual} onChange={(e) => setNovo({ ...novo, atual: e.target.value })} /></label>
          <label>{tr('Qtd. padrão')}<input type="number" min="1" value={novo.padrao} onChange={(e) => setNovo({ ...novo, padrao: e.target.value })} /></label>
          <button type="submit" className={[styles.qBtn, styles.qBtnPrim].join(' ')} disabled={!novo.item || salvando}>{tr('Adicionar')}</button>
        </form>
      )}
      {itens.length === 0 ? (
        <p className={styles.qAptoVazio}><Package size={22} aria-hidden="true" />{tr('Nenhum item no quarto')}</p>
      ) : (
        <ul className={styles.qAptoItens}>
          {itens.map((i) => (
            <li key={i.quartoItemId}>
              <span><b>{i.nome}</b><small>{[i.preco > 0 ? fmtBRL(i.preco) : null, i.qtdTotal != null ? `${i.qtdTotal} ${tr('un. disp.')}` : null].filter(Boolean).join(' · ')}</small></span>
              <em data-baixo={i.qtdAtual < i.qtdBase || undefined}>{i.qtdAtual}/{i.qtdBase}</em>
              {i.qtdAtual < i.qtdBase
                ? <button type="button" className={styles.qBtn} disabled={salvando} onClick={() => repor([i])} aria-label={`${tr('Repor item')}: ${i.nome}`}><RotateCcw size={15} aria-hidden="true" /> {tr('Repor')}</button>
                : <span />}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
