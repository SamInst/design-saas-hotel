import { useState, useRef, Fragment, createContext, useContext } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronDown, X } from 'lucide-react';
import { Modal } from '../../../../components/ui/Modal';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { BalaoTopo } from '../comum';
import { CalendarButton } from '../../../../components/ui/CalendarButton';

// No desktop as janelas abrem na box da direita, por cima do calendário.
export const JanelaCtx = createContext(null);

// Box da direita, mesmo quando a lista vive na esquerda (grupos, orçamentos, dia, quarto).
export const JanelaDirCtx = createContext(null);

// Conteúdo de um item da lista da esquerda, no desenho da view da reserva.
export function GavetaDir({ classe = '', children, footer = null }) {
  const dir = useContext(JanelaDirCtx);
  if (!dir) return null;
  return createPortal(
    <div className={[styles.rvGaveta, styles.rvGavetaLista, classe].join(' ')}>
      <div className={styles.rvPainelCorpo}>{children}</div>
      {footer && <div className={styles.rvPainelRodape}>{footer}</div>}
    </div>,
    dir,
  );
}

// Ação da criação (pagamento, desconto): gaveta à esquerda da gaveta de criação.
// Aceita as props de um Modal para servir de "as" do PriceAdjustmentModal.
export const JanelaSheetCtx = createContext(null);

export function GavetaLado({ open = true, onClose, title, footer, children, size, ...modal }) {
  const lado = useContext(JanelaDirCtx);
  const folha = useContext(JanelaSheetCtx);
  const dir = folha ?? lado;
  if (!dir) return <Modal open={open} onClose={onClose} title={title} footer={footer} size={size} {...modal}>{children}</Modal>;
  if (!open) return null;
  return createPortal(
    <div className={[styles.rvGavetaCriar, styles.gavetaLado].join(' ')}>
      <header className={styles.janelaHead}>
        <div className={styles.janelaTit}>{title}</div>
        <CalendarButton variant="ghost" type="button" className={styles.rcCloseBtn} onClick={onClose} aria-label={tr('Fechar')}>
          <X size={17} />
        </CalendarButton>
      </header>
      <div className={styles.criarCorpo}>{children}</div>
      {footer && <div className={[styles.criarRodape, styles.gavetaLadoRodape].join(' ')}>{footer}</div>}
    </div>,
    dir,
  );
}

// Nova reserva / novo orçamento: gaveta à direita, como a view da reserva.
export function JanelaGaveta({ open, onClose, title, children, footer, bodyStyle, criando = false, criandoTxt = '', ...modal }) {
  const lado = useContext(JanelaDirCtx);
  const folha = useContext(JanelaSheetCtx);
  const dir = lado ?? folha;
  if (!dir) return <Modal open={open} onClose={onClose} title={title} footer={footer} bodyStyle={bodyStyle} {...modal}>{children}</Modal>;
  if (!open) return null;
  const caixa = (
    <div className={[styles.rvGavetaCriar, folha ? styles.folha : ''].join(' ')} role="dialog">
      <BalaoTopo />
      <header className={styles.janelaHead}>
        <div className={styles.janelaTit}>{title}</div>
        <CalendarButton variant="ghost" type="button" className={styles.rcCloseBtn} onClick={onClose} aria-label={tr('Fechar')}>
          <X size={17} />
        </CalendarButton>
      </header>
      <div className={styles.criarCorpo}>{children}</div>
      {footer && <div className={styles.criarRodape}>{footer}</div>}
      {criando && (
        <div className={styles.criandoVeu} role="status" aria-live="polite">
          <div className={styles.criandoCard}>
            <span className={styles.criandoAnel} />
            <b>{criandoTxt || tr('Criando reserva…')}</b>
            <small>{tr('Reservando o quarto no calendário')}</small>
            <span className={styles.criandoBarra}><i /></span>
          </div>
        </div>
      )}
    </div>
  );
  return createPortal(caixa, dir);
}

