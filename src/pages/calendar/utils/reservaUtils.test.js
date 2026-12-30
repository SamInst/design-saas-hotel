import { beforeAll, describe, expect, it } from 'vitest';
import i18n from '../../../i18n';
import { computeAdjustedTotal, novoPrecoToState } from '../../../components/ui/PriceAdjustmentModal';
import {
  adicionalMenor, detalhesDasDiarias, diariaSubs, groupDiarias, isPagamentoPendente, mapStatus, meiaPorUltimo,
  normalizeReserva, ocupComValorCriancas, somaAdicional, somaMin,
} from './reservaUtils';

const nbsp = (s) => s.replace(/\s/g, ' ');

beforeAll(async () => { await i18n.changeLanguage('pt'); });

describe('normalizeReserva', () => {
  const base = {
    id: 1, quarto: { id: 7 }, status: 'RESERVA_ATIVA', valor_total: 500,
    data_hora_entrada: '10/12/2026 14:00', data_hora_saida: '13/12/2026 12:00',
    pagamentos: [
      { pagamento: { uuid: 'a', valor: 100, tipo_pagamento: { descricao: 'PIX' } } },
      { pagamento: { uuid: 'b', valor: 50, tipo_pagamento: { descricao: ' pendente ' } } },
    ],
  };

  it('converte datas, quarto, status e soma o pago sem os pendentes', () => {
    const r = normalizeReserva(base);
    expect(r).toMatchObject({ quarto: 7, status: 'confirmada', dataInicio: '2026-12-10', dataFim: '2026-12-13', valorTotal: 500, totalPago: 100 });
  });

  it('comportamento atual: pagamento cancelado ainda entra em totalPago', () => {
    const r = normalizeReserva({ ...base, pagamentos: [{ pagamento: { uuid: 'c', valor: 80, cancelado: true } }] });
    expect(r.totalPago).toBe(80);
  });

  it('mapeia status e pendência de pagamento', () => {
    expect(mapStatus({ status: 'PERNOITE_FINALIZADO_PAGAMENTO_PENDENTE' })).toBe('finalizado');
    expect(mapStatus({ cancelado: true })).toBe('cancelado');
    expect(mapStatus({})).toBe('confirmada');
    expect(isPagamentoPendente('Pendente')).toBe(true);
    expect(isPagamentoPendente(null)).toBe(false);
  });
});

describe('diárias', () => {
  const d = (valor_final, extra = {}) => ({ descricao: 'Diaria 1 - (10/12/2026 -> 11/12/2026) 2 Adulto(s)', valor_final, ...extra });

  it('monta os detalhes a partir das diárias gravadas', () => {
    const [x] = detalhesDasDiarias([{ valor: 150, checkin: '10/12/2026 14:00', checkout: '11/12/2026 12:00', ocupacao: '2 Adulto(s)', sazonalidade: 'Natal' }]);
    expect(x).toMatchObject({ descricao: 'Diaria 1 - (10/12/2026 -> 11/12/2026) 2 Adulto(s)', valor_final: 150, sazonalidade: { descricao: 'Natal' }, meia_diaria: false });
    expect(detalhesDasDiarias([])).toEqual([]);
  });

  it('agrupa iguais, mantém a meia no fim e não a junta com inteira', () => {
    const grupos = groupDiarias([d(100, { meia_diaria: true }), d(100), d(200), d(100)]);
    expect(grupos.map((g) => [g.qtd, g.valor, g.meia])).toEqual([[2, 100, false], [1, 200, false], [1, 100, true]]);
    expect(meiaPorUltimo([d(1, { meia_diaria: true }), d(2)]).map((x) => x.valor_final)).toEqual([2, 1]);
  });

  it('separa valor de adultos e crianças', () => {
    const [g] = groupDiarias([d(240, { descricao: 'Diaria 1 - (x) 2 Adulto(s) + Criança de 10 anos', valor_criancas: 50 })]);
    expect(nbsp(diariaSubs(g))).toBe('2 Adultos (R$ 190,00) + Criança de 10 anos (R$ 50,00)');
    expect(nbsp(ocupComValorCriancas('2 Adulto(s) + Crianças de 5, 5 anos', 80))).toBe('2 Adulto(s) + Crianças de 5, 5 anos (2 × R$ 40,00 = R$ 80,00)');
    expect(adicionalMenor({ valor_criancas: -1 })).toBe(0);
    expect(somaAdicional([{ valor_criancas: 30 }, {}, { valor_criancas: 20 }])).toBe(50);
  });

  it('soma minutos sem passar de 23:59', () => {
    expect(somaMin('12:00', 1)).toBe('12:01');
    expect(somaMin('23:00', 720)).toBe('23:59');
    expect(somaMin('', 30)).toBe('12:30');
  });
});

describe('ajuste de preço', () => {
  const baseDiarias = [{ id: 1, valor: 100 }, { id: 2, valor: 100 }];
  const calc = (o) => computeAdjustedTotal({ baseTotal: 200, baseDiarias, ...o });

  it('aplica desconto e adicional em reais e não fica negativo', () => {
    expect(calc({ mode: 'desconto', sign: 'desconto', value: 30 }).valorTotal).toBe(170);
    expect(calc({ mode: 'desconto', sign: 'adicional', value: 30 }).valorTotal).toBe(230);
    expect(calc({ mode: 'desconto', sign: 'desconto', value: 999 }).valorTotal).toBe(0);
  });

  it('aplica por diária em todas ou só nas selecionadas', () => {
    expect(calc({ mode: 'diaria', value: 80 }).valorTotal).toBe(160);
    expect(calc({ mode: 'diaria', value: 80, selecionadas: [1] }).diarias).toEqual([{ id: 1, valor: 100 }, { id: 2, valor: 80 }]);
  });

  it('comportamento atual: porcentagem fracionada vai arredondada para a API, mas não no total', () => {
    const r = calc({ mode: 'porcentagem', sign: 'desconto', value: 10.5 });
    expect(r.valorTotal).toBe(179);
    expect(r.requestFields.porcentagem).toBe(-11);
  });

  it('reconstrói o ajuste salvo', () => {
    expect(novoPrecoToState({ valor_desconto: -30 })).toEqual({ mode: 'desconto', sign: 'desconto', value: 30 });
    expect(novoPrecoToState({ porcentagem: 10 })).toEqual({ mode: 'porcentagem', sign: 'adicional', value: 10 });
    expect(novoPrecoToState({ valor_diaria: 90 })).toEqual({ mode: 'diaria', sign: 'adicional', value: 90 });
    expect(novoPrecoToState(null)).toBeNull();
  });
});
