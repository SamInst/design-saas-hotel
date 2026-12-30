import { useState, useEffect, useContext } from 'react';
import { BedDouble, ChevronLeft, ChevronRight } from 'lucide-react';
import { hospedagemApi } from '../../../../services/api';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { fmtRoom } from '../../utils/formatters';
import { normalizeReserva } from '../../utils/reservaUtils';
import { ROOM_MES_NOMES } from '../../constants/calendarConstants';
import { Esqueleto } from '../../shared/comum';
import { JanelaCtx, LinhaReserva, Janela } from '../../shared/janelas/janelas';
import { LbTopo, LbLinhaDia, Paginacao, TopoDiscreto } from '../listas/listas';
import { CalendarButton } from '../../../../components/ui/CalendarButton';

export function RoomModal({ room, onClose, categorias, onSelectReserva }) {
  const _hoje = new Date();
  const [modo, setModo]   = useState('mes'); // 'mes' | 'anteriores' | 'proximas'
  const [mes,  setMes]    = useState(_hoje.getMonth() + 1);
  const [ano,  setAno]    = useState(_hoje.getFullYear());
  const [page, setPage]   = useState(0);
  const [res,  setRes]    = useState({ content: [], totalPages: 0, totalElements: 0 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const opts = modo === 'mes' ? { mes, ano, page, size: 8 } : { periodo: modo, page, size: 8 };
    hospedagemApi.buscarPorQuarto(room, opts)
      .then((r) => {
        const content = (r?.content ?? []).map(normalizeReserva).filter((x) => x.dataInicio);
        setRes({ content, totalPages: r?.totalPages ?? 0, totalElements: r?.totalElements ?? 0 });
      })
      .catch(() => setRes({ content: [], totalPages: 0, totalElements: 0 }))
      .finally(() => setLoading(false));
  }, [room, modo, mes, ano, page]); // eslint-disable-line

  const cat = categorias.find((c) => c.quartos.includes(room));
  const changeModo = (m) => { if (m !== modo) { setModo(m); setPage(0); } };
  const shiftMonth = (delta) => {
    let nm = mes + delta, ny = ano;
    if (nm < 1)  { nm = 12; ny -= 1; }
    if (nm > 12) { nm = 1;  ny += 1; }
    setMes(nm); setAno(ny); setPage(0);
  };

  const FILTROS = [['mes', tr('Por mês')], ['anteriores', tr('Anteriores')], ['proximas', tr('Próximas')]];

  const naEsquerda = !!useContext(JanelaCtx);

  if (naEsquerda) {
    const quando = modo === 'mes' ? tr('em {{mes}}', { mes: ROOM_MES_NOMES[mes - 1] }) : modo === 'anteriores' ? tr('anteriores') : tr('próximas');
    const qtd = `${res.totalElements} ${res.totalElements === 1 ? tr('reserva') : tr('reservas')} ${quando}`;
    return (
      <Janela open onClose={onClose} hideHeader>
        <LbTopo titulo={<>{tr('Apartamento')} {fmtRoom(room)}</>}
          sub={[cat?.nome, loading ? '…' : qtd].filter(Boolean).join(' · ')} onClose={onClose} />
        <div className={styles.nrSegmentos} role="group" aria-label={tr('Período')}>
          {FILTROS.map(([id, label]) => (
            <button key={id} type="button" aria-pressed={modo === id} onClick={() => changeModo(id)}>{label}</button>
          ))}
        </div>
        {modo === 'mes' && (
          <div className={styles.glMes}>
            <CalendarButton variant="ghost" type="button" onClick={() => shiftMonth(-1)} title={tr('Mês anterior')} aria-label={tr('Mês anterior')}><ChevronLeft size={18} /></CalendarButton>
            <b>{ROOM_MES_NOMES[mes - 1]} {ano}</b>
            <CalendarButton variant="ghost" type="button" onClick={() => shiftMonth(1)} title={tr('Próximo mês')} aria-label={tr('Próximo mês')}><ChevronRight size={18} /></CalendarButton>
          </div>
        )}
        <div className={styles.glRola}>
          {loading ? <Esqueleto linhas={6} /> : res.content.length === 0 ? (
            <p className={styles.sideVazio}>
              {modo === 'mes' ? tr('Nenhuma reserva neste mês.') : modo === 'anteriores' ? tr('Nenhuma reserva anterior.') : tr('Nenhuma reserva futura.')}
            </p>
          ) : (
            <div className={styles.glGrupo}>
              {res.content.map((r) => <LbLinhaDia key={r.id} r={r} semQuarto onClick={() => onSelectReserva(r)} />)}
            </div>
          )}
          {res.totalPages > 1 && <Paginacao pagina={page} total={res.totalPages} onIr={setPage} />}
        </div>
      </Janela>
    );
  }

  return (
    <Janela open onClose={onClose} size="md" hideHeader={naEsquerda}
      title={naEsquerda ? null : <><BedDouble size={15} /> {tr('Apartamento')} {fmtRoom(room)}{cat?.nome && <span className={styles.janelaChip}>{cat.nome}</span>}</>}
      footer={null}
    >
      {naEsquerda && <TopoDiscreto titulo={<>{tr('Apartamento')} {fmtRoom(room)}</>} sub={cat?.nome} onClose={onClose} />}
      <div className={styles.lstSeg} role="tablist">
        {FILTROS.map(([id, label]) => (
          <CalendarButton variant={modo === id ? 'secondary' : 'ghost'} aria-pressed={modo === id} key={id} type="button" role="tab" aria-selected={modo === id}
            className={[styles.lstSegBtn, modo === id ? styles.lstSegBtnOn : ''].join(' ')}
            onClick={() => changeModo(id)}>
            {label}
          </CalendarButton>
        ))}
      </div>

      {modo === 'mes' && (
        <div className={styles.lstMes}>
          <CalendarButton variant="ghost" type="button" className={styles.lstMesBtn} onClick={() => shiftMonth(-1)} title={tr('Mês anterior')} aria-label={tr('Mês anterior')}><ChevronLeft size={15} /></CalendarButton>
          <span className={styles.lstMesNome}>{ROOM_MES_NOMES[mes - 1]} {ano}</span>
          <CalendarButton variant="ghost" type="button" className={styles.lstMesBtn} onClick={() => shiftMonth(1)} title={tr('Próximo mês')} aria-label={tr('Próximo mês')}><ChevronRight size={15} /></CalendarButton>
        </div>
      )}

      {loading ? (
        <Esqueleto />
      ) : (
        <>
          <p className={styles.lstResumo}>
            <b>{res.totalElements}</b> {res.totalElements === 1 ? tr('reserva') : tr('reservas')}{' '}
            {modo === 'mes' ? tr('em {{mes}}', { mes: ROOM_MES_NOMES[mes - 1] }) : modo === 'anteriores' ? tr('anteriores') : tr('próximas')}
          </p>
          {res.content.length === 0 ? (
            <p className={styles.sideVazio}>
              {modo === 'mes' ? tr('Nenhuma reserva neste mês.') : modo === 'anteriores' ? tr('Nenhuma reserva anterior.') : tr('Nenhuma reserva futura.')}
            </p>
          ) : (
            <div className={[styles.lstLinha, styles.lstLinhaSoItens].join(' ')}>
              <div className={[styles.lstSecao, styles.lstTomFica].join(' ')}>
                {res.content.map((r) => (
                  <div key={r.id} className={styles.lstItem}>
                    <LinhaReserva r={r} mostrarQuarto={false} onClick={() => onSelectReserva(r)} />
                  </div>
                ))}
              </div>
            </div>
          )}
          {res.totalPages > 1 && <Paginacao pagina={page} total={res.totalPages} onIr={setPage} />}
        </>
      )}
    </Janela>
  );
}
