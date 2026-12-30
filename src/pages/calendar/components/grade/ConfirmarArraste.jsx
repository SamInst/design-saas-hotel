import { useEffect, useState } from 'react';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { reservaApi } from '../../../../services/api';
import { diffDays, fmtDiaMes, toBrDate } from '../../utils/dateUtils';
import { diariasTxt, fmtBRL, fmtRoom } from '../../utils/formatters';
import { buildGuestCalcParams } from '../../utils/reservaUtils';
import { BalaoAcoes, BalaoCelula } from '../../shared/balao';

export function ConfirmarArraste({ anchor, quarto, periodo, onCancelar, onConfirmar }) {
  const [preco, setPreco] = useState({ fase: 'calculando', valor: null });
  const { start, end } = periodo;

  useEffect(() => {
    let vivo = true;
    setPreco({ fase: 'calculando', valor: null });
    reservaApi.calcularPreco([{ fk_quarto: parseInt(quarto), data_entrada: toBrDate(start), data_saida: toBrDate(end), ...buildGuestCalcParams([{}]) }])
      .then((res) => {
        const valor = (Array.isArray(res) ? res[0] : res)?.valor_total;
        if (vivo) setPreco(valor > 0 ? { fase: 'ok', valor } : { fase: 'sem', valor: null });
      })
      .catch(() => { if (vivo) setPreco({ fase: 'sem', valor: null }); });
    return () => { vivo = false; };
  }, [quarto, start, end]);

  return (
    <BalaoCelula anchor={anchor} interativo rotulo={tr('Nova reserva')}>
      <p className={styles.balaoMsg}>
        <b>{tr('Apartamento')} {fmtRoom(quarto)}</b>
        <br />{fmtDiaMes(start)} → {fmtDiaMes(end)} · {diariasTxt(diffDays(start, end))}
        <br />
        <span aria-live="polite">
          {preco.fase === 'calculando' ? tr('Calculando valor…')
            : preco.fase === 'ok' ? <><b>{fmtBRL(preco.valor)}</b> · {tr('preço de tabela para 1 adulto')}</>
              : tr('O valor será calculado na próxima etapa.')}
        </span>
      </p>
      <BalaoAcoes onCancelar={onCancelar} confirmar={tr('Continuar')} onConfirmar={onConfirmar} />
    </BalaoCelula>
  );
}
