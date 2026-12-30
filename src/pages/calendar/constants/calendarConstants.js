import { tr } from '../../../i18n';

// ─── Constants ────────────────────────────────────────────────────────────────
export const DAY_CELL_W   = 185;

export const ROOM_H       = 56;

export const LEFT_W       = 176;

export const LEFT_W_NARROW = 156;

export const LEFT_W_MOBILE = 108;

export const BAR_INSET    = 3; // folga lateral da faixa flutuante

// folga lateral da faixa flutuante
export const VISIBLE_DAYS = 31;

export const DIAS_NA_TELA = 5;

export const HALF         = DAY_CELL_W / 2;

export const TIPOS_HOSPEDAGEM = [
  ['INDIVIDUAL', tr('Individual')], ['CASAL', tr('Casal')], ['DUPLO', tr('Duplo')], ['TRIPLO', tr('Triplo')],
  ['QUADRUPLO', tr('Quádruplo')], ['QUINTUPLO', tr('Quíntuplo')], ['SEXTUPLO', tr('Sêxtuplo')],
];

export const TIPO_HOSPEDAGEM_LABEL = Object.fromEntries(TIPOS_HOSPEDAGEM);

export const PESSOAS_POR_TIPO = { INDIVIDUAL: 1, CASAL: 2, DUPLO: 2, TRIPLO: 3, QUADRUPLO: 4, QUINTUPLO: 5, SEXTUPLO: 6 };

export const TIPO_POR_PESSOAS = [null, 'INDIVIDUAL', 'DUPLO', 'TRIPLO', 'QUADRUPLO', 'QUINTUPLO', 'SEXTUPLO'];

export const COR_TIPO = { INDIVIDUAL: '#0e7490', CASAL: '#be185d', DUPLO: '#6d28d9', TRIPLO: '#b45309', QUADRUPLO: '#4d7c0f', QUINTUPLO: '#9f1239', SEXTUPLO: '#334155' };

export const STATUS_LABEL = {
  hospedado: tr('Hospedado'), confirmada: tr('Reservado'),
  solicitada: tr('Solicitada'), finalizado: tr('Finalizado'), cancelado: tr('Cancelado'),
  orcamento: tr('Orçamento'), ausente: tr('Ausente'),
};

export const GRUPO_PALETTE = [
  'oklch(0.64 0.12 232)', 'oklch(0.63 0.2 26)',  'oklch(0.5 0.21 274)',  'oklch(0.66 0.14 162)',
  'oklch(0.7 0.15 72)',   'oklch(0.52 0.18 305)', 'oklch(0.58 0.18 350)', 'oklch(0.55 0.1 200)',
];

// ─── Room Modal ───────────────────────────────────────────────────────────────
export const ROOM_MES_NOMES = [tr('Janeiro'),tr('Fevereiro'),tr('Março'),tr('Abril'),tr('Maio'),tr('Junho'),tr('Julho'),tr('Agosto'),tr('Setembro'),tr('Outubro'),tr('Novembro'),tr('Dezembro')];

// ─── Status Filter Modal ──────────────────────────────────────────────────────
export const STATUS_FILTER_OPTIONS = [
  ['confirmada',          tr('Reservado')],
  ['hospedado',           tr('Hospedado')],
  ['finalizado',          tr('Finalizado')],
  ['cancelado',           tr('Cancelado')],
  ['ausente',             tr('Ausente')],
  ['pagamento_pendente',  tr('Pagamento Pendente')],
];

export const STATUS_PAGE_SIZE = 10;

export const ADULTOS_DO_TIPO = { INDIVIDUAL: 1, CASAL: 2, DUPLO: 2, TRIPLO: 3, QUADRUPLO: 4, QUINTUPLO: 5, SEXTUPLO: 6 };

// Cadastros recentes do campo de busca: guardados por alguns minutos para não consultar o banco a cada foco.
export const RECENTES_TTL = 5 * 60 * 1000;

export const RECENTES_TAMANHO = 30;
export const CATEGORIA_PREMIUM = /alto padr|premium|luxo|su[ií]te|master|vip|deluxe|superior/i;
export const CORES_CATEGORIA = ['#3b5798', '#47767a', '#6f6595', '#836b59', '#587659', '#845a6c', '#487090', '#666b7d'];
