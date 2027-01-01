import { tr } from '../i18n';
// ─────────────────────────────────────────────────────────────
//  api.js  –  Serviço global de integração com o backend
//  Base URL: produção (Heroku) ou local via VITE_API_URL
// ─────────────────────────────────────────────────────────────

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8080';

// ── Chaves do localStorage ────────────────────────────────────
const TOKEN_KEY   = 'hotel_token';
const USER_KEY    = 'hotel_user';
const CONTEXTO_KEY = 'hotel_contexto';
const SISTEMA_TOKEN_KEY = 'sistema_token';

// ─────────────────────────────────────────────────────────────
//  TOKEN HELPERS
// ─────────────────────────────────────────────────────────────
export const tokenStorage = {
  get:    ()        => localStorage.getItem(TOKEN_KEY),
  set:    (token)   => localStorage.setItem(TOKEN_KEY, token),
  remove: ()        => localStorage.removeItem(TOKEN_KEY),
};

export const contextoStorage = {
  get:    ()      => { try { return JSON.parse(localStorage.getItem(CONTEXTO_KEY)); } catch { return null; } },
  set:    (ctx)   => { localStorage.setItem(CONTEXTO_KEY, JSON.stringify(ctx)); window.dispatchEvent(new Event('hotel:contexto')); },
  remove: ()      => localStorage.removeItem(CONTEXTO_KEY),
};

export const sistemaTokenStorage = {
  get:    ()      => { try { return sessionStorage.getItem(SISTEMA_TOKEN_KEY); } catch { return null; } },
  set:    (token) => { try { sessionStorage.setItem(SISTEMA_TOKEN_KEY, token); } catch { /* sem storage */ } },
  remove: ()      => { try { sessionStorage.removeItem(SISTEMA_TOKEN_KEY); } catch { /* sem storage */ } },
};

export const userStorage = {
  get:    ()       => { try { return JSON.parse(localStorage.getItem(USER_KEY)); } catch { return null; } },
  set:    (user)   => localStorage.setItem(USER_KEY, JSON.stringify(user)),
  remove: ()       => localStorage.removeItem(USER_KEY),
};

// ─────────────────────────────────────────────────────────────  
//  PERMISSÕES HELPERS
//  O backend retorna cargo.telas[] com permissoes[] por tela.
// ─────────────────────────────────────────────────────────────

/**
 * Retorna true se o usuário tem a tela informada ou é ADMIN.
 * @param {object} user   – objeto salvo no localStorage
 * @param {string} tela   – ex: 'FINANCEIRO', 'PERNOITES', etc.
 */
export function hasScreen(user, tela) {
  if (!user?.cargo?.telas) return false;
  return user.cargo.telas.some(
    (t) => t.nome === 'ADMIN' || t.nome === tela,
  );
}

/**
 * Retorna true se o usuário tem a permissão informada dentro da tela.
 * ADMIN tem acesso a tudo.
 * @param {object} user
 * @param {string} tela       – ex: 'FINANCEIRO'
 * @param {string} permissao  – ex: 'EDITAR', 'NOVO LANCAMENTO'
 */
export function hasPermission(user, tela, permissao) {
  if (!user?.cargo?.telas) return false;
  const isAdmin = user.cargo.telas.some((t) => t.nome === 'ADMIN');
  if (isAdmin) return true;

  const telaObj = user.cargo.telas.find((t) => t.nome === tela);
  if (!telaObj) return false;

  return telaObj.permissoes.some(
    (p) => p.permissao === permissao || p.permissao === 'ACESSO TOTAL',
  );
}

/**
 * Mapeia nome de tela do backend → id de rota do frontend.
 */
const TELA_TO_ROUTE = {
  DASHBOARD:    'dashboard',
  PERNOITES:    'stays',
  APARTAMENTOS: 'rooms',
  DAY_USE:      'dayuse',
  RESERVAS:     'bookings',
  FINANCEIRO:   'financial',
  ITENS:        'inventory',
  CADASTRO:     'registers',
  PRECOS:       'pricing',
  FUNCIONARIOS: 'users',
  ADMIN:        null, // admin desbloqueia tudo
};

/**
 * Retorna a lista de route IDs que o usuário pode acessar.
 */
export function getAllowedRoutes(user) {
  if (!user?.cargo?.telas) return [];
  const isAdmin = user.cargo.telas.some((t) => t.nome === 'ADMIN');
  if (isAdmin) return Object.values(TELA_TO_ROUTE).filter(Boolean).concat(['permissions']);

  return user.cargo.telas
    .map((t) => TELA_TO_ROUTE[t.nome])
    .filter(Boolean);
}

// ─────────────────────────────────────────────────────────────
//  HTTP CLIENT BASE
// ─────────────────────────────────────────────────────────────

/**
 * Wrapper central para fetch.
 * - Injeta Bearer token automaticamente quando disponível.
 * - Lança ApiError com { status, message, data } em caso de erro HTTP.
 */
async function request(path, { method = 'GET', body, headers = {}, params, formData } = {}) {
  const token = tokenStorage.get();
  if (token) headers['Authorization'] = `Bearer ${token}`;

  let url = `${BASE_URL}${path}`;
  if (params) {
    const qs = new URLSearchParams(
      Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null)),
    ).toString();
    if (qs) url += `?${qs}`;
  }

  const res = await fetch(url, {
    method,
    // FormData: browser define Content-Type com boundary automaticamente
    headers: formData ? headers : { 'Content-Type': 'application/json', ...headers },
    body: formData ?? (body !== undefined ? JSON.stringify(body) : undefined),
  });

  // sem conteúdo (ex: 204 No Content)
  if (res.status === 204) return null;

  let data;
  try { data = await res.json(); } catch { data = null; }

  if (!res.ok) {
    // Token inválido ou expirado → limpa sessão e dispara evento de logout
    if (res.status === 401) {
      tokenStorage.remove();
      userStorage.remove();
      contextoStorage.remove();
      window.dispatchEvent(new Event('auth:unauthorized'));
    }

    const message =
      data?.mensagem || data?.message || data?.error || data?.detail || tr('Erro {{status}}', { status: res.status });
    const err = new Error(message);
    err.status = res.status;
    err.data   = data;
    throw err;
  }

  return data;
}

