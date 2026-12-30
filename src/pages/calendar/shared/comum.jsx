import { useState, useEffect, useLayoutEffect, useRef, Fragment } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Info } from 'lucide-react';
import { Button } from '../../../components/ui/Button';
import { Modal } from '../../../components/ui/Modal';
import { FormField, Select } from '../../../components/ui/Input';
import icoPix from '../../../assets/pagamento/pix.png';
import icoCartao from '../../../assets/pagamento/cartao.png';
import icoDinheiro from '../../../assets/pagamento/dinheiro.png';
import icoTransferencia from '../../../assets/pagamento/transferencia.png';
import icoLink from '../../../assets/pagamento/link.png';
import icoBoleto from '../../../assets/pagamento/boleto.png';
import styles from '../BookingCalendar.module.css';
import { tr } from '../../../i18n';
import { calcAge } from '../utils/dateUtils';
import { fmtBRL, fmtCpf, diariasTxt } from '../utils/formatters';
import { ocupComValorCriancas, adicionalMenor, temMenor, opcoesTipo } from '../utils/reservaUtils';
import { CalendarButton } from '../../../components/ui/CalendarButton';

/** "11/10/2026 15:09:04" → data em cima, hora embaixo. */
// Sazonalidades das diárias, fora da tabela: nome e as diárias afetadas.
export function ResumoSazonalidade({ detalhes }) {
  const porSaz = new Map();
  detalhes.forEach((d, i) => {
    const nome = d.sazonalidade?.descricao;
    if (nome) porSaz.set(nome, [...(porSaz.get(nome) ?? []), String(i + 1).padStart(2, '0')]);
  });
  if (porSaz.size === 0) return null;
  return (
    <div className={styles.gdSazLista}>
      {[...porSaz].map(([nome, nums]) => (
        <div key={nome} className={styles.gdSaz}>
          <AlertTriangle size={14} className={styles.gdSazIco} />
          {tr('Sazonalidade aplicada:')}{' '}
          {nums.length === 1 ? tr('Diária {{n}}', { n: nums[0] }) : tr('Diárias {{n}}', { n: nums.join(', ') })}, “{nome}”
        </div>
      ))}
    </div>
  );
}

