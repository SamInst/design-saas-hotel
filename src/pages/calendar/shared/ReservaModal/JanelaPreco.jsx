import { PriceAdjustmentModal } from '../../../../components/ui/PriceAdjustmentModal';
import { hospedagemApi } from '../../../../services/api';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { fmtBRL } from '../../utils/formatters';
import { normalizeReserva } from '../../utils/reservaUtils';
import { Esqueleto, Dica } from '../comum';
import { BalaoConfirma } from '../balao';
import { PainelReserva, CabFolhaCtx, PainelFolhaAcao } from '../janelas/janelas';

export function janelaPreco(c) {
  const { showAdjPreco, adjCalc, reserva, cabFolha, inline, totalPago, setShowAdjPreco, onUpdate, onSync,
    onNotify } = c;
  return (
    showAdjPreco && (
      adjCalc ? (() => {
        // Diárias gravadas (com id) são a base: o ajuste por diária grava o valor de cada uma.
        // Sem elas (registro antigo), vale o /calcular-preco e só o total é atualizado.
        const gravadas    = (reserva.diarias ?? []).filter((d) => d.id != null);
        const baseDiarias = gravadas.length > 0
          ? gravadas.map((d) => ({ id: d.id, valor: d.valor ?? 0, sazonalidade: d.sazonalidade ?? null }))
          : (adjCalc.detalhes || []).map((d) => ({ valor: d.valor_final ?? 0, sazonalidade: d.sazonalidade?.descricao ?? null }));
        const baseTotal = baseDiarias.length
          ? baseDiarias.reduce((s, d) => s + d.valor, 0)
          : (adjCalc.valor_total ?? 0);
        return (
          <CabFolhaCtx.Provider value={cabFolha(null)}>
          <PriceAdjustmentModal
            open
            as={inline ? PainelFolhaAcao : undefined}
            glEstilos={inline ? styles : null} glDica={Dica}
            botaoAplicar={(aplicar, res, raw) => (
              <BalaoConfirma className={[styles.bkBtn, styles.bkPrimario].join(' ')} label={tr('Aplicar')} confirmar={tr('Aplicar')}
                mensagem={raw.mode === 'diaria' ? (
                  <>{tr('Aplicar o valor de')} <b>{fmtBRL(raw.value)}</b> {raw.selecionadas
                    ? (raw.selecionadas.length === 1
                      ? tr('na diária {{n}}', { n: String(raw.selecionadas[0] + 1).padStart(2, '0') })
                      : tr('nas diárias {{n}}', { n: raw.selecionadas.map((i) => String(i + 1).padStart(2, '0')).join(', ') }))
                    : tr('em todas as diárias')}?</>
                ) : <>{tr('Aplicar o novo total de')} <b>{fmtBRL(res.valorTotal)}</b>?</>}
                onConfirm={aplicar} />
            )}
            comparador={inline ? (res, { baseTotal: atual, diff }) => {
              const linhas = [
                [tr('Total'), fmtBRL(atual), fmtBRL(res.valorTotal)],
                ...(totalPago > 0.005 ? [[tr('Pago'), fmtBRL(totalPago), fmtBRL(totalPago)]] : []),
                [tr('Pendente'), fmtBRL(Math.max(0, atual - totalPago)), fmtBRL(Math.max(0, res.valorTotal - totalPago))],
              ];
              return (
                <div className={styles.glDatas}>
                  {linhas.map(([rot, a, n]) => (
                    <div key={rot} className={styles.nrRotulo}>
                      <span>{rot}</span>
                      <b>{a !== n ? <><s style={{ color: 'var(--soft)', fontWeight: 400, marginRight: 6 }}>{a}</s>{n}</> : n}</b>
                    </div>
                  ))}
                  {Math.abs(diff) >= 0.005 && (
                    <div className={styles.nrRotulo}>
                      <span>{diff < 0 ? tr('Desconto') : tr('Adicional')}</span>
                      <b>{diff > 0 ? '+' : ''}{fmtBRL(diff)}</b>
                    </div>
                  )}
                </div>
              );
            } : null}
            onClose={() => setShowAdjPreco(false)}
            baseTotal={baseTotal}
            baseDiarias={baseDiarias}
            onApply={async (result) => {
              if (gravadas.length === 0) {
                // onUpdate (handleUpdateReserva) já re-sincroniza e notifica.
                onUpdate(reserva.id, { valor_total: result.valorTotal }).catch(() => {});
                return;
              }
              try {
                await hospedagemApi.gerenciarPreco(reserva.id, {
                  ...result.requestFields,
                  valor_total: result.valorTotal,
                  diarias: result.diarias ?? undefined,
                });
                onSync?.(normalizeReserva(await hospedagemApi.buscarPorId(reserva.id)));
                onNotify?.(tr('Preço atualizado.'));
              } catch (e) {
                onNotify?.(e?.message ?? tr('Erro ao atualizar preço.'), 'error');
              }
            }}
          />
          </CabFolhaCtx.Provider>
        );
      })() : (
        <PainelReserva inline={inline} acao naView={inline} open onClose={() => setShowAdjPreco(false)} size="sm" title={tr('Editar preços')}>
          <div style={{ padding: 8 }}>
            <Esqueleto linhas={3} avatar={false} />
          </div>
        </PainelReserva>
      )
    )
  );
}
