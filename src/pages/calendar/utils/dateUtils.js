import { tr, locale } from '../../../i18n';

// ─── Date helpers (backend uses "dd/MM/yyyy HH:mm", frontend uses "yyyy-MM-dd") ─
export const parseBrDate = (s) => {
  if (!s) return '';
  const [dt] = s.split(' ');
  const [d, m, y] = dt.split('/');
  return `${y}-${m}-${d}`;
};

export const toBrDate = (iso) => {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
};

export const diaSemana = (iso) => {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  const w = new Date(y, m - 1, d).toLocaleDateString(locale(), { weekday: 'long' }).split('-')[0];
  return w.charAt(0).toUpperCase() + w.slice(1);
};

export const diaSemanaLonga = (iso) => diaSemana(iso).toLowerCase();

export const formatDate = (d) => {
  const y  = d.getFullYear();
  const m  = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
};

const fmt = (d) => {
  const y  = d.getFullYear();
  const m  = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
};

export const addDaysStr = (dateStr, n) => {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return fmt(d);
};

export const addDays   = (s, n) => addDaysStr(s, n);

export const diffDays  = (a, b) =>
  Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000);

export const fmtDateBR = (s) => { if (!s) return ''; const [y, m, d] = s.split('-'); return `${d}/${m}/${y}`; };

export const calcAge = (dob) => {
  if (!dob) return null;
  // accepts yyyy-MM-dd or dd/MM/yyyy
  let y, m, d;
  if (dob.includes('/')) { [d, m, y] = dob.split('/'); } else { [y, m, d] = dob.split('-'); }
  const birth = new Date(+y, +m - 1, +d);
  if (isNaN(birth)) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  if (today.getMonth() < birth.getMonth() || (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate())) age--;
  return age;
};

/** Idade em uma data de referência (não hoje). Aceita yyyy-MM-dd ou dd/MM/yyyy. */
export const idadeEm = (dob, ref) => {
  if (!dob || !ref) return null;
  let y, m, d;
  if (dob.includes('/')) { [d, m, y] = dob.split('/'); } else { [y, m, d] = dob.split('-'); }
  const birth = new Date(+y, +m - 1, +d);
  if (isNaN(birth)) return null;
  let age = ref.getFullYear() - birth.getFullYear();
  if (ref.getMonth() < birth.getMonth() || (ref.getMonth() === birth.getMonth() && ref.getDate() < birth.getDate())) age--;
  return age;
};

/** Trecho de datas da descrição: "29/08/2026 -> 30/08/2026". Identifica a noite,
 *  para casar a mesma diária antes e depois da edição mesmo quando o período muda. */
export const periodoDiaria = (descricao) => {
  const m = /\(([^)]*)\)/.exec(descricao ?? '');
  return m ? m[1].trim() : '';
};

/** Agrupa as diárias de /calcular-preco em linhas únicas.
 *  Diárias com o mesmo valor, a mesma sazonalidade, os mesmos hóspedes e o mesmo
 *  acréscimo de crianças viram uma linha "3x R$ 120,00" — inclusive quando não são
 *  consecutivas, senão o mesmo valor se repete espalhado pela lista. A ordem é a da
 *  primeira ocorrência.
 *  valorDe: opcional, sobrescreve o valor exibido (modo "Por diária" do ajuste).
 *  _valorAnterior na diária: valor antes da edição em curso, exibido riscado. */
/** "2026-10-21" → "21/10" */
export const fmtDiaMes = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}` : '—');

export const fmtDataHoraPag = (valor) => {
  if (!valor) return '—';
  const [data, hora] = String(valor).split(/,?\s+/);
  return hora ? `${data} às ${hora.slice(0, 5)}` : data;
};

export const isoDeBR = (v) => (typeof v === 'string' && /^\d{2}\/\d{2}\/\d{4}$/.test(v) ? v.split('/').reverse().join('-') : v || null);

// Tempo desde o registro (dd/MM/yyyy HH:mm), para a lista de solicitações.
export const haQuantoTempo = (dh) => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?/.exec(dh ?? '');
  if (!m) return '';
  const t = new Date(+m[3], +m[2] - 1, +m[1], +(m[4] ?? 0), +(m[5] ?? 0)).getTime();
  const min = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (min < 60) return tr('há {{n}} min', { n: min });
  const h = Math.floor(min / 60);
  if (h < 24) return tr('há {{n}} h', { n: h });
  const d = Math.floor(h / 24);
  return d === 1 ? tr('há 1 dia') : tr('há {{n}} dias', { n: d });
};

export const rotuloDia = (data, idioma) => {
  const semana = data.toLocaleDateString(idioma, { weekday: 'short' }).replace('.', '');
  const dia = data.toLocaleDateString(idioma, { day: '2-digit', month: 'short' }).replace(/\./g, '').replace(' de ', ' ');
  return { semana: semana.charAt(0).toUpperCase() + semana.slice(1), dia };
};
