import styles from '../BookingCalendar.module.css';
import { tr } from '../../../i18n';
import { parseBrDate, formatDate, idadeEm, isoDeBR } from './dateUtils';
import { fmtBRL, ocupacaoTexto, descricaoHospedes, rotuloTipo } from './formatters';
import { TIPOS_HOSPEDAGEM, TIPO_POR_PESSOAS, COR_TIPO } from '../constants/calendarConstants';

// ─── Status mapping (backend enums → frontend keys) ───────────────────────────
export const mapStatus = (r) => {
  if (r.status) {
    const s = (r.status + '').toUpperCase();
    // ── Novos status (enum atualizado) ──────────────────────────
    if (s === 'ORCAMENTO')                              return 'orcamento';
    if (s === 'ORCAMENTO_CANCELADO')                    return 'cancelado';
    if (s === 'RESERVA_SOLICITADA')                     return 'solicitada';
    if (s === 'RESERVA_ATIVA')                          return 'confirmada';
    if (s === 'RESERVA_CANCELADA')                      return 'cancelado';
    if (s === 'RESERVA_AUSENTE')                        return 'ausente';
    if (s === 'PERNOITE_ATIVO')                         return 'hospedado';
    if (s === 'PERNOITE_CANCELADO')                     return 'cancelado';
    if (s === 'PERNOITE_FINALIZADO')                    return 'finalizado';
    if (s === 'PERNOITE_FINALIZADO_PAGAMENTO_PENDENTE') return 'finalizado';
    if (s === 'DAY_USE_SOLICITADO')                     return 'solicitada';
    if (s === 'DAY_USE_ATIVO')                          return 'hospedado';
    if (s === 'DAY_USE_CANCELADO')                      return 'cancelado';
    if (s === 'DAY_USE_FINALIZADO')                     return 'finalizado';
    if (s === 'DAY_USE_FINALIZADO_PAGAMENTO_PENDENTE')  return 'finalizado';
    if (s === 'DAY_USE_AUSENTE')                        return 'ausente';
    // ── Legado (compatibilidade com versão anterior) ──────────
    if (s === 'CANCELADO')  return 'cancelado';
    if (s === 'HOSPEDADO')  return 'hospedado';
    if (s === 'FINALIZADO') return 'finalizado';
    if (s === 'SOLICITADA') return 'solicitada';
    if (s === 'ATIVO')      return 'confirmada';
    return s.toLowerCase();
  }
  if (r.cancelado)          return 'cancelado';
  if (r.hospedado)          return 'hospedado';
  if (r.ativa === false)    return 'finalizado';
  return 'confirmada';
};

// Pagamentos do tipo "PENDENTE" são apenas um registro provisório (a forma real é
// definida depois). Servem para guardar uma informação/descrição e NÃO entram na
// soma do valor pago / card de preços.
export const isPagamentoPendente = (forma) =>
  String(forma ?? '').trim().toUpperCase() === 'PENDENTE';

