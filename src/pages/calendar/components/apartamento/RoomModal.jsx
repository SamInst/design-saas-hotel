import { useState, useEffect } from 'react';
import { BedDouble, BedSingle, Layers, Waves, Sparkles, Wrench, ChevronLeft, ChevronRight, X, Loader2, History, Pencil } from 'lucide-react';
import { hospedagemApi } from '../../../../services/api';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { fmtRoom, diariasTxt, rotuloTipo } from '../../utils/formatters';
import { normalizeReserva } from '../../utils/reservaUtils';
import { ROOM_MES_NOMES } from '../../constants/calendarConstants';
import { Esqueleto } from '../../shared/comum';
import { Janela } from '../../shared/janelas/janelas';
import { LbLinhaDia, Paginacao } from '../listas/listas';
import { StatusQuarto } from '../grade/StatusQuarto';
import { AbaItens } from './AbaItens';
import { Historico } from './Historico';
import { periodoTexto, paraIso } from '../../utils/manutencao';
import { formatDate } from '../../utils/dateUtils';
import { recepcaoApi } from '../../../../services/api';

const CAMAS = [
  ['casal', tr('Cama Casal'), BedDouble],
  ['solteiro', tr('Cama Solteiro'), BedSingle],
  ['beliche', tr('Beliches'), Layers],
  ['rede', tr('Rede'), Waves],
];