// ─────────────────────────────────────────────────────────────
//  AUTH
// ─────────────────────────────────────────────────────────────
export const authApi = {
  /**
   * POST /auth/login
   * @param {string} username
   * @param {string} senha
   * @returns {{ token: string, user: object }}
   */
  async login(username, senha) {
    const res = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, senha }),
    });

    let data;
    try { data = await res.json(); } catch { data = null; }

    if (!res.ok) {
      const message = data?.mensagem || data?.message || data?.error || tr('Usuário ou senha inválidos');
      const err = new Error(message);
      err.status = res.status;
      throw err;
    }

    const token = data?.token;
    if (!token) throw new Error(tr('Token não recebido do servidor'));

    // Decodifica o payload JWT para extrair o objeto funcionario
    let funcionario;
    try {
      const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      funcionario = payload.funcionario;
    } catch {
      throw new Error(tr('Erro ao processar autenticação'));
    }

    tokenStorage.set(token);
    userStorage.set(funcionario);
    await this.carregarContexto();

    return { token, user: funcionario };
  },

  async carregarContexto() {
    const ctx = await request('/auth/contexto');
    contextoStorage.set(ctx);
    return ctx;
  },

  async trocarHotel(hotelId) {
    const data = await request('/auth/trocar-hotel', { method: 'POST', body: { hotelId } });
    const token = data?.token;
    if (!token) throw new Error(tr('Token não recebido do servidor'));
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    tokenStorage.set(token);
    userStorage.set(payload.funcionario);
    await this.carregarContexto();
    return payload.funcionario;
  },

  logout() {
    tokenStorage.remove();
    userStorage.remove();
    contextoStorage.remove();
  },

  isAuthenticated() {
    return !!tokenStorage.get();
  },

  getUser() {
    return userStorage.get();
  },
};

// ─────────────────────────────────────────────────────────────
//  RELATÓRIOS  (Financeiro)
// ─────────────────────────────────────────────────────────────
export const relatorioApi = {
  /**
   * GET /relatorio — parâmetros via query string (browser bloqueia GET+body)
   */
  listar({
    id, data_inicio, data_fim, funcionario_id, quarto_id,
    tipo_pagamento_id, registro, despesa_pessoal,
    page = 0, size = 10,
  } = {}) {
    const params = { page, size };
    if (id              !== undefined) params.id                = id;
    if (data_inicio)                   params.data_inicio       = data_inicio;
    if (data_fim)                      params.data_fim          = data_fim;
    if (funcionario_id)                params.funcionario_id    = funcionario_id;
    if (quarto_id)                     params.quarto_id         = quarto_id;
    if (tipo_pagamento_id)             params.tipo_pagamento_id = tipo_pagamento_id;
    if (registro)                      params.registro          = registro;
    if (despesa_pessoal !== undefined)  params.despesa_pessoal  = despesa_pessoal;
    return request('/relatorio', { params });
  },

  /** POST /relatorio — sempre multipart/form-data */
  criar(body, arquivo) {
    const fd = new FormData();
    fd.append('relatorio', new Blob([JSON.stringify(body)], { type: 'application/json' }), 'relatorio.json');
    if (arquivo) fd.append('arquivo', arquivo);
    return request('/relatorio', { method: 'POST', formData: fd });
  },

  /** GET /relatorio/{id} — busca completo (inclui desconto.uuid) */
  buscar(id) {
    return request(`/relatorio/${id}`);
  },

  /** PUT /relatorio — sempre multipart/form-data */
  atualizar(body, arquivo) {
    const fd = new FormData();
    fd.append('relatorio', new Blob([JSON.stringify(body)], { type: 'application/json' }), 'relatorio.json');
    if (arquivo) fd.append('arquivo', arquivo);
    return request('/relatorio', { method: 'PUT', formData: fd });
  },

  /** GET /relatorio/pagamento/{uuid} — lançamento do pagamento */
  buscarPorPagamento(pagamentoId) {
    return request(`/relatorio/pagamento/${pagamentoId}`);
  },

  /** GET /relatorio/{id}/historico — histórico de alterações (quem alterou e o que mudou) */
  historico(id) {
    return request(`/relatorio/${id}/historico`);
  },
};

// ─────────────────────────────────────────────────────────────
//  ARQUIVO
// ─────────────────────────────────────────────────────────────
export const arquivoApi = {
  /** Retorna a URL autenticada para download de um arquivo pelo path */
  downloadUrl(path) {
    const token = tokenStorage.get();
    const encoded = encodeURIComponent(path);
    return `${BASE_URL}/arquivo/download?path=${encoded}${token ? `&token=${token}` : ''}`;
  },

  /** Faz o download do arquivo como blob e abre em nova aba */
  async abrir(path) {
    const token = tokenStorage.get();
    const headers = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;
    const res = await fetch(
      `${BASE_URL}/arquivo/download?path=${encodeURIComponent(path)}`,
      { headers },
    );
    if (!res.ok) throw new Error(tr('Erro ao baixar arquivo'));
    const contentType = res.headers.get('Content-Type') || 'application/octet-stream';
    const buffer = await res.arrayBuffer();
    const blob   = new Blob([buffer], { type: contentType });
    const url    = URL.createObjectURL(blob);
    const a      = document.createElement('a');
    a.href       = url;
    a.target     = '_blank';
    a.rel        = 'noreferrer';
    // Para PDFs abre no browser; para outros formatos força download
    if (!contentType.includes('pdf') && !contentType.includes('image')) {
      a.download = path.split(/[\\/]/).pop();
    }
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  },
};

// ─────────────────────────────────────────────────────────────
//  ENUMS
// ─────────────────────────────────────────────────────────────
export const enumApi = {
  /** GET /enum/tipo-pagamento -> [{ id, descricao }] */
  tipoPagamento() { return request('/enum/tipo-pagamento'); },
};

// ─────────────────────────────────────────────────────────────
//  QUARTOS
// ─────────────────────────────────────────────────────────────
export const quartoApi = {
  listar(params)     { return request('/quarto', { params }); },
  buscarPorId(id)    { return request(`/quarto/${id}`); },
  atualizar(id, body){ return request(`/quarto/${id}`, { method: 'PUT', body }); },
  // POST /quarto — cria um quarto. body: Quarto.Request
  //   { numero, descricao, categoria:{id}, quantidade_pessoas, quantidade_cama_casal,
  //     quantidade_cama_solteiro, quantidade_rede, quantidade_beliche }
  criar(body)        { return request('/quarto', { method: 'POST', body }); },
  // PUT /quarto — edita um quarto. body: Quarto.Update (igual ao Request + id + status)
  editar(body)       { return request('/quarto', { method: 'PUT', body }); },
  // GET /quarto/{id}/itens → [{ id, item:{id,descricao}, quantidade_atual, quantidade_padrao }]
  itens(id)          { return request(`/quarto/${id}/itens`); },
  // POST /quarto/{id}/itens — { item:{id}, quantidade_atual, quantidade_padrao }
  adicionarItem(id, body) { return request(`/quarto/${id}/itens`, { method: 'POST', body }); },
  // PATCH /quarto/itens/consumir — { id: quartoItemId, quantidade }
  consumirItem(body) { return request('/quarto/itens/consumir', { method: 'PATCH', body }); },
  // PATCH /quarto/itens/repor — { id: quartoItemId, quantidade }
  reporItem(body)    { return request('/quarto/itens/repor',    { method: 'PATCH', body }); },
};

// ─────────────────────────────────────────────────────────────
//  APARTAMENTOS  (alias quartoApi)
// ─────────────────────────────────────────────────────────────
export const apartamentoApi = {
  listar(params)     { return quartoApi.listar(params); },
  buscarPorId(id)    { return quartoApi.buscarPorId(id); },
  atualizar(id, body){ return quartoApi.atualizar(id, body); },
};