// ─── Normalize backend Reserva → frontend shape ───────────────────────────────
// API response: pessoas[i] = { id, pessoa: {id, nome, cpf, ...}, representante }
//               pagamentos[i] = { id, pagamento: {uuid, tipo_pagamento, nome_pagador, valor, ...} }
export const normalizeReserva = (r) => {
  // Unwrap nested pessoa objects. O titular (representante) vem sempre primeiro — ordena
  // defensivamente pela flag `titular` para não depender da ordem do backend.
  const pessoasRaw = r.pessoas ?? [];
  const pessoas    = pessoasRaw
    .map((p) => p.pessoa ?? p)
    .sort((a, b) => (b.titular === true ? 1 : 0) - (a.titular === true ? 1 : 0));
  const titular    = pessoas[0];

  // Unwrap nested pagamento objects
  const pagsRaw   = r.pagamentos ?? [];
  const pags      = pagsRaw.map((p) => p.pagamento ?? p);
  const totalPago = pags
    .filter((p) => !isPagamentoPendente(p.tipo_pagamento?.descricao ?? p.forma_pagamento))
    .reduce((s, p) => s + (p.valor ?? 0), 0);

  // Suporte a campos legados e novos nomes de data
  const dataEntrada   = r.data_hora_entrada   ?? r.data_hora_checkin  ?? '';
  const dataSaida     = r.data_hora_saida     ?? r.data_hora_checkout ?? '';
  // Suporte a quarto_id (orçamento) além de fk_quarto e quarto embedded
  const quartoId = r.quarto?.id ?? r.quarto_id ?? r.fk_quarto ?? (typeof r.quarto === 'number' ? r.quarto : null);

  return {
    id:                      r.id,
    quarto:                  quartoId,
    quartoId:                quartoId, // cópia explícita para uso em display
    categoria:               r.categoria?.nome ?? '',
    titularNome:             titular?.nome ?? r.orcamento_info?.nome_solicitante ?? r.pessoas_orcamento?.[0]?.nome ?? r.nome_solicitante ?? r.titular_nome ?? tr('Hóspede'),
    empresaNome:             r.empresa?.nome_fantasia || r.empresa?.razao_social || r.empresa_nome || null,
    funcionario:             r.usuario?.pessoa?.nome ?? r.usuario?.nome ?? r.funcionario?.nome ?? null,
    dataHoraRegistro:        r.data_hora_registro ?? null,
    observacao:              r.observacao ?? null,
    tipoHospedagem:          r.tipo_hospedagem ?? null,
    idadesCriancas:          Array.isArray(r.idades_criancas) ? r.idades_criancas : [],
    quantidadeAcompanhantes: Math.max(0, pessoas.length - 1),
    dataInicio:              parseBrDate(dataEntrada),
    dataFim:                 parseBrDate(dataSaida),
    chegadaPrevista:         dataEntrada,
    saidaPrevista:           dataSaida,
    // Há meia diária (saída tardia na última diária)? Usado para o "meio ticket" no calendário.
    meiaDiaria:              (r.diarias ?? []).some((d) => d?.meia_diaria),
    // Diárias como estão gravadas: valor persistido (é o que foi cobrado) e a sazonalidade
    // que valeu naquela noite. É a fonte dos valores no card — não o /calcular-preco, que
    // devolveria o preço de hoje e não o da reserva.
    diarias: (r.diarias ?? []).map((d) => ({
      id:            d.id,
      numero:        d.numero ?? null,
      quartoId:      d.quarto?.id ?? null,
      checkin:       d.checkin  ?? '',
      checkout:      d.checkout ?? '',
      valor:         d.valor ?? 0,
      meiaDiaria:    !!d.meia_diaria,
      sazonalidade:  d.sazonalidade?.descricao ?? null,
      // "1 Adulto(s) + Criança de 5 anos (gratuidade)" e quanto do valor saiu das crianças
      ocupacao:      d.ocupacao?.descricao ?? null,
      valorCriancas: d.ocupacao?.valor_criancas ?? null,
      criancas:      d.ocupacao?.criancas ?? null,
      acrescimoSaz:  d.ocupacao?.acrescimo_sazonalidade ?? null,
    })),
    status:                  mapStatus(r),
    hospedes: pessoas.map((p) => ({
      id:            p.id,
      nome:          p.nome,
      cpf:           p.cpf ?? '',
      telefone:      p.celular ?? p.telefone ?? '',
      email:         p.email ?? '',
      dataNascimento: p.data_nascimento ?? '',
      titular:       p.titular === true,
    })),
    pagamentos: pagsRaw.map((entry) => {
      const p = entry.pagamento ?? entry;
      return {
        id:                  p.uuid ?? p.id,
        descricao:           p.descricao ?? '',
        formaPagamento:      p.tipo_pagamento?.descricao ?? p.forma_pagamento ?? '',
        nomePagador:         p.nome_pagador ?? '',
        valor:               p.valor ?? 0,
        cancelado:           p.cancelado ?? false,
        dataRegistro:        p.data_hora_registro ?? entry.data_hora_registro ?? '',
        funcionario:         p.funcionario?.nome ?? entry.funcionario?.nome ?? '',
        motivoCancelamento:  p.motivo_cancelamento?.motivo_cancelamento ?? null,
        dataMotivo:          p.motivo_cancelamento?.data_hora_registro ?? null,
        funcMotivo:          p.motivo_cancelamento?.funcionario?.nome ?? null,
        grupoId:             p.grupo_id ?? entry.grupo_id ?? null,
        uuid:                p.uuid ?? null,
        pathArquivo:         p.path_arquivo ?? null,
        desconto:            p.desconto ?? null,
      };
    }),
    valorTotal: r.valor_total ?? 0,
    novoPreco: r.novo_preco ?? null,
    totalPago,
    motivoCancelamento: r.motivo_cancelamento?.motivo_cancelamento ?? null,
    dataMotivo:         r.motivo_cancelamento?.data_hora_registro   ?? null,
    funcMotivo:         r.motivo_cancelamento?.funcionario?.nome    ?? null,
    grupo_id: r.grupo_id ?? null,
    orcamentoInfo: r.orcamento_info ?? null,
    pessoasOrcamento: (r.pessoas_orcamento ?? []).map((p) => ({
      id:             p.id,
      nome:           p.nome,
      dataNascimento: p.data_nascimento ?? '',
    })),
    consumos: (r.consumos ?? [])
      .filter((c) => c && !c.cancelado)
      .map((c) => ({
        id:             c.id,
        descricao:      c.item?.descricao ?? tr('Item'),
        quantidade:     c.quantidade ?? 1,
        valorUnitario:  c.valor ?? 0,
        valorTotal:     (c.valor ?? 0) * (c.quantidade ?? 1),
        despesaPessoal: c.despesa_pessoal ?? false,
        pago:           !!c.pagamento && !c.pagamento.cancelado,
        data:           c.data_hora_registro ?? '',
      })),
  };
};

