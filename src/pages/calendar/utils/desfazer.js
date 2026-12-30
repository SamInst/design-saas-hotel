import { computeAdjustedTotal, novoPrecoToState } from '../../../components/ui/PriceAdjustmentModal';

export const houveMovimento = (antes, depois) =>
  String(antes.quarto) !== String(depois.quarto) || antes.dataInicio !== depois.dataInicio || antes.dataFim !== depois.dataFim;

export const corpoDesfazer = (r, checkoutCategoria) => {
  const [diaSaida, horaSaida] = String(r.saidaPrevista).split(' ');
  return {
    quarto_id: parseInt(r.quarto),
    status: 'RESERVA_ATIVA',
    data_hora_checkin: r.chegadaPrevista,
    data_hora_checkout: r.meiaDiaria ? `${diaSaida} ${checkoutCategoria || '12:00'}` : r.saidaPrevista,
    observacao: (r.observacao ?? '').trim(),
    hora_saida_meia_diaria: r.meiaDiaria ? (horaSaida ?? '').slice(0, 5) : null,
    idades_criancas: r.idadesCriancas ?? [],
    valor_total: r.valorTotal,
    ...(r.tipoHospedagem ? { tipo_hospedagem: r.tipoHospedagem } : {}),
  };
};

const emOrdem = (r) => (r.diarias ?? []).filter((d) => d.id != null).slice().sort((a, b) => (a.numero ?? 0) - (b.numero ?? 0));

export const mesmoValor = (a, b) => Math.abs((a ?? 0) - (b ?? 0)) < 0.005;

export const ajusteParaRestaurar = (antes, atual) => {
  const velhas = emOrdem(antes);
  const novas = emOrdem(atual);
  const casam = velhas.length === novas.length && novas.length > 0;
  const diariasIguais = !casam || novas.every((d, i) => mesmoValor(d.valor, velhas[i].valor));
  if (diariasIguais && mesmoValor(antes.valorTotal, atual.valorTotal)) return null;
  const { requestFields } = computeAdjustedTotal({
    baseTotal: velhas.reduce((s, d) => s + d.valor, 0),
    baseDiarias: velhas,
    ...(novoPrecoToState(antes.novoPreco) ?? {}),
  });
  return {
    ...requestFields,
    valor_total: antes.valorTotal,
    ...(casam ? { diarias: novas.map((d, i) => ({ id: d.id, valor: velhas[i].valor })) } : {}),
  };
};
