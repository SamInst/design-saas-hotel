import { Users, ChevronLeft, ChevronRight, X, Bell, Building2, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import styles from '../../BookingCalendar.module.css';
import { tr, locale } from '../../../../i18n';
import { fmtDiaMes } from '../../utils/dateUtils';
import { fmtRoom, rotuloTipo, grupoColor } from '../../utils/formatters';
import { TIPO_POR_PESSOAS, STATUS_LABEL } from '../../constants/calendarConstants';
import { Esqueleto } from '../../shared/comum';
import { Janela } from '../../shared/janelas/janelas';
import { CalendarButton } from '../../../../components/ui/CalendarButton';

// Sininho no canto superior direito do botão, com a quantidade pendente.
export function SinoContagem({ n }) {
  return (
    <span className={styles.sinoContagem} role="img" aria-label={tr('{{n}} pendentes', { n })}>
      <Bell size={10} strokeWidth={2.6} aria-hidden="true" />
      {n > 99 ? '99+' : n}
    </span>
  );
}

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
      {r.status === 'confirmada' ? <ChevronRight size={16} className={styles.lbSeta} />
        : <span className={styles.bkEtiqueta} data-status={r.status}>{STATUS_LABEL[r.status] ?? r.status}</span>}
    </button>
  );
}

const agruparPorGrupo = (lista) => {
  const blocos = [];
  const porGrupo = new Map();
  lista.forEach((r) => {
    if (r.grupo_id == null) { blocos.push({ gid: null, itens: [r] }); return; }
    if (porGrupo.has(r.grupo_id)) { porGrupo.get(r.grupo_id).itens.push(r); return; }
    const bloco = { gid: r.grupo_id, itens: [r] };
    porGrupo.set(r.grupo_id, bloco);
    blocos.push(bloco);
  });
  return blocos;
};

function LbGrupoDia({ itens, titular, cor, dateStr, onSelectReserva }) {
  return (
    <details className={styles.qGrupo} style={{ boxShadow: `inset 3px 0 0 ${cor}` }}>
      <summary className={[styles.glLinha, styles.glSemQuarto].join(' ')}>
        <span className={styles.glInfo}>
          <b>{titular}</b>
          <span>{tr('Grupo')} · {itens.length} {itens.length === 1 ? tr('quarto') : tr('quartos')}</span>
        </span>
        <ChevronRight size={16} className={styles.lbSeta} aria-hidden="true" />
      </summary>
      {itens.map((r) => (
        <button key={r.id} type="button" className={styles.glLinha} onClick={() => onSelectReserva(r)}>
          <b className={styles.glQuarto}>{fmtRoom(r.quarto)}</b>
          <span className={styles.glInfo}>
            {(r.hospedes?.length ? r.hospedes : [{ nome: r.titularNome }]).map((h, i) => <span key={h.id ?? i}>{h.nome}</span>)}
            <small>{r.dataInicio === dateStr ? tr('Chega') : r.dataFim === dateStr ? tr('Sai') : tr('Permanece')}</small>
          </span>
          <span className={styles.bkEtiqueta} data-status={r.status}>{STATUS_LABEL[r.status] ?? r.status}</span>
        </button>
      ))}
    </details>
  );
}

export function HojeLateral({ dateStr, lista, loading, categorias, onSelectReserva, grupoNomes = {}, onFechar = null, erro = false, onRecarregar }) {
  const ocupados = new Set(lista.map((r) => r.quarto)).size;
  const livres = Math.max(0, categorias.flatMap((c) => c.quartos).length - ocupados);
  const data = new Date(dateStr + 'T00:00:00').toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long' });
  const blocos = agruparPorGrupo(lista);
  const grupos = blocos.filter((b) => b.gid != null);
  const avulsas = blocos.filter((b) => b.gid == null).map((b) => b.itens[0]);
  const secoes = [
    { k: 'chegadas', titulo: tr('Chegadas'), Icone: ArrowDownLeft, cor: 'var(--q-acao, #3567a8)', list: avulsas.filter((r) => r.dataInicio === dateStr) },
    { k: 'saidas', titulo: tr('Saídas'), Icone: ArrowUpRight, cor: 'var(--q-alerta, #a56a12)', list: avulsas.filter((r) => r.dataFim === dateStr) },
    { k: 'permanecem', titulo: tr('Permanecem'), Icone: null, cor: null, list: avulsas.filter((r) => r.dataInicio !== dateStr && r.dataFim !== dateStr) },
  ];
  return (
    <>
      <div className={styles.glTopo}>
        {onFechar && <CalendarButton variant="ghost" type="button" className={styles.lbTopoFechar} onClick={onFechar} aria-label={tr('Fechar')} style={{ float: 'right' }}><X size={16} /></CalendarButton>}
        <h2>{data}</h2>
        <p>{erro ? '—' : loading ? tr('Carregando...') : `${ocupados} ${tr('Ocupados').toLowerCase()} · ${livres} ${tr('Livres').toLowerCase()}`}</p>
      </div>
      {erro ? (
        <div role="alert" className={styles.qAlerta}>
          <span>{tr('Não foi possível carregar este dia.')}</span>
          <button type="button" className={styles.qBtn} onClick={onRecarregar}>{tr('Tentar novamente')}</button>
        </div>
      ) : loading ? <Esqueleto /> : (<>
      {grupos.length > 0 && (
        <section className={styles.glSecao}>
          <div className={styles.glSecaoTit}>
            <Users size={16} aria-hidden="true" />
            <h3>{tr('Grupos')}</h3>
            <span>{grupos.length}</span>
          </div>
          <div className={styles.glGrupo}>
            {grupos.map(({ gid, itens }) => <LbGrupoDia key={gid} itens={itens} titular={grupoNomes[gid] || itens[0].titularNome} cor={grupoColor(gid)} dateStr={dateStr} onSelectReserva={onSelectReserva} />)}
          </div>
        </section>
      )}
      {secoes.filter((x) => x.list.length > 0).map(({ k, titulo, Icone, cor, list }) => (
        <section key={k} className={styles.glSecao}>
          <div className={styles.glSecaoTit} style={{ color: list.length && cor ? cor : undefined }}>
            {Icone && <Icone size={16} strokeWidth={2.4} aria-hidden="true" style={{ color: cor }} />}
            <h3>{titulo}</h3>
            <span>{list.length}</span>
          </div>
          {list.length > 0 && (
            <div className={styles.glGrupo}>
              {list.map((r) => <LbLinhaDia key={r.id} r={r} onClick={() => onSelectReserva(r)} />)}
            </div>
          )}
        </section>
      ))}
      </>)}
    </>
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

export function DayModal({ dateStr, lista, loading, onClose, categorias, onSelectReserva, onAbrirGrupo, grupoNomes, erro, onRecarregar }) {
  return (
    <Janela open onClose={onClose} hideHeader>
      <div className={styles.lbHojeDia}>
        <HojeLateral erro={erro} onRecarregar={onRecarregar} onFechar={onClose} dateStr={dateStr} lista={lista} loading={loading} onSelectReserva={onSelectReserva} categorias={categorias} onAbrirGrupo={onAbrirGrupo} grupoNomes={grupoNomes} />
      </div>
    </Janela>
  );
}
