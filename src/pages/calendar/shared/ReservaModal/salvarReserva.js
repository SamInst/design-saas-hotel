import { computeAdjustedTotal } from '../../../../components/ui/PriceAdjustmentModal';
import { reservaApi, hospedagemApi } from '../../../../services/api';
import { tr } from '../../../../i18n';
import { toBrDate, formatDate } from '../../utils/dateUtils';
import { normalizeReserva } from '../../utils/reservaUtils';

export async function salvarReservaEditada(c) {
  const { setSaving, pendingOps, reserva, categorias, editQuarto, editCheckin, editCheckout, editObs,
    temMeiaEdit, editHoraMeia, idadesDaEdicao, totalNovo, editTipo, editAdj, onSync, setPessoas,
    setPagamentos, setPendingOps, setHasChanges, setInfoCalc, setEditing, setEditActiveTab, onNotify } = c;
  setSaving(true);
  try {
    const idsDe = (tipo) => pendingOps.filter((o) => o.type === tipo).map((o) => o.pessoaId);
    if (idsDe('addPessoa').length) await hospedagemApi.adicionarPessoas(reserva.id, idsDe('addPessoa'));
    if (idsDe('removePessoa').length) await hospedagemApi.removerPessoas(reserva.id, idsDe('removePessoa'));
    const titularOp = [...pendingOps].reverse().find((o) => o.type === 'setTitular');
    if (titularOp) await hospedagemApi.definirTitular(reserva.id, titularOp.pessoaId);

    const catEd   = categorias.find((c) => (c.quartos || []).map(String).includes(String(editQuarto[0])));
    const chegada = (reserva.chegadaPrevista || '').split(' ')[1]?.slice(0, 5) || catEd?.checkin || '14:00';
    const entrada = formatDate(editCheckin);
    await reservaApi.editar(reserva.id, {
      quarto_id:          parseInt(editQuarto[0]),
      status:             'RESERVA_ATIVA',
      data_hora_checkin:  `${toBrDate(entrada)} ${chegada}`,
      data_hora_checkout: `${toBrDate(formatDate(editCheckout))} ${catEd?.checkout || '12:00'}`,
      observacao:         editObs.trim(),
      hora_saida_meia_diaria: temMeiaEdit ? editHoraMeia : null,
      idades_criancas:    idadesDaEdicao(entrada),
      valor_total:        totalNovo,
      ...(editTipo ? { tipo_hospedagem: editTipo } : {}),
    });

    let atual = normalizeReserva(await hospedagemApi.buscarPorId(reserva.id));
    // As diárias são recalculadas no preço de tabela: o ajuste vai por cima das novas.
    const novas = (atual.diarias ?? []).filter((d) => d.id != null).map((d) => ({ id: d.id, valor: d.valor ?? 0 }));
    if (novas.length && (editAdj || reserva.novoPreco)) {
      const base = novas.reduce((t, d) => t + d.valor, 0);
      const res  = computeAdjustedTotal({ baseTotal: base, baseDiarias: novas, ...(editAdj ?? {}) });
      await hospedagemApi.gerenciarPreco(reserva.id, { ...res.requestFields, valor_total: res.valorTotal, diarias: res.diarias ?? undefined });
      atual = normalizeReserva(await hospedagemApi.buscarPorId(reserva.id));
    }
    onSync?.(atual);
    setPessoas(atual.hospedes ?? []);
    setPagamentos(atual.pagamentos ?? []);
    setPendingOps([]);
    setHasChanges(false);
    setInfoCalc(null);
    setEditing(false);
    setEditActiveTab('dados');
    onNotify?.(tr('Reserva atualizada!'));
  } catch (e) {
    onNotify?.(e?.message ?? tr('Erro ao salvar alterações.'), 'error');
  } finally {
    setSaving(false);
  }
}
