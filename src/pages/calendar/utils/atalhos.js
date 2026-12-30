const ATALHOS = { t: 'hoje', '/': 'buscar', n: 'nova' };

export const acaoDoAtalho = ({ key, ctrlKey, metaKey, altKey }) =>
  (ctrlKey || metaKey || altKey ? null : ATALHOS[String(key).toLowerCase()] ?? null);
