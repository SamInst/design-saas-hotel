import { useState, useCallback, useEffect } from 'react';
import { ChevronRight, Users, Bell, Check } from 'lucide-react';
import { hospedagemApi } from '../../../../services/api';
import styles from '../../BookingCalendar.module.css';
import { comoBotao } from '../../utils/acessivel';
import { tr } from '../../../../i18n';
import { diffDays, fmtDiaMes, haQuantoTempo } from '../../utils/dateUtils';
import { fmtRoom, diariasTxt, maisRecentePrimeiro } from '../../utils/formatters';
import { normalizeReserva } from '../../utils/reservaUtils';
import { Esqueleto } from '../../shared/comum';
import { Janela } from '../../shared/janelas/janelas';
import { CreateModal } from '../../shared/CreateModal/CreateModal';
import { CalendarButton } from '../../../../components/ui/CalendarButton';

export function SolicitacoesModal({ onClose, onSelectReserva, onAprovar, naAba = false, buscaExterna = '' }) {
  const [solicitacoes, setSolicitacoes] = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [showCreate,   setShowCreate]   = useState(false);
  const busca = buscaExterna;

  const fetchSolicitacoes = useCallback(() => {
    setLoading(true);
    hospedagemApi.buscar({ status: 'RESERVA_SOLICITADA' })
      .then((data) => {
        const flat = Array.isArray(data) ? data : [];
        const seen = new Set();
        const out  = [];
        for (const r of flat) {
          if (!seen.has(r.id)) { seen.add(r.id); out.push(normalizeReserva(r)); }
        }
        setSolicitacoes(out.filter((r) => r.dataInicio)
          .sort((a, b) => maisRecentePrimeiro({ data: a.dataHoraRegistro, id: a.id }, { data: b.dataHoraRegistro, id: b.id })));
      })
      .catch(() => setSolicitacoes([]))
      .finally(() => setLoading(false));
  }, []); // eslint-disable-line

  useEffect(() => { fetchSolicitacoes(); }, []); // eslint-disable-line

  return (
    <>
      {showCreate && (
        <CreateModal
          forceSolicitacao
          reservas={[]}
          categorias={[]}
          tiposPagamento={[]}
          roomDescMap={{}}
          onClose={() => setShowCreate(false)}
          onSave={() => { setShowCreate(false); fetchSolicitacoes(); }}
          onNotify={() => {}}
        />
      )}

      <Janela open={!showCreate} onClose={onClose} size="md" hideHeader={naAba}
        title={naAba ? null : <><Bell size={15} /> {tr('Solicitações')}{!loading && solicitacoes.length > 0 && <span className={styles.janelaChip}>{solicitacoes.length} {tr('pendente')}{solicitacoes.length !== 1 ? 's' : ''}</span>}</>}
      >
        {naAba ? (loading ? <Esqueleto /> : (() => {
          const q = busca.trim().toLowerCase();
          const lista = q ? solicitacoes.filter((r) => [r.pessoasOrcamento?.[0]?.nome, r.titularNome].some((n) => (n ?? '').toLowerCase().includes(q))) : solicitacoes;
          if (lista.length === 0) return <p className={styles.sideVazio}>{q ? tr('Nenhuma solicitação encontrada.') : tr('Nenhuma solicitação pendente.')}</p>;
          const linha = (r) => (
            <button key={r.id} type="button" className={styles.lbOrc} onClick={() => onSelectReserva(r)}>
              <span className={styles.lbInfo}>
                <b className={styles.lbNome}>{r.pessoasOrcamento?.[0]?.nome ?? r.titularNome}</b>
                <span className={[styles.lbMeta, styles.lbMetaCorta].join(' ')}>
                  {fmtDiaMes(r.dataInicio)} → {fmtDiaMes(r.dataFim)} · {r.categoria || (r.quarto != null ? `${tr('Apartamento')} ${fmtRoom(r.quarto)}` : tr('Sem apartamento'))}
                </span>
              </span>
              <small className={styles.lbTempo}>{haQuantoTempo(r.dataHoraRegistro)}</small>
            </button>
          );
          const grupos = new Map();
          const individuais = [];
          for (const r of lista) {
            if (r.grupo_id != null) grupos.set(r.grupo_id, [...(grupos.get(r.grupo_id) ?? []), r]);
            else individuais.push(r);
          }
          return (
            <>
              {[...grupos.entries()].map(([gid, membros]) => (
                <section key={gid} className={styles.lbSecao}>
                  <div className={styles.lbSecaoHead}>
                    <span>{tr('grupo')}</span><h2>{membros[0].titularNome}</h2>
                    {onAprovar
                      ? <CalendarButton variant="primary" type="button" className={styles.lbAprovar} onClick={() => onAprovar(membros, gid, membros[0].titularNome)}><Check size={13} /> {tr('Aprovar')}</CalendarButton>
                      : <span className={styles.lbQtd}>{membros.length}</span>}
                  </div>
                  {membros.map(linha)}
                </section>
              ))}
              {individuais.length > 0 && (
                <section className={styles.lbSecao}>
                  <div className={styles.lbSecaoHead}><h2>{tr('Individuais')}</h2><span className={styles.lbQtd}>{individuais.length}</span></div>
                  {individuais.map(linha)}
                </section>
              )}
            </>
          );
        })()) : loading ? (
          <Esqueleto />
        ) : solicitacoes.length === 0 ? (
          <div className={styles.emptyState}>{tr('Nenhuma solicitação pendente.')}</div>
        ) : (
          (() => {
            const linha = (r) => (
              <div key={r.id} {...comoBotao} className={styles.dayRoomRow} onClick={() => onSelectReserva(r)}>
                <div className={styles.searchDropInfo}>
                  <div className={styles.searchDropName}>{r.pessoasOrcamento?.[0]?.nome ?? r.titularNome}</div>
                  <div className={styles.searchDropMeta}>
                    {r.quarto != null ? <>{tr('Apartamento')} {fmtRoom(r.quarto)} · </> : <>{tr('Sem apartamento')} · </>}{fmtDiaMes(r.dataInicio)} → {fmtDiaMes(r.dataFim)} · {diariasTxt(diffDays(r.dataInicio, r.dataFim))}
                  </div>
                </div>
                <ChevronRight size={15} style={{ color: 'var(--text-2)', flexShrink: 0 }} />
              </div>
            );
            const grupos = new Map();
            const individuais = [];
            for (const r of solicitacoes) {
              if (r.grupo_id != null) grupos.set(r.grupo_id, [...(grupos.get(r.grupo_id) ?? []), r]);
              else individuais.push(r);
            }
            return (
              <div className={styles.solListas}>
                {grupos.size > 0 && (
                  <div className={styles.solSecao}>
                    <span className={styles.solSecaoTit}>{tr('Grupos')}</span>
                    {[...grupos.entries()].map(([gid, membros]) => (
                      <div key={gid} className={styles.solGrupo}>
                        <div className={styles.solGrupoHead}>
                          <span className={styles.solGrupoNome}>
                            <Users size={14} /> {membros[0].titularNome}
                            <small>{tr('Grupo')} {gid} · {membros.length} {membros.length === 1 ? tr('apartamento') : tr('apartamentos')}</small>
                          </span>
                          {onAprovar && (
                            <CalendarButton variant="secondary" type="button" className={[styles.rvBtn, styles.rvBtnPrimary, styles.rvBtnSm].join(' ')}
                              onClick={() => onAprovar(membros, gid, membros[0].titularNome)}>
                              <Check size={13} /> {tr('Aprovar grupo')}
                            </CalendarButton>
                          )}
                        </div>
                        <div className={styles.dayRoomList}>{membros.map(linha)}</div>
                      </div>
                    ))}
                  </div>
                )}
                {individuais.length > 0 && (
                  <div className={styles.solSecao}>
                    <span className={styles.solSecaoTit}>{tr('Individuais')}</span>
                    <div className={styles.dayRoomList}>{individuais.map(linha)}</div>
                  </div>
                )}
              </div>
            );
          })()
        )}
      </Janela>
    </>
  );
}
