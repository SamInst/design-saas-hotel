import { useMemo, useReducer } from 'react';

const INICIAL = {
  selectedReserva: null,
  reservaDoGrupo: false,
  fechandoReserva: false,
  showCreateModal: false,
  createInit: { room: null, start: null, end: null, available: null },
  confirmarSol: null,
  showSolicitacoes: false,
  showOrcamentos: false,
  showGrupos: false,
  grupoInicial: null,
  dayModal: null,
  roomModal: null,
  statusModalFilter: null,
};

const mudar = (estado, mudancas) => (
  Object.keys(mudancas).every((k) => Object.is(estado[k], mudancas[k])) ? estado : { ...estado, ...mudancas }
);

const SEM_LISTAS = { dayModal: null, roomModal: null, statusModalFilter: null, showGrupos: false, grupoInicial: null };

function reducer(estado, acao) {
  switch (acao.type) {
    case 'definir':
      return mudar(estado, { [acao.campo]: typeof acao.valor === 'function' ? acao.valor(estado[acao.campo]) : acao.valor });
    case 'abrirCriacao':
      return mudar(estado, { createInit: acao.init, showCreateModal: true });
    case 'abrirGrupo':
      return mudar(estado, { grupoInicial: acao.grupoId, showGrupos: true });
    case 'fecharGrupo':
      return mudar(estado, { showGrupos: false, grupoInicial: null });
    case 'fecharListas':
      return mudar(estado, SEM_LISTAS);
    case 'trocarAba':
      return mudar(estado, { ...SEM_LISTAS, showOrcamentos: acao.aba === 'orc', showSolicitacoes: acao.aba === 'sol' });
    case 'abrirReservaDaLista':
      return mudar(estado, { selectedReserva: acao.reserva, reservaDoGrupo: true });
    case 'fecharReserva':
      return mudar(estado, { selectedReserva: null, reservaDoGrupo: false, fechandoReserva: false });
    case 'abrirAprovacao':
      return mudar(estado, { showSolicitacoes: false, showGrupos: false, selectedReserva: null, confirmarSol: acao.confirmar });
    default:
      return estado;
  }
}

export function useGavetas() {
  const [estado, dispatch] = useReducer(reducer, INICIAL);
  const acoes = useMemo(() => {
    const definir = (campo) => (valor) => dispatch({ type: 'definir', campo, valor });
    return {
      setSelectedReserva: definir('selectedReserva'),
      setReservaDoGrupo: definir('reservaDoGrupo'),
      setFechandoReserva: definir('fechandoReserva'),
      setShowCreateModal: definir('showCreateModal'),
      setCreateInit: definir('createInit'),
      setConfirmarSol: definir('confirmarSol'),
      setShowSolicitacoes: definir('showSolicitacoes'),
      setShowOrcamentos: definir('showOrcamentos'),
      setShowGrupos: definir('showGrupos'),
      setGrupoInicial: definir('grupoInicial'),
      setDayModal: definir('dayModal'),
      setRoomModal: definir('roomModal'),
      setStatusModalFilter: definir('statusModalFilter'),
      abrirCriacao: (init) => dispatch({ type: 'abrirCriacao', init }),
      abrirGrupo: (grupoId) => dispatch({ type: 'abrirGrupo', grupoId }),
      fecharGrupo: () => dispatch({ type: 'fecharGrupo' }),
      fecharListas: () => dispatch({ type: 'fecharListas' }),
      trocarAba: (aba) => dispatch({ type: 'trocarAba', aba }),
      abrirReservaDaLista: (reserva) => dispatch({ type: 'abrirReservaDaLista', reserva }),
      fecharReserva: () => dispatch({ type: 'fecharReserva' }),
      pedirAprovacao: (confirmar) => dispatch({ type: 'abrirAprovacao', confirmar }),
    };
  }, []);
  return { ...estado, ...acoes };
}