// ─────────────────────────────────────────────────────────────
//  PERNOITES
// ─────────────────────────────────────────────────────────────
export const pernoiteApi = {
  listar(params)     { return request('/pernoites', { params }); },
  buscarPorId(id)    { return request(`/pernoites/${id}`); },
  criar(body)        { return request('/pernoites', { method: 'POST', body }); },
  atualizar(id, body){ return request(`/pernoites/${id}`, { method: 'PUT', body }); },
  encerrar(id)       { return request(`/pernoites/${id}/encerrar`, { method: 'POST' }); },
};

// ─────────────────────────────────────────────────────────────
//  DAY USE
// ─────────────────────────────────────────────────────────────
export const dayUseApi = {
  listar(params)     { return request('/dayuse', { params }); },
  buscarPorId(id)    { return request(`/dayuse/${id}`); },
  criar(body)        { return request('/dayuse', { method: 'POST', body }); },
  atualizar(id, body){ return request(`/dayuse/${id}`, { method: 'PUT', body }); },
  encerrar(id)       { return request(`/dayuse/${id}/encerrar`, { method: 'POST' }); },
};

// ─────────────────────────────────────────────────────────────
//  RESERVAS
//  GET  /reserva?mes&ano&id?&nome?        → List<Reserva.PorDia>
//  GET  /reserva/data?data&id?&nome?      → List<Reserva>
//  GET  /reserva/quarto/{id}/mes?mes&ano  → List<Reserva>
//  GET  /reserva/{id}                     → Reserva
//  POST /reserva  { reservas:[{fk_quarto,data_entrada,data_saida,pessoas?,pagamentos?}] }
//  PUT  /reserva  { id, fk_quarto?, data_entrada?, data_saida? }
//  PUT  /reserva/{id}/cancelar            → 204
//  POST /reserva/calcular-preco  [{fk_quarto,data_entrada,data_saida,quantidade_adultos,idades_criancas?}]
//       → List<ResultadoPreco>
// ─────────────────────────────────────────────────────────────
export const reservaApi = {
  /** Lista reservas por mês/ano (Gantt). Parâmetros opcionais: id, nome. */
  listarPorMesAno({ mes, ano, id, nome, status } = {}) {
    const qs = new URLSearchParams();
    if (mes   != null) qs.append('mes',  mes);
    if (ano   != null) qs.append('ano',  ano);
    if (id    != null) qs.append('id',   id);
    if (nome  != null) qs.append('nome', nome);
    const statuses = Array.isArray(status) ? status : (status ? [status] : []);
    statuses.forEach((s) => qs.append('status', s));
    const qsStr = qs.toString();
    return request(`/reserva${qsStr ? `?${qsStr}` : ''}`);
  },

  /** Lista reservas de uma data específica (dd/MM/yyyy). Parâmetros opcionais: id, nome. */
  listarPorData({ data, id, nome } = {}) {
    return request('/reserva/data', { params: { data, id, nome } });
  },

  /** Lista reservas de um quarto em determinado mês/ano. */
  listarPorQuartoMes({ quartoId, mes, ano }) {
    return request(`/reserva/quarto/${quartoId}/mes`, { params: { mes, ano } });
  },

  /** Busca reserva completa por ID. */
  buscarPorId(id) {
    return request(`/reserva/${id}`);
  },

  /**
   * Cria uma ou mais reservas.
   * @param {{ reservas: Array<{ fk_quarto, data_entrada, data_saida, pessoas?, pagamentos? }> }} body
   */
  criar(body) {
    return request('/reserva', { method: 'POST', body });
  },

  /**
   * Atualiza dados de uma reserva existente.
   * @param {{ id, fk_quarto?, data_entrada?, data_saida? }} body
   */
  atualizar(body) {
    return request('/reserva', { method: 'PUT', body });
  },

  /** POST /reserva/solicitar — cria uma reserva solicitada (sem quarto, sem pessoas cadastradas) */
  solicitar(body) {
    return request('/reserva/solicitar', { method: 'POST', body });
  },

  /** POST /reserva/solicitar/lote — solicitação com um ou mais aptos (mais de um vira grupo). */
  solicitarLote(bodies) {
    return request('/reserva/solicitar/lote', { method: 'POST', body: bodies });
  },

  /** Cancela uma reserva informando o motivo. */
  cancelar(id, motivoCancelamento) {
    return request(`/reserva/${id}/cancelar`, { method: 'PUT', body: { motivo_cancelamento: motivoCancelamento } });
  },

  /** Marca a reserva como ausente (RESERVA_AUSENTE). */
  marcarAusente(id) {
    return request(`/reserva/${id}/ausente`, { method: 'PUT' });
  },

  /** Atualiza o status de uma lista de reservas. */
  atualizarStatus(ids, status) {
    return request('/reserva/status', { method: 'PUT', body: { ids, status } });
  },

  /** Ativa um orçamento transformando-o em reserva confirmada. */
  ativar(id) {
    return request(`/reserva/${id}/ativar`, { method: 'PUT' });
  },

  /**
   * PUT /reserva/ativar — cria uma ou mais reservas ativas em uma única chamada.
   * @param {object|object[]} bodies        – um ou mais Hospedagem.Request
   * @param {boolean}         [pagamentoUnico] – quando true, o pagamento do primeiro item é vinculado aos demais
   */
  criarAtiva(bodies, pagamentoUnico) {
    const params = pagamentoUnico != null ? { pagamentoUnico } : undefined;
    return request('/reserva/ativar', { method: 'PUT', body: Array.isArray(bodies) ? bodies : [bodies], params });
  },

  /** Adiciona ou remove uma pessoa de uma reserva. vincular=true adiciona, false remove. */
  vincularPessoaReserva(reservaId, pessoaId, { vincular, representante = false } = {}) {
    return request(`/reserva/${reservaId}/pessoa/${pessoaId}`, { method: 'POST', body: { vincular, representante } });
  },

  /** Registra um pagamento em uma reserva. */
  adicionarPagamento(reservaId, body) {
    return request(`/reserva/${reservaId}/pagamento`, { method: 'POST', body });
  },

  /** Cancela um pagamento informando o motivo. */
  cancelarPagamento(pagId, motivoCancelamento) {
    return request(`/pagamento/${pagId}/cancelar`, { method: 'PUT', body: { motivo_cancelamento: motivoCancelamento } });
  },

  calcularPreco(items) {
    const body = Array.isArray(items) ? items : [items];
    return request('/calcular-preco', { method: 'POST', body });
  },

  verificarDisponibilidade({data_entrada, data_saida }) {
    return request(`/disponibilidade/quartos?data_entrada=${data_entrada}&data_saida=${data_saida}`);
  },

  /**
   * PUT /reserva/{id}/editar — atualiza dados da reserva (quarto, período, obs, valor_total).
   * Pessoas e pagamentos vão em endpoints separados (/hospedagem).
   */
  editar(id, body) {
    return request(`/reserva/${id}/editar`, { method: 'PUT', body });
  },
};

