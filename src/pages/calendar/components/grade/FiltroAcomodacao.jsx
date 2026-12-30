import { useEffect, useRef, useState } from 'react';
import { ChevronDown, BedDouble, X } from 'lucide-react';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';

// A descrição do quarto lista as acomodações aceitas, ex.: "INDIVIDUAL, CASAL/DUPLO".
export const acomodacoesDe = (descricao) => String(descricao ?? '')
  .split(/[,/;]/)
  .map((t) => t.trim().toUpperCase())
  .filter(Boolean);

const nome = (t) => t.charAt(0) + t.slice(1).toLowerCase();

export function FiltroAcomodacao({ descricoes, selecionadas, onChange }) {
  const [posicao, setPosicao] = useState(null);
  const raiz = useRef(null);
  const botao = useRef(null);

  useEffect(() => {
    if (!posicao) return undefined;
    const fora = (e) => { if (!raiz.current?.contains(e.target)) setPosicao(null); };
    const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); setPosicao(null); botao.current?.focus(); } };
    const fechar = () => setPosicao(null);
    document.addEventListener('mousedown', fora);
    window.addEventListener('keydown', esc, true);
    window.addEventListener('resize', fechar);
    return () => {
      document.removeEventListener('mousedown', fora);
      window.removeEventListener('keydown', esc, true);
      window.removeEventListener('resize', fechar);
    };
  }, [posicao]);

  const contagem = {};
  Object.values(descricoes).forEach((d) => new Set(acomodacoesDe(d)).forEach((t) => { contagem[t] = (contagem[t] ?? 0) + 1; }));
  const tipos = Object.keys(contagem).sort();
  if (!tipos.length) return null;

  const abrir = () => {
    if (posicao) { setPosicao(null); return; }
    const r = botao.current.getBoundingClientRect();
    setPosicao({ top: r.bottom + 6, left: Math.max(8, Math.min(r.left, window.innerWidth - 248)) });
  };
  const alternar = (t) => onChange(selecionadas.includes(t) ? selecionadas.filter((x) => x !== t) : [...selecionadas, t]);
  const ativo = selecionadas.length > 0;

  return (
    <div className={styles.qAcom} ref={raiz} data-ativo={ativo || undefined}>
      <button ref={botao} type="button" className={styles.qAcomBtn} aria-expanded={!!posicao} onClick={abrir}>
        <BedDouble size={14} aria-hidden="true" />
        {!ativo ? tr('Acomodação') : selecionadas.length === 1 ? nome(selecionadas[0]) : tr('{{n}} tipos', { n: selecionadas.length })}
        {!ativo && <ChevronDown size={14} aria-hidden="true" />}
      </button>
      {ativo && (
        <button type="button" className={styles.qAcomLimpar} onClick={() => { onChange([]); setPosicao(null); }} aria-label={tr('Limpar filtro de acomodação')}>
          <X size={14} aria-hidden="true" />
        </button>
      )}
      {posicao && (
        <div className={styles.qAcomPainel} style={posicao} role="group" aria-label={tr('Acomodação')}>
          {tipos.map((t) => (
            <label key={t}>
              <input type="checkbox" checked={selecionadas.includes(t)} onChange={() => alternar(t)} />
              <span>{nome(t)}</span>
              <em>{contagem[t]}</em>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
