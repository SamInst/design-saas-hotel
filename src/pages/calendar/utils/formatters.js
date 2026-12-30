import { tr } from '../../../i18n';
import { idadeEm } from './dateUtils';
import { TIPO_HOSPEDAGEM_LABEL, TIPO_POR_PESSOAS, GRUPO_PALETTE } from '../constants/calendarConstants';

// "Pagamento em Dinheiro", "Pagamento no PIX", "Pagamento por Transferência".
export const rotuloPagamento = (forma, alt) => {
  if (!forma) return alt || tr('Pagamento');
  const prep = /dinheiro|esp[ée]cie/i.test(forma) ? tr('em') : /transfer/i.test(forma) ? tr('por') : tr('no');
  return `${tr('Pagamento')} ${prep} ${forma}`;
};

// ─── Helpers ──────────────────────────────────────────────────────────────────
export const fmtBRL = (v) =>
  Number(v ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const normalizeStr = (s) =>
  (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export const fmtRoom   = (n) => n != null ? String(n).padStart(2, '0') : '—';

export const fmtCpf = (v) => { const d = (v || '').replace(/\D/g, ''); return d.length === 11 ? `${d.slice(0,3)}.${d.slice(3,6)}.${d.slice(6,9)}-${d.slice(9)}` : (v || ''); };

export const diariasTxt = (n) => tr('{{n}} diária{{v1}}', { n, v1: n !== 1 ? 's' : '' });

/** Texto da ocupação no formato do /calcular-preco ("2 Adulto(s) + Criança de 5 anos"),
 *  montado a partir dos hóspedes. Só entra como reserva: a hospedagem já traz esse texto
 *  pronto por diária, inclusive marcando quais crianças são gratuidade — o que aqui não dá
 *  para saber, porque depende das regras de menores da categoria/sazonalidade. */
export const ocupacaoTexto = (hospedes, dataInicioIso) => {
  const ref = dataInicioIso ? new Date(`${dataInicioIso}T00:00:00`) : new Date();
  let adultos = 0;
  const criancas = [];
  (hospedes ?? []).forEach((h) => {
    const idade = idadeEm(h.dataNascimento, ref);
    if (idade == null || idade >= 18) adultos += 1;
    else criancas.push(idade);
  });
  if (adultos === 0 && criancas.length === 0) return '';
  const sufixo =
    criancas.length === 0 ? ''
    : criancas.length === 1 ? tr(' + Criança de {{idade}} anos', { idade: criancas[0] })
    : tr(' + Crianças de {{idades}} anos', { idades: criancas.join(', ') });
  return tr('{{adultos}} Adulto(s){{sufixo}}', { adultos, sufixo });
};

/** Parte de hóspedes da descrição vinda de /calcular-preco, sem o trecho de datas:
 *  "Diaria 1 - (29/08/2026 -> 30/08/2026) 2 Adulto(s) + Criança de 10 anos"
 *  →  "2 Adulto(s) + Criança de 10 anos". */
export const descricaoHospedes = (descricao) => {
  const m = /^\s*di[áa]ria\s*\d*\s*-\s*\([^)]*\)\s*(.*)$/i.exec(descricao ?? '');
  return (m ? m[1] : '').trim();
};

export const initials = (nome) => {
  const p = (nome || '').trim().split(/\s+/).filter(Boolean);
  if (!p.length) return '?';
  if (p.length === 1) return p[0][0].toUpperCase();
  return (p[0][0] + p[p.length - 1][0]).toUpperCase();
};

// Tipo gravado: código básico (rótulo traduzido) ou nome livre definido pelo hotel.
export const rotuloTipo = (t, vazio = '—') => (t ? TIPO_HOSPEDAGEM_LABEL[t] ?? t : vazio);

// Rótulo do ticket: o tipo gravado ou, sem ele, o sugerido pelo número de pessoas (em maiúsculas).
export const rotuloTipoUpper = (tipo, pessoas) =>
  rotuloTipo(tipo || TIPO_POR_PESSOAS[Math.min(Math.max(pessoas || 1, 1), TIPO_POR_PESSOAS.length - 1)]).toUpperCase();

export const rotuloReservaTipo = rotuloTipoUpper;

export const rotuloHospedagemTipo = rotuloTipoUpper;

export const grupoColor = (grupoId) => GRUPO_PALETTE[Number(grupoId) % GRUPO_PALETTE.length];

// ─── Solicitações Modal ───────────────────────────────────────────────────────
// Mais recente primeiro: data de registro (dd/MM/yyyy HH:mm) e, no empate, o maior id.
export const chaveRegistro = (dh) => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?/.exec(dh ?? '');
  return m ? `${m[3]}${m[2]}${m[1]}${m[4] ?? '00'}${m[5] ?? '00'}` : '';
};

export const maisRecentePrimeiro = (a, b) =>
  chaveRegistro(b.data) .localeCompare(chaveRegistro(a.data)) || (Number(b.id) || 0) - (Number(a.id) || 0);