export const orcamentoApi = {
  // ─── Buscar orçamentos (retorna array) ────────────────────────
  // GET /orcamento/buscar?orcamentoId=X&nomeSolicitante=Y
  buscar({ orcamentoId, nomeSolicitante } = {}) {
    const qs = new URLSearchParams();
    if (orcamentoId != null)  qs.append('orcamentoId',     orcamentoId);
    if (nomeSolicitante)      qs.append('nomeSolicitante', nomeSolicitante);
    const qsStr = qs.toString();
    return request(`/orcamento/buscar${qsStr ? `?${qsStr}` : ''}`);
  },

  // Compat: busca por ID e extrai o primeiro elemento
  buscarPorId(orcamentoId) {
    return orcamentoApi.buscar({ orcamentoId })
      .then((arr) => (Array.isArray(arr) ? arr[0] : arr) ?? null);
  },

  // ─── Criar orçamento ─────────────────────────────────────────
  // POST /orcamento
  // body: { nome_solicitante, hospedagens: [{ quarto_id, status, data_hora_checkin,
  //         data_hora_checkout, pessoas_orcamento, observacao, valor_total }] }
  criar(body) {
    return request('/orcamento', { method: 'POST', body });
  },

  // ─── Cancelar orçamento (todas hospedagens → ORCAMENTO_CANCELADO) ─
  // PUT /orcamento/{orcamentoId}/cancelar  { motivo_cancelamento }
  cancelar(orcamentoId, motivo) {
    return request(`/orcamento/${orcamentoId}/cancelar`, {
      method: 'PUT',
      body: { motivo_cancelamento: motivo },
    });
  },

  // ─── Excluir orçamento (apaga de vez) ─────────────────────────
  // DELETE /orcamento/{orcamentoId}
  excluir(orcamentoId) {
    return request(`/orcamento/${orcamentoId}`, { method: 'DELETE' });
  },

  // ─── Editar nome do solicitante ───────────────────────────────
  // PUT /orcamento/editar  { id, nome_solicitante }
  // hospedagens (opcional): troca todas as hospedagens do orçamento, mantendo o id
  editar({ id, nome_solicitante, hospedagens }) {
    return request('/orcamento/editar', { method: 'PUT', body: { id, nome_solicitante, ...(hospedagens ? { hospedagens } : {}) } });
  },

  // ─── Adicionar pessoas a uma hospedagem ─────────────────────
  // POST /orcamento/{hospedagemId}/pessoas
  // body: [{ nome, data_nascimento }]
  adicionarPessoas(hospedagemId, pessoas) {
    return request(`/orcamento/${hospedagemId}/pessoas`, { method: 'POST', body: pessoas });
  },

  // ─── Remover pessoas por ID ──────────────────────────────────
  // DELETE /orcamento/pessoas  [id1, id2]
  removerPessoas(pessoaIds) {
    return request('/orcamento/pessoas', { method: 'DELETE', body: pessoaIds });
  },

  // ─── Calcular preço (endpoint exclusivo de orçamento) ────────
  // POST /calcular-preco  (diferente de /reserva/calcular-preco)
  calcularPreco(items) {
    const body = Array.isArray(items) ? items : [items];
    return request('/calcular-preco', { method: 'POST', body });
  },
};