export const comCriancas = (guests, idades, ref) => {
  if (!idades?.length || !ref) return guests;
  const t = ref instanceof Date ? ref : new Date(`${ref}T00:00:00`);
  return [...guests, ...idades.map((idade) => ({ dataNascimento: formatDate(new Date(t.getFullYear() - idade, t.getMonth(), t.getDate())) }))];
};

export const criancasSemCadastro = (idades, guests, ref) => {
  const resto = [...idades];
  const t = ref ? new Date(`${ref}T00:00:00`) : new Date();
  (guests ?? []).forEach((g) => {
    const idade = idadeEm(g.dataNascimento, t);
    if (idade == null || idade >= 18 || !resto.length) return;
    const k = resto.indexOf(idade);
    resto.splice(k >= 0 ? k : resto.length - 1, 1);
  });
  return resto;
};

/** Monta os `detalhes` do card a partir das diárias gravadas, no mesmo formato que o
 *  /calcular-preco devolve — descrição, sazonalidade e a parte das crianças vêm prontas do
 *  back-end, então o agrupamento e a sublinha funcionam iguais, sem requisição nenhuma. */
export const detalhesDasDiarias = (diarias, hospedes, dataInicioIso) => {
  if (!diarias?.length) return [];
  const fallback = ocupacaoTexto(hospedes, dataInicioIso);
  const soData = (s) => (s || '').split(' ')[0];
  return diarias.map((d, i) => ({
    descricao: `Diaria ${d.numero ?? i + 1} - (${soData(d.checkin)} -> ${soData(d.checkout)}) `
      + (d.ocupacao ?? fallback),
    sazonalidade: d.sazonalidade ? { descricao: d.sazonalidade } : null,
    valor_final: d.valor ?? 0,
    valor_criancas: d.valorCriancas ?? null,
    criancas: d.criancas ?? null,
    acrescimo_sazonalidade: d.acrescimoSaz ?? null,
    meia_diaria: !!d.meiaDiaria,
  }));
};

// A meia diária (saída tardia) sempre fica no fim da lista.
export const meiaPorUltimo = (lista) => [...(lista || [])].sort((a, b) => (a?.meia_diaria === true) - (b?.meia_diaria === true));

export const groupDiarias = (detalhes, valorDe) => {
  const grupos = [];
  const porChave = new Map();
  meiaPorUltimo(detalhes).forEach((d, i) => {
    const valor    = valorDe ? valorDe(d) : (d.valor_final ?? 0);
    const original = d.valor_final ?? 0;
    const saz      = d.sazonalidade?.descricao ?? '';
    const criancas = d.valor_criancas > 0 ? d.valor_criancas : 0;
    const anterior = d._valorAnterior ?? null;
    const acr      = d.sazonalidade && Math.abs(d.acrescimo_sazonalidade ?? 0) >= 0.005 ? d.acrescimo_sazonalidade : null;
    const hosp     = descricaoHospedes(d.descricao);
    // Meia diária (saída tardia) nunca se junta a uma diária inteira, nem que o valor coincida.
    const meia     = d.meia_diaria === true;
    const key      = [valor, original, saz, acr ?? '', criancas, anterior ?? '', hosp, meia ? 'M' : 'F'].join('|');
    const atual    = porChave.get(key);
    if (atual) { atual.qtd += 1; atual.numeros.push(i + 1); return; }
    const g = { key, qtd: 1, numeros: [i + 1], valor, valorOriginal: original, saz, acr, criancas, anterior, hosp, meia,
      valorAdultos: original - criancas };
    porChave.set(key, g);
    grupos.push(g);
  });
  return grupos;
};