export function RoomModal({ room, onClose, categorias, onSelectReserva, quarto, erro, onMudou, onNotify, pessoas, onAcao, manutencoes = [], tiposPagamento = [] }) {
  const [aba, setAba] = useState('dados');
  const [ocupado, setOcupado] = useState(null);
  const [historico, setHistorico] = useState(null);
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
  const ABAS = [['dados', tr('Dados')], ['itens', tr('Itens')], ['hospedagens', tr('Hospedagens')]];
  const sv = quarto?.servico;
  const entrada = String(sv?.chegadaPrevista ?? '').split(' ');
  const saida = String(sv?.saidaPrevista ?? '').split(' ');
  const atual = quarto?.manutencao ? manutencoes.find((m) => m.id === quarto.manutencao.id) : null;
  const outras = manutencoes.filter((m) => m !== atual);
  const agora = `${formatDate(new Date())}T${new Date().toTimeString().slice(0, 5)}`;
  const encerrar = async (chave, acao, msg) => {
    setOcupado(chave);
    try {
      await acao();
      await onMudou();
      onNotify(msg);
    } catch (e) {
      onNotify(e.message, 'error');
    } finally {
      setOcupado(null);
    }
  };
  const girando = (chave) => ocupado === chave && <Loader2 size={15} className={styles.spin} aria-hidden="true" />;
  const semQuarto = erro
    ? <p className={styles.qAptoVazio} role="alert">{tr('Não foi possível carregar os dados do quarto.')} {erro}</p>
    : <Esqueleto linhas={6} />;

  return (
    <Janela open onClose={onClose} hideHeader>
      <div className={styles.qApto}>
        <header className={[styles.qAptoCab, styles.qAptoNovo].join(' ')}>
          <div>
            <h2>{tr('Apartamento')} {fmtRoom(room)}</h2>
            <div className={styles.qAptoSub}>
              <span>{[cat?.nome || quarto?.categoria, quarto?.tipoOcupacao].filter(Boolean).join(' · ')}</span>
            </div>
          </div>
          <StatusQuarto quarto={quarto} />
          <button type="button" data-fechar="" onClick={onClose} aria-label={tr('Fechar')}><X size={18} aria-hidden="true" /></button>
        </header>
        <div className={[styles.qAptoAbas, styles.qAptoNovo].join(' ')} role="tablist">
          {ABAS.map(([id, label]) => (
            <button key={id} type="button" role="tab" aria-selected={aba === id} onClick={() => setAba(id)}>{label}</button>
          ))}
        </div>
        <div className={styles.qAptoCorpo} key={aba} role="tabpanel">
          {aba === 'dados' && (!quarto ? semQuarto : (
            <>
              {sv && (
                <div className={styles.qAptoColunas}>
                  <dl className={styles.qAptoDados}>
                    <div>
                      <dt>{tr('Titular')}</dt>
                      <dd className={styles.qAptoNome} translate="no">{sv.titularNome || '—'}</dd>
                    </div>
                    <div><dt>{tr('Tipo de hospedagem')}</dt><dd>{sv.tipoHospedagem ? rotuloTipo(sv.tipoHospedagem) : '—'}</dd></div>
                  </dl>
                  <div className={styles.qAptoPeriodo}>
                    <div><span>{tr('Check-in')}</span><b>{entrada[0] || '—'}</b><small>{entrada[1]?.slice(0, 5)}</small></div>
                    {sv.totalDiarias > 0 && <i>{diariasTxt(sv.totalDiarias)}</i>}
                    <div><span>{tr('Check-out')}</span><b>{saida[0] || '—'}</b><small>{saida[1]?.slice(0, 5)}</small></div>
                  </div>
                </div>
              )}
              <div className={styles.qAptoColunas}>
              <dl className={styles.qAptoDados}>
                <div>
                  <dt>{tr('Configuração de Camas')}</dt>
                  <dd>
                    {CAMAS.filter(([chave]) => quarto.camas?.[chave]).map(([chave, rotulo, Icone]) => (
                      <span key={chave}><Icone size={18} aria-hidden="true" />{quarto.camas[chave]} {rotulo}</span>
                    ))}
                    {!CAMAS.some(([chave]) => quarto.camas?.[chave]) && '—'}
                  </dd>
                </div>
                {pessoas > 0 && <div><dt>{tr('Capacidade')}</dt><dd>{pessoas} {pessoas === 1 ? tr('pessoa') : tr('pessoas')}</dd></div>}
                {(quarto.categoriaCheckin || quarto.categoriaCheckout) && <div><dt>{tr('Check-in / Check-out')}</dt><dd>{quarto.categoriaCheckin?.slice(0, 5) || '—'} / {quarto.categoriaCheckout?.slice(0, 5) || '—'}</dd></div>}
              </dl>
              <div className={styles.qAptoServicos}>
                <section data-tema="limpeza" data-ativa={!!quarto.limpeza || undefined}>
                  <i aria-hidden="true"><Sparkles size={20} /></i>
                  <div>
                    <b>{tr('Limpeza')}</b>
                    <span>{quarto.limpeza ? [tr('Em andamento'), quarto.limpeza.responsavel].filter(Boolean).join(' · ') : tr('Não solicitada')}</span>
                  </div>
                  <button type="button" className={styles.qAptoHist} onClick={() => setHistorico('limpeza')} aria-label={tr('Histórico de limpeza')} title={tr('Histórico de limpeza')}><History size={18} aria-hidden="true" /></button>
                  {onAcao && (quarto.limpeza
                    ? <button type="button" className={styles.qBtn} disabled={!!ocupado} onClick={() => encerrar('limpeza', () => recepcaoApi.finalizarLimpeza(quarto.limpeza.id), tr('Limpeza finalizada.'))}>{girando('limpeza')}{tr('Finalizar limpeza')}</button>
                    : <button type="button" className={styles.qBtn} disabled={!!ocupado} onClick={() => onAcao('limpeza')}>{tr('Acionar limpeza')}</button>)}
                </section>
                <section data-tema="manutencao" data-ativa={!!quarto.manutencao || undefined}>
                  <i aria-hidden="true"><Wrench size={20} /></i>
                  <div>
                    <b>{quarto.manutencao ? tr('Manutenção em andamento') : tr('Manutenção')}</b>
                    <span>{quarto.manutencao ? quarto.manutencao.descricao || tr('Em andamento') : tr('Nenhuma em andamento')}</span>
                    {atual && <span>{periodoTexto(atual)} · {atual.bloqueia === false ? tr('não bloqueia') : tr('bloqueia o quarto')}</span>}
                  </div>
                  <button type="button" className={styles.qAptoHist} onClick={() => setHistorico('manutencao')} aria-label={tr('Histórico de manutenção')} title={tr('Histórico de manutenção')}><History size={18} aria-hidden="true" /></button>
                  {onAcao && quarto.manutencao && <button type="button" className={styles.qBtn} disabled={!!ocupado} onClick={() => encerrar('atual', () => recepcaoApi.finalizarManutencao(quarto.manutencao.id), tr('Manutenção encerrada.'))}>{girando('atual')}{tr('Encerrar')}</button>}
                  {onAcao && atual && <button type="button" className={styles.qBtn} disabled={!!ocupado} onClick={() => onAcao('manutencao', atual)}>{tr('Editar')}</button>}
                  {onAcao && <button type="button" className={styles.qBtn} disabled={!!ocupado} onClick={() => onAcao('manutencao')}>{quarto.manutencao ? tr('Agendar nova') : tr('Agendar manutenção')}</button>}
                </section>
              </div>
              </div>
              {outras.length > 0 && (
                <>
                <h3 className={styles.qManutTit}>{tr('Outras manutenções')}<em>{outras.length}</em></h3>
                <ul className={styles.qManutLista}>
                  {outras.map((m) => (
                    <li key={m.id}>
                      <i aria-hidden="true"><Wrench size={18} /></i>
                      <div>
                        <b>{m.descricao}</b>
                        <small>{periodoTexto(m)}</small>
                        <span>
                          <em>{paraIso(m.data_hora_inicio ?? m.data_hora_registro) > agora ? tr('Agendada') : tr('Em aberto')}</em>
                          <em data-bloqueia={m.bloqueia === false ? undefined : ''}>{m.bloqueia === false ? tr('não bloqueia') : tr('bloqueia o quarto')}</em>
                        </span>
                      </div>
                      {onAcao && (
                        <p>
                          <button type="button" disabled={!!ocupado} onClick={() => onAcao('manutencao', m)}><Pencil size={15} aria-hidden="true" />{tr('Editar')}</button>
                          <button type="button" disabled={!!ocupado} onClick={() => encerrar(m.id, () => recepcaoApi.finalizarManutencao(m.id), tr('Manutenção encerrada.'))}>{girando(m.id)}{tr('Encerrar')}</button>
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
                </>
              )}
            </>
          ))}
          {aba === 'itens' && (!quarto ? semQuarto : <AbaItens quarto={quarto} tiposPagamento={tiposPagamento} onMudou={onMudou} onNotify={onNotify} />)}
          {aba === 'hospedagens' && (
            <>
              <div className={styles.qAptoFiltros} role="group" aria-label={tr('Período')}>
                {FILTROS.map(([id, label]) => (
                  <button key={id} type="button" aria-pressed={modo === id} onClick={() => changeModo(id)}>{label}</button>
                ))}
              </div>
              {modo === 'mes' && (
                <div className={styles.qAptoMes}>
                  <button type="button" onClick={() => shiftMonth(-1)} aria-label={tr('Mês anterior')}><ChevronLeft size={18} aria-hidden="true" /></button>
                  <b>{ROOM_MES_NOMES[mes - 1]} {ano}</b>
                  <button type="button" onClick={() => shiftMonth(1)} aria-label={tr('Próximo mês')}><ChevronRight size={18} aria-hidden="true" /></button>
                </div>
              )}
              {loading ? <Esqueleto linhas={6} /> : res.content.length === 0 ? (
                <p className={styles.qAptoVazio}>
                  {modo === 'mes' ? tr('Nenhuma reserva neste mês.') : modo === 'anteriores' ? tr('Nenhuma reserva anterior.') : tr('Nenhuma reserva futura.')}
                </p>
              ) : (
                <div className={styles.glGrupo}>
                  {res.content.map((r) => <LbLinhaDia key={r.id} r={r} semQuarto onClick={() => onSelectReserva(r)} />)}
                </div>
              )}
              {res.totalPages > 1 && <Paginacao pagina={page} total={res.totalPages} onIr={setPage} />}
            </>
          )}
        </div>
        {historico && <Historico tipo={historico} numero={room} quartoId={quarto.id} onClose={() => setHistorico(null)} />}
      </div>
    </Janela>
  );
}