// ─────────────────────────────────────────────────────────────
//  HOSPEDAGEM
// ─────────────────────────────────────────────────────────────
export const hospedagemApi = {
  /**
   * Busca hospedagens/reservas com filtros flexíveis.
   * GET /hospedagem/buscar?status=X&quarto_id=Y&mes=M&ano=A&nomeTitular=N&data=dd/MM/yyyy
   */
  buscar({ status, quarto_id, mes, ano, nomeTitular, data } = {}) {
    const qs = new URLSearchParams();
    if (status      != null) (Array.isArray(status) ? status : [status]).forEach((s) => qs.append('status', s));
    if (quarto_id   != null) qs.append('quarto_id',   quarto_id);
    if (mes         != null) qs.append('mes',          mes);
    if (ano         != null) qs.append('ano',          ano);
    if (nomeTitular)         qs.append('nomeTitular',  nomeTitular);
    if (data)                qs.append('data',         data);
    const qsStr = qs.toString();
    return request(`/hospedagem/buscar${qsStr ? `?${qsStr}` : ''}`);
  },

  /** GET /hospedagem/calendario?status&inicio&fim — reservas que cruzam o período, versão leve. */
  calendario({ status, inicio, fim } = {}) {
    const qs = new URLSearchParams();
    if (status != null) (Array.isArray(status) ? status : [status]).forEach((s) => qs.append('status', s));
    qs.append('inicio', inicio);
    if (fim) qs.append('fim', fim);
    return request(`/hospedagem/calendario?${qs.toString()}`);
  },

  /** GET /hospedagem/{hospedagemId} — busca uma hospedagem/reserva completa por ID. */
  buscarPorId(hospedagemId) {
    return request(`/hospedagem/${hospedagemId}`);
  },

  /** GET /hospedagem/pessoa/{pessoaId} — histórico da pessoa (sem orçamentos), mais recente primeiro. */
  buscarPorPessoa(pessoaId) {
    return request(`/hospedagem/pessoa/${pessoaId}`);
  },

  /** GET /hospedagem/empresa/{empresaId} — histórico dos hóspedes vinculados à empresa. */
  buscarPorEmpresa(empresaId) {
    return request(`/hospedagem/empresa/${empresaId}`);
  },

  /** GET /hospedagem/grupo/{grupoId}/resumo — totais consolidados do grupo ({ grupo_id, count, total, pago, pendente }). */
  resumoGrupo(grupoId) {
    return request(`/hospedagem/grupo/${grupoId}/resumo`);
  },

  /** GET /hospedagem/grupos — grupos em aberto ({ grupo_id, count, titulares, descricao }); descricao = responsável principal. */
  listarGrupos(situacao) {
    return request(situacao && situacao !== 'abertos' ? `/hospedagem/grupos?situacao=${situacao}` : '/hospedagem/grupos');
  },

  /** GET /hospedagem/grupo/{grupoId} — todas as hospedagens do grupo (qualquer mês). */
  buscarGrupo(grupoId) {
    return request(`/hospedagem/grupo/${grupoId}`);
  },

  // PUT /hospedagem/grupo/{id}/periodo  [{ hospedagem_id, data_checkin, data_checkout }] (dd/MM/yyyy)
  alterarPeriodoGrupo(grupoId, itens) {
    return request(`/hospedagem/grupo/${grupoId}/periodo`, { method: 'PUT', body: itens });
  },

  /** PATCH /hospedagem/grupo/{grupoId} — renomeia o responsável principal do grupo. */
  renomearGrupo(grupoId, descricao) {
    return request(`/hospedagem/grupo/${grupoId}`, { method: 'PATCH', body: { descricao } });
  },

  /**
   * POST /hospedagem/pernoite — cria um ou mais pernoites diretamente (status PERNOITE_ATIVO),
   * sem passar por reserva. Mesmo corpo do criarAtiva de reserva.
   * @param {object|object[]} bodies            – um ou mais Hospedagem.Request (status: 'PERNOITE_ATIVO')
   * @param {boolean}         [pagamentoUnico]  – quando true, o pagamento do primeiro item é vinculado aos demais
   */
  criarPernoite(bodies, pagamentoUnico) {
    const params = pagamentoUnico != null ? { pagamentoUnico } : undefined;
    return request('/hospedagem/pernoite', { method: 'POST', body: Array.isArray(bodies) ? bodies : [bodies], params });
  },

  /**
   * POST /hospedagem/{hospedagemId}/preco — ajuste manual de preço ("Gerenciar Preços").
   * body: { quantidade_diarias?, quantidade_pessoas?, valor_diaria?, porcentagem?, valor_desconto?,
   *         valor_total, diarias?: [{ id, valor }] }
   */
  gerenciarPreco(hospedagemId, body) {
    return request(`/hospedagem/${hospedagemId}/preco`, { method: 'POST', body });
  },

  /** POST /hospedagem/{hospedagemId}/pessoas — adiciona lista de pessoas por ID */
  adicionarPessoas(hospedagemId, pessoasIds) {
    return request(`/hospedagem/${hospedagemId}/pessoas`, { method: 'POST', body: pessoasIds });
  },

  /** DELETE /hospedagem/{hospedagemId}/pessoas — remove lista de pessoas por ID */
  removerPessoas(hospedagemId, pessoasIds) {
    return request(`/hospedagem/${hospedagemId}/pessoas`, { method: 'DELETE', body: pessoasIds });
  },

  /** PUT /hospedagem/{hospedagemId}/titular/{pessoaId} — define outra pessoa como titular */
  definirTitular(hospedagemId, pessoaId) {
    return request(`/hospedagem/${hospedagemId}/titular/${pessoaId}`, { method: 'PUT' });
  },

  /**
   * POST /hospedagem/{hospedagemId}/pagamentos?quartoId=&status= — adiciona pagamentos à hospedagem.
   * @param {number} hospedagemId
   * @param {{ pagamentos: Array }} body  — Hospedagem.Request com a lista de pagamentos
   * @param {{ quartoId?: number, status?: string }} opts  — usados para gerar o relatório financeiro
   */
  adicionarPagamentos(hospedagemId, body, { quartoId, status } = {}) {
    const params = {};
    if (quartoId != null) params.quartoId = quartoId;
    if (status)           params.status   = status;
    return request(`/hospedagem/${hospedagemId}/pagamentos`, { method: 'POST', body, params });
  },

  /** PUT /hospedagem/{hospedagemId}/status?status=X — altera apenas o status (valida a transição) */
  alterarStatus(hospedagemId, status) {
    return request(`/hospedagem/${hospedagemId}/status`, { method: 'PUT', params: { status } });
  },

  /** PUT /hospedagem/{hospedagemId}/ativar — ativa o pernoite (Hospedagem.Request no body). */
  ativar(hospedagemId, body) {
    return request(`/hospedagem/${hospedagemId}/ativar`, { method: 'PUT', body });
  },
  /** PUT /hospedagem/{hospedagemId}/cancelar — cancela o pernoite (MotivoCancelamentoHospedagem.Request). */
  cancelar(hospedagemId, motivo) {
    return request(`/hospedagem/${hospedagemId}/cancelar`, { method: 'PUT', body: motivo });
  },
  /** PUT /hospedagem/{hospedagemId}/finalizar — finaliza o pernoite (PERNOITE_FINALIZADO). */
  finalizar(hospedagemId) {
    return request(`/hospedagem/${hospedagemId}/finalizar`, { method: 'PUT' });
  },
  /** PUT /hospedagem/{hospedagemId}/finalizar-pendente — finaliza com pagamento pendente. */
  finalizarPendente(hospedagemId) {
    return request(`/hospedagem/${hospedagemId}/finalizar-pendente`, { method: 'PUT' });
  },

  /**
   * GET /hospedagem/quarto/{quartoId} — reservas de um quarto, paginadas (todos os status).
   * @param {number} quartoId
   * @param {{ mes?, ano?, periodo?: 'anteriores'|'proximas', page?, size? }} opts
   *        periodo vazio => filtra por mês/ano; senão ignora mês/ano.
   */
  buscarPorQuarto(quartoId, { mes, ano, periodo, page = 0, size = 8 } = {}) {
    const params = { page, size };
    if (periodo)      params.periodo = periodo;
    else {
      if (mes != null) params.mes = mes;
      if (ano != null) params.ano = ano;
    }
    return request(`/hospedagem/quarto/${quartoId}`, { params });
  },

  /**
   * PUT /hospedagem/{hospedagemId}/diarias — substitui TODAS as diárias da hospedagem
   * ("Gerenciar Diárias"). Cada diária pode ter quarto e pessoas próprios; preços e total
   * são recalculados no backend. Retorna a Hospedagem atualizada.
   * @param {number} hospedagemId
   * @param {Array<{ quarto_id: number, checkin: string, checkout: string, pessoas?: number[] }>} diarias
   *        checkin/checkout no formato "dd/MM/yyyy HH:mm".
   */
  atualizarDiarias(hospedagemId, diarias) {
    return request(`/hospedagem/${hospedagemId}/diarias`, { method: 'PUT', body: diarias });
  },

  /**
   * POST /hospedagem/pagamento-multiplo — cria um único pagamento e vincula a várias hospedagens.
   * @param {number[]} hospedagemIds
   * @param {{ tipo_pagamento: { id: number }, nome_pagador: string, descricao?: string, valor: number }} pagamento
   */
  adicionarPagamentoMultiplo(hospedagemIds, pagamento) {
    return request('/hospedagem/pagamento-multiplo', {
      method: 'POST',
      body: { hospedagem_ids: hospedagemIds, pagamento },
    });
  },

  /**
   * POST /pagamento/grupo/{grupoId} — cria um único pagamento e vincula a todas as
   * reservas do grupo, gravando o grupo no vínculo (hospedagem_pagamento.fk_grupo).
   * @param {number} grupoId
   * @param {{ tipo_pagamento: { id: number }, nome_pagador: string, descricao?: string, valor: number }} pagamento
   */
  adicionarPagamentoGrupo(grupoId, pagamento) {
    return request(`/pagamento/grupo/${grupoId}`, { method: 'POST', body: pagamento });
  },
};

