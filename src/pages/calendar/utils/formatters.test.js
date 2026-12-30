import { beforeAll, describe, expect, it } from 'vitest';
import i18n from '../../../i18n';
import {
  chaveRegistro, descricaoHospedes, diariasTxt, fmtBRL, fmtCpf, fmtRoom, initials, maisRecentePrimeiro,
  normalizeStr, ocupacaoTexto, rotuloPagamento,
} from './formatters';

const nbsp = (s) => s.replace(/\s/g, ' ');

beforeAll(async () => { await i18n.changeLanguage('pt'); });

describe('formatadores', () => {
  it('formata dinheiro em real', () => {
    expect(nbsp(fmtBRL(1234.5))).toBe('R$ 1.234,50');
    expect(nbsp(fmtBRL(null))).toBe('R$ 0,00');
    expect(nbsp(fmtBRL('10'))).toBe('R$ 10,00');
    expect(nbsp(fmtBRL(-5))).toBe('-R$ 5,00');
  });

  it('formata quarto, CPF, iniciais e busca', () => {
    expect(fmtRoom(7)).toBe('07');
    expect(fmtRoom(101)).toBe('101');
    expect(fmtRoom(null)).toBe('—');
    expect(fmtCpf('12345678901')).toBe('123.456.789-01');
    expect(fmtCpf('123')).toBe('123');
    expect(initials('maria das dores')).toBe('MD');
    expect(initials('')).toBe('?');
    expect(normalizeStr('João ÁVILA')).toBe('joao avila');
  });

  it('pluraliza diárias e escolhe a preposição do pagamento', () => {
    expect(diariasTxt(1)).toBe('1 diária');
    expect(diariasTxt(3)).toBe('3 diárias');
    expect(rotuloPagamento('Dinheiro')).toBe('Pagamento em Dinheiro');
    expect(rotuloPagamento('PIX')).toBe('Pagamento no PIX');
    expect(rotuloPagamento('Transferência')).toBe('Pagamento por Transferência');
    expect(rotuloPagamento('', 'Sinal')).toBe('Sinal');
  });

  it('monta a ocupação na data de entrada', () => {
    const hospedes = [{ dataNascimento: '1980-01-01' }, { dataNascimento: '2020-12-11' }, {}];
    expect(ocupacaoTexto(hospedes, '2026-12-10')).toBe('2 Adulto(s) + Criança de 5 anos');
    expect(ocupacaoTexto([], '2026-12-10')).toBe('');
    expect(descricaoHospedes('Diária 1 - (29/08/2026 -> 30/08/2026) 2 Adulto(s)')).toBe('2 Adulto(s)');
  });

  it('ordena pelo registro mais recente e desempata pelo id', () => {
    expect(chaveRegistro('05/03/2026 14:07')).toBe('202603051407');
    const lista = [{ id: 1, data: '01/01/2026' }, { id: 2, data: '02/01/2026' }, { id: 3, data: '01/01/2026' }];
    expect(lista.sort(maisRecentePrimeiro).map((x) => x.id)).toEqual([2, 3, 1]);
  });
});