export function QuartosOrcamento({ linhas }) {
  const [aberto, setAberto] = useState(true);
  const [abertos, setAbertos] = useState({});
  return (
    <div className={styles.orcQuartos}>
      <button type="button" className={styles.orcQuartosBtn} aria-expanded={aberto} onClick={() => setAberto((v) => !v)}>
        <span>{tr('Apartamentos')} ({linhas.length})</span>
        <ChevronDown size={16} className={aberto ? styles.orcSetaAberta : undefined} />
      </button>
      {aberto && (
        <div className={styles.orcTabela}>
          <div className={[styles.orcLinha, styles.orcCab].join(' ')}><span>{tr('Quarto')}</span><span>{tr('Hospedagem')}</span><span>{tr('Total')}</span><i /></div>
          {linhas.map((l) => (
            <div key={l.key}>
              <button type="button" className={[styles.orcLinha, styles.orcLinhaBtn].join(' ')} aria-expanded={!!abertos[l.key]}
                onClick={() => setAbertos((o) => ({ ...o, [l.key]: !o[l.key] }))}>
                <b>{l.quarto}</b><span>{l.hospedagem}</span><span>{l.total}</span>
                <ChevronDown size={14} className={abertos[l.key] ? styles.orcSetaAberta : undefined} />
              </button>
              {abertos[l.key] && <div className={styles.orcDetalhe}>{l.detalhe}</div>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function CabecalhoGaveta({ titulo, chips = [], meta, onClose }) {
  return (
    <div className={styles.rcHead}>
      <div className={styles.rcHeadLeft}>
        <div className={styles.rcHeadTop}>
          <span className={styles.rcTitle}>{titulo}</span>
          {chips.filter(Boolean).map((c, i) => (
            <span key={i} className={[styles.rcChip, c.red ? styles.rcChipRed : ''].join(' ')}>{c.txt ?? c}</span>
          ))}
        </div>
        {meta && <span className={styles.rcHeadMeta}>{meta}</span>}
      </div>
      <div className={styles.rcHeadRight}>
        <CalendarButton variant="ghost" type="button" className={styles.rcCloseBtn} onClick={onClose} aria-label={tr('Fechar')}>
          <X size={17} />
        </CalendarButton>
      </div>
    </div>
  );
}

// Opções no rodapé da gaveta, no desenho do rodapé da view da reserva.
export function RodapeOpcoes({ itens }) {
  const [aberto, setAberto] = useState(false);
  const btnRef = useRef(null);
  const lista = itens.filter(Boolean);
  if (lista.length === 0) return null;
  return (
    <div className={styles.rvRodape}>
      <div className={styles.rvRodapeMais}>
        {aberto && (
          <>
            <div className={styles.rvAcoesBackdrop} onClick={() => setAberto(false)} />
            <div className={styles.rvRodapeMenu}>
              {lista.map((a, i) => (
                <Fragment key={i}>
                  {a.divider && <div className={styles.rvAcoesDiv} />}
                  <CalendarButton variant={a.danger ? 'destructive' : 'ghost'} type="button" disabled={a.disabled} title={a.title}
                    className={[styles.rvAcoesItem, a.danger ? styles.rvAcoesItemDanger : ''].join(' ')}
                    onClick={(e) => { setAberto(false); a.onClick(e, btnRef.current); }}>
                    {a.icon} {a.label}
                  </CalendarButton>
                </Fragment>
              ))}
            </div>
          </>
        )}
        <CalendarButton variant="ghost" ref={btnRef} type="button" className={styles.opcoesTxt} onClick={() => setAberto((v) => !v)}
          data-menu="" aria-expanded={aberto}>
          {tr('Opções')} <ChevronDown size={15} className={aberto ? styles.rvAcoesBtnChevronOpen : styles.rvAcoesBtnChevron} />
        </CalendarButton>
      </div>
    </div>
  );
}

export function Janela({ open, onClose, title, acaoTopo = null, children, footer, bodyStyle, hideHeader, ...modal }) {
  const slot = useContext(JanelaCtx);
  if (!slot) {
    return <Modal open={open} onClose={onClose} title={acaoTopo ? <>{title}<span style={{ marginLeft: 'auto' }}>{acaoTopo}</span></> : title} footer={footer} bodyStyle={bodyStyle} hideHeader={hideHeader} {...modal}>{children}</Modal>;
  }
  if (!open) return null;
  return createPortal(
    <section className={styles.janela}>
      {(!hideHeader || title) && (
        <header className={styles.janelaHead}>
          <CalendarButton variant="ghost" type="button" className={styles.janelaVoltar} onClick={onClose}
            title={tr('Voltar ao calendário')} aria-label={tr('Voltar ao calendário')}>
            <ChevronLeft size={17} />
          </CalendarButton>
          <div className={styles.janelaTit}>{title}</div>
          {acaoTopo}
        </header>
      )}
      <div className={styles.janelaCorpo} style={bodyStyle}>{children}</div>
      {footer && <footer className={styles.janelaRodape}>{footer}</footer>}
    </section>,
    slot,
  );
}

// No desktop o detalhe da reserva abre numa gaveta à direita, por cima do calendário.
export function PainelReserva({ folha = false, inline, acao = false, pag = false, sobre = false, estreito = false, diarias = false, largo = false, naView = false, pagamentos = false, fecharX = false, saindo = false, travado = false, sobreGrupo = false, lateral = null, footer, children, ...modal }) {
  const slot = useContext(JanelaCtx);
  if (!inline || !slot) return <Modal {...modal} footer={footer}>{children}</Modal>;
  if (folha) return createPortal(
    <div className={[styles.bkFolha, saindo ? styles.bkFolhaSai : ''].join(' ')} role="dialog">
      <BalaoTopo />
      {children}
      {footer && <footer className={styles.bkPe} inert={travado ? '' : undefined}>{footer}</footer>}
      {lateral}
    </div>,
    slot,
  );
  return createPortal(
    <div className={[styles.rvGaveta, acao ? styles.rvGavetaAcao : styles.rvGavetaReserva, sobreGrupo ? styles.rvGavetaSobreGrupo : '', sobre ? styles.rvGavetaSobre : '', naView ? styles.rvGavetaNaView : '', pagamentos ? styles.rvGavetaPagamentos : '', pag ? styles.rvGavetaPag : '', estreito ? styles.rvGavetaEstreita : '', diarias ? styles.rvGavetaDiarias : '', largo ? styles.rvGavetaLarga : '', saindo ? styles.rvGavetaSai : ''].join(' ')}>
      {modal.title && !modal.hideHeader && (
        <header className={styles.janelaHead}>
          {!fecharX && (
            <CalendarButton variant="ghost" type="button" className={styles.janelaVoltar} onClick={modal.onClose}
              title={tr('Voltar')} aria-label={tr('Voltar')}>
              <ChevronLeft size={17} />
            </CalendarButton>
          )}
          <div className={styles.janelaTit}>{modal.title}</div>
          {fecharX && (
            <CalendarButton variant="ghost" type="button" className={styles.rcCloseBtn} onClick={modal.onClose} aria-label={tr('Fechar')}>
              <X size={17} />
            </CalendarButton>
          )}
        </header>
      )}
      <div className={styles.rvPainelCorpo}>{children}</div>
      {footer && <div className={styles.rvPainelRodape}>{footer}</div>}
      {lateral && <div className={styles.rvFlutuante}>{lateral}</div>}
    </div>,
    slot,
  );
}

export const CabFolhaCtx = createContext(null);

export function PainelFolhaAcao({ open = true, onClose, title, footer, children, lateral }) {
  const cab = useContext(CabFolhaCtx);
  if (!open) return null;
  if (cab) return (
    <PainelReserva folha inline lateral={lateral} footer={footer}>
      {cab}
      <div className={styles.bkMiolo}>
        <div className={styles.bkConteudo}>
          <div className={styles.gvAbaHead}><h2>{title}</h2></div>
          {children}
        </div>
      </div>
    </PainelReserva>
  );
  return (
    <PainelReserva folha inline lateral={lateral} footer={footer}>
      <header className={styles.bkTopo}>
        <div><h2>{title}</h2></div>
        <CalendarButton variant="ghost" type="button" className={[styles.rcCloseBtn, styles.bkRedondoP].join(' ')} onClick={onClose} aria-label={tr('Fechar')}><X size={16} /></CalendarButton>
      </header>
      <div className={styles.bkMiolo}><div className={styles.bkConteudo}>{children}</div></div>
    </PainelReserva>
  );
}