// ─────────────────────────────────────────────────────────────
//  ITENS / INVENTÁRIO
// ─────────────────────────────────────────────────────────────
export const itemApi = {
  // GET /item/estoque → { categorias: [{ id, nome, descricao, dashboard, itens }] }
  estoque()              { return request('/item/estoque'); },
  // GET /item/buscar?id=&termo=&categoria_id=&page=&size=
  buscar(params)         { return request('/item/buscar', { params }); },
  // PATCH /item/{id}/consumir?quantidade=X
  // POST /item/consumo — Item.Consumo.Request { pagamento, item:{id}, fk_funcionario, quantidade, despesa_pessoal? }
  consumir(body)         { return request('/item/consumo', { method: 'POST', body }); },
  // GET /item/consumo → List<Item.Consumo>
  listarConsumos()       { return request('/item/consumo'); },
  // PATCH /item/consumo/{id}/cancelar → 204
  cancelarConsumo(id)    { return request(`/item/consumo/${id}/cancelar`, { method: 'PATCH' }); },
  // POST /item — Item.Request { categoria_item: {id}, descricao }
  criar(body)            { return request('/item', { method: 'POST', body }); },
  // PUT /item — Item.Update { id, categoria_item: {id}, descricao }
  atualizar(body)        { return request('/item', { method: 'PUT', body }); },
  // GET /item/{id}/historico-reposicao
  historicoReposicao(id) { return request(`/item/${id}/historico-reposicao`); },
  // POST /item/historico-reposicao — { item:{id}, fornecedor, quantidade_unidades, valor_compra_unidade, valor_venda_unidade }
  criarHistoricoReposicao(body) { return request('/item/historico-reposicao', { method: 'POST', body }); },
  // PUT /item/historico-reposicao — { id, quantidade_unidades, fornecedor }
  atualizarHistoricoReposicao(body) { return request('/item/historico-reposicao', { method: 'PUT', body }); },
};

// ─────────────────────────────────────────────────────────────
//  CATEGORIAS
// ─────────────────────────────────────────────────────────────
export const categoriaApi = {
  // GET /categorias
  listar()            { return request('/categorias'); },
  // GET /categoria/{id}
  buscarPorId(id)     { return request(`/categoria/${id}`); },
  // POST /categoria — { nome, descricao }
  criar(body)         { return request('/categoria', { method: 'POST', body }); },
  // PUT /categoria/{id} — { id, nome, descricao }
  atualizar(id, body) { return request(`/categoria/${id}`, { method: 'PUT', body }); },
};

// ─────────────────────────────────────────────────────────────
//  CADASTROS (pessoas, empresas)
// ─────────────────────────────────────────────────────────────
export const cadastroApi = {
  // PESSOA – GET/POST/PUT /pessoa
  listarPessoas(params)     { return request('/pessoa', { params }); },
  criarPessoa(body)         { return request('/pessoa', { method: 'POST', body }); },
  atualizarPessoa(body)     { return request('/pessoa', { method: 'PUT', body }); },
  vincularTitular(body)     { return request('/pessoa/vincular-titular', { method: 'PUT', body }); },

  // EMPRESA – GET/POST/PUT /empresa
  listarEmpresas(params)    { return request('/empresa', { params }); },
  buscarEmpresaPorId(id)    { return request('/empresa', { params: { id } }); },
  criarEmpresa(body)        { return request('/empresa', { method: 'POST', body }); },
  atualizarEmpresa(body)    { return request('/empresa', { method: 'PUT', body }); },
  // ativo: true = vincular, false = desvincular
  vincularPessoa(body)      { return request('/empresa/vincular-pessoa', { method: 'PUT', body }); },

  buscarCEP(cep)            { return request(`/cep/${cep}`); },
  buscarCNPJ(cnpj)          { return request(`/cnpj/${cnpj}`); },
};

// ─────────────────────────────────────────────────────────────
//  SAZONALIDADE
//  GET    /sazonalidade?size=900
//  POST   /sazonalidade          body: { descricao, data_inicio?, data_fim?, ... }
//  PUT    /sazonalidade          body: { id, descricao, ..., fk_categorias }
//  POST   /sazonalidade/vincular body: { fk_sazonalidade, fk_categoria }
//  PUT    /sazonalidade/vincular body: { id, ativo }
//  DELETE /sazonalidade/vincular/{id}
// ─────────────────────────────────────────────────────────────
export const sazonalidadeApi = {
  listar(params)         { return request('/sazonalidade', { params }); },
  criar(body)            { return request('/sazonalidade', { method: 'POST', body }); },
  atualizar(body)        { return request('/sazonalidade', { method: 'PUT',  body }); },
  vincular(body)         { return request('/sazonalidade/vincular', { method: 'POST', body }); },
  toggleVinculo(body)    { return request('/sazonalidade/vincular', { method: 'PUT',  body }); },
  removerVinculo(id)     { return request(`/sazonalidade/vincular/${id}`, { method: 'DELETE' }); },
  excluir(id)            { return request(`/sazonalidade/${id}`, { method: 'DELETE' }); },
};

// ─────────────────────────────────────────────────────────────
//  QUARTO-CATEGORIA  (tela de preços)
//  GET    /quarto-categoria?size=900
//  POST   /quarto-categoria   body: Categoria.Request
//  PUT    /quarto-categoria   body: Categoria.Update (inclui id)
// ─────────────────────────────────────────────────────────────
export const quartoCategoriApi = {
  listar(params)  { return request('/quarto-categoria', { params }); },
  criar(body)     { return request('/quarto-categoria', { method: 'POST', body }); },
  atualizar(body) { return request('/quarto-categoria', { method: 'PUT',  body }); },
  excluir(id)     { return request(`/quarto-categoria/${id}`, { method: 'DELETE' }); },
};

// ─────────────────────────────────────────────────────────────
//  PREÇOS
// ─────────────────────────────────────────────────────────────
export const precoApi = {
  listar(params)     { return request('/precos', { params }); },
  criar(body)        { return request('/precos', { method: 'POST', body }); },
  atualizar(id, body){ return request(`/precos/${id}`, { method: 'PUT', body }); },
  deletar(id)        { return request(`/precos/${id}`, { method: 'DELETE' }); },
};

