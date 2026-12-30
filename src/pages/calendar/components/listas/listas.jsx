import { useState, useEffect, useRef, useContext } from 'react';
import { ChevronLeft, ChevronRight, X, Search, CalendarDays, Bell, Building2, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import styles from '../../BookingCalendar.module.css';
import { tr, locale } from '../../../../i18n';
import { fmtDateBR, fmtDiaMes } from '../../utils/dateUtils';
import { fmtRoom, rotuloTipo, rotuloReservaTipo, rotuloHospedagemTipo, grupoColor } from '../../utils/formatters';
import { resumoDoDia } from '../../utils/reservaUtils';
import { TIPO_POR_PESSOAS, STATUS_LABEL } from '../../constants/calendarConstants';
import { Esqueleto } from '../../shared/comum';
import { JanelaCtx, LinhaReserva, Janela } from '../../shared/janelas/janelas';
import { CalendarButton } from '../../../../components/ui/CalendarButton';

// Sininho no canto superior direito do botão, com a quantidade pendente.
export function SinoContagem({ n }) {
  return (
    <span className={styles.sinoContagem} aria-label={tr('{{n}} pendentes', { n })}>
      <Bell size={10} strokeWidth={2.6} />
      {n > 99 ? '99+' : n}
    </span>
  );
}

export function ResumoDia({ itens, loading, rotulo = null, compacto = false }) {
  return (
    <div className={compacto ? styles.hdrResumo : styles.lstStats}>
      {rotulo && <span className={styles.hdrResumoDia}>{rotulo}</span>}
      {itens.map(([n, rot]) => (
        <div key={rot} className={compacto ? styles.hdrStat : styles.lstStat}>
          {loading ? <span className={[styles.sk, compacto ? '' : styles.skEscuro].join(' ')} style={{ width: compacto ? 22 : 34, height: compacto ? 14 : 18 }} /> : <b>{n}</b>}
          <span>{rot}</span>
        </div>
      ))}
    </div>
  );
}

export function ListaDia({ dateStr, lista, loading, onSelectReserva, grupoNomes = {}, onAbrirGrupo }) {
  if (loading) return <Esqueleto />;
  if (lista.length === 0) return <p className={styles.sideVazio}>{tr('Nenhuma reserva para este dia.')}</p>;

  // Movimentações do dia: saídas (checkout no dia, até 12:00) e chegadas (checkin no dia, após 12:00)
  const secoes = [
    { key: 'saidas',     label: tr('Saídas'),     sub: tr('até 12:00'),          tom: 'Saida',   list: lista.filter((r) => r.dataFim === dateStr) },
    { key: 'chegadas',   label: tr('Chegadas'),   sub: tr('a partir das 12:00'), tom: 'Chegada', list: lista.filter((r) => r.dataInicio === dateStr) },
    { key: 'permanecem', label: tr('Permanecem'), sub: '',  tom: 'Fica',    list: lista.filter((r) => r.dataInicio !== dateStr && r.dataFim !== dateStr) },
  ].filter((s) => s.list.length > 0);

  return (
    <div className={styles.lstLinha}>
      {secoes.map((sec) => (
        <div key={sec.key} className={[styles.lstSecao, styles[`lstTom${sec.tom}`]].join(' ')}>
          <div className={styles.lstSecaoHead}>
            <span className={[styles.lstDot, styles[`lstDot${sec.tom}`]].join(' ')} />
            <span className={styles.lstSecaoTit}>{sec.label}</span>
            <span className={styles.lstSecaoSub}>{sec.sub}</span>
            <span className={styles.lstQtd}>{sec.list.length}</span>
          </div>
          {(() => {
            const blocos = [];
            const porGrupo = new Map();
            sec.list.forEach((r) => {
              if (r.grupo_id == null) { blocos.push({ itens: [r] }); return; }
              if (porGrupo.has(r.grupo_id)) { porGrupo.get(r.grupo_id).itens.push(r); return; }
              const b = { gid: r.grupo_id, itens: [r] };
              porGrupo.set(r.grupo_id, b);
              blocos.push(b);
            });
            return blocos.map((b) => {
              const cor = b.gid != null ? grupoColor(b.gid) : null;
              return (
                <div key={b.gid != null ? `g${b.gid}` : b.itens[0].id} className={cor ? styles.lstGrp : styles.lstGrpSolto}
                  style={cor ? { '--grp': cor } : undefined}>
                  {cor && (
                    <button type="button" className={styles.lstGrpTag} style={{ color: cor }} disabled={!onAbrirGrupo}
                      onClick={() => onAbrirGrupo?.(b.gid)} title={tr('Ver grupo')}>
                      #{(grupoNomes[b.gid] || `${tr('Grupo')} ${b.gid}`).toUpperCase()}
                    </button>
                  )}
                  {b.itens.map((r) => (
                    <div key={r.id} className={styles.lstItem}>
                      <LinhaReserva r={r} corGrupo={cor} numUniforme onClick={() => onSelectReserva(r)} />
                    </div>
                  ))}
                </div>
              );
            });
          })()}
        </div>
      ))}
    </div>
  );
}

export const IcoSaida = () => <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M7 17L17 7M9 7h8v8" /></svg>;

export const IcoChegada = () => <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M17 7L7 17M15 17H7V9" /></svg>;

export const IcoFica = () => <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 18V7M3 14h18v4M21 14v-2a3 3 0 0 0-3-3h-7v5" /><circle cx="7" cy="11" r="1.5" /></svg>;

// Título claro das listas abertas na barra lateral (dia, apartamento).
export function LbTopo({ titulo, sub, onClose }) {
  return (
    <div className={styles.lbTopo}>
      <span className={styles.lbTopoTxt}>
        <b>{titulo}</b>
        {sub && <span>{sub}</span>}
      </span>
      <CalendarButton variant="ghost" type="button" className={styles.lbTopoFechar} onClick={onClose}
        title={tr('Fechar')} aria-label={tr('Fechar')}>
        <X size={16} />
      </CalendarButton>
    </div>
  );
}

export function LbLinhaReserva({ r, onClick, semQuarto = false }) {
  const mostraStatus = r.status !== 'confirmada';
  return (
    <button type="button" className={[styles.lbRow, semQuarto ? styles.lbRowSemQuarto : '', r.status === 'finalizado' ? styles.lbRowFeito : ''].join(' ')} onClick={onClick}>
      {!semQuarto && <span className={styles.lbQuarto}><b>{fmtRoom(r.quarto)}</b><small>{tr('quarto')}</small></span>}
      <span className={styles.lbInfo}>
        <b className={styles.lbNome}>{r.titularNome}</b>
        <span className={styles.lbMeta}>
          <span className={styles.lbMetaLinha}>{fmtDiaMes(r.dataInicio)} → {fmtDiaMes(r.dataFim)}{(() => { const np = r.hospedes?.length ?? (1 + (r.quantidadeAcompanhantes ?? 0)); const tp = ['hospedado', 'finalizado'].includes(r.status) ? rotuloHospedagemTipo(r.tipoHospedagem, np) : rotuloReservaTipo(r.tipoHospedagem, np); return tp ? ` · ${tp}` : ''; })()}</span>
        </span>
      </span>
      {mostraStatus ? (
        <span className={[styles.lbStatus, styles[`lbStatus_${r.status}`]].join(' ')}><i aria-hidden="true" />{STATUS_LABEL[r.status] ?? r.status}</span>
      ) : (
        <ChevronRight size={16} className={styles.lbSeta} />
      )}
    </button>
  );
}

export function LbLinhaDia({ r, onClick, corGrupo = null, semQuarto = false }) {
  const pessoas = r.hospedes?.length || (1 + (r.quantidadeAcompanhantes || 0));
  return (
    <button type="button" className={[styles.glLinha, semQuarto ? styles.glSemQuarto : '', r.status === 'finalizado' ? styles.glFeita : ''].join(' ')} onClick={onClick}
      style={corGrupo ? { boxShadow: `inset 3px 0 0 ${corGrupo}` } : undefined}>
      {!semQuarto && <b className={styles.glQuarto}>{fmtRoom(r.quarto)}</b>}
      <span className={styles.glInfo}>
        <b>{r.titularNome}</b>
        <span>
          {fmtDiaMes(r.dataInicio)} → {fmtDiaMes(r.dataFim)}
          <span className={styles.glPessoas}>{rotuloTipo(r.tipoHospedagem || TIPO_POR_PESSOAS[Math.min(Math.max(pessoas, 1), TIPO_POR_PESSOAS.length - 1)])}</span>
        </span>
        {r.empresaNome && <small className={styles.glEmpresaNome} title={r.empresaNome}><Building2 size={12} aria-hidden="true" /><span>{r.empresaNome}</span></small>}
      </span>
      {r.status === 'hospedado' ? <span className={styles.glHsp} title={tr('Hospedado')}>HSP</span>
        : r.status === 'confirmada' ? <ChevronRight size={16} className={styles.lbSeta} />
        : <span className={styles.glStatus}>{STATUS_LABEL[r.status] ?? r.status}</span>}
    </button>
  );
}

export function HojeLateral({ dateStr, lista, loading, categorias, onSelectReserva, onFechar = null }) {
  const ocupados = new Set(lista.map((r) => r.quarto)).size;
  const livres = Math.max(0, categorias.flatMap((c) => c.quartos).length - ocupados);
  const data = new Date(dateStr + 'T00:00:00').toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' });
  const secoes = [
    { k: 'chegadas', titulo: tr('Chegadas'), Icone: ArrowDownLeft, cor: '#3567a8', list: lista.filter((r) => r.dataInicio === dateStr) },
    { k: 'saidas', titulo: tr('Saídas'), Icone: ArrowUpRight, cor: '#a56a12', list: lista.filter((r) => r.dataFim === dateStr) },
    { k: 'permanecem', titulo: tr('Permanecem'), Icone: null, cor: null, list: lista.filter((r) => r.dataInicio !== dateStr && r.dataFim !== dateStr) },
  ];
  return (
    <>
      <div className={styles.glTopo}>
        {onFechar && <CalendarButton variant="ghost" type="button" className={styles.lbTopoFechar} onClick={onFechar} aria-label={tr('Fechar')} style={{ float: 'right' }}><X size={16} /></CalendarButton>}
        <h2>{data}</h2>
        <p>{loading ? tr('Carregando...') : `${ocupados} ${tr('Ocupados').toLowerCase()} · ${livres} ${tr('Livres').toLowerCase()}`}</p>
      </div>
      {loading ? <Esqueleto /> : secoes.filter((x) => x.list.length > 0).map(({ k, titulo, Icone, cor, list }) => (
        <section key={k} className={styles.glSecao}>
          <div className={styles.glSecaoTit} style={{ color: list.length && cor ? cor : undefined }}>
            {Icone && <Icone size={16} strokeWidth={2.4} aria-hidden="true" style={{ color: cor }} />}
            <h3>{titulo}</h3>
            <span>{list.length}</span>
          </div>
          {list.length > 0 && (
            <div className={styles.glGrupo}>
              {list.map((r) => (
                <LbLinhaDia key={r.id} r={r} corGrupo={r.grupo_id != null ? grupoColor(r.grupo_id) : null}
                  onClick={() => onSelectReserva(r)} />
              ))}
            </div>
          )}
        </section>
      ))}
    </>
  );
}

// Abas no topo da barra lateral.
export function LbAbas({ aba, onAba, nRes, nOrc, nSol }) {
  const abas = [
    ['res', tr('Reservas'), nRes],
    ['orc', tr('Orçamentos'), nOrc],
    ['sol', tr('Solicitações'), nSol],
  ];
  const navRef = useRef(null);
  const [sobre, setSobre] = useState(null);
  const [gota, setGota] = useState(null);
  const [traco, setTraco] = useState(null);
  useEffect(() => {
    const medir = (k) => {
      const el = navRef.current?.querySelector('[data-aba="' + k + '"]');
      return el ? { left: el.offsetLeft, width: el.offsetWidth } : null;
    };
    setGota(medir(sobre ?? aba));
    setTraco(medir(aba));
  }, [aba, sobre, nRes, nOrc, nSol]);
  return (
    <nav ref={navRef} className={styles.lbAbas} aria-label={tr('Listas')} role="tablist" onMouseLeave={() => setSobre(null)}>
      {gota && <span className={[styles.abaGota, sobre ? styles.abaGotaViva : ''].join(' ')} style={gota} aria-hidden="true" />}
      {traco && <span className={styles.abaTraco} style={traco} aria-hidden="true" />}
      {abas.map(([k, rot]) => (
        <button aria-pressed={aba === k} key={k} type="button" role="tab" aria-selected={aba === k} data-aba={k} onMouseEnter={() => setSobre(k)}
          className={[styles.lbAba, aba === k ? styles.lbAbaOn : ''].join(' ')} onClick={() => onAba(k)}>
          {rot}
        </button>
      ))}
    </nav>
  );
}

export function LbBusca({ value, onChange, placeholder, children }) {
  return (
    <div className={[styles.searchWrap, styles.lbBuscaAntiga].join(' ')}>
      <Search size={13} className={styles.searchIcon} />
      <input className={styles.searchInput} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
      {value && (
        <CalendarButton variant="ghost" type="button" className={styles.clearSearch} aria-label={tr('Limpar busca')} onClick={() => onChange('')}><X size={12} /></CalendarButton>
      )}
      {children}
    </div>
  );
}

// Paginação das listas, no mesmo desenho da tela de Cadastros. Página começa em 0.
export function Paginacao({ pagina, total, onIr }) {
  return (
    <div className={styles.cadPaginacao}>
      <CalendarButton variant="ghost" type="button" className={styles.cadPageBtn} disabled={pagina === 0} onClick={() => onIr(pagina - 1)}
        aria-label={tr('Página anterior')}>
        <ChevronLeft size={16} />
      </CalendarButton>
      <span className={styles.cadPageAtual}>{pagina + 1} {tr('de')} {total}</span>
      <CalendarButton variant="ghost" type="button" className={styles.cadPageBtn} disabled={pagina >= total - 1} onClick={() => onIr(pagina + 1)}
        aria-label={tr('Próxima página')}>
        <ChevronRight size={16} />
      </CalendarButton>
    </div>
  );
}

// Título discreto das listas na box da esquerda, com o voltar em destaque.
export function TopoDiscreto({ titulo, sub, onClose }) {
  return (
    <div className={styles.diaTopo}>
      <CalendarButton variant="ghost" type="button" className={styles.diaTopoFechar} onClick={onClose}
        title={tr('Voltar ao calendário')} aria-label={tr('Voltar ao calendário')}>
        <ChevronLeft size={17} />
      </CalendarButton>
      <span className={styles.diaTopoTxt}>
        <span className={styles.sideGrupoTit}>{titulo}</span>
        {sub && <small>{sub}</small>}
      </span>
    </div>
  );
}

export function DayModal({ dateStr, lista, loading, onClose, categorias, onSelectReserva, onAbrirGrupo, grupoNomes }) {
  const naEsquerda = !!useContext(JanelaCtx);
  const dayObj  = new Date(dateStr + 'T00:00:00');
  const weekday = dayObj.toLocaleDateString(locale(), { weekday: 'long' });
  const cap     = weekday.charAt(0).toUpperCase() + weekday.slice(1);
  if (naEsquerda) {
    return (
      <Janela open onClose={onClose} hideHeader>
        <div className={styles.lbHojeDia}>
          <HojeLateral onFechar={onClose} dateStr={dateStr} lista={lista} loading={loading} onSelectReserva={onSelectReserva} categorias={categorias} onAbrirGrupo={onAbrirGrupo} grupoNomes={grupoNomes} />
        </div>
      </Janela>
    );
  }
  return (
    <Janela open onClose={onClose} size="md"
      title={<><CalendarDays size={15} /> {tr('Reservas do dia')}</>}
    >
      <div className={styles.lstDia}>
        <span className={styles.lstDiaData}>{fmtDateBR(dateStr)}</span>
        <span className={styles.lstDiaSemana}>{cap}</span>
      </div>
      <ResumoDia itens={resumoDoDia(lista, categorias)} loading={loading} />
      <ListaDia dateStr={dateStr} lista={lista} loading={loading} onSelectReserva={onSelectReserva} categorias={categorias} grupoNomes={grupoNomes} onAbrirGrupo={onAbrirGrupo} />
    </Janela>
  );
}