/** Sazonalidade com o valor de antes: "Natal · R$ 150,00 → R$ 190,00 (+R$ 40,00)". */
export const sazTexto = (saz, valor, acr, qtd = 1) => {
  if (!saz) return '';
  if (acr == null || valor == null) return tr('Sazonalidade aplicada: {{saz}}', { saz });
  return `${tr('Sazonalidade aplicada: {{saz}}', { saz })} (${acr > 0 ? '+' : '−'}${fmtBRL(Math.abs(acr * qtd))})`;
};

/** "2 Adulto(s)" → "2 Adultos"; "1 Adulto(s)" → "1 Adulto". */
export const normalizaAdultos = (txt) =>
  txt.replace(/adulto\(s\)|adult\(s\)/gi, parseInt(txt, 10) === 1 ? tr('Adulto') : tr('Adultos'));

/** Sublinha da diária:
 *    "PREÇO ALTO NO DOMINGO - 2 Adultos (R$ 190,00) + Criança de 10 anos (R$ 50,00)"
 *    sem criança:       "PREÇO ALTO NO DOMINGO - 2 Adultos"
 *    sem sazonalidade:  "2 Adultos"
 *  Os valores só entram quando há criança — sem ela o total da linha já é o dos
 *  adultos. O valor dos adultos é o que sobra do total depois das crianças, então
 *  as duas partes sempre somam o valor da diária (acréscimo de sazonalidade
 *  incluído). O back-end informa um único valor_criancas, que cobre todas elas. */
export const diariaSubs = (g, guestLabel) => {
  const base = g.hosp || guestLabel || '';
  if (!base) return g.saz;
  const partes   = base.split('+').map((p) => p.trim()).filter(Boolean);
  const adultos  = normalizaAdultos(partes[0] ?? '');
  const criancas = partes.slice(1);
  const hospedes = (g.criancas > 0 && criancas.length > 0)
    ? `${adultos} (${fmtBRL(g.valorAdultos)}) + ${criancas.join(' + ')} (${fmtBRL(g.criancas)})`
    : [adultos, ...criancas].join(' + ');
  return g.saz ? `${g.saz} - ${hospedes}` : hospedes;
};

export const ocupComValorCriancas = (ocupacao, valorCriancas) => (
  ocupacao && valorCriancas > 0
    ? ocupacao.replace(/ \+ Crianças? de ([\d, ]+) anos(?! \(gratuidade\))/, (m, idades) => {
      const lista = idades.split(',').map((s) => s.trim());
      const det = lista.length > 1 && lista.every((x) => x === lista[0])
        ? `${lista.length} × ${fmtBRL(valorCriancas / lista.length)} = ${fmtBRL(valorCriancas)}`
        : fmtBRL(valorCriancas);
      return `${m} (${det})`;
    })
    : ocupacao
);

export const adicionalMenor = (d) => (d?.valor_criancas > 0 ? d.valor_criancas : 0);

export const somaAdicional = (detalhes) => (detalhes ?? []).reduce((t, d) => t + adicionalMenor(d), 0);

export const temMenor = (detalhes) => (detalhes ?? []).some((d) => adicionalMenor(d) > 0 || /crian[çc]a/i.test(d?.descricao ?? ''));

