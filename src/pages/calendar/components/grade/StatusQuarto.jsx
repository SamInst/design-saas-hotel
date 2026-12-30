import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, BedDouble, CalendarClock, Sun, Sparkles, Wrench, Ban, X } from 'lucide-react';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { overviewApi, ROOM_STATUS } from '../../../recepcao/shared/overviewApi';
import { recepcaoApi } from '../../../../services/api';

const SITUACOES = {
  [ROOM_STATUS.DISPONIVEL]: { chave: 'livre', rotulo: 'Livre', Icone: CheckCircle2 },
  [ROOM_STATUS.OCUPADO]: { chave: 'ocupado', rotulo: 'Ocupado', Icone: BedDouble },
  'Day Use': { chave: 'dayuse', rotulo: 'Day Use', Icone: Sun },
  [ROOM_STATUS.RESERVADO]: { chave: 'reservado', rotulo: 'Chega hoje', Icone: CalendarClock },
  [ROOM_STATUS.LIMPEZA]: { chave: 'limpeza', rotulo: 'Limpeza', Icone: Sparkles },
  [ROOM_STATUS.MANUTENCAO]: { chave: 'manutencao', rotulo: 'Manutenção', Icone: Wrench },
  [ROOM_STATUS.FORA_DE_SERVICO]: { chave: 'fora', rotulo: 'Fora de serviço', Icone: Ban },
};

const situacaoDe = (q) => (q.status === ROOM_STATUS.OCUPADO && q.servico?.tipo === 'dayuse' ? 'Day Use' : q.status);

// Quarto ocupado ou reservado com limpeza ou manutenção abertas também conta nesses filtros, como na Recepção.
export const naSituacao = (q, status) => !!q && (q.status === status || (status === ROOM_STATUS.LIMPEZA && !!q.limpeza) || (status === ROOM_STATUS.MANUTENCAO && !!q.manutencao));

export function useStatusQuartos(gatilho) {
  const [mapa, setMapa] = useState({});
  const [erro, setErro] = useState('');
  const [manutencoes, setManutencoes] = useState([]);
  const carregar = useCallback(() => Promise.all([overviewApi.listar(), recepcaoApi.listarManutencoes().catch(() => [])])
    .then(([quartos, lista]) => { setManutencoes(Array.isArray(lista) ? lista : []); return quartos; })
    .then((quartos) => { setMapa(Object.fromEntries(quartos.map((q) => [String(q.id), { ...q, status: situacaoDe(q) }]))); setErro(''); })
    .catch((e) => setErro(e.message)), []);
  useEffect(() => { carregar(); }, [carregar, gatilho]);
  useEffect(() => {
    window.addEventListener('focus', carregar);
    return () => window.removeEventListener('focus', carregar);
  }, [carregar]);
  return { mapa, erro, carregar, manutencoes };
}

export function ResumoStatus({ mapa, erro, onRecarregar, ativo, onFiltrar }) {
  const lista = Object.values(mapa);
  if (erro) return (
    <p className={styles.qStatusResumo} role="alert">
      {tr('Não foi possível carregar a situação dos quartos.')} {erro}
      <button type="button" className={styles.qBtn} onClick={onRecarregar}>{tr('Tentar novamente')}</button>
    </p>
  );
  if (!lista.length) return null;
  return (
    <div className={styles.qStatusResumo} role="group" aria-label={tr('Filtrar quartos por situação')}>
      {Object.entries(SITUACOES).map(([status, { chave, rotulo, Icone }]) => {
        const n = lista.filter((q) => naSituacao(q, status)).length;
        return (n > 0 || ativo === status) && (
          <button key={chave} type="button" data-situacao={chave} aria-pressed={ativo === status} onClick={() => onFiltrar(status)}>
            <Icone size={14} aria-hidden="true" /><b>{n}</b> {tr(rotulo)}
            {ativo === status && <X size={14} aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
}

export function StatusQuarto({ quarto }) {
  const situacao = quarto && SITUACOES[quarto.status];
  if (!situacao) return null;
  const { chave, rotulo, Icone } = situacao;
  return (
    <span className={styles.qStatusPar}>
      <span className={styles.qStatusChip} data-situacao={chave}>
        <Icone size={13} aria-hidden="true" />{tr(rotulo)}
      </span>
      {quarto.limpeza && chave !== 'limpeza' && (
        <span className={styles.qStatusExtra} role="img" aria-label={tr('Limpeza')}><Sparkles size={14} aria-hidden="true" /></span>
      )}
      {quarto.manutencao && chave !== 'manutencao' && (
        <span className={styles.qStatusExtra} data-tema="manutencao" role="img" aria-label={tr('Manutenção')}><Wrench size={14} aria-hidden="true" /></span>
      )}
    </span>
  );
}
