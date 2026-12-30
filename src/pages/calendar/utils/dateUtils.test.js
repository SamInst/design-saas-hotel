import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import i18n from '../../../i18n';
import {
  addDays, addDaysStr, calcAge, diaSemana, diffDays, fmtDataHoraPag, fmtDateBR, fmtDiaMes, formatDate,
  haQuantoTempo, idadeEm, isoDeBR, parseBrDate, periodoDiaria, toBrDate,
} from './dateUtils';

beforeAll(async () => { await i18n.changeLanguage('pt'); });
afterEach(() => { vi.useRealTimers(); });

describe('conversão de datas', () => {
  it('converte entre o formato do back-end e o ISO', () => {
    expect(parseBrDate('05/03/2026 14:00')).toBe('2026-03-05');
    expect(toBrDate('2026-03-05')).toBe('05/03/2026');
    expect(fmtDateBR('2026-03-05')).toBe('05/03/2026');
    expect(fmtDiaMes('2026-10-21')).toBe('21/10');
    expect(isoDeBR('21/10/2026')).toBe('2026-10-21');
    expect(isoDeBR('2026-10-21')).toBe('2026-10-21');
    expect(formatDate(new Date(2026, 0, 9))).toBe('2026-01-09');
  });

  it('trata valores vazios', () => {
    expect(parseBrDate('')).toBe('');
    expect(toBrDate(null)).toBe('');
    expect(fmtDateBR(undefined)).toBe('');
    expect(fmtDiaMes('')).toBe('—');
    expect(isoDeBR('')).toBeNull();
    expect(fmtDataHoraPag(null)).toBe('—');
  });

  it('formata data e hora de pagamento', () => {
    expect(fmtDataHoraPag('01/12/2026 10:30:55')).toBe('01/12/2026 às 10:30');
    expect(fmtDataHoraPag('01/12/2026, 10:30')).toBe('01/12/2026 às 10:30');
    expect(fmtDataHoraPag('01/12/2026')).toBe('01/12/2026');
  });

  it('extrai o período da descrição da diária', () => {
    expect(periodoDiaria('Diaria 1 - (29/08/2026 -> 30/08/2026) 2 Adulto(s)')).toBe('29/08/2026 -> 30/08/2026');
    expect(periodoDiaria(null)).toBe('');
  });

  it('dá o dia da semana sem o sufixo -feira', () => {
    expect(diaSemana('2026-12-30')).toBe('Quarta');
    expect(diaSemana('2027-01-02')).toBe('Sábado');
  });
});

describe('aritmética de datas', () => {
  it('soma dias atravessando mês, ano e ano bissexto', () => {
    expect(addDaysStr('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('conta noites entre duas datas', () => {
    expect(diffDays('2026-12-10', '2026-12-13')).toBe(3);
    expect(diffDays('2026-12-13', '2026-12-10')).toBe(-3);
    expect(diffDays('2026-12-30', '2027-01-02')).toBe(3);
  });
});

describe('idade', () => {
  it('só completa o ano no aniversário', () => {
    expect(idadeEm('2010-06-15', new Date(2026, 5, 14))).toBe(15);
    expect(idadeEm('15/06/2010', new Date(2026, 5, 15))).toBe(16);
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 5, 14, 12));
    expect(calcAge('2010-06-15')).toBe(15);
  });

  it('devolve null sem data válida', () => {
    expect(calcAge('')).toBeNull();
    expect(calcAge('abc')).toBeNull();
    expect(idadeEm('2010-06-15', null)).toBeNull();
  });
});

describe('haQuantoTempo', () => {
  it('muda de minutos para horas e dias', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 10, 12, 0));
    expect(haQuantoTempo('10/12/2026 11:30')).toBe('há 30 min');
    expect(haQuantoTempo('10/12/2026 09:00')).toBe('há 3 h');
    expect(haQuantoTempo('09/12/2026 12:00')).toBe('há 1 dia');
    expect(haQuantoTempo('07/12/2026 12:00')).toBe('há 3 dias');
    expect(haQuantoTempo('')).toBe('');
  });
});
