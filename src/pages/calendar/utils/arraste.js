import { addDays } from './dateUtils';

export const noiteOcupada = (reservas, quarto, dia) =>
  reservas.some((r) => r.quarto === quarto && r.status !== 'cancelado' && r.dataInicio <= dia && dia < r.dataFim);

export const periodoArrastado = ({ reservas, quarto, origem, alvo, hoje }) => {
  if (alvo >= origem) {
    let fim = origem;
    while (fim < alvo && !noiteOcupada(reservas, quarto, fim)) fim = addDays(fim, 1);
    return fim > origem ? { start: origem, end: fim } : null;
  }
  const limite = alvo < hoje ? hoje : alvo;
  let inicio = origem;
  while (inicio > limite && !noiteOcupada(reservas, quarto, addDays(inicio, -1))) inicio = addDays(inicio, -1);
  return inicio < origem ? { start: inicio, end: origem } : null;
};
