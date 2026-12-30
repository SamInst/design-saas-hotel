import { describe, expect, it } from 'vitest';
import { acaoPrincipal, resumoDeHoje, saldoReserva, situacaoSaldo } from './saldo';
import { noiteOcupada, periodoArrastado } from './arraste';
import { acaoDoAtalho } from './atalhos';
import { ajusteParaRestaurar, corpoDesfazer, houveMovimento } from './desfazer';
import { rotuloDia } from './dateUtils';

const pag = (valor, extra = {}) => ({ valor, formaPagamento: 'PIX', cancelado: false, grupoId: null, ...extra });

describe('saldo', () => {
  it('ignora pagamentos cancelados e pendentes', () => {
    const r = { status: 'confirmada', valorTotal: 300, pagamentos: [pag(100), pag(80, { cancelado: true }), pag(50, { formaPagamento: 'Pendente' })] };
    expect(saldoReserva(r)).toEqual({ tipo: 'devendo', valor: 200 });
  });
  it('não calcula saldo individual de pagamento de grupo, orçamento ou cancelada', () => {
    expect(saldoReserva({ status: 'confirmada', valorTotal: 300, pagamentos: [pag(300, { grupoId: 4 })] }).tipo).toBe('grupo');
    expect(situacaoSaldo({ status: 'orcamento', total: 10, pago: 0 }).tipo).toBe('sem');
    expect(situacaoSaldo({ status: 'cancelado', total: 10, pago: 0 }).tipo).toBe('sem');
    expect(situacaoSaldo({ status: 'hospedado', total: 10, pago: 10 }).tipo).toBe('quitado');
  });
  it('escolhe uma ação principal por situação', () => {
    expect(acaoPrincipal({ status: 'solicitada' })).toBe('aprovar');
    expect(acaoPrincipal({ status: 'confirmada', podeCheckin: true, devendo: true })).toBe('checkin');
    expect(acaoPrincipal({ status: 'confirmada', podeCheckin: false, devendo: true })).toBe('receber');
    expect(acaoPrincipal({ status: 'hospedado', devendo: true, podeReceberHospedado: true })).toBe('receber');
    expect(acaoPrincipal({ status: 'finalizado', devendo: true, podeReceberHospedado: true })).toBe('voucher');
    expect(acaoPrincipal({ status: 'orcamento' })).toBe(null);
  });
  it('separa chegadas, saídas e devedores de hoje', () => {
    const base = { status: 'confirmada', valorTotal: 100, pagamentos: [] };
    const r = resumoDeHoje([
      { ...base, id: 1, dataInicio: '2026-12-30', dataFim: '2027-01-02' },
      { ...base, id: 2, dataInicio: '2026-12-28', dataFim: '2026-12-30', pagamentos: [pag(100)] },
      { ...base, id: 3, dataInicio: '2026-12-30', dataFim: '2026-12-31', status: 'cancelado' },
    ], '2026-12-30');
    expect([r.chegam, r.saem, r.devem].map((l) => l.map((x) => x.id))).toEqual([[1], [2], [1]]);
  });
});

describe('arraste para criar', () => {
  const reservas = [{ quarto: 1, status: 'confirmada', dataInicio: '2026-12-10', dataFim: '2026-12-12' }];
  const em = (origem, alvo) => periodoArrastado({ reservas, quarto: 1, origem, alvo, hoje: '2026-12-05' });
  it('vai até a entrada da próxima reserva e não além', () => {
    expect(noiteOcupada(reservas, 1, '2026-12-12')).toBe(false);
    expect(em('2026-12-07', '2026-12-09')).toEqual({ start: '2026-12-07', end: '2026-12-09' });
    expect(em('2026-12-07', '2026-12-20')).toEqual({ start: '2026-12-07', end: '2026-12-10' });
  });
  it('arrasta para trás sem passar de hoje nem de outra reserva', () => {
    expect(em('2026-12-08', '2026-12-01')).toEqual({ start: '2026-12-05', end: '2026-12-08' });
    expect(em('2026-12-15', '2026-12-09')).toEqual({ start: '2026-12-12', end: '2026-12-15' });
    expect(em('2026-12-07', '2026-12-07')).toBe(null);
  });
});

describe('atalhos', () => {
  it('reconhece T, / e N sem modificadores', () => {
    expect(['T', '/', 'n', 'x'].map((key) => acaoDoAtalho({ key }))).toEqual(['hoje', 'buscar', 'nova', null]);
    expect(acaoDoAtalho({ key: 'n', ctrlKey: true })).toBe(null);
  });
});

describe('desfazer movimento', () => {
  const antes = {
    quarto: 1, dataInicio: '2026-12-10', dataFim: '2026-12-12', chegadaPrevista: '10/12/2026 14:00', saidaPrevista: '12/12/2026 16:00',
    meiaDiaria: true, valorTotal: 250, novoPreco: null, diarias: [{ id: 1, numero: 1, valor: 100 }, { id: 2, numero: 2, valor: 150 }],
  };
  it('detecta mudança de quarto ou período', () => {
    expect(houveMovimento(antes, antes)).toBe(false);
    expect(houveMovimento(antes, { ...antes, quarto: 2 })).toBe(true);
  });
  it('monta o corpo com a saída da categoria quando há meia diária', () => {
    expect(corpoDesfazer(antes, '12:00')).toMatchObject({ quarto_id: 1, data_hora_checkout: '12/12/2026 12:00', hora_saida_meia_diaria: '16:00', valor_total: 250 });
  });
  it('só reaplica valores quando diferem', () => {
    expect(ajusteParaRestaurar(antes, antes)).toBe(null);
    const atual = { ...antes, valorTotal: 300, diarias: [{ id: 7, numero: 1, valor: 150 }, { id: 8, numero: 2, valor: 150 }] };
    expect(ajusteParaRestaurar(antes, atual)).toMatchObject({ valor_total: 250, diarias: [{ id: 7, valor: 100 }, { id: 8, valor: 150 }] });
  });
});

describe('rótulo do dia', () => {
  it('traz semana e dia com mês', () => {
    expect(rotuloDia(new Date(2026, 11, 30), 'pt-BR')).toEqual({ semana: 'Qua', dia: '30 dez' });
  });
});
