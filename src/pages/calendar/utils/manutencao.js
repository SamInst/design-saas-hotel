// Datas chegam do back-end como "dd/MM/yyyy HH:mm"; aqui viram "yyyy-MM-ddTHH:mm", comparáveis como texto.
export const paraIso = (s) => {
  if (!s) return '';
  const [data, hora = '00:00'] = String(s).split(' ');
  const [d, m, y] = data.split('/');
  return `${y}-${m}-${d}T${hora}`;
};

export const paraBr = (iso) => {
  if (!iso) return undefined;
  const [data, hora] = iso.split('T');
  return `${data.split('-').reverse().join('/')} ${hora.slice(0, 5)}`;
};

export const periodoTexto = (m) => `${m.data_hora_inicio ?? m.data_hora_registro} → ${m.data_hora_fim ?? '—'}`;

const inicioDe = (m) => paraIso(m.data_hora_inicio ?? m.data_hora_registro);
const fimDe = (m) => paraIso(m.data_hora_fim) || '9999';

export const cobreDia = (m, dia) => inicioDe(m) <= `${dia}T23:59` && fimDe(m) > `${dia}T00:00`;

// Mesma regra da disponibilidade no back-end: a estadia vai do meio-dia da entrada ao meio-dia da saída.
export const cruzaEstadia = (m, entrada, saida) => inicioDe(m) < `${saida}T12:00` && fimDe(m) > `${entrada}T12:00`;
