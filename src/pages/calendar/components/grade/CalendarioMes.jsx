import { DoorOpen, DoorClosed } from 'lucide-react';
import styles from '../../BookingCalendar.module.css';
import { tr, locale } from '../../../../i18n';
import { formatDate } from '../../utils/dateUtils';
import { fmtRoom } from '../../utils/formatters';
import { sazonalidadeDoDia } from '../../utils/reservaUtils';
import { DIAS_NA_TELA } from '../../constants/calendarConstants';

export function CalendarioMes({ base, reservas, todayStr, diaSel, onDia, quartosVis = null, verOcupacao = false, sazonalidades = null }) {
  const ano = base.getFullYear();
  const mes = base.getMonth();
  const ini = new Date(ano, mes, 1);
  ini.setDate(ini.getDate() - ini.getDay());
  const fim = new Date(ano, mes + 1, 0);
  fim.setDate(fim.getDate() + (6 - fim.getDay()));
  const dias = [];
  for (const d = new Date(ini); d <= fim; d.setDate(d.getDate() + 1)) dias.push(new Date(d));
  const semana = Array.from({ length: 7 }, (_, i) => new Date(2024, 8, 1 + i).toLocaleDateString(locale(), { weekday: 'short' }));
  const ativas = reservas.filter((r) => r.status !== 'cancelado' && r.dataInicio && r.dataFim && (!quartosVis || quartosVis.has(String(r.quarto))));
  const totalQ = quartosVis?.size ?? 0;
  return (
    <div className={styles.mesWrap}>
      <div className={styles.mesSemana}>
        {semana.map((w) => <span key={w}>{w.replace('.', '')}</span>)}
      </div>
      <div className={styles.mesGrade} style={{ gridTemplateRows: `repeat(${dias.length / 7}, minmax(96px, 1fr))` }}>
        {dias.map((d) => {
          const ds = formatDate(d);
          const fora = d.getMonth() !== mes;
          const doDia = ativas.filter((r) => r.dataInicio <= ds && (ds < r.dataFim || (r.dataInicio === r.dataFim && ds === r.dataInicio)));
          const entradas = doDia.filter((r) => r.dataInicio === ds).length;
          const saidas = ativas.filter((r) => r.dataFim === ds && r.dataInicio !== ds).length;
          const ocupados = new Set(doDia.map((r) => String(r.quarto))).size;
          const pct = totalQ ? Math.round((ocupados / totalQ) * 100) : 0;
          const faixa = !verOcupacao || !totalQ || fora ? '' : pct >= 80 ? 'alta' : pct >= 50 ? 'media' : 'baixa';
          const saz = sazonalidades && !fora ? sazonalidadeDoDia(sazonalidades, ds) : null;
          return (
            <button key={ds} type="button" onClick={() => onDia(ds)}
              aria-label={tr('{{data}}: {{q}} quartos ocupados de {{t}}, {{e}} entradas, {{s}} saídas', { data: d.toLocaleDateString(locale(), { day: 'numeric', month: 'long' }), q: ocupados, t: totalQ, e: entradas, s: saidas })}
              aria-current={ds === todayStr ? 'date' : undefined}
              style={faixa ? { '--occ': `${pct}%` } : undefined}
              className={[styles.mesDia, fora ? styles.mesDiaFora : '', ds === todayStr ? styles.mesDiaHoje : '', ds === diaSel ? styles.mesDiaSel : '', ds < todayStr ? styles.mesDiaPassado : '', faixa ? styles['mesOcup_' + faixa] : ''].join(' ')}>
              <span className={styles.mesDiaTopo}>
                <b>{d.getDate()}</b>
                {faixa
                  ? <small className={styles.mesOcupTxt} title={tr('{{o}} de {{t}} quartos ocupados', { o: ocupados, t: totalQ })}>{pct}% · {tr('{{n}} livres', { n: Math.max(0, totalQ - ocupados) })}</small>
                  : doDia.length > 0 && <small>{doDia.length} {doDia.length === 1 ? tr('quarto') : tr('quartos')}</small>}
              </span>
              {saz && <span className={styles.mesSaz} title={tr('Sazonalidade: {{s}}', { s: saz })}>{saz}</span>}
              <span className={styles.mesItens}>
                {doDia.slice(0, 3).map((r) => (
                  <span key={r.id} className={[styles.mesItem, styles['mesItem_' + r.status] ?? ''].join(' ')}>
                    <em>{fmtRoom(r.quarto)}</em> {r.titularNome}
                  </span>
                ))}
                {doDia.length > 3 && <span className={styles.mesMais}>{tr('+{{n}} mais', { n: doDia.length - 3 })}</span>}
              </span>
              {(entradas > 0 || saidas > 0) && (
                <span className={styles.mesMov}>
                  {entradas > 0 && <span title={tr('Entradas')}><DoorOpen size={13} className={styles.mesMovIn} /> {entradas}</span>}
                  {saidas > 0 && <span title={tr('Saídas')}><DoorClosed size={13} className={styles.mesMovOut} /> {saidas}</span>}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function EsqueletoGrade({ leftW, dias = DIAS_NA_TELA }) {
  return (
    <div className={styles.skGrade} style={{ '--lw': `${leftW}px` }} aria-busy="true" aria-label={tr('Carregando...')}>
      <div className={styles.skGradeTopo}>
        <span className={styles.skGradeCanto} />
        <span className={styles.skGradeDias}>
          {Array.from({ length: dias }, (_, i) => (
            <span key={i} className={styles.skGradeDia}>
              <span className={styles.sk} style={{ width: '58%' }} />
              <span className={[styles.sk, styles.skFino].join(' ')} style={{ width: '30%' }} />
            </span>
          ))}
        </span>
      </div>
      {Array.from({ length: 10 }, (_, i) => (
        <div key={i} className={[styles.skGradeLinha, i % 4 === 0 ? styles.skGradeCat : ''].join(' ')}>
          <span className={styles.skGradeQuarto}>
            <span className={[styles.sk, styles.skEscuro].join(' ')} style={{ width: i % 4 === 0 ? '80%' : '62%' }} />
          </span>
          <span className={styles.skGradeCelulas}>
            {i % 4 !== 0 && (
              <span className={[styles.sk, styles.skBarra].join(' ')}
                style={{ left: `${(i * 23) % 55}%`, width: `${16 + (i * 37) % 26}%` }} />
            )}
            {i % 4 === 2 && (
              <span className={[styles.sk, styles.skBarra].join(' ')} style={{ left: i === 2 ? '8%' : '70%', width: '18%' }} />
            )}
          </span>
        </div>
      ))}
    </div>
  );
}
