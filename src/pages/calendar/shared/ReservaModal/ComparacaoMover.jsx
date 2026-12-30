import { Loader2 } from 'lucide-react';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { toBrDate, formatDate, periodoDiaria, fmtDiaMes, addDaysStr } from '../../utils/dateUtils';
import { fmtBRL, fmtRoom } from '../../utils/formatters';
import { detalhesDasDiarias, meiaPorUltimo } from '../../utils/reservaUtils';

export function compararMudanca(c) {
  const { reserva, origCalc, editCheckin, editCheckout, valDetalhes, valIsDiariaAdj, valDiariaValor,
    totalAntes, totalNovo, editQuarto, editCalcLoading } = c;
  const gravadas = meiaPorUltimo(detalhesDasDiarias(reserva.diarias, reserva.hospedes ?? [], reserva.dataInicio));
  const antigas  = gravadas.length > 0 ? gravadas : (origCalc?.detalhes ?? []);
  const entrada  = editCheckin ? formatDate(editCheckin) : reserva.dataInicio;
  const saida    = editCheckout ? formatDate(editCheckout) : reserva.dataFim;
  const periodo  = (d, inicio, i) => {
    const per = periodoDiaria(d.descricao);
    if (per) return per.replace(/(\d{2}\/\d{2})\/\d{4}/g, '$1').replace(/\s*->\s*/, ' → ');
    const dia = addDaysStr(inicio, i);
    return `${fmtDiaMes(dia)} → ${fmtDiaMes(addDaysStr(dia, 1))}`;
  };
  const antes  = antigas.map((d, i) => ({ periodo: periodo(d, reserva.dataInicio, i), valor: d.valor_final ?? 0 }));
  const depois = valDetalhes.map((d, i) => ({ periodo: periodo(d, entrada, i), valor: valIsDiariaAdj ? valDiariaValor : (d.valor_final ?? 0) }));
  const ajuste = (lista, total) => (lista.length > 0 ? total - lista.reduce((t, d) => t + d.valor, 0) : 0);
  const ajAntes  = ajuste(antes, totalAntes);
  const ajDepois = ajuste(depois, totalNovo);
  const linha = (chave, rotulo, a, b, mudou) => (
    <div key={chave} className={[styles.nrRotulo, styles.mvLinha].join(' ')} data-mudou={mudou || undefined}>
      <span>{rotulo}</span><div>{a}</div><div>{b}</div>
    </div>
  );
  const cabecalho = (
    <div className={[styles.nrRotulo, styles.mvLinha, styles.mvCab].join(' ')}>
      <span /><div>{tr('Antes')}</div><div>{tr('Depois')}</div>
    </div>
  );
  const celula = (d) => (d ? <><b>{fmtBRL(d.valor)}</b><small>{d.periodo}</small></> : <b>—</b>);
  return (
    <div className={styles.edAba}>
      <h3 className={styles.glCab}>{tr('Hospedagem')}</h3>
      <div className={styles.glDatas}>
        {cabecalho}
        {linha('in', tr('Check-in'), <b>{toBrDate(reserva.dataInicio)}</b>, <b>{toBrDate(entrada)}</b>, entrada !== reserva.dataInicio)}
        {linha('out', tr('Check-out'), <b>{toBrDate(reserva.dataFim)}</b>, <b>{toBrDate(saida)}</b>, saida !== reserva.dataFim)}
        {linha('apto', tr('Apartamento'), <b>{fmtRoom(reserva.quarto)}</b>, <b>{fmtRoom(editQuarto[0])}</b>, editQuarto[0] !== String(reserva.quarto))}
      </div>
      <h3 className={styles.glCab}>{tr('Diárias')}{editCalcLoading && <Loader2 size={13} className={styles.spin} />}</h3>
      <div className={styles.glDatas}>
        {cabecalho}
        {Array.from({ length: Math.max(antes.length, depois.length) }, (_, i) => linha(
          i, tr('{{n}}ª Diária', { n: i + 1 }), celula(antes[i]), editCalcLoading ? <b>…</b> : celula(depois[i]),
          !editCalcLoading && (antes[i]?.periodo !== depois[i]?.periodo || Math.abs((antes[i]?.valor ?? 0) - (depois[i]?.valor ?? 0)) >= 0.005),
        ))}
        {!editCalcLoading && (Math.abs(ajAntes) >= 0.005 || Math.abs(ajDepois) >= 0.005) && linha('aj', tr('Ajuste'), <b>{fmtBRL(ajAntes)}</b>, <b>{fmtBRL(ajDepois)}</b>, Math.abs(ajAntes - ajDepois) >= 0.005)}
        {linha('total', tr('Total'), <b>{fmtBRL(totalAntes)}</b>, <b>{editCalcLoading ? '…' : fmtBRL(totalNovo)}</b>, !editCalcLoading && Math.abs(totalAntes - totalNovo) >= 0.005)}
      </div>
    </div>
  );
}
