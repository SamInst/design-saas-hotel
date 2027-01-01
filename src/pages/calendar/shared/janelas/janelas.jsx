import { useState, useRef, Fragment, createContext, useContext } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, ChevronDown, X, CalendarDays } from 'lucide-react';
import { Modal } from '../../../../components/ui/Modal';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { diffDays, fmtDateBR, fmtDiaMes } from '../../utils/dateUtils';
import { fmtRoom, diariasTxt, rotuloReservaTipo, rotuloHospedagemTipo } from '../../utils/formatters';
import { STATUS_LABEL } from '../../constants/calendarConstants';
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

export function FaixaPeriodo({ inicio, fim, celulas = [], opcoes = null }) {
  return (
    <div className={[styles.rcSection, styles.rvDestaque].join(' ')}>
      <div className={[styles.rcPeriodRow, styles.rvPeriodRowFull].join(' ')}>
        <div className={styles.ovDateCell}>
          <div className={styles.ovDateLabel}>{tr('Check-in')}</div>
          <div className={styles.ovDateValue}>{inicio ? fmtDateBR(inicio) : '—'}</div>
        </div>
        <div className={styles.ovDateArrow}><ChevronRight size={16} /></div>
        <div className={[styles.ovDateCell, styles.ovDateCellRight].join(' ')}>
          <div className={styles.ovDateLabel}>{tr('Check-out')}</div>
          <div className={styles.ovDateValue}>{fim ? fmtDateBR(fim) : '—'}</div>
        </div>
        {celulas.map(([n, rot], i) => (
          <div key={i} className={styles.ovNightsCell}>
            <div className={styles.ovNightsNum}>{n}</div>
            <div className={styles.ovNightsLabel}>{rot}</div>
          </div>
        ))}
        {opcoes}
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

export function MenuOpcoes({ itens }) {
  const [aberto, setAberto] = useState(false);
  const lista = itens.filter(Boolean);
  if (lista.length === 0) return null;
  return (
    <div className={styles.rvOpcoesCell}>
      <div className={styles.rvAcoesWrap}>
        {aberto && (
          <>
            <div className={styles.rvAcoesBackdrop} onClick={() => setAberto(false)} />
            <div className={styles.rvAcoesMenu}>
              <div className={styles.rvAcoesTit}>{tr('Opções')}</div>
              {lista.map((a, i) => (
                <Fragment key={i}>
                  {a.divider && <div className={styles.rvAcoesDiv} />}
                  <CalendarButton variant={a.primary ? 'primary' : a.danger ? 'destructive' : 'ghost'} type="button" disabled={a.disabled} title={a.title}
                    className={[styles.rvAcoesItem, a.primary ? styles.rvAcoesItemPrimary : '', a.danger ? styles.rvAcoesItemDanger : ''].join(' ')}
                    onClick={(e) => { setAberto(false); a.onClick(e); }}>
                    {a.icon} {a.label}
                  </CalendarButton>
                </Fragment>
              ))}
            </div>
          </>
        )}
        <CalendarButton variant="ghost" type="button" className={styles.opcoesTxt} onClick={() => setAberto((v) => !v)}>
          {tr('Opções')} <ChevronDown size={15} className={aberto ? styles.rvAcoesBtnChevronOpen : styles.rvAcoesBtnChevron} />
        </CalendarButton>
      </div>
    </div>
  );
}

export function LinhaReserva({ r, onClick, mostrarQuarto = true, corGrupo = null, numUniforme = false }) {
  const dias     = diffDays(r.dataInicio, r.dataFim);
  const nPessoas = r.hospedes?.length ?? (1 + (r.quantidadeAcompanhantes ?? 0));
  return (
    <button type="button" className={[styles.lstRow, r.status === 'finalizado' ? styles.lstRowFeito : ''].join(' ')} onClick={onClick}>
      {corGrupo && <i className={styles.lstGrpDot} style={{ background: corGrupo }} aria-hidden="true" />}
      {mostrarQuarto && (numUniforme
        ? <span className={[styles.lstNum, styles.lstNumUni].join(' ')}><b>{fmtRoom(r.quarto)}</b><small>{tr('quarto')}</small></span>
        : <span className={styles.lstNum} style={corGrupo ? { color: corGrupo, borderColor: corGrupo } : undefined}>{fmtRoom(r.quarto)}</span>)}
      <span className={styles.lstTxt}>
        <b>{r.titularNome}</b>
        {numUniforme
          ? <small>{['hospedado', 'finalizado'].includes(r.status) ? rotuloHospedagemTipo(r.tipoHospedagem, nPessoas) : rotuloReservaTipo(r.tipoHospedagem, nPessoas)}</small>
          : <small>{fmtDiaMes(r.dataInicio)} → {fmtDiaMes(r.dataFim)} · <span className={styles.lstDiarias} title={diariasTxt(dias)}><CalendarDays size={12} strokeWidth={2} aria-hidden="true" />{dias}</span> · {['hospedado', 'finalizado'].includes(r.status) ? rotuloHospedagemTipo(r.tipoHospedagem, nPessoas) : rotuloReservaTipo(r.tipoHospedagem, nPessoas)}</small>}
      </span>
      {r.status !== 'confirmada' && <span className={[styles.dtStatus, styles[`dtStatus_${r.status}`]].join(' ')}>{STATUS_LABEL[r.status] ?? r.status}</span>}
      <ChevronRight size={15} className={styles.sideSeta} />
    </button>
  );
}

export function SecaoTabela({ titulo, colunas, vazio, children, temLinhas }) {
  return (
    <div className={styles.rcSection}>
      <div className={styles.rcSectionHead}>
        <span className={styles.rcSectionLabel}>{titulo}</span>
      </div>
      <div className={styles.dtScroll}>
        <table className={styles.dtTable}>
          <thead><tr>
            {colunas.map(([c, dir], i) => <th key={i} className={dir === 'centro' ? styles.dtCentro : dir ? styles.dtDir : undefined}>{c}</th>)}
          </tr></thead>
          <tbody>
            {temLinhas ? children : (
              <tr><td colSpan={colunas.length} className={styles.dtVazio}>{vazio}</td></tr>
            )}
          </tbody>
        </table>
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

export const PainelAcaoReserva = (props) => <PainelReserva inline acao {...props} />;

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
