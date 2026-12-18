import { forwardRef, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronLeft, Loader2, Search, X } from 'lucide-react';
import styles from './Vidro.module.css';
import { tr } from '../../i18n';

const cx = (...c) => c.filter(Boolean).join(' ');

export function Painel({ className, children }) {
  return <section className={cx(styles.painel, className)}>{children}</section>;
}

export function Topo({ titulo, sub, onVoltar, onFechar, fim, children }) {
  return (
    <header className={styles.topo}>
      {onVoltar && <button type="button" className={styles.redondo} onClick={onVoltar} aria-label={tr('Voltar')}><ChevronLeft size={16} /></button>}
      <div className={styles.topoTexto}>
        {titulo && <h2>{titulo}</h2>}
        {sub && <small>{sub}</small>}
        {children}
      </div>
      {fim}
      {onFechar && <button type="button" className={styles.redondo} onClick={onFechar} aria-label={tr('Fechar')}><X size={16} /></button>}
    </header>
  );
}

export function Abas({ itens, aba, onAba, cheia = false, rotulo }) {
  return (
    <div className={cx(styles.abas, cheia && styles.abasCheias)} role="group" aria-label={rotulo}>
      {itens.map(([k, texto]) => <button key={k} type="button" aria-pressed={aba === k} onClick={() => onAba(k)}>{texto}</button>)}
    </div>
  );
}

export function Miolo({ children, topo = false }) {
  return <div className={cx(styles.miolo, topo && styles.mioloTopo)}><div className={styles.pilha}>{children}</div></div>;
}

export function Pilha({ children }) {
  return <div className={styles.pilha}>{children}</div>;
}

export function Rodape({ children }) {
  return <footer className={styles.rodape}>{children}</footer>;
}

export function Titulo({ children }) {
  return <h3 className={styles.titulo}>{children}</h3>;
}

export function Cartao({ children }) {
  return <div className={styles.cartao}>{children}</div>;
}

export function Linha({ label, children }) {
  return (
    <div className={styles.linha}>
      <span>{label}</span>
      <b>{children || children === 0 ? children : '—'}</b>
    </div>
  );
}

export function Par({ children, colunas = 2, modelo }) {
  return <div className={cx(styles.par, colunas === 3 && styles.par3)} style={modelo ? { gridTemplateColumns: modelo } : colunas > 3 ? { gridTemplateColumns: `repeat(${colunas}, minmax(0, 1fr))` } : undefined}>{children}</div>;
}

export function Lado({ children }) {
  return <div className={styles.lado}>{children}</div>;
}

export function Grade({ children }) {
  return <div className={styles.grade}>{children}</div>;
}

export function Campo({ label, obrigatorio, erro, nota, tom, span, children }) {
  return (
    <div className={cx(styles.campo, erro && styles.campoErro)} data-span={span}>
      <span className={styles.campoRotulo}>
        <span>{label}{obrigatorio && <i> *</i>}</span>
        {nota && <small data-tom={tom}>{nota}</small>}
      </span>
      <div className={styles.controle}>{children}</div>
    </div>
  );
}

export function Marcar({ label, checked, onChange, acao }) {
  return (
    <label className={styles.linha}>
      <span>{label}</span>
      <span className={styles.marcarDir}>
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        {acao && <span onClick={(e) => e.preventDefault()}>{acao}</span>}
      </span>
    </label>
  );
}

export function CelulaAcao({ children }) {
  return <div className={styles.celulaAcao}>{children}</div>;
}

export const Botao = forwardRef(function Botao({ variante, className, carregando, children, disabled, ...props }, ref) {
  return (
    <button ref={ref} type="button" className={cx(styles.botao, variante === 'primario' && styles.primario, variante === 'perigo' && styles.perigo, className)}
      disabled={disabled || carregando} {...props}>
      {carregando && <Loader2 size={14} className={styles.gira} />}
      {children}
    </button>
  );
});

export function Redondo({ className, children, href, ...props }) {
  return href
    ? <a className={cx(styles.redondo, className)} href={href} {...props}>{children}</a>
    : <button type="button" className={cx(styles.redondo, className)} {...props}>{children}</button>;
}