// ─────────────────────────────────────────────────────────────
//  FUNCIONÁRIOS
// ─────────────────────────────────────────────────────────────
export const funcionarioApi = {
  listar(params)     { return request('/funcionario', { params }); },
  buscarPorId(id)    { return request(`/funcionario/${id}`); },
  criar(body)        { return request('/funcionario', { method: 'POST', body }); },
  atualizar(body)    { return request('/funcionario', { method: 'PUT', body }); },

  listarHistorico(funcionarioId) { return request(`/historico-funcionario?funcionarioId=${funcionarioId}`); },
  atualizarHistorico(id, body)   { return request(`/historico-funcionario/${id}`, { method: 'PUT', body }); },
  criarHistorico(body)           { return request(`/historico-funcionario`, { method: 'POST', body }); },

  listarRecebidos(historicoFuncionarioId) { return request(`/historico-recebidos-funcionario?historicoFuncionarioId=${historicoFuncionarioId}`); },

  async criarRecebido(recebidoData, arquivo) {
    const token = tokenStorage.get();
    const headers = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const formData = new FormData();
    formData.append('recebido', new Blob([JSON.stringify(recebidoData)], { type: 'application/json' }), 'recebido.json');
    if (arquivo) {
      formData.append('arquivo', arquivo);
    }

    const res = await fetch(`${BASE_URL}/historico-recebidos-funcionario`, {
      method: 'POST',
      headers,
      body: formData,
    });

    if (res.status === 204) return null;

    let data;
    try { data = await res.json(); } catch { data = null; }

    if (!res.ok) {
      const message = data?.message || data?.error || data?.detail || tr('Erro {{status}}', { status: res.status });
      const err = new Error(message);
      err.status = res.status;
      err.data = data;
      throw err;
    }

    return data;
  },

  async atualizarRecebido(id, recebidoData, arquivo) {
    const token = tokenStorage.get();
    const headers = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const formData = new FormData();
    formData.append('recebido', new Blob([JSON.stringify(recebidoData)], { type: 'application/json' }), 'recebido.json');
    if (arquivo) {
      formData.append('arquivo', arquivo);
    }

    const res = await fetch(`${BASE_URL}/historico-recebidos-funcionario/${id}`, {
      method: 'PUT',
      headers,
      body: formData,
    });

    if (res.status === 204) return null;

    let data;
    try { data = await res.json(); } catch { data = null; }

    if (!res.ok) {
      const message = data?.message || data?.error || data?.detail || tr('Erro {{status}}', { status: res.status });
      const err = new Error(message);
      err.status = res.status;
      err.data = data;
      throw err;
    }

    return data;
  },

  downloadArquivo(filePath) {
    const token = tokenStorage.get();
    const encodedPath = encodeURIComponent(filePath);
    const url = `${BASE_URL}/arquivos/download?caminho=${encodedPath}`;
    if (token) {
      // Abrir em nova aba
      window.open(url, '_blank');
    } else {
      window.open(url, '_blank');
    }
  },
};

// ─────────────────────────────────────────────────────────────
//  USUÁRIOS
// ─────────────────────────────────────────────────────────────
export const usuarioApi = {
  bloquear(id, bloqueado) { return request(`/usuario/${id}/bloqueio`, { method: 'PATCH', params: { bloqueado } }); },
  atualizarCredenciais(id, body) { return request('/usuario/credenciais', { method: 'PATCH', body: { id, ...body } }); },
};

// ─────────────────────────────────────────────────────────────
//  CARGOS
// ─────────────────────────────────────────────────────────────
export const cargoApi = {
  // GET /cargo  — parâmetros como query string
  listar(params) { return request('/cargo', { params }); },
  // POST /cargo — Cargo.Request { descricao, telas:[{id}], permissoes:[{id}] }
  criar(body)   { return request('/cargo', { method: 'POST', body }); },
  // PUT /cargo  — Cargo.Update { id, descricao, telas:[{id}], permissoes:[{id}] }
  atualizar(body){ return request('/cargo', { method: 'PUT', body }); },
  // DELETE /cargo — Cargo.Id { id }
  deletar(id)   { return request('/cargo', { method: 'DELETE', body: { id } }); },

  // PATCH /cargo/vincular/telas — Cargo.Vincular { cargo:{id}, telas:[{id}], ativo }
  vincularTelas(cargoId, telaIds, ativo) {
    return request('/cargo/vincular/telas', {
      method: 'PATCH',
      body: { cargo: { id: cargoId }, telas: telaIds.map(id => ({ id })), ativo },
    });
  },
  // PATCH /cargo/vincular/permissoes — Permissao.Vincular { cargo:{id}, permissoes:[{id}], ativo }
  vincularPermissoes(cargoId, permIds, ativo) {
    return request('/cargo/vincular/permissoes', {
      method: 'PATCH',
      body: { cargo: { id: cargoId }, permissoes: permIds.map(id => ({ id })), ativo },
    });
  },

  // GET /cargo/telas → List<Objeto>
  listarTelas() { return request('/cargo/telas'); },
  // GET /cargo/permissoes?telaId= → List<Objeto>
  listarPermissoesPorTela(telaId) { return request('/cargo/permissoes', { params: { telaId } }); },
};

// ─────────────────────────────────────────────────────────────
//  TELAS / PERMISSÕES  (ADMIN)
// ─────────────────────────────────────────────────────────────
export const permissaoApi = {
  listarTelas()                    { return request('/telas'); },
  listarPermissoesPorTela(telaId)  { return request('/permissoes', { params: { telaId } }); },
};

// ─────────────────────────────────────────────────────────────
//  INTEGRAÇÃO STONE (maquininha — opcional, por hotel)
// ─────────────────────────────────────────────────────────────
export const integracaoStoneApi = {
  // GET /integracao/stone → { ativo, partnerId, secretKeyConfigurada, secretKeyFinal, maquininhas }
  buscar()                { return request('/integracao/stone'); },
  // PUT /integracao/stone — { ativo, partnerId, secretKey } (secretKey vazia mantém a atual)
  salvar(body)            { return request('/integracao/stone', { method: 'PUT', body }); },
  testar()                { return request('/integracao/stone/testar', { method: 'POST' }); },
  adicionarMaquininha(body) { return request('/integracao/stone/maquininhas', { method: 'POST', body }); },
  removerMaquininha(id)   { return request(`/integracao/stone/maquininhas/${id}`, { method: 'DELETE' }); },
};

// ─────────────────────────────────────────────────────────────
//  DASHBOARD
// ─────────────────────────────────────────────────────────────
export const dashboardApi = {
  resumo()   { return request('/dashboard/resumo'); },
  ocupacao() { return request('/dashboard/ocupacao'); },
};

