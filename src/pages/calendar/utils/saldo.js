import { isPagamentoPendente } from './reservaUtils';

const SEM_SALDO = ['orcamento', 'cancelado'];

export const situacaoSaldo = ({ status, total, pago, grupo = false }) => {
  if (SEM_SALDO.includes(status)) return { tipo: 'sem', valor: 0 };
  if (grupo) return { tipo: 'grupo', valor: 0 };
  const falta = Math.round(((total ?? 0) - (pago ?? 0)) * 100) / 100;
  return falta > 0 ? { tipo: 'devendo', valor: falta } : { tipo: 'quitado', valor: 0 };
};

export const totalConsumo = (r) => (r?.consumos ?? []).filter((c) => !c.despesaPessoal).reduce((s, c) => s + (c.valorTotal ?? 0), 0);

export const totalComConsumo = (r) => (r?.valorTotal ?? 0) + totalConsumo(r);

export const saldoReserva = (r) => {
  const ativos = (r.pagamentos ?? []).filter((p) => !p.cancelado);
  return situacaoSaldo({
    status: r.status,
    total: totalComConsumo(r),
    pago: ativos.filter((p) => !isPagamentoPendente(p.formaPagamento)).reduce((s, p) => s + (p.valor ?? 0), 0),
    grupo: ativos.some((p) => p.grupoId != null),
  });
};

export const acaoPrincipal = ({ status, podeCheckin, devendo, podeReceberHospedado = false }) => {
  if (status === 'solicitada') return 'aprovar';
  if (status === 'confirmada') return !podeCheckin && devendo ? 'receber' : 'checkin';
  if (status === 'hospedado' && devendo && podeReceberHospedado) return 'receber';
  if (['hospedado', 'finalizado', 'ausente'].includes(status)) return 'voucher';
  return null;
};

export const resumoDeHoje = (lista, hoje) => {
  const ativas = (lista ?? []).filter((r) => r.status !== 'cancelado');
  return {
    chegam: ativas.filter((r) => r.dataInicio === hoje),
    saem: ativas.filter((r) => r.dataFim === hoje),
    devem: ativas.filter((r) => saldoReserva(r).tipo === 'devendo'),
  };
};
