import { useState, useCallback, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useEscFecha } from '../../../../components/ui/useEscFecha';
import { Star, ChevronLeft, ChevronRight, Trash2, ChevronDown, Loader2, X, Search, Check } from 'lucide-react';
import { cadastroApi } from '../../../../services/api';
import styles from '../../BookingCalendar.module.css';
import { comoBotao, focarPrimeiro, navegarLista } from '../../utils/acessivel';
import { tr } from '../../../../i18n';
import { formatDate, calcAge } from '../../utils/dateUtils';
import { fmtRoom, fmtCpf, rotuloTipo } from '../../utils/formatters';
import { opcoesTipo } from '../../utils/reservaUtils';
import { ADULTOS_DO_TIPO, RECENTES_TTL, RECENTES_TAMANHO } from '../../constants/calendarConstants';
import { Esqueleto, Dica } from '../comum';
import { CalendarButton } from '../../../../components/ui/CalendarButton';

// ─── Room Combobox (single or multi-select) ───────────────────────────────────
export function AptosMulti({ value, onChange, availableRooms, categorias, disabled = false, loading = false }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({});
  const btnRef = useRef(null);
  const popRef = useRef(null);
  const place = useCallback(() => {
    const r = btnRef.current?.getBoundingClientRect();
    if (!r) return;
    const w = Math.min(Math.max(r.width, 260), window.innerWidth - 16);
    const left = Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8));
    const abaixo = window.innerHeight - r.bottom - 12;
    const acima = r.top - 12;
    const emCima = abaixo < 220 && acima > abaixo;
    setPos({ position: 'fixed', zIndex: 99999, left, width: w, maxHeight: Math.max(160, Math.min(320, emCima ? acima : abaixo)), ...(emCima ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }) });
  }, []);
  useEffect(() => {
    if (!open) return undefined;
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    const fora = (e) => { if (!btnRef.current?.contains(e.target) && !popRef.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', fora);
    return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); document.removeEventListener('mousedown', fora); };
  }, [open, place]);
  useEscFecha(open, () => { if (popRef.current?.contains(document.activeElement)) btnRef.current?.focus(); setOpen(false); });
  useEffect(() => {
    if (!open || !btnRef.current?.matches(':focus-visible')) return undefined;
    const id = requestAnimationFrame(() => focarPrimeiro(popRef.current));
    return () => cancelAnimationFrame(id);
  }, [open]);
  const marcados = value.map(String);
  const alternar = (r) => {
    const k = String(r);
    onChange(marcados.includes(k) ? value.filter((v) => String(v) !== k) : [...value, k]);
  };
  const txt = [...marcados].sort((a, b) => Number(a) - Number(b)).map((q) => fmtRoom(parseInt(q))).join(', ');
  return (
    <>
      <button ref={btnRef} type="button" className={styles.glMultiBtn} disabled={disabled || loading} onClick={() => setOpen((o) => !o)} aria-haspopup="dialog" aria-expanded={open}
        onKeyDown={(e) => { if (e.key === 'ArrowDown' && open) { e.preventDefault(); focarPrimeiro(popRef.current); } }}>
        <span>{loading ? '…' : txt || tr('Selecionar')}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      {open && createPortal(
        <div ref={popRef} className={styles.glMultiPop} style={pos} role="dialog" aria-label={tr('Apartamentos')}
          onKeyDown={(e) => navegarLista(e, () => { setOpen(false); btnRef.current?.focus(); })}>
          {categorias.map((c) => c.quartos.length > 0 && (
            <div key={c.id}>
              <p className={styles.glMultiCat}>{c.nome}</p>
              {c.quartos.map((r) => {
                const on = marcados.includes(String(r));
                const livre = availableRooms.includes(r);
                return (
                  <button key={r} type="button" aria-pressed={on} disabled={!livre && !on}
                    className={[styles.glMultiItem, on ? styles.glMultiOn : ''].join(' ')} onClick={() => alternar(r)}>
                    <span className={styles.glMultiCheck} aria-hidden="true">{on && <Check size={13} strokeWidth={3} />}</span>
                    <span>{fmtRoom(r)} · {livre || on ? tr('Livre') : tr('Ocupado')}</span>
                  </button>
                );
              })}
            </div>
          ))}
          <div className={styles.glMultiRodape}>
            <CalendarButton variant="primary" type="button" onClick={() => setOpen(false)}>{marcados.length > 0 ? tr('Concluir ({{n}})', { n: marcados.length }) : tr('Concluir')}</CalendarButton>
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}

export function RoomCombobox({ value, onChange, availableRooms, categorias, roomDescMap = {}, singleSelect = false, disabled = false, loading = false }) {
  const [open,      setOpen]      = useState(false);
  const [dropStyle, setDropStyle] = useState({});
  const triggerRef = useRef(null);
  const dropRef    = useRef(null);

  const updatePos = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const dropH = 220;
    const openAbove = spaceBelow < dropH && rect.top > dropH;
    const w    = Math.min(Math.max(rect.width, 228), window.innerWidth - 16); // largura mínima mesmo com o campo estreito
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - w - 8));
    setDropStyle({
      position: 'fixed',
      zIndex: 9999,
      width: w,
      left,
      top: openAbove ? rect.top - dropH - 4 : rect.bottom + 4,
      maxHeight: Math.min(dropH, openAbove ? rect.top - 8 : spaceBelow - 8),
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    updatePos();
    window.addEventListener('scroll', updatePos, true);
    window.addEventListener('resize', updatePos);
    return () => {
      window.removeEventListener('scroll', updatePos, true);
      window.removeEventListener('resize', updatePos);
    };
  }, [open, updatePos]);

  useEffect(() => {
    const h = (e) => {
      const inTrigger = triggerRef.current && triggerRef.current.contains(e.target);
      const inDrop    = dropRef.current    && dropRef.current.contains(e.target);
      if (!inTrigger && !inDrop) setOpen(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  useEscFecha(open, () => { if (dropRef.current?.contains(document.activeElement)) triggerRef.current?.focus(); setOpen(false); });
  useEffect(() => {
    if (!open || !triggerRef.current?.matches(':focus-visible')) return undefined;
    const id = requestAnimationFrame(() => focarPrimeiro(dropRef.current));
    return () => cancelAnimationFrame(id);
  }, [open]);

  const handleSelect = (r) => {
    if (!availableRooms.includes(r)) return;
    if (singleSelect) {
      onChange([String(r)]);
      triggerRef.current?.focus();
      setOpen(false);
    } else {
      const rs = String(r);
      onChange(value.includes(rs) ? value.filter((x) => x !== rs) : [...value, rs]);
    }
  };

  const label = value.length === 0
    ? (singleSelect ? tr('Selecione um apartamento...') : tr('Selecione apartamento(s)...'))
    : tr('Apartamento {{v0}}{{v1}}', { v0: fmtRoom(parseInt(value[0])), v1: !singleSelect && value.length > 1 ? ` +${value.length - 1}` : '' });

  const dropdown = open && createPortal(
    <div ref={dropRef} className={styles.comboDropdown} style={{ ...dropStyle, overflowY: 'auto' }}
      onKeyDown={(e) => navegarLista(e, () => { setOpen(false); triggerRef.current?.focus(); })}>
      {categorias.map((cat) => {
        const rows = cat.quartos;
        if (!rows.length) return null;
        return (
          <div key={cat.id}>
            <div className={styles.comboGroupLabel}>{cat.nome}</div>
            {rows.map((r) => {
              const avail = availableRooms.includes(r);
              const sel   = value.includes(String(r));
              return (
                <div key={r} {...comoBotao} aria-pressed={sel} aria-disabled={!avail || undefined}
                  className={[styles.comboItem, sel ? styles.comboItemSel : '', !avail ? styles.comboItemUnavail : ''].join(' ')}
                  onClick={() => handleSelect(r)}
                >
                  {!singleSelect && (
                    <div className={[styles.comboCheck, sel ? styles.comboCheckSel : ''].join(' ')}>{sel && '✓'}</div>
                  )}
                  <span className={styles.comboItemNum}>{fmtRoom(r)}</span>
                  <span className={styles.comboItemTxt}>
                    <b>{tr('Apartamento')} {fmtRoom(r)}</b>
                    {roomDescMap[r] && <small>{roomDescMap[r]}</small>}
                  </span>
                  {!avail && <span className={styles.comboItemOcupado}>{tr('Ocupado')}</span>}
                </div>
              );
            })}
          </div>
        );
      })}
      {/* Múltipla seleção: fecha pelo botão, além do clique fora */}
      {!singleSelect && (
        <div className={styles.comboRodape}>
          <CalendarButton variant="secondary" type="button" className={styles.rvSecBtn} onClick={() => setOpen(false)}>
            {value.length > 0 ? tr('Selecionar quartos ({{n}})', { n: value.length }) : tr('Selecionar quartos')}
          </CalendarButton>
        </div>
      )}
    </div>,
    document.body
  );

  return (
    <div className={styles.comboWrap}>
      <button ref={triggerRef} type="button" className={styles.comboTrigger}
        onClick={() => { if (!disabled && !loading) setOpen((o) => !o); }}
        disabled={disabled || loading} style={(disabled || loading) ? { opacity: loading ? 1 : 0.45, cursor: loading ? 'wait' : 'not-allowed' } : undefined}
      >
        {loading ? (
          <span className={styles.comboPlaceholder} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span className={styles.sk} style={{ width: 160 }} />
          </span>
        ) : value.length > 0 ? (
          <div className={styles.comboChipsInline}>
            {value.map((q) => (
              <div key={q} className={styles.hospedeChipRect}>
                <span>{tr('Apartamento')} {fmtRoom(parseInt(q))}</span>
                <CalendarButton variant="ghost" aria-label={tr('Remover')} type="button" className={styles.chipRemove}
                  onClick={(e) => { e.stopPropagation(); if (singleSelect) onChange([]); else handleSelect(parseInt(q)); }}><X size={10} /></CalendarButton>
              </div>
            ))}
          </div>
        ) : (
          <span className={styles.comboPlaceholder}>{label}</span>
        )}
        {loading
          ? <Loader2 size={13} className={styles.spin} style={{ flexShrink: 0, opacity: 0 }} />
          : <ChevronDown size={13} style={{ flexShrink: 0, transition: 'transform 0.18s', transform: open ? 'rotate(180deg)' : '' }} />
        }
      </button>
      {dropdown}
    </div>
  );
}

// ─── Sem Cadastro Hospedes Picker (orçamento sem cadastro) ───────────────────
// Hóspedes sem cadastro (orçamento/solicitação): um campo que abre um painel com tipo de
// hospedagem e a quantidade de adultos e crianças (idade de cada criança, que entra no preço).
// O valor continua sendo a lista [{ nome, dataNascimento, _adulto }] usada no salvar.
export function ChipsApartamentos({ value, onChange, availableRooms, categorias, singleSelect, disabled, loading }) {
  if (loading) return <Esqueleto linhas={2} avatar={false} />;
  const escolhidos = value.map(String);
  const alternar = (q) => {
    const k = String(q);
    if (escolhidos.includes(k)) onChange(value.filter((v) => String(v) !== k));
    else onChange(singleSelect ? [k] : [...value, k]);
  };
  return (
    <div className={styles.chipsApts}>
      {categorias.map((c) => (
        <div key={c.id}>
          <p>{c.nome}</p>
          <div>
            {c.quartos.map((q) => {
              const on = escolhidos.includes(String(q));
              return (
                <button key={q} type="button" aria-pressed={on} className={on ? styles.chipOn : ''}
                  disabled={disabled || (!on && !availableRooms.includes(q))} onClick={() => alternar(q)}>
                  {fmtRoom(q)}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

export function SemCadastroHospedesPicker({ value = [], onChange, tipo = '', titulo = null, opcoes = null, onTipo = null }) {
  const nascPorIdade = (idade) => {
    const t = new Date();
    return formatDate(new Date(t.getFullYear() - idade, t.getMonth(), t.getDate()));
  };
  const ehAdulto = (p) => p._adulto || (calcAge(p.dataNascimento) ?? 18) >= 18;
  const adultosAtuais  = value.filter(ehAdulto);
  const criancasAtuais = value.filter((p) => !ehAdulto(p));
  const adultos = tipo ? (ADULTOS_DO_TIPO[tipo] ?? Math.max(1, adultosAtuais.length)) : 0;

  // Os adultos saem do tipo de hospedagem; nomes já informados são mantidos.
  const montar = (criancas) => [
    ...Array.from({ length: adultos }, (_, i) => adultosAtuais[i]
      ? { ...adultosAtuais[i], _adulto: true }
      : { nome: `ADULTO ${i + 1}`, dataNascimento: nascPorIdade(18), _adulto: true }),
    ...criancas,
  ];
  useEffect(() => {
    if (tipo && adultos !== adultosAtuais.length) onChange(montar(criancasAtuais));
  }, [tipo, value.length]); // eslint-disable-line
  const novaCrianca = (idade, i) => ({ nome: `CRIANÇA ${i + 1}`, dataNascimento: nascPorIdade(idade), _adulto: false });

  return (
    <div className={styles.glDatas}>
      <div className={styles.nrRotulo}>
        <span>{titulo ?? tr('Tipo de hospedagem')}<Dica texto={tr('O tipo de hospedagem vale só para os adultos. Os menores de idade são calculados à parte, no campo Menores de idade.')} /></span>
        {onTipo ? (
          <select aria-label={tr('Tipo de hospedagem')} value={tipo} onChange={(e) => onTipo(e.target.value || undefined)}>
            <option value="">{tr('Selecionar')}</option>
            {opcoesTipo(opcoes, tipo).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        ) : <b>{tipo ? rotuloTipo(tipo) : '—'}</b>}
      </div>
      {tipo && (
        <div className={styles.nrRotulo}>
          <span>{tr('Menores de idade')}<Dica texto={tr('Calculados à parte do tipo de hospedagem, pelas regras de criança da categoria do quarto. Informe a idade de cada um.')} /></span>
          <div className={styles.glStep}>
            <CalendarButton variant="ghost" type="button" disabled={!criancasAtuais.length} onClick={() => onChange(montar(criancasAtuais.slice(0, -1)))} aria-label={tr('Diminuir')}>−</CalendarButton>
            <b>{criancasAtuais.length}</b>
            <CalendarButton variant="ghost" type="button" disabled={criancasAtuais.length >= 20} onClick={() => onChange(montar([...criancasAtuais, novaCrianca(0, criancasAtuais.length)]))} aria-label={tr('Aumentar')}>+</CalendarButton>
          </div>
        </div>
      )}
      {tipo && criancasAtuais.map((c, i) => (
        <div key={i} className={styles.nrRotulo}>
          <span>{tr('Idade da criança {{n}}', { n: i + 1 })}</span>
          <select aria-label={tr('Idade da criança {{n}}', { n: i + 1 })} value={calcAge(c.dataNascimento) ?? 0}
            onChange={(e) => onChange(montar(criancasAtuais.map((x, k) => (k === i ? { ...x, dataNascimento: nascPorIdade(Number(e.target.value)) } : x))))}>
            {Array.from({ length: 18 }, (_, a) => (
              <option key={a} value={a}>{a === 0 ? tr('Menos de 1 ano') : `${a} ${a === 1 ? tr('ano') : tr('anos')}`}</option>
            ))}
          </select>
        </div>
      ))}
    </div>
  );
}

export const recentesCache = { pessoas: null, empresas: null };

export const carregaRecentes = (chave, busca) => {
  const c = recentesCache[chave];
  if (c && c.lista && Date.now() - c.t < RECENTES_TTL) return Promise.resolve(c.lista);
  if (c?.promessa) return c.promessa;
  const promessa = busca().then((lista) => { recentesCache[chave] = { lista, t: Date.now() }; return lista; })
    .catch((e) => { recentesCache[chave] = null; throw e; });
  recentesCache[chave] = { promessa };
  return promessa;
};

// ─── Room Hospedes Picker ─────────────────────────────────────────────────────
export function RoomHospedesPicker({ value = [], onChange, extra = null, empresaMode, lista = false, vinculados = null, compacto = false, cabecalho = null }) {
  const [search,        setSearch]        = useState('');
  const [results,       setResults]       = useState([]);
  const [searching,     setSearching]     = useState(false);
  const [dropStyle,     setDropStyle]     = useState({});
  const [pending,       setPending]       = useState(null); // { type:'pessoa'|'empresa', ... }
  const [modoInterno, setIsEmpresaMode] = useState(false);
  const controlado    = empresaMode !== undefined;
  const isEmpresaMode = controlado ? empresaMode : modoInterno;
  const inputRef = useRef(null);
  const wrapRef  = useRef(null);
  const dropRef  = useRef(null);

  useEffect(() => {
    if (controlado) { setSearch(''); setResults([]); setPending(null); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [empresaMode]);

  const mapPessoa = (p) => ({
    id: p.id, nome: p.nome, cpf: p.cpf ?? '',
    dataNascimento: p.data_nascimento ?? '',
    bloqueado: p.status === 'BLOQUEADO',
    acompanhantes: (p.acompanhantes ?? []).map((a) => ({
      id: a.id, nome: a.nome, cpf: a.cpf ?? '',
      dataNascimento: a.data_nascimento ?? '',
      bloqueado: a.status === 'BLOQUEADO',
      idade: a.idade ?? null,
    })),
  });
  const mapEmpresa = (e) => ({
    id: e.id,
    nome: e.razao_social ?? e.razaoSocial ?? e.nome_fantasia ?? e.nomeFantasia ?? '',
    nomeFantasia: e.nome_fantasia ?? e.nomeFantasia ?? '',
    isEmpresa: true,
  });

  // Ao focar o campo (sem busca digitada), mostra os cadastros mais recentes (em cache).
  const loadRecent = async () => {
    if (search.trim().length >= 2 || pending) return;
    if (vinculados) { setResults(vinculados); return; }
    const c = recentesCache[isEmpresaMode ? 'empresas' : 'pessoas'];
    const emCache = !!(c?.lista && Date.now() - c.t < RECENTES_TTL);
    if (!emCache) setSearching(true);
    try {
      if (isEmpresaMode) {
        const lista = await carregaRecentes('empresas', async () => {
          const res = await cadastroApi.listarEmpresas({ size: RECENTES_TAMANHO, page: 0 });
          return (Array.isArray(res) ? res : (res.content ?? [])).map(mapEmpresa);
        });
        setResults(lista);
      } else {
        const lista = await carregaRecentes('pessoas', async () => {
          const res = await cadastroApi.listarPessoas({ ordenacao: 'DATA_CADASTRO', direcao: 'DESC', size: RECENTES_TAMANHO });
          return (Array.isArray(res) ? res : (res.content ?? [])).map(mapPessoa);
        });
        setResults(lista);
      }
    } catch { setResults([]); }
    finally  { setSearching(false); }
  };

  useEffect(() => {
    if (vinculados) {
      const t = search.trim().toLowerCase();
      setPending(null);
      setResults(t ? vinculados.filter((v) => `${v.nome} ${v.cpf}`.toLowerCase().includes(t)) : []);
      return undefined;
    }
    if (search.trim().length < 2) { setResults([]); setPending(null); return; }
    setSearching(true);
    const t = setTimeout(async () => {
      try {
        if (isEmpresaMode) {
          const res  = await cadastroApi.listarEmpresas({ termo: search.trim(), size: 15, page: 0 });
          const list = Array.isArray(res) ? res : (res.content ?? []);
          setResults(list.map(mapEmpresa));
        } else {
          const res  = await cadastroApi.listarPessoas({ termo: search.trim(), size: 6 });
          const list = Array.isArray(res) ? res : (res.content ?? []);
          setResults(list.map(mapPessoa));
        }
      } catch { setResults([]); }
      finally  { setSearching(false); }
    }, 300);
    return () => clearTimeout(t);
  }, [search, isEmpresaMode, vinculados]);

  const calcDropPos = (maxH = 420) => {
    const el = wrapRef.current ?? inputRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom - 96;
    const spaceAbove = rect.top - 12;
    const emCima = spaceBelow < 200 && spaceAbove > spaceBelow;
    setDropStyle({ position: 'fixed', zIndex: 99999, left: rect.left, width: rect.width, maxHeight: Math.max(160, Math.min(maxH, emCima ? spaceAbove : spaceBelow)), ...(emCima ? { bottom: window.innerHeight - rect.top + 4 } : { top: rect.bottom + 4 }) });
  };

  useEffect(() => { if (results.length) calcDropPos(); }, [results]);

  const addMany = (list) => {
    const existing = new Set(value.map((x) => x.id));
    const toAdd = list.filter((h) => !existing.has(h.id));
    if (toAdd.length) onChange([...value, ...toAdd]);
  };

  const handleResultClick = async (h) => {
    if (h.isEmpresa) {
      setSearching(true);
      try {
        const res     = await cadastroApi.buscarEmpresaPorId(h.id);
        const empresa = res?.content?.[0] ?? res;
        const vinculados = (empresa.pessoas_vinculadas ?? empresa.pessoasVinculadas ?? []).map((p) => ({
          id: p.id, nome: p.nome, cpf: p.cpf ?? '',
          dataNascimento: p.data_nascimento ?? '',
          bloqueado: p.status === 'BLOQUEADO',
        }));
        if (vinculados.length === 0) { setSearch(''); setResults([]); return; }
        const allActive = new Set(vinculados.filter((v) => !v.bloqueado).map((v) => v.id));
        setPending({ type: 'empresa', empresa: { id: empresa.id, nome: h.nome }, vinculados, selected: allActive });
        calcDropPos(320);
      } catch { /* silent */ } finally { setSearching(false); }
      return;
    }
    if (h.bloqueado) return;
    if (h.acompanhantes?.length > 0) {
      setPending({ type: 'pessoa', titular: h, selected: new Set() });
      calcDropPos(320);
    } else {
      addMany([h]);
      setSearch(''); setResults([]);
    }
  };

  const toggleCompanion = (id) => setPending((prev) => {
    const next = new Set(prev.selected);
    next.has(id) ? next.delete(id) : next.add(id);
    return { ...prev, selected: next };
  });

  const confirmAdd = () => {
    if (pending.type === 'empresa') {
      const toAdd = pending.vinculados.filter((v) => !v.bloqueado && pending.selected.has(v.id));
      addMany(toAdd.map((v) => ({ ...v, _empresa: pending.empresa })));
    } else {
      const toAdd = [pending.titular,
        ...pending.titular.acompanhantes.filter((a) => !a.bloqueado && pending.selected.has(a.id)),
      ];
      addMany(toAdd);
    }
    setPending(null); setSearch(''); setResults([]);
  };

  const confirmPessoaOnly = () => {
    addMany([pending.titular]);
    setPending(null); setSearch(''); setResults([]);
  };

  const rem = (id) => onChange(value.filter((x) => x.id !== id));

  const toggleEmpresaMode = (checked) => {
    setIsEmpresaMode(checked);
    setSearch(''); setResults([]); setPending(null);
  };

  const showDrop = pending !== null || results.length > 0;

  // Fecha a lista ao clicar fora do campo ou do dropdown.
  useEffect(() => {
    if (!showDrop) return;
    const handlePointerDown = (e) => {
      if (wrapRef.current?.contains(e.target)) return;
      if (dropRef.current?.contains(e.target)) return;
      setResults([]); setPending(null);
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [showDrop]);

  useEscFecha(showDrop, () => { setResults([]); setPending(null); });

  const dropdown = showDrop && createPortal(
    <div ref={dropRef} className={styles.searchResultsList} style={{ ...dropStyle, boxShadow: '0 8px 24px rgba(0,0,0,0.18)', display: 'flex', flexDirection: 'column', overflowY: 'hidden' }}
      onKeyDown={(e) => navegarLista(e, () => inputRef.current?.focus())}>
      {pending ? (
        <>
          <div className={styles.companionHeader}>
            <CalendarButton variant="ghost" className={styles.companionBack} onClick={() => setPending(null)}><ChevronLeft size={12} /> {tr('Voltar')}</CalendarButton>
            {pending.type === 'empresa' && (
              <span style={{ marginLeft: 8, fontSize: 12, color: 'var(--text-2)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {pending.empresa.nome}
              </span>
            )}
          </div>
          <div style={{ overflowY: 'auto', flex: 1 }}>
            {pending.type === 'empresa' ? (
              pending.vinculados.map((v) => (
                <div key={v.id} {...comoBotao} aria-pressed={pending.selected.has(v.id)} aria-disabled={v.bloqueado || undefined}
                  className={[styles.companionRow, v.bloqueado ? styles.searchResultBlocked : styles.companionRowClickable].join(' ')}
                  onClick={() => !v.bloqueado && toggleCompanion(v.id)}>
                  <div className={[styles.companionCheck, pending.selected.has(v.id) ? styles.companionChecked : ''].join(' ')}>
                    {pending.selected.has(v.id) && <Check size={11} />}
                  </div>
                  <div className={styles.companionInfo}>
                    <span className={styles.companionName}>{v.nome}</span>
                    {v.cpf && <span className={styles.companionMeta}>{fmtCpf(v.cpf)}</span>}
                  </div>
                  {v.bloqueado && <span className={styles.blockedChip}>{tr('Bloqueado')}</span>}
                </div>
              ))
            ) : (
              <>
                <div className={styles.companionRow}>
                  <div className={[styles.companionCheck, styles.companionChecked].join(' ')}><Check size={11} /></div>
                  <div className={styles.companionInfo}>
                    <span className={styles.companionName}>{pending.titular.nome}</span>
                    {pending.titular.cpf && <span className={styles.companionMeta}>{fmtCpf(pending.titular.cpf)}</span>}
                  </div>
                  <span className={styles.titularChip}>{tr('Titular')}</span>
                </div>
                {pending.titular.acompanhantes.map((a) => (
                  <div key={a.id} {...comoBotao} aria-pressed={pending.selected.has(a.id)} aria-disabled={a.bloqueado || undefined}
                    className={[styles.companionRow, a.bloqueado ? styles.searchResultBlocked : styles.companionRowClickable].join(' ')}
                    onClick={() => !a.bloqueado && toggleCompanion(a.id)}>
                    <div className={[styles.companionCheck, pending.selected.has(a.id) ? styles.companionChecked : ''].join(' ')}>
                      {pending.selected.has(a.id) && <Check size={11} />}
                    </div>
                    <div className={styles.companionInfo}>
                      <span className={styles.companionName}>{a.nome}</span>
                      <span className={styles.companionMeta}>
                        {a.cpf ? fmtCpf(a.cpf) : ''}{a.idade ? tr(' · {{idade}} anos', { idade: a.idade }) : ''}
                      </span>
                    </div>
                    {a.bloqueado && <span className={styles.blockedChip}>{tr('Bloqueado')}</span>}
                  </div>
                ))}
              </>
            )}
          </div>
          <div className={styles.companionActions}>
            {pending.type === 'empresa' ? (
              <>
                <CalendarButton variant="outline" className={styles.companionBtnSecondary} onClick={() => setPending(null)}>{tr('Cancelar')}</CalendarButton>
                <CalendarButton variant="primary" className={styles.companionBtnPrimary} onClick={confirmAdd} disabled={pending.selected.size === 0}>
                  {tr('Adicionar')}{pending.selected.size > 0 ? ` (${pending.selected.size})` : ''} →
                </CalendarButton>
              </>
            ) : (
              <>
                <CalendarButton variant="outline" className={styles.companionBtnSecondary} onClick={confirmPessoaOnly}>{tr('Só o titular')}</CalendarButton>
                <CalendarButton variant="primary" className={styles.companionBtnPrimary} onClick={confirmAdd}>{tr('Adicionar →')}</CalendarButton>
              </>
            )}
          </div>
        </>
      ) : (
        <div style={{ overflowY: 'auto', flex: 1 }}>
          <div className={styles.buscaTitulo}>
            {search.trim().length >= 2 ? tr('Buscando por “{{v}}”…', { v: search.trim() }) : tr('Adicionados recentemente')}
          </div>
          {results.map((h) => (
            <div key={h.id} {...comoBotao} aria-disabled={(!h.isEmpresa && h.bloqueado) || undefined}
              className={[styles.searchResultItem, !h.isEmpresa && h.bloqueado ? styles.searchResultBlocked : ''].join(' ')}
              onClick={() => handleResultClick(h)}>
              <div className={styles.searchResultName}>{h.nome}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {!h.isEmpresa && h.cpf && <div className={styles.hospedeCpf}>{fmtCpf(h.cpf)}</div>}
                {!h.isEmpresa && h.acompanhantes?.length > 0 && !h.bloqueado && <span className={styles.companionCountChip}>{h.acompanhantes.length} {tr('acomp.')}</span>}
                {!h.isEmpresa && h.bloqueado && <span className={styles.blockedChip}>{tr('Bloqueado')}</span>}
              </div>
              <ChevronRight size={13} className={styles.addIcon} />
            </div>
          ))}
        </div>
      )}
    </div>,
    document.body
  );

  if (lista && compacto) {
    return (
      <div className={styles.glDatas}>
        <div ref={wrapRef} className={[styles.nrRotulo, styles.glLinhaTres].join(' ')}>
          {cabecalho}
          <input ref={inputRef} onKeyDown={(e) => { if (e.key === 'ArrowDown' && dropRef.current) { e.preventDefault(); focarPrimeiro(dropRef.current); } }} className={[styles.glCampo, styles.glCampoCheio].join(' ')} value={search}
            onChange={(e) => setSearch(e.target.value)} onFocus={loadRecent}
            placeholder={isEmpresaMode ? tr('Razão social ou CNPJ') : tr('Buscar por nome ou CPF')} aria-label={tr('Buscar pessoa')} />
          {searching && <Loader2 size={16} className={styles.spin} aria-label={tr('Carregando')} />}
        </div>
        {value.map((h) => (
          <div key={h.id} className={styles.nrRotulo}>
            <span>{h.nome}</span>
            <small>{h.cpf ? fmtCpf(h.cpf) : '—'}</small>
            <CalendarButton variant="ghost" type="button" className={styles.nrLixo} onClick={() => rem(h.id)} aria-label={tr('Remover {{nome}}', { nome: h.nome })}><Trash2 size={16} /></CalendarButton>
          </div>
        ))}
        {dropdown}
      </div>
    );
  }

  if (lista) {
    return (
      <div className={styles.nrHosp}>
        <div className={styles.nrBuscaTipo}>
          <div className={styles.nrRotulo}>
            <div ref={wrapRef} className={styles.nrBusca} data-busca="">
              {searching ? <Loader2 size={16} className={styles.spin} /> : <Search size={16} />}
              <input ref={inputRef} onKeyDown={(e) => { if (e.key === 'ArrowDown' && dropRef.current) { e.preventDefault(); focarPrimeiro(dropRef.current); } }} type="search" value={search}
                onChange={(e) => setSearch(e.target.value)} onFocus={loadRecent}
                placeholder={isEmpresaMode ? tr('Razão social ou CNPJ') : tr('Nome ou CPF')} aria-label={tr('Buscar pessoa')} />
            </div>
          </div>
          {extra && <div className={styles.nrRotulo}><span>{tr('Tipo')}</span>{extra}</div>}
        </div>
        {value.length > 0 && (
          <div className={styles.glDatas}>
            {value.map((h, i) => {
              return (
                <div key={h.id} className={styles.nrRotulo}>
                  <span>{h.nome}</span>
                  <small>{h.cpf ? fmtCpf(h.cpf) : '—'}</small>
                  {i === 0 ? (
                    <span className={[styles.nrEstrela, styles.nrEstrelaOn].join(' ')} title={tr('Titular')} role="img" aria-label={tr('Titular')}><Star size={18} fill="currentColor" /></span>
                  ) : (
                    <CalendarButton variant="ghost" type="button" className={styles.nrEstrela} title={tr('Tornar titular')} aria-label={tr('Tornar titular')}
                      onClick={() => onChange([h, ...value.filter((x) => x.id !== h.id)])}><Star size={18} /></CalendarButton>
                  )}
                  <CalendarButton variant="ghost" type="button" className={styles.nrLixo} onClick={() => rem(h.id)} aria-label={tr('Remover {{nome}}', { nome: h.nome })}><Trash2 size={16} /></CalendarButton>
                </div>
              );
            })}
          </div>
        )}
        {dropdown}
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <div ref={wrapRef} className={styles.hospSearchWrap} style={{ flex: 1, minWidth: 0 }}>
          {searching
            ? <Loader2 size={13} className={[styles.hospSearchIcon, styles.spin].join(' ')} />
            : <Search size={13} className={styles.hospSearchIcon} />}
          <div className={styles.hospInputInner}>
            {value.map((h) => (
              <div key={h.id} className={styles.hospedeChipRect}>
                <span>{h.nome}</span>
                <CalendarButton variant="ghost" aria-label={tr('Remover')} type="button" className={styles.chipRemove} onClick={() => rem(h.id)}><X size={10} /></CalendarButton>
              </div>
            ))}
            <input ref={inputRef} onKeyDown={(e) => { if (e.key === 'ArrowDown' && dropRef.current) { e.preventDefault(); focarPrimeiro(dropRef.current); } }} className={styles.hospInlineInput} aria-label={tr('Buscar hóspede...')} value={search}
              onChange={(e) => setSearch(e.target.value)}
              onFocus={loadRecent}
              placeholder={value.length === 0 ? (isEmpresaMode ? tr('Buscar empresa...') : tr('Buscar hóspede...')) : ''} />
          </div>
        </div>
        {extra}
        {!controlado && (
          <label className={styles.empresaModeToggle}>
            <input type="checkbox" checked={isEmpresaMode} onChange={(e) => toggleEmpresaMode(e.target.checked)} />
            <span>{tr('Empresa')}</span>
          </label>
        )}
      </div>
      {dropdown}
    </div>
  );
}
