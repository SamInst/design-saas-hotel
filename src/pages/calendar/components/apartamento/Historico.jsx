import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { recepcaoApi } from '../../../../services/api';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { fmtRoom } from '../../utils/formatters';
import { Esqueleto } from '../../shared/comum';

export function Historico({ tipo, numero, quartoId, onClose }) {
  const [lista, setLista] = useState(null);
  const [erro, setErro] = useState('');
  const titulo = tipo === 'limpeza' ? tr('Histórico de limpeza') : tr('Histórico de manutenção');

  useEffect(() => {
    const buscar = tipo === 'limpeza' ? recepcaoApi.historicoLimpeza : recepcaoApi.historicoManutencao;
    buscar(quartoId)
      .then((r) => setLista(Array.isArray(r) ? r : []))
      .catch((e) => setErro(e.message));
  }, [tipo, quartoId]);

  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } };
    window.addEventListener('keydown', esc, true);
    return () => window.removeEventListener('keydown', esc, true);
  }, [onClose]);

  return createPortal(
    <div className={styles.quadro}>
      <div className={styles.qAcaoVeu} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div className={styles.qAcao} data-tema={tipo} role="dialog" aria-modal="true" aria-label={titulo}>
          <header className={styles.qAptoCab}>
            <div><h2>{titulo}</h2><span>{tr('Apartamento')} {fmtRoom(Number(numero))}</span></div>
            <button type="button" autoFocus onClick={onClose} aria-label={tr('Fechar')}><X size={18} aria-hidden="true" /></button>
          </header>
          <div className={styles.qAptoCorpo}>
            {erro ? <p className={styles.qAptoAviso} role="alert">{erro}</p> : !lista ? <Esqueleto linhas={5} /> : lista.length === 0 ? (
              <p className={styles.qAptoVazio}>{tr('Nenhum registro ainda.')}</p>
            ) : (
              <ul className={styles.qAptoAgenda}>
                {lista.map((h) => (
                  <li key={h.id}>
                    <span>
                      <b>{tipo === 'limpeza' ? h.funcionario?.nome || tr('Sem responsável') : h.descricao}</b>
                      <small>{h.data_hora_inicio ?? h.data_hora_registro} → {h.data_hora_fim ?? '—'}{tipo !== 'limpeza' && h.nome_responsavel ? ` · ${h.nome_responsavel}` : ''}</small>
                    </span>
                    <em data-aberta={h.ativo || undefined}>{h.ativo ? tr('Aberta') : tr('Encerrada')}</em>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.getElementById('root'),
  );
}
