import { tr } from '../../../i18n';
import { fmtRoom } from './formatters';

export const descricaoConsumo = (quarto, pagador, itens) => {
  const somados = itens.reduce((m, i) => m.set(i.nome, (m.get(i.nome) ?? 0) + i.qtd), new Map());
  const lista = [...somados].map(([nome, qtd]) => `x${qtd} ${nome}`).join(', ');
  return `Apt ${fmtRoom(Number(quarto))} - ${tr('Consumo')} (${pagador.trim()}) ${lista}`.slice(0, 230);
};

/** Com a hospedagem quitada, o que estava na conta também conta como pago. */
export const resumoConsumo = (consumos = [], quitado = false) => {
  const grupos = { pendente: [], pago: [], pessoal: [] };
  consumos.forEach((c) => grupos[c.despesaPessoal ? 'pessoal' : c.pago || quitado ? 'pago' : 'pendente'].push(c));
  const soma = (lista) => lista.reduce((s, c) => s + c.valorTotal, 0);
  const pago = soma(grupos.pago);
  const pendente = soma(grupos.pendente);
  return { grupos, pago, pendente, total: pago + pendente };
};
