import { describe, expect, it } from 'vitest';
import { cobreDia, cruzaEstadia, paraBr, paraIso } from './manutencao';

const m = { data_hora_inicio: '02/01/2027 14:00', data_hora_fim: '04/01/2027 00:00' };

describe('manutenção agendada', () => {
  it('converte datas nos dois sentidos', () => {
    expect(paraIso('02/01/2027 14:00')).toBe('2027-01-02T14:00');
    expect(paraBr('2027-01-02T14:00')).toBe('02/01/2027 14:00');
  });
  it('marca só os dias cobertos', () => {
    expect(['2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04'].map((d) => cobreDia(m, d))).toEqual([false, true, true, false]);
  });
  it('cruza apenas estadias que passam pelo período', () => {
    expect(cruzaEstadia(m, '2027-01-01', '2027-01-02')).toBe(false);
    expect(cruzaEstadia(m, '2027-01-02', '2027-01-03')).toBe(true);
    expect(cruzaEstadia(m, '2027-01-04', '2027-01-05')).toBe(false);
  });
});