// ─────────────────────────────────────────────────────────────
//  RECEPÇÃO  (quartos com status e serviços ativos)
// ─────────────────────────────────────────────────────────────
export const recepcaoApi = {
  listar:                (params)              => request('/quarto/recepcao', { params }),
  alterarStatusQuarto:   (id, status)          => request(`/quarto/${id}/status`, { method: 'PATCH', params: { status } }),
  listarManutencoes:     ()                    => request('/quarto/manutencao'),
  historicoManutencao:   (quartoId)             => request(`/quarto/${quartoId}/manutencoes`),
  historicoLimpeza:      (quartoId)             => request(`/quarto/${quartoId}/limpezas`),
  criarManutencao:       (body)                => request('/quarto/manutencao', { method: 'POST', body }),
  atualizarManutencao:   (id, body)            => request(`/quarto/manutencao/${id}`, { method: 'PUT', body }),
  finalizarManutencao:   (id)                  => request(`/quarto/manutencao/${id}/finalizar`, { method: 'PATCH' }),
  acionarLimpeza:        (quartoId, body)       => request(`/quarto/${quartoId}/limpeza`, { method: 'POST', body }),
  finalizarLimpeza:      (limpezaId)           => request(`/quarto/limpeza/${limpezaId}/finalizar`, { method: 'PATCH' }),
  criarPernoite:         (body)                => request('/pernoites', { method: 'POST', body }),
  alterarStatusPernoite: (id, status)          => request(`/pernoites/${id}/status`, { method: 'PUT', params: { status } }),
  adicionarPagamentos:   (id, pags, { quartoId, status } = {}) => {
    // Pagamentos são adicionados à HOSPEDAGEM (não ao pernoite):
    // POST /hospedagem/{hospedagemId}/pagamentos com body Hospedagem.Request ({ pagamentos }).
    const params = {};
    if (quartoId != null) params.quartoId = quartoId;
    if (status)           params.status   = status;
    return request(`/hospedagem/${id}/pagamentos`, { method: 'POST', body: { pagamentos: pags }, params });
  },
  cancelarPagamento:     (uuid, motivo)        => request(`/pernoites/pagamentos/${uuid}`, { method: 'DELETE', body: { motivo_cancelamento: motivo } }),
  adicionarPessoas:      (diariaId, ids)       => request(`/diarias/${diariaId}/pessoas`, { method: 'POST', body: { pessoa_ids: ids } }),
  removerPessoa:         (diariaId, pessoaId)  => request(`/diarias/${diariaId}/pessoas/${pessoaId}`, { method: 'DELETE' }),
  trocarQuartoDiaria:    (diariaId, quartoId)  => request(`/diarias/${diariaId}/quarto`, { method: 'PUT', body: { quarto_id: quartoId } }),
  adicionarConsumos:     (hospedagemId, lote)  => request(`/hospedagem/${hospedagemId}/consumos`, { method: 'POST', body: lote }),
  pagarConsumos:         (hospedagemId, body)  => request(`/hospedagem/${hospedagemId}/consumos/pagamento`, { method: 'POST', body }),
  removerConsumo:        (diariaId, consumoId) => request(`/diarias/${diariaId}/consumos/${consumoId}`, { method: 'DELETE' }),
  alterarStatusDiaria:   (id, status)          => request(`/diarias/${id}/status`, { method: 'PUT', params: { status } }),
  gerenciarPreco:        (hospedagemId, body)  => request(`/hospedagem/${hospedagemId}/preco`, { method: 'POST', body }),
};

// ─────────────────────────────────────────────────────────────
//  EXPORT DEFAULT  (legado – mantém compatibilidade)
// ─────────────────────────────────────────────────────────────
export default {
  auth:        authApi,
  relatorio:   relatorioApi,
  apartamento: apartamentoApi,
  quarto:      quartoApi,
  enum:        enumApi,
  pernoite:    pernoiteApi,
  dayUse:      dayUseApi,
  reserva:     reservaApi,
  hospedagem:  hospedagemApi,
  item:        itemApi,
  categoria:   categoriaApi,
  cadastro:    cadastroApi,
  preco:       precoApi,
  funcionario: funcionarioApi,
  usuario:     usuarioApi,
  cargo:       cargoApi,
  permissao:   permissaoApi,
  dashboard:   dashboardApi,
};
// ─────────────────────────────────────────────────────────────
//  SISTEMA (administração da plataforma)
// ─────────────────────────────────────────────────────────────
async function sistemaRequest(path, { method = 'GET', body, params } = {}) {
  let url = `${BASE_URL}/sistema${path}`;
  if (params) {
    const qs = new URLSearchParams(
      Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')),
    ).toString();
    if (qs) url += `?${qs}`;
  }
  const headers = { 'Content-Type': 'application/json' };
  const token = sistemaTokenStorage.get();
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  if (res.status === 204) return null;
  let data;
  try { data = await res.json(); } catch { data = null; }
  if (!res.ok) {
    if (res.status === 401 && path !== '/auth/login') {
      sistemaTokenStorage.remove();
      window.dispatchEvent(new Event('sistema:unauthorized'));
    }
    const err = new Error(data?.mensagem || data?.message || data?.error || tr('Erro {{status}}', { status: res.status }));
    err.status = res.status;
    throw err;
  }
  return data;
}

export const sistemaApi = {
  async login(email, senha) {
    const data = await sistemaRequest('/auth/login', { method: 'POST', body: { email, senha } });
    sistemaTokenStorage.set(data.token);
    return data;
  },
  logout: () => sistemaTokenStorage.remove(),
  autenticado: () => !!sistemaTokenStorage.get(),
  eu: () => sistemaRequest('/auth/eu'),
  dashboard: () => sistemaRequest('/dashboard'),
  hoteis: () => sistemaRequest('/hoteis'),
  hotel: (id) => sistemaRequest(`/hoteis/${id}`),
  criarHotel: (body) => sistemaRequest('/hoteis', { method: 'POST', body }),
  atualizarHotel: (id, body) => sistemaRequest(`/hoteis/${id}`, { method: 'PUT', body }),
  ativarHotel: (id, ativo) => sistemaRequest(`/hoteis/${id}/ativo`, { method: 'PATCH', body: { ativo } }),
  cnpj: (cnpj) => sistemaRequest(`/cnpj/${String(cnpj).replace(/\D/g, '')}`),
  cep: (cep) => sistemaRequest(`/cep/${String(cep).replace(/\D/g, '')}`),
  redes: () => sistemaRequest('/redes'),
  criarRede: (body) => sistemaRequest('/redes', { method: 'POST', body }),
  atualizarRede: (id, body) => sistemaRequest(`/redes/${id}`, { method: 'PUT', body }),
  planos: () => sistemaRequest('/planos'),
  telas: () => sistemaRequest('/telas'),
  atualizarPlano: (id, body) => sistemaRequest(`/planos/${id}`, { method: 'PUT', body }),
  novaAssinatura: (hotelId, body) => sistemaRequest(`/hoteis/${hotelId}/assinatura`, { method: 'POST', body }),
  statusAssinatura: (id, status) => sistemaRequest(`/assinaturas/${id}/status`, { method: 'PATCH', body: { status } }),
  faturas: (params) => sistemaRequest('/faturas', { params }),
  gerarFaturas: (competencia) => sistemaRequest('/faturas/gerar', { method: 'POST', body: { competencia } }),
  pagarFatura: (id, body) => sistemaRequest(`/faturas/${id}/pagar`, { method: 'PATCH', body }),
  cancelarFatura: (id) => sistemaRequest(`/faturas/${id}/cancelar`, { method: 'PATCH' }),
  proprietarios: () => sistemaRequest('/proprietarios'),
  proprietario: (id) => sistemaRequest(`/proprietarios/${id}`),
  criarProprietario: (body) => sistemaRequest('/proprietarios', { method: 'POST', body }),
  atualizarProprietario: (id, body) => sistemaRequest(`/proprietarios/${id}`, { method: 'PUT', body }),
  vincular: (id, body) => sistemaRequest(`/proprietarios/${id}/hoteis`, { method: 'POST', body }),
  desvincular: (id, hotelId) => sistemaRequest(`/proprietarios/${id}/hoteis/${hotelId}`, { method: 'DELETE' }),
  auditoria: (limite) => sistemaRequest('/auditoria', { params: { limite } }),
};
