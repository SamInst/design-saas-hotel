import { computeAdjustedTotal, novoPrecoToState } from '../../../../components/ui/PriceAdjustmentModal';
import { tr } from '../../../../i18n';
import { formatDate, diffDays, periodoDiaria } from '../../utils/dateUtils';
import { fmtBRL, descricaoHospedes } from '../../utils/formatters';
import { isPagamentoPendente, detalhesDasDiarias, meiaPorUltimo, groupDiarias, normalizaAdultos } from '../../utils/reservaUtils';

export function periodoEdicao(c) {
  const { editCheckin, editCheckout, maxCheckout, editActiveTab, hasChangedDatesOrRoom, meiaMudou, reserva,
    pessoas, editCalc, editAdj, totalPago, origCalc } = c;
  // Botões de um dia a mais / a menos, nos mesmos limites dos calendários.
  const somaDia = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const podeCheckinDepois  = !!editCheckin && (!editCheckout || somaDia(editCheckin, 1) < editCheckout);
  const podeCheckoutAntes  = !!editCheckout && (!editCheckin || somaDia(editCheckout, -1) > editCheckin);
  const podeCheckoutDepois = !!editCheckout && (!maxCheckout || somaDia(editCheckout, 1) <= maxCheckout);

  // ── Valores (diárias + totais) — mesma lista da view e do passo "Resumo &
  //    Pagamento", compartilhada pelas abas Pessoas e Pagamentos.
  //    O /calcular-preco devolve o preço de tabela, então o ajuste manual salvo
  //    ("Gerenciar Preços") é reaplicado por cima.
  // Sem mudar quarto/datas, valem as diárias gravadas — as mesmas da tabela da view.
  const valGravadas    = (editActiveTab === 'pagamentos' && !hasChangedDatesOrRoom && !meiaMudou)
    ? detalhesDasDiarias(reserva.diarias, pessoas, reserva.dataInicio)
    : [];
  const valPersistidas = valGravadas.length > 0;
  const valDetalhes    = meiaPorUltimo(valPersistidas ? valGravadas : (editCalc?.detalhes ?? []));
  const unico          = editActiveTab === 'reserva';
  const valAdj         = unico ? editAdj : reserva.novoPreco ? novoPrecoToState(reserva.novoPreco) : null;
  const valBaseDiarias = valDetalhes.map((d) => ({ valor: d.valor_final ?? 0 }));
  const valBaseTotal   = valBaseDiarias.reduce((acc, d) => acc + d.valor, 0);
  const valAdjResult   = (valAdj && !(valAdj.mode === 'diaria' && valPersistidas))
    ? computeAdjustedTotal({ baseTotal: valBaseTotal, baseDiarias: valBaseDiarias, ...valAdj })
    : null;
  const valIsDiariaAdj = valAdj?.mode === 'diaria' && !valPersistidas;
  const valDiariaValor = valIsDiariaAdj ? (valAdjResult?.diarias?.[0]?.valor ?? 0) : null;
  const valTotal       = valDetalhes.length > 0
    ? (valAdjResult ? valAdjResult.valorTotal : valBaseTotal)
    : (reserva.valorTotal ?? 0);
  const valDiff        = valTotal - valBaseTotal;
  const valPendente    = Math.max(0, valTotal - totalPago);
  const valQuitado     = valTotal > 0 && totalPago >= valTotal - 0.005;
  // Uma diária só que já vale o total: a linha da diária repete o valor e o "Total" some.
  const valUnico       = valDetalhes.length === 1
    ? (valIsDiariaAdj ? valDiariaValor : (valDetalhes[0].valor_final ?? 0))
    : null;
  const valRedundante  = valUnico !== null && Math.abs(valTotal - valUnico) < 0.005;
  // Valor de cada diária antes desta edição — origCalc é buscado uma só vez ao
  // entrar no modo de edição, então não acompanha o que está sendo alterado.
  // O casamento é pela noite (data da descrição), para seguir correto quando a
  // edição muda o período; sem descrição (pernoite), cai na posição.
  const valOrigDetalhes = valPersistidas ? [] : (origCalc?.detalhes ?? []);
  const valOrigPorNoite = new Map();
  valOrigDetalhes.forEach((d, i) => {
    valOrigPorNoite.set(periodoDiaria(d.descricao) || `#${i}`, d.valor_final ?? 0);
  });
  const valDetalhesComAnterior = valDetalhes.map((d, i) => {
    const ant = valOrigPorNoite.get(periodoDiaria(d.descricao) || `#${i}`);
    return (ant != null && Math.abs(ant - (d.valor_final ?? 0)) >= 0.005)
      ? { ...d, _valorAnterior: ant }
      : d;
  });
  const valGrupos      = groupDiarias(valDetalhesComAnterior, valIsDiariaAdj ? () => valDiariaValor : null);
  const mostraOcupEd   = new Set(valDetalhesComAnterior.map((d) => normalizaAdultos(descricaoHospedes(d.descricao)) || '—')).size > 1;
  return { somaDia, podeCheckinDepois, podeCheckoutAntes, podeCheckoutDepois, valGravadas, valPersistidas,
    valDetalhes, unico, valAdj, valBaseDiarias, valBaseTotal, valAdjResult, valIsDiariaAdj, valDiariaValor,
    valTotal, valDiff, valPendente, valQuitado, valUnico, valRedundante, valOrigDetalhes, valOrigPorNoite,
    valDetalhesComAnterior, valGrupos, mostraOcupEd };
}

