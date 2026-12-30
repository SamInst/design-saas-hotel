import { useState, useEffect, useMemo } from 'react';
import { FileDown, FileText } from 'lucide-react';
import { Button } from '../../../../components/ui/Button';
import { gerarVoucherReserva } from '../../shared/gerarVoucherReserva';
import { userStorage, orcamentoApi } from '../../../../services/api';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { addDays, diffDays, fmtDateBR, calcAge } from '../../utils/dateUtils';
import { fmtBRL, fmtRoom, diariasTxt, initials } from '../../utils/formatters';
import { normalizeReserva } from '../../utils/reservaUtils';
import { Esqueleto } from '../../shared/comum';
import { Janela } from '../../shared/janelas/janelas';
import { CalendarButton } from '../../../../components/ui/CalendarButton';

// ─── Orçamento Detail Modal ───────────────────────────────────────────────────
export function OrcamentoDetailModal({ orcamentoId, onClose, onSelectReserva, roomDescMap }) {
  const [orc,      setOrc]      = useState(null);
  const [loading,  setLoading]  = useState(true);
  const [priceOpen, setPriceOpen] = useState({});

  useEffect(() => {
    orcamentoApi.buscar({ orcamentoId })
      .then((data) => {
        // GET /orcamento/buscar retorna array
        const item = Array.isArray(data) ? data[0] : data;
        setOrc(item ?? null);
      })
      .catch(() => setOrc(null))
      .finally(() => setLoading(false));
  }, [orcamentoId]);

  // Suporte a `hospedagens` (novo) e `reservas` (legado)
  const reservas = useMemo(() => {
    const list = orc?.hospedagens ?? orc?.reservas ?? [];
    return list.map((h) => normalizeReserva({
      ...h,
      orcamento_info: {
        id:               orc?.id,
        nome_solicitante: orc?.nome_solicitante,
        data_hora_registro: orc?.data_hora_registro,
      },
    })).filter((r) => r.dataInicio);
  }, [orc]);
  const grandTotal = reservas.reduce((s, r) => s + (r.valorTotal ?? 0), 0);
  const totalPago  = reservas.reduce((s, r) => s + (r.totalPago  ?? 0), 0);
  const pendente   = Math.max(0, grandTotal - totalPago);

  const handleDownload = () => {
    // Group reservas by period (same checkin+checkout)
    const periodMap = new Map();
    reservas.forEach((r) => {
      const key = `${r.dataInicio}_${r.dataFim}`;
      if (!periodMap.has(key)) periodMap.set(key, { checkin: r.dataInicio, checkout: r.dataFim, rooms: [], roomHospedes: {} });
      const p = periodMap.get(key);
      p.rooms.push(String(r.quarto));
      p.roomHospedes[String(r.quarto)] = r.hospedes?.length > 0 ? r.hospedes : (r.pessoasOrcamento ?? []);
    });
    const displayPeriodos = [...periodMap.values()];
    const periodoMode = displayPeriodos.length > 1 ? 'multiplos' : 'unico';

    const precosCalc = {};
    const quartosObs = {};
    displayPeriodos.forEach((p, pi) => {
      p.rooms.forEach((quartoId) => {
        const r = reservas.find((rv) => String(rv.quarto) === quartoId && rv.dataInicio === p.checkin && rv.dataFim === p.checkout);
        precosCalc[`${quartoId}_${pi}`] = { valor_total: r?.valorTotal ?? 0, detalhes: [], sazonalidades_aplicadas: [] };
        if (r?.observacao) quartosObs[`${quartoId}_${pi}`] = r.observacao;
      });
    });
    const _u = userStorage.get();
    const titular = reservas[0]?.hospedes?.[0] ?? reservas[0]?.pessoasOrcamento?.[0] ?? null;
    const solicitanteData = {
      nome:           orc?.nome_solicitante ?? titular?.nome ?? '',
      cpf:            titular?.cpf ?? '',
      telefone:       titular?.telefone ?? '',
      email:          titular?.email ?? '',
      dataNascimento: titular?.dataNascimento ?? '',
      dataRegistro:   orc?.data_hora_registro ?? '',
    };
    gerarVoucherReserva({ tipo: 'grupo', periodoMode, displayPeriodos, precosCalc, quartosObs, roomDescMap, userName: _u?.pessoa?.nome ?? _u?.nome ?? '', solicitante: solicitanteData });
  };

  const solicitante   = orc?.nome_solicitante ?? '';
  const dataRegistro  = orc?.data_hora_registro ?? '';

  return (
    <Janela open onClose={onClose} size="md"
      title={<><FileText size={15} /> {tr('Orçamento')} {solicitante ? `— ${solicitante}` : ''}</>}
      footer={
        <div className={styles.footerSpread}>
          <CalendarButton as={Button} variant="outline" baseVariant="secondary" onClick={onClose}>{tr('← Voltar')}</CalendarButton>
          <CalendarButton variant="secondary" className={styles.orcDownloadBtn} onClick={handleDownload} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '0 12px', width: 'auto' }}>
            <FileDown size={15} /> <span style={{ fontSize: 12 }}>{tr('Baixar PDF')}</span>
          </CalendarButton>
        </div>
      }
    >
      {loading ? (
        <Esqueleto linhas={5} avatar={false} />
      ) : !orc ? (
        <div className={styles.emptyState}>{tr('Não foi possível carregar o orçamento.')}</div>
      ) : (
        <div className={styles.step3Root} style={{ padding: '14px 16px' }}>

          {/* ── Financial summary strip ── */}
          <div className={styles.priceCard} style={{ marginBottom: 14 }}>
            <div className={styles.priceCardHeader} style={{ cursor: 'default' }}>
              <span className={styles.priceCardSummary}>
                <span className={styles.finStripItem}>{tr('Valor Total')} <b>{fmtBRL(grandTotal)}</b></span>
                <span className={styles.finStripDivider} />
                <span className={styles.finStripItem}>{tr('Pago')} <b style={{ color: 'var(--emerald)' }}>{fmtBRL(totalPago)}</b>{grandTotal > 0 && <span style={{ fontSize: 10, color: 'var(--text-2)', marginLeft: 3 }}>({Math.round(totalPago / grandTotal * 100)}%)</span>}</span>
                <span className={styles.finStripDivider} />
                <span className={styles.finStripItem}>{tr('Pendente')} <b style={{ color: pendente > 0 ? '#f97316' : 'var(--emerald)' }}>{fmtBRL(pendente)}</b>{grandTotal > 0 && <span style={{ fontSize: 10, color: 'var(--text-2)', marginLeft: 3 }}>({Math.round(pendente / grandTotal * 100)}%)</span>}</span>
              </span>
            </div>
          </div>

          {/* ── Reservas grouped by period ── */}
          {(() => {
            // Group by period key
            const periodMap = new Map();
            reservas.forEach((r) => {
              const key = `${r.dataInicio}_${r.dataFim}`;
              if (!periodMap.has(key)) periodMap.set(key, { dataInicio: r.dataInicio, dataFim: r.dataFim, reservas: [] });
              periodMap.get(key).reservas.push(r);
            });
            const periods = [...periodMap.values()];
            const multiPeriod = periods.length > 1;

            return periods.map((period) => {
              const pDias = diffDays(period.dataInicio, period.dataFim);
              return (
                <div key={`${period.dataInicio}_${period.dataFim}`}>
                  {/* Period band — only when multiple periods */}
                  {multiPeriod && (
                    <div className={styles.step3PeriodoBand} style={{ marginBottom: 0 }}>
                      <span className={styles.step3PeriodoBandDates}>{fmtDateBR(period.dataInicio)} → {fmtDateBR(period.dataFim)} · {diariasTxt(pDias)}</span>
                    </div>
                  )}

                  {period.reservas.map((r) => {
                    const dias     = diffDays(r.dataInicio, r.dataFim);
                    const hospedes = r.pessoasOrcamento?.length > 0 ? r.pessoasOrcamento : (r.hospedes ?? []);
                    const isOpen   = !!priceOpen[r.id];
                    const valorDiaria = dias > 0 ? r.valorTotal / dias : 0;
                    return (
                      <div key={r.id} className={styles.orcRoomCard}>
                        {/* Room label */}
                        <div className={styles.orcRoomCardLabel}>
                          {tr('Apartamento')} {fmtRoom(r.quarto)}
                          {!multiPeriod && <span style={{ fontWeight: 400, color: 'var(--text-2)', fontSize: 12, marginLeft: 8 }}>{fmtDateBR(r.dataInicio)} → {fmtDateBR(r.dataFim)} · {diariasTxt(dias)}</span>}
                        </div>

                        <div className={styles.orcRoomCardBody}>
                          {/* Hóspedes */}
                          {hospedes.length > 0 && (
                            <div className={styles.orcHospedeList} style={{ marginTop: 0 }}>
                              {hospedes.map((h, hi) => {
                                const age = calcAge(h.dataNascimento);
                                return (
                                  <div key={h.id ?? hi} className={styles.orcHospedeRow}>
                                    <div className={styles.initialsCircleSm}>{initials(h.nome)}</div>
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                      <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text)' }}>{h.nome}</div>
                                      <div style={{ fontSize: 11, color: 'var(--text-2)' }}>
                                        {age !== null ? `${age} anos` : ''}
                                        {h.dataNascimento ? ` · ${h.dataNascimento}` : ''}
                                      </div>
                                    </div>
                                    {hi === 0 && <span className={styles.titularBadge} style={{ flexShrink: 0 }}>{tr('Titular')}</span>}
                                  </div>
                                );
                              })}
                            </div>
                          )}

                          {/* Price breakdown */}
                          {r.valorTotal > 0 && (
                            <div className={styles.step3PriceBlock}>
                              {dias > 0 && Array.from({ length: dias }).map((_, di) => {
                                const from = addDays(r.dataInicio, di);
                                const to   = addDays(r.dataInicio, di + 1);
                                return (
                                  <div key={di} className={styles.step3PriceRow}>
                                    <span className={styles.step3PriceDesc}>{tr('Diária')} {di + 1} &nbsp;{fmtDateBR(from)} → {fmtDateBR(to)}</span>
                                    <span className={styles.step3PriceVal}>{fmtBRL(valorDiaria)}</span>
                                  </div>
                                );
                              })}
                              <div className={styles.step3PriceTotal}>
                                <span>{tr('Total')}</span>
                                <span>{fmtBRL(r.valorTotal)}</span>
                              </div>
                            </div>
                          )}

                          {r.observacao && (
                            <div style={{ fontSize: 12, color: 'var(--text-2)', fontStyle: 'italic' }}>{r.observacao}</div>
                          )}

                          <div style={{ textAlign: 'right' }}>
                            <CalendarButton variant="ghost" style={{ fontSize: 11, color: '#ef4444', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }} onClick={() => onSelectReserva(r)}>
                              {tr('Ver reserva →')}
                            </CalendarButton>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            });
          })()}

          {dataRegistro && (
            <div className={styles.dadosRegistrado}>
              <span className={styles.kvLabel}>{tr('Solicitado em')}</span>
              <span className={styles.kvVal}>{dataRegistro}</span>
            </div>
          )}
        </div>
      )}
    </Janela>
  );
}
