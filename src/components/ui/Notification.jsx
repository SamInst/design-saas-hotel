import { useEffect, useState } from 'react';
import { CheckCircle2, Info, AlertTriangle, AlertCircle, X } from 'lucide-react';
import { tr } from '../../i18n';
import styles from './Notification.module.css';

function playBeep(type) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const amp = ctx.createGain();
    amp.gain.value = 16.0;
    osc.connect(gain);
    gain.connect(amp);
    amp.connect(ctx.destination);

    if (type === 'error') {
      osc.frequency.setValueAtTime(320, ctx.currentTime);
      osc.frequency.setValueAtTime(220, ctx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.7, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.28);
    } else {
      osc.frequency.setValueAtTime(520, ctx.currentTime);
      osc.frequency.setValueAtTime(680, ctx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.6, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.22);
    }

    osc.onended = () => ctx.close();
  } catch {}
}

const TIPOS = {
  success: { Icone: CheckCircle2,   titulo: 'Concluído' },
  info:    { Icone: Info,          titulo: 'Aviso' },
  warning: { Icone: AlertTriangle, titulo: 'Atenção' },
  error:   { Icone: AlertCircle,   titulo: 'Não foi possível concluir' },
  default: { Icone: Info,          titulo: 'Aviso' },
};

export function Notification({ notification }) {
  const [fechada, setFechada] = useState(null);

  useEffect(() => {
    if (notification) playBeep(notification.type);
  }, [notification]);

  const visivel = !!notification && fechada !== notification;
  const type = TIPOS[notification?.type] ? notification.type : 'default';
  const { Icone, titulo } = TIPOS[type];
  const fala = visivel ? <>{tr(notification.title || titulo)}. {notification.message}</> : null;
  return (
    <>
    <div className={styles.leitor} role="status">{type !== 'error' && fala}</div>
    <div className={styles.leitor} role="alert">{type === 'error' && fala}</div>
    {visivel && <div className={styles.wrap}>
      <div className={[styles.toast, styles[type]].join(' ')}>
        <Icone className={styles.icone} size={20} aria-hidden="true" />
        <div className={styles.corpo}>
          <span className={styles.titulo}>{tr(notification.title || titulo)}</span>
          <span className={styles.text}>{notification.message}</span>
        </div>
        <button type="button" className={styles.fechar} aria-label={tr('Fechar')} onClick={() => setFechada(notification)}>
          <X size={16} aria-hidden="true" />
        </button>
      </div>
    </div>}
    </>
  );
}