// Pagamentos lançados na criação, na mesma tabela da view da reserva.
export function TabelaPagamentosCriar({ lista, tiposPagamento, onRemover }) {
  const forma = (pg) => tiposPagamento.find((t) => t.id === pg.tipo_pagamento?.id)?.descricao ?? pg.tipo_pagamento?.descricao ?? '';
  return (
    <div className={styles.dtScroll}>
      <table className={styles.dtTable}>
        <thead><tr>
          <th>{tr('Forma de pagamento & data hora')}</th><th>{tr('Pagador')}</th><th className={styles.dtDir}>{tr('Valor')}</th><th />
        </tr></thead>
        <tbody>
          {lista.map((pg) => (
            <tr key={pg._localId}>
              <td>
                <span className={styles.dtForma}>
                  <span className={styles.finPgIcon}>{iconePagamento(forma(pg))}</span>
                  <span>
                    <span className={styles.dtCelTit}>{forma(pg) || pg.descricao || tr('Pagamento')}</span>
                    <span className={styles.dtCelSub}>{pg._criadoEm || '—'}</span>
                  </span>
                </span>
              </td>
              <td className={[styles.dtQuebra, styles.dtPagador].join(' ')}>{pg.nome_pagador || '—'}</td>
              <td className={[styles.dtDir, styles.dtValor].join(' ')}>{fmtBRL(pg.valor)}</td>
              <td className={styles.gdAcaoCel}>
                <CalendarButton variant="destructive" type="button" className={[styles.rvSecBtn, styles.rvSecBtnPerigo].join(' ')} onClick={() => onRemover(pg)}>
                  {tr('Remover')}
                </CalendarButton>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// Hóspedes do resumo da criação: o titular numa tabela própria, acima dos acompanhantes.
export function HospedesResumo({ lista, rotuloTitular = tr('Titular'), acoesTitular = null, acoesAcomp = null }) {
  const idade = (h) => { const a = calcAge(h.dataNascimento); return a == null ? null : tr('{{idade}} anos', { idade: a }); };
  const grupo = (titulo, itens, acoes) => (
    <div className={styles.hospResGrupo}>
      <span className={styles.hospResTit}>{titulo}</span>
      {itens.map((h, i) => {
        const meta = [h.cpf && fmtCpf(h.cpf), idade(h)].filter(Boolean).join(' · ');
        const info = (
          <div className={styles.hospResItem}>
            <span className={styles.hospResNome}>{h.nome}</span>
            {meta && <span className={styles.hospResMeta}>{meta}</span>}
          </div>
        );
        return acoes
          ? <div key={h.id ?? i} className={styles.hospResLinha}>{info}{acoes(h)}</div>
          : <Fragment key={h.id ?? i}>{info}</Fragment>;
      })}
    </div>
  );
  return (
    <div className={styles.hospRes}>
      {grupo(rotuloTitular, lista.slice(0, 1), acoesTitular)}
      {lista.length > 1 && grupo(tr('Acompanhantes'), lista.slice(1), acoesAcomp)}
    </div>
  );
}

export function DataHora({ valor }) {
  if (!valor) return '—';
  const [data, hora] = String(valor).split(' ');
  return (
    <span className={styles.dtDataHora}>
      {data}
      {hora && <small>{hora.slice(0, 5)}</small>}
    </span>
  );
}

export const iconePagamento = (desc) => {
  const d = (desc ?? '').toUpperCase();
  const src = d.includes('PIX') ? icoPix
    : /CART|CR[EÉ]DITO|D[EÉ]BITO/.test(d) ? icoCartao
    : /DINHEIRO|ESP[EÉ]CIE/.test(d) ? icoDinheiro
    : /TRANSFER|TED|DOC/.test(d) ? icoTransferencia
    : /LINK/.test(d) ? icoLink
    : icoBoleto;
  return <img src={src} alt="" draggable={false} />;
};

// Valor antes da sazonalidade, riscado ao lado do valor atual.
export const SazAntes = ({ valor, acr, qtd = 1 }) => (acr != null && valor != null && Math.abs(acr) >= 0.005
  ? <s className={styles.rcDiariaOld}>{fmtBRL((valor - acr) * qtd)}</s> : null);

export function LinhasDiarias({ grupos }) {
  return grupos.map((g, _i, todos) => (
    <div key={g.key} className={styles.grpFinDia}>
      <span>
        <small>{[g.meia ? tr('Meia diária') : null, ocupComValorCriancas(g.hosp, g.criancas), `${diariasTxt(g.qtd)} × ${fmtBRL(g.valor)}`].filter(Boolean).join(' · ')}</small>
        {g.saz && (
          <span className={styles.gdSaz}>
            <AlertTriangle size={14} className={styles.gdSazIco} />
            {tr('Sazonalidade aplicada: {{saz}}', { saz: g.saz })}
            {g.acr != null && ` (${g.acr > 0 ? '+' : '−'}${fmtBRL(Math.abs(g.acr * g.qtd))})`}
          </span>
        )}
      </span>
      {(todos.length > 1 || g.acr != null) && (
        <span>
          {g.acr != null && <s className={styles.rcDiariaOld}>{fmtBRL((g.valorOriginal - g.acr) * g.qtd)}</s>}
          {fmtBRL(g.valor * g.qtd)}
        </span>
      )}
    </div>
  ));
}

export const linhasMenores = (detalhes) => {
  const porMenor = new Map();
  (detalhes ?? []).forEach((d) => {
    const vistos = {};
    (d?.criancas ?? []).forEach((c) => {
      vistos[c.idade] = (vistos[c.idade] ?? 0) + 1;
      const k = `${c.idade}#${vistos[c.idade]}`;
      if (!porMenor.has(k)) porMenor.set(k, { k, idade: c.idade, valores: [] });
      porMenor.get(k).valores.push(c.valor ?? 0);
    });
  });
  const linha = (k, nome, valores) => {
    const v = valores.filter((x) => x > 0);
    const total = v.reduce((t, x) => t + x, 0);
    const iguais = v.length > 1 && v.every((x) => Math.abs(x - v[0]) < 0.005);
    return { k, rotulo: iguais ? `${nome} (${v.length}x ${fmtBRL(v[0])})` : nome, valor: total > 0 ? `+ ${fmtBRL(total)}` : tr('Gratuidade') };
  };
  if (porMenor.size) {
    return [...porMenor.values()].map((m) => linha(m.k, `${tr('Menor de idade')} · ${m.idade === 0 ? tr('menos de 1 ano') : `${m.idade} ${m.idade === 1 ? tr('ano') : tr('anos')}`}`, m.valores));
  }
  return temMenor(detalhes) ? [linha('menores', tr('Adicional menor de idade'), (detalhes ?? []).map(adicionalMenor))] : [];
};

export function LinhasDiariasGl({ grupos }) {
  return grupos.map((g, _i, todos) => (
    <div key={g.key} className={styles.glDiaBloco}>
      <div className={styles.glDiaLinha}>
        <span>{[g.meia ? tr('Meia diária') : null, g.hosp, g.qtd > 1 && !g.saz ? `${diariasTxt(g.qtd)} × ${fmtBRL(g.valor - g.criancas)}` : diariasTxt(g.qtd)].filter(Boolean).join(' · ')}</span>
        {(todos.length > 1 || g.acr != null) && (
          <span className={g.saz ? styles.glDiaNovo : undefined}>
            {g.acr != null && <s className={styles.rcDiariaOld}>{fmtBRL((g.valorOriginal - g.criancas - g.acr) * g.qtd)}</s>}
            {fmtBRL((g.valor - g.criancas) * g.qtd)}
          </span>
        )}
      </div>
      {g.saz && (
        <div className={[styles.glDiaLinha, styles.glDiaSaz].join(' ')}>
          <span><AlertTriangle size={13} /> {g.saz}<Dica texto={tr('Sazonalidade é um acréscimo ou desconto automático na diária em datas especiais, como feriados, fins de semana e alta temporada. Ela é configurada nos preços de cada categoria.')} /></span>
        </div>
      )}
    </div>
  ));
}

export function TipoHospedagemSelect({ value, onChange, compacto = false, vazio = null, opcoes = null }) {
  const lista = opcoesTipo(opcoes, value);
  if (compacto) {
    return (
      <Select value={value ?? ''} title={tr('Tipo de hospedagem')} aria-label={tr('Tipo de hospedagem')}
        className={[styles.tipoCompacto, !value ? styles.criarTipoVazio : ''].join(' ')}
        onChange={(e) => onChange(e.target.value || undefined)}>
        <option value="">{vazio ?? tr('Tipo de hospedagem')}</option>
        {lista.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </Select>
    );
  }
  return (
    <FormField label={tr('Tipo de hospedagem')}>
      <Select value={value ?? ''} aria-label={tr('Tipo de hospedagem')} className={!value ? styles.criarTipoVazio : ''} onChange={(e) => onChange(e.target.value || undefined)}>
        <option value="">{tr('Selecione...')}</option>
        {lista.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </Select>
    </FormField>
  );
}

// ─── Confirm Modal ────────────────────────────────────────────────────────────
export function ConfirmModal({ title, message, onConfirm, onCancel }) {
  return (
    <Modal open onClose={onCancel} size="sm" title={title}
      footer={
        <div className={styles.footerRight}>
          <CalendarButton as={Button} variant="outline" baseVariant="secondary" onClick={onCancel}>{tr('Cancelar')}</CalendarButton>
          <CalendarButton as={Button} variant="primary" baseVariant="primary"   onClick={onConfirm}>{tr('Confirmar')}</CalendarButton>
        </div>
      }
    >
      <p style={{ margin: 0, fontSize: 14, color: 'var(--text)' }}>{message}</p>
    </Modal>
  );
}

// Carregamento em esqueleto: a forma do conteúdo aparece antes dos dados.
// Valores da reserva enquanto carregam: diárias, total e pendente em sombra.
export function EsqueletoValores() {
  return (
    <div className={styles.skValores} aria-busy="true" aria-label={tr('Carregando...')}>
      {[0, 1].map((i) => (
        <div key={i} className={styles.skValoresLinha}>
          <span className={styles.skTextos}>
            <span className={styles.sk} style={{ width: '38%' }} />
            <span className={[styles.sk, styles.skFino].join(' ')} style={{ width: '24%' }} />
          </span>
          <span className={styles.sk} style={{ width: 84 }} />
        </div>
      ))}
      <div className={styles.skValoresLinha}><span className={styles.sk} style={{ width: 60, height: 16 }} /><span className={styles.sk} style={{ width: 104, height: 16 }} /></div>
      <div className={styles.skValoresLinha}><span className={styles.sk} style={{ width: 84, height: 18 }} /><span className={styles.sk} style={{ width: 128, height: 22 }} /></div>
    </div>
  );
}

export function Esqueleto({ linhas = 5, avatar = true }) {
  return (
    <div className={styles.skLista} aria-busy="true" aria-label={tr('Carregando...')}>
      {Array.from({ length: linhas }, (_, i) => (
        <div key={i} className={styles.skLinha}>
          {avatar && <span className={[styles.sk, styles.skAvatar].join(' ')} />}
          <span className={styles.skTextos}>
            <span className={styles.sk} style={{ width: `${64 - (i % 3) * 12}%` }} />
            <span className={[styles.sk, styles.skFino].join(' ')} style={{ width: `${42 - (i % 2) * 12}%` }} />
          </span>
          {avatar && <span className={[styles.sk, styles.skTag].join(' ')} />}
        </div>
      ))}
    </div>
  );
}

export function Dica({ texto, aviso = false, destaque = null }) {
  return <i className={styles.glDicaI} style={aviso ? { color: 'var(--q-alerta, #b45309)' } : undefined} tabIndex={0} role="note" aria-description={texto} onClick={(e) => e.preventDefault()} data-dica={texto} data-dica-dest={destaque || undefined}>{aviso ? <AlertTriangle size={14} /> : <Info size={14} />}</i>;
}

// Balão informativo único, desenhado no body para ficar sempre por cima e nunca ser cortado pela gaveta.
export function BalaoTopo() {
  const [b, setB] = useState(null);
  const ref = useRef(null);
  useEffect(() => {
    const sel = '[data-dica],[data-motivo],[data-faltam]';
    const mostra = (e) => {
      const el = e.target?.closest?.(sel);
      if (!el || !el.closest(`.${styles.rvGavetaCriar}, .${styles.bkFolha}`)) return;
      const texto = el.dataset.dica ?? el.dataset.motivo ?? el.dataset.faltam;
      if (!texto) return;
      setB({ el, texto, dest: el.dataset.dicaDest || null });
    };
    const esconde = (e) => {
      const el = e.target?.closest?.(sel);
      if (!el || (e.relatedTarget && el.contains(e.relatedTarget))) return;
      setB(null);
    };
    const fecha = () => setB(null);
    document.addEventListener('mouseover', mostra);
    document.addEventListener('mouseout', esconde);
    document.addEventListener('focusin', mostra);
    document.addEventListener('focusout', esconde);
    window.addEventListener('scroll', fecha, true);
    return () => {
      document.removeEventListener('mouseover', mostra);
      document.removeEventListener('mouseout', esconde);
      document.removeEventListener('focusin', mostra);
      document.removeEventListener('focusout', esconde);
      window.removeEventListener('scroll', fecha, true);
    };
  }, []);
  useLayoutEffect(() => {
    const n = ref.current;
    if (!b || !n) return;
    if (!b.el.isConnected) { setB(null); return; }
    const r = b.el.getBoundingClientRect();
    const w = n.offsetWidth, h = n.offsetHeight, m = 8;
    let left = r.left + r.width / 2 - w / 2;
    left = Math.max(m, Math.min(left, window.innerWidth - w - m));
    let top = r.top - h - 8;
    if (top < m) top = Math.min(r.bottom + 8, window.innerHeight - h - m);
    n.style.left = `${left}px`;
    n.style.top = `${top}px`;
    n.style.visibility = 'visible';
  }, [b]);
  if (!b) return null;
  return createPortal(
    <div ref={ref} className={styles.balaoTopo} role="tooltip" style={{ visibility: 'hidden' }}>
      {b.dest && <b className={styles.glDicaSaz}>{b.dest} </b>}{b.texto}
    </div>,
    document.body,
  );
}