export function resumoEdicao(c) {
  const { pendingOps, editActiveTab, hasChangedDatesOrRoom, meiaMudou, reserva, valTotal, editCalcLoading,
    valDetalhes, editCheckin, editCheckout, totalPago } = c;
  // Pessoas ou período alterados recalculam as diárias: compara com o total gravado.
  const pessoasMudaram = pendingOps.some((o) => o.type === 'addPessoa' || o.type === 'removePessoa');
  const periodoMudou   = editActiveTab === 'dados' && (hasChangedDatesOrRoom || meiaMudou);
  const totalAntes     = reserva.valorTotal ?? 0;
  const difPessoas     = valTotal - totalAntes;
  const mostraDif      = (pessoasMudaram || periodoMudou) && !editCalcLoading && valDetalhes.length > 0 && Math.abs(difPessoas) >= 0.005;

  const pagoAntes  = (reserva.pagamentos ?? []).filter((p) => !p.cancelado && !isPagamentoPendente(p.formaPagamento)).reduce((s, p) => s + (p.valor ?? 0), 0);
  const totalNovo  = valDetalhes.length > 0 ? valTotal : totalAntes;
  const nAddPes    = pendingOps.filter((o) => o.type === 'addPessoa').length;
  const nRemPes    = pendingOps.filter((o) => o.type === 'removePessoa').length;
  const diasNovos  = editCheckin && editCheckout ? diffDays(formatDate(editCheckin), formatDate(editCheckout)) : 0;
  const linhaCmp   = (rot, antes, novo, mudou = antes !== novo) => ({ rot, antes, novo, mudou });
  const linhasValores = (comPago) => [
    linhaCmp(tr('Total'), fmtBRL(totalAntes), fmtBRL(totalNovo)),
    ...(comPago ? [linhaCmp(tr('Pago'), fmtBRL(pagoAntes), fmtBRL(totalPago))] : []),
    linhaCmp(tr('Pendente'), fmtBRL(Math.max(0, totalAntes - pagoAntes)), fmtBRL(Math.max(0, totalNovo - totalPago))),
  ];
  return { pessoasMudaram, periodoMudou, totalAntes, difPessoas, mostraDif, pagoAntes, totalNovo, nAddPes,
    nRemPes, diasNovos, linhaCmp, linhasValores };
}
