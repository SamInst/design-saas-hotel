import { useEffect, useRef, useState } from 'react';
import {
  BedDouble, Building2, CalendarDays, Check, ChevronDown, Loader2, LogOut, Moon, Package,
  Settings, ShieldCheck, Sun, Tag, UserCog, Users, Wallet,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import styles from './TopBar.module.css';
import { Liquid } from '../ui/Liquid';
import { usePermissions } from '../../hooks/usePermissions';
import { authApi } from '../../services/api';

// tela: nome exato da tela no backend (cargo.telas[].nome)
const NAV_ITEMS = [
  { id: 'reception',   label: 'nav.reception',   icon: BedDouble,    tela: 'DASHBOARD' },
  { id: 'bookings',    label: 'nav.bookings',    icon: CalendarDays, tela: 'RESERVAS' },
  { id: 'financial',   label: 'nav.financial',   icon: Wallet,       tela: 'FINANCEIRO' },
  { id: 'inventory',   label: 'nav.inventory',   icon: Package,      tela: 'ITENS' },
  { id: 'registers',   label: 'nav.registers',   icon: Users,        tela: 'CADASTRO' },
  { id: 'pricing',     label: 'nav.pricing',     icon: Tag,          tela: 'PRECOS' },
  { id: 'employees',   label: 'nav.employees',   icon: UserCog,      tela: 'FUNCIONARIOS' },
  { id: 'permissions', label: 'nav.permissions', icon: ShieldCheck,  tela: 'CARGOS E PERMISSOES' },
];
const SETTINGS_ITEM = { id: 'settings', label: 'nav.settings', icon: Settings };

export default function TopBar({ currentPage, onNavigate, user, isDark, onToggleTheme, onLogout }) {
  const { t } = useTranslation();
  const { hasTela, loggedUser, contexto } = usePermissions();
  const hoteis = contexto?.hoteis ?? [];
  const hotel = contexto?.hotel;

  const [open, setOpen] = useState(false);
  const [hotelsOpen, setHotelsOpen] = useState(false);
  const [switching, setSwitching] = useState(null);
  const [switchError, setSwitchError] = useState('');
  const ref = useRef(null);
  const [navLeft, setNavLeft] = useState(null);
  const wrapRef = useRef(null);
  const navRef = useRef(null);
  const navBtnRef = useRef(null);

  useEffect(() => {
    if (!open) { setHotelsOpen(false); return undefined; }
    const outside = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', outside);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', outside); document.removeEventListener('keydown', key); };
  }, [open]);

  useEffect(() => {
    if (navLeft == null) return undefined;
    const outside = (e) => { if (!navRef.current?.contains(e.target) && !navBtnRef.current?.contains(e.target)) setNavLeft(null); };
    const key = (e) => { if (e.key === 'Escape') setNavLeft(null); };
    document.addEventListener('mousedown', outside);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('mousedown', outside); document.removeEventListener('keydown', key); };
  }, [navLeft]);

  const parts = (loggedUser?.pessoa?.nome ?? user?.name ?? '').trim().split(/\s+/).filter(Boolean);
  const name = parts.length >= 2 ? `${parts[0]} ${parts[parts.length - 1]}` : parts[0] || t('profile.defaultName');
  const role = loggedUser?.cargo?.descricao ?? user?.role ?? t('profile.defaultRole');
  const initials = parts.length >= 2 ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase() : name.charAt(0).toUpperCase();

  const visible = NAV_ITEMS.filter((i) => hasTela(i.tela));
  const first = visible[0]?.id;
  const blocked = !!first && currentPage !== SETTINGS_ITEM.id && !visible.some((i) => i.id === currentPage);
  useEffect(() => { if (blocked) onNavigate(first); }, [blocked, first, onNavigate]);

  const current = [...NAV_ITEMS, SETTINGS_ITEM].find((i) => i.id === currentPage) ?? NAV_ITEMS[0];
  const go = (id) => { setOpen(false); setNavLeft(null); onNavigate(id); };
  const alternarNav = () => setNavLeft((v) => (v != null ? null : navBtnRef.current.getBoundingClientRect().left - wrapRef.current.getBoundingClientRect().left));
  const rede = hotel?.redeNome ?? hoteis.find((h) => h.id === hotel?.id)?.redeNome;
  const detalheHotel = [rede, contexto?.plano?.nome && `${t('profile.plan', 'Plano')} ${contexto.plano.nome}`].filter(Boolean).join(' · ');

  const switchHotel = async (id) => {
    if (id === hotel?.id || switching) return;
    setSwitching(id);
    setSwitchError('');
    try {
      await authApi.trocarHotel(id);
      window.location.reload();
    } catch (err) {
      setSwitchError(err.message);
      setSwitching(null);
    }
  };

  const row = ({ id, label, icon: Icon }) => (
    <button key={id} type="button" className={[styles.row, currentPage === id ? styles.rowOn : ''].join(' ')}
      onClick={() => go(id)} aria-current={currentPage === id ? 'page' : undefined}>
      <Icon size={16} strokeWidth={1.9} />
      <span className={styles.rowText}>{t(label)}</span>
      {currentPage === id && <Check size={16} />}
    </button>
  );

  return (
    <header className={styles.header}>
      <div className={styles.barWrap} ref={wrapRef}>
        <Liquid bend={16}>
          <div className={`lg-light ${styles.bar}`}>
            {hotel && (
              <div className={styles.brand}>
                <span className={`glass glass-blue ${styles.mark}`}>M+</span>
                <span className={styles.stack}>
                  <b>{hotel.nome}</b>
                  {hotel.redeNome && <small>{hotel.redeNome}</small>}
                </span>
              </div>
            )}
            <h1 className={styles.page}>
              <button ref={navBtnRef} type="button" className={`${styles.pageBtn} action`} onClick={alternarNav}
                aria-expanded={navLeft != null} aria-haspopup="menu">
                <current.icon size={20} strokeWidth={1.9} />
                <span>{t(current.label)}</span>
                <ChevronDown size={16} className={navLeft != null ? styles.turned : ''} />
              </button>
            </h1>
          </div>
        </Liquid>

        {navLeft != null && (
          <nav ref={navRef} className={`glass glass-strong ${styles.menu} ${styles.navMenu}`} style={{ left: navLeft }} aria-label={t('nav.menu')}>
            {visible.map(row)}
          </nav>
        )}

        <div className={styles.account} ref={ref}>
          <button type="button" className={`${styles.accountBtn} action`} onClick={() => setOpen((v) => !v)}
            aria-expanded={open} aria-haspopup="menu" aria-label={`${t('nav.menu')}: ${name}`}>
            <span className={styles.avatar}>{initials}</span>
            <b className={styles.accountName}>{name}</b>
            <ChevronDown size={14} />
          </button>

          {open && (
            <div className={`glass glass-strong ${styles.menu}`}>
              <div className={styles.head}>
                <span className={styles.avatar}>{initials}</span>
                <span className={styles.stack}><b>{name}</b><small>{role}</small></span>
              </div>

              {hotel && (
                <div className={styles.group}>
                  {hoteis.length > 1 ? (
                    <button type="button" className={styles.row} onClick={() => setHotelsOpen((v) => !v)} aria-expanded={hotelsOpen}>
                      <span className={`glass glass-blue ${styles.mark}`}>M+</span>
                      <span className={`${styles.stack} ${styles.rowText}`}><b>{hotel.nome}</b>{detalheHotel && <small>{detalheHotel}</small>}<small>{t('nav.switchHotel', 'Trocar de hotel')}</small></span>
                      <ChevronDown size={16} className={hotelsOpen ? styles.turned : ''} />
                    </button>
                  ) : (
                    <div className={styles.hotelInfo}>
                      <span className={`glass glass-blue ${styles.mark}`}>M+</span>
                      <span className={`${styles.stack} ${styles.rowText}`}><b>{hotel.nome}</b>{detalheHotel && <small>{detalheHotel}</small>}</span>
                    </div>
                  )}
                  {hotelsOpen && hoteis.map((h) => (
                    <button key={h.id} type="button" className={styles.row} onClick={() => switchHotel(h.id)} disabled={!!switching}>
                      <Building2 size={16} />
                      <span className={`${styles.stack} ${styles.rowText}`}><b>{h.nome}</b>{h.redeNome && <small>{h.redeNome}</small>}</span>
                      {switching === h.id ? <Loader2 size={16} className={styles.spin} /> : h.id === hotel.id && <Check size={16} />}
                    </button>
                  ))}
                  {switchError && <p className={styles.error}>{switchError}</p>}
                </div>
              )}

              <div>
                {row(SETTINGS_ITEM)}
                <button type="button" className={styles.row} onClick={onToggleTheme}>
                  {isDark ? <Sun size={16} /> : <Moon size={16} />}
                  <span className={styles.rowText}>{isDark ? t('profile.lightMode') : t('profile.darkMode')}</span>
                </button>
                <button type="button" className={`${styles.row} ${styles.danger}`} onClick={() => { setOpen(false); onLogout(); }}>
                  <LogOut size={16} />
                  <span className={styles.rowText}>{t('profile.logout')}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