export function Etiqueta({ tom = 'azul', children }) {
  return <span className={styles.etiqueta} data-tom={tom}>{children}</span>;
}

export function Busca({ value, onChange, placeholder, carregando, fim }) {
  return (
    <div className={styles.busca} data-busca="">
      <Search size={18} aria-hidden="true" />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
      {carregando && <Loader2 size={15} className={styles.gira} />}
      {value && <button type="button" className={styles.buscaX} onClick={() => onChange('')} aria-label={tr('Limpar busca')}><X size={14} /></button>}
      {fim}
    </div>
  );
}

export function Item({ inicio, titulo, sub, fim, ativo, onClick, acao, disabled, className }) {
  return (
    <div className={cx(styles.item, ativo && styles.itemAtivo, className)}>
      <button type="button" className={styles.itemCorpo} onClick={onClick} disabled={disabled}>
        {inicio}
        <span className={styles.itemTexto}>
          <b>{titulo}</b>
          {sub && <small>{sub}</small>}
        </span>
        {fim}
      </button>
      {acao && <span className={styles.itemAcao}>{acao}</span>}
    </div>
  );
}

export function Registro({ titulo, valor, ativo, onClick, acao }) {
  return (
    <div className={cx(styles.registro, ativo && styles.registroAtivo)}>
      <button type="button" className={styles.registroCorpo} onClick={onClick}>
        <span>{titulo}</span>
        <b>{valor}</b>
      </button>
      {acao && <span className={styles.registroAcao}>{acao}</span>}
    </div>
  );
}

export function Pessoa({ avatar, nome, detalhes = [], children }) {
  return (
    <div className={styles.pessoa}>
      {avatar}
      <div>
        <b>{nome}</b>
        {detalhes.filter(Boolean).map((d, i) => <small key={i}>{d}</small>)}
      </div>
      {children}
    </div>
  );
}

export function Seletor({ children, ...props }) {
  return <div className={styles.seletor}><select {...props}>{children}</select></div>;
}

export function MenuFiltro({ icone, ativo, grupos, rotulo }) {
  const [aberto, setAberto] = useState(false);
  return (
    <span className={styles.filtro}>
      <button type="button" className={cx(styles.filtroBtn, ativo && styles.filtroBtnOn)} aria-label={rotulo} aria-expanded={aberto} onClick={() => setAberto((a) => !a)}>{icone}</button>
      {aberto && (
        <>
          <span className={styles.fundo} onClick={() => setAberto(false)} />
          <span className={cx('glass glass-strong', styles.filtroMenu)} role="menu">
            {grupos.map((g) => (
              <span key={g.titulo} className={styles.filtroGrupo}>
                <small>{g.titulo}</small>
                {g.itens.map((i) => (
                  <button key={i.id} type="button" role="menuitemradio" aria-checked={i.marcado} onClick={() => { i.onClick(); if (!g.manter) setAberto(false); }}>
                    <span>{i.label}</span>{i.marcado && <Check size={16} />}
                  </button>
                ))}
              </span>
            ))}
          </span>
        </>
      )}
    </span>
  );
}

export function Vazio({ children }) {
  return <p className={styles.vazio}>{children}</p>;
}

export function Opcoes({ itens }) {
  const [aberto, setAberto] = useState(false);
  const botaoRef = useRef(null);
  const lista = itens.filter(Boolean);
  if (!lista.length) return null;
  return (
    <div className={styles.opcoes}>
      {aberto && (
        <>
          <div className={styles.fundo} onClick={() => setAberto(false)} />
          <div className={cx('glass glass-strong', styles.menu)} role="menu">
            {lista.map((a) => (
              <button key={a.label} type="button" role="menuitem" className={cx(a.perigo && styles.menuPerigo)} disabled={a.disabled}
                onClick={() => { setAberto(false); a.onClick(botaoRef.current); }}>
                {a.icon}<span>{a.label}</span>{a.marcado && <Check size={16} />}
              </button>
            ))}
          </div>
        </>
      )}
      <Botao ref={botaoRef} onClick={() => setAberto((v) => !v)} aria-haspopup="menu" aria-expanded={aberto}>
        {tr('Opções')} <ChevronDown size={15} />
      </Botao>
    </div>
  );
}