export const somaMin = (hhmm, n) => { const [a, b] = String(hhmm || '12:00').split(':'); const t = Math.min(1439, (parseInt(a, 10) || 0) * 60 + (parseInt(b, 10) || 0) + n); return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`; };

export const caretNoFim = (e) => { const el = e.currentTarget; requestAnimationFrame(() => { const n = el.value.length; el.setSelectionRange(n, n); }); };

/** Converts a guest list to { datas_nascimento } for /calcular-preco.
 *  One birth date per guest in dd/MM/yyyy — guests without a stored date get a default adult date (18 years ago). */
export const buildGuestCalcParams = (guests) => {
  if (!guests.length) return {};
  const today = new Date();
  const defaultAdult = `${String(today.getDate()).padStart(2, '0')}/${String(today.getMonth() + 1).padStart(2, '0')}/${today.getFullYear() - 18}`;
  const datas_nascimento = guests.map((h) => {
    if (!h.dataNascimento) return defaultAdult;
    // ISO yyyy-MM-dd → dd/MM/yyyy
    return /^\d{4}-\d{2}-\d{2}$/.test(h.dataNascimento)
      ? h.dataNascimento.split('-').reverse().join('/')
      : h.dataNascimento; // already dd/MM/yyyy
  });
  return { datas_nascimento };
};

// Tipos com preço na categoria do quarto (vazio = categoria sem preço por tipo → lista padrão).
export const tiposDoQuarto = (categorias, q) =>
  (categorias ?? []).find((c) => (c.quartos ?? []).map(String).includes(String(q)))?.tipos ?? [];

export const sugerirTipo = (n) => (n > 0 ? TIPO_POR_PESSOAS[Math.min(n, 6)] : undefined);

export const corTipo = (tipo, pessoas) => {
  const chave = tipo || TIPO_POR_PESSOAS[Math.min(Math.max(pessoas || 1, 1), TIPO_POR_PESSOAS.length - 1)];
  const cores = Object.values(COR_TIPO);
  return COR_TIPO[chave] ?? cores[[...String(chave)].reduce((t, c) => t + c.charCodeAt(0), 0) % cores.length];
};

/** Tipos com preço base na categoria (linhas antigas sem tipo viram o tipo da capacidade). */
export const tiposDaCategoria = (c) => [...new Set((c?.modelos_ocupacao ?? [])
  .filter((m) => !m.sazonalidade)
  .map((m) => m.tipo ?? TIPO_POR_PESSOAS[m.quantidade])
  .filter(Boolean))];

/** Opções do select: os tipos com preço na categoria (ou todos os básicos) + o valor atual. */
export const opcoesTipo = (opcoes, atual) => {
  const base = opcoes?.length ? opcoes.map((t) => [t, rotuloTipo(t)]) : TIPOS_HOSPEDAGEM;
  return atual && !base.some(([v]) => v === atual) ? [...base, [atual, rotuloTipo(atual)]] : base;
};

export const realcaGrupo = (grupoId) => document.querySelectorAll(`.${styles.qBar}`).forEach((el) => {
  if (grupoId == null) delete el.dataset.realce;
  else el.dataset.realce = el.dataset.grupo === String(grupoId) ? 'sim' : 'nao';
});

export const lerVisaoCalendario = () => { try { return localStorage.getItem('calendario:visao') === 'mes' ? 'mes' : 'linha'; } catch { return 'linha'; } };

export const sazonalidadeDoDia = (lista, ds) => {
  if (!lista?.length) return null;
  const vale = (sz) => !sz.categorias?.length || sz.categorias.some((c) => c.ativo !== false);
  for (const sz of lista) {
    if (!vale(sz)) continue;
    const ini = isoDeBR(sz.data_inicio), fim = isoDeBR(sz.data_fim);
    if (!ini && !fim) continue;
    if ((!ini || ds >= ini) && (!fim || ds <= fim)) return sz.descricao;
  }
  const d = new Date(`${ds}T00:00:00`);
  const dow = d.getDay() || 7;
  for (const sz of lista) {
    if (!vale(sz)) continue;
    if (sz.semanal?.includes(dow) || sz.mensal?.includes(d.getDate()) || sz.anual?.includes(d.getMonth() + 1)) return sz.descricao;
  }
  return null;
};

// Balão flutuante de decisão, preso ao elemento que o abriu: acima dele, alinhado à
// direita (ou abaixo, sem espaço em cima). Vai por portal (position: fixed) para não ser
// cortado por tabelas com rolagem. Fecha ao clicar fora ou com Esc.
export const alvoDe = (x) => x?.currentTarget ?? (x instanceof Element ? x : null);

export function resumoDoDia(lista, categorias) {
  const ocupados = new Set(lista.map((r) => r.quarto));
  const quartos  = categorias.flatMap((c) => c.quartos);
  const livres   = quartos.filter((q) => !ocupados.has(q)).length;
  const pessoas  = lista.reduce((s, r) => s + (r.hospedes?.length || (1 + (r.quantidadeAcompanhantes || 0))), 0);
  return [
    [`${ocupados.size}/${quartos.length}`, tr('Ocupados')],
    [lista.length, lista.length === 1 ? tr('Reserva') : tr('Reservas')],
    [pessoas, pessoas === 1 ? tr('Pessoa') : tr('Pessoas')],
    [livres, livres === 1 ? tr('Livre') : tr('Livres')],
  ];
}
