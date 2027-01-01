import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { maskBRL, parseBRL } from '../../recepcao/shared/helpers';
import styles from '../BookingCalendar.module.css';
import { tr } from '../../../i18n';
import { fmtDataHoraPag } from '../utils/dateUtils';
import { fmtBRL } from '../utils/formatters';
import { caretNoFim } from '../utils/reservaUtils';
import { Dica } from './comum';
import { CalendarButton } from '../../../components/ui/CalendarButton';

// ─── Reserva Detail Modal ─────────────────────────────────────────────────────
// `overnight` — quando informado, o modal opera em modo "pernoite" (Recepção):
//   muda apenas os botões do menu Ações e usa as diárias/dados fornecidos no objeto.
//   { diariasDetalhes, onAdicionarConsumo, onGerenciarDiarias, onFinalizar,
//     onAcionarLimpeza, onGerenciarPagamentos, onGerenciarPessoas, onGerenciarPreco,
//     onVoucher, onCancelar }
export function PagamentoCardGl({ p, onDetalhes, recolhivel = false }) {
  const [desc, local] = String(p.descricao || '').split(' · ');
  const [aberto, setAberto] = useState(false);
  const nomes = String(p.funcionario || '').trim().split(/\s+/);
  const registrador = nomes.length > 1 ? `${nomes[0]} ${nomes[nomes.length - 1]}` : nomes[0];
  return (
    <div className={styles.glDatas} style={p.cancelado ? { opacity: 0.55 } : undefined}>
      <div className={styles.glPar}>
        <div className={styles.nrRotulo}><span>{tr('Tipo de pagamento')}</span><b>{p.formaPagamento || '—'}</b></div>
        <div className={styles.nrRotulo}><span>{tr('Valor')}</span><b>{fmtBRL(p.valor)}</b></div>
      </div>
      <div className={styles.nrRotulo}><span>{tr('Descrição')}</span><b>{desc || '—'}</b></div>
      {(aberto || !recolhivel) && <>
        <div className={styles.glPar}>
          <div className={styles.nrRotulo}><span>{tr('Data')}</span><b>{[fmtDataHoraPag(p.dataRegistro), p.cancelado && tr('Cancelado')].filter(Boolean).join(' · ')}</b></div>
          <div className={styles.nrRotulo}><span>{tr('Local')}</span><b>{local || '—'}</b></div>
        </div>
        <div className={styles.nrRotulo}><span>{tr('Nome do pagador')}</span><b>{p.nomePagador || '—'}</b></div>
        <div className={styles.nrRotulo}><span>{tr('Registrado por')}</span><b>{registrador || '—'}</b></div>
      </>}
      {recolhivel && <div className={styles.bkPagRodape}><CalendarButton variant="ghost" type="button" className={styles.bkPagMais} aria-expanded={aberto} onClick={() => setAberto((v) => !v)}>
        {aberto ? tr('Esconder detalhes') : tr('Ver detalhes')}
        <ChevronDown size={15} className={aberto ? styles.bkPagAberto : undefined} aria-hidden="true" />
      </CalendarButton></div>}
    </div>
  );
}

export function PagamentoGl({ onConfirm, onClose, tiposPagamento = [], titularNome = null, lastPayerName = null, valorTotal = null, valorPago = null, isSubmitting = false }) {
  const pend = valorTotal != null ? Math.max(0, valorTotal - (valorPago ?? 0)) : null;
  const [tipo, setTipo] = useState('');
  const [descSel, setDescSel] = useState('');
  const [desc, setDesc] = useState('');
  const [nome, setNome] = useState((lastPayerName || titularNome || '').toUpperCase());
  const [localSel, setLocalSel] = useState('');
  const [local, setLocal] = useState('');
  const [valor, setValor] = useState(() => maskBRL(String(Math.round((pend ?? 0) * 100))) || maskBRL('0'));
  const v = parseBRL(valor);
  const excede = pend != null && v > pend + 0.005;
  const ok = !!tipo && !!nome.trim() && v > 0 && !excede && !isSubmitting;
  const descTxt = descSel === '50' ? tr('Sinal de 50%') : descSel === 'int' ? tr('Pagamento integral') : descSel === 'outro' ? desc.trim() : '';
  const localTxt = localSel === 'pres' ? tr('Pagamento presencial') : localSel === 'on' ? tr('Pagamento on-line') : localSel === 'outro' ? local.trim() : '';
  const aplicaDesc = (k) => {
    setDescSel(k);
    if (valorTotal == null) return;
    const alvo = k === '50' ? valorTotal * 0.5 : k === 'int' ? valorTotal : null;
    if (alvo != null) setValor(maskBRL(String(Math.round(Math.min(alvo, pend) * 100))) || maskBRL('0'));
  };
  return (
    <div className={styles.glDatas}>
      <div className={styles.nrRotulo}><span>{tr('Valor')}<i className={styles.glReq} aria-hidden="true"> *</i><Dica texto={tr('Não pode passar do valor pendente da reserva.')} />
          {(excede || v <= 0) && <small role="alert" style={{ display: 'block', marginTop: 3, color: 'var(--q-perigo, #b42318)', fontSize: 12 }}>{excede ? tr('Máximo de {{v}}', { v: fmtBRL(pend) }) : tr('Informe um valor maior que zero')}</small>}</span>
        <input className={styles.glCampo} inputMode="numeric" placeholder={tr('R$ 0,00')} aria-label={tr('Valor')} value={valor} onFocus={caretNoFim} onClick={caretNoFim} onChange={(e) => setValor(maskBRL(e.target.value) || maskBRL('0'))} />
      </div>
      <div className={styles.nrRotulo}><span>{tr('Tipo de pagamento')}<i className={styles.glReq} aria-hidden="true"> *</i></span>
        <select aria-label={tr('Tipo de pagamento')} value={tipo} onChange={(e) => setTipo(e.target.value)}>
          <option value="">{tr('Selecionar')}</option>
          {tiposPagamento.map((tp) => <option key={tp.id} value={tp.id}>{tp.descricao}</option>)}
        </select>
      </div>
      <div className={styles.nrRotulo}><span>{tr('Descrição')}<Dica texto={tr('"Sinal de 50%" e "Pagamento integral" já preenchem o valor, limitado ao que está pendente.')} /></span>
        <select aria-label={tr('Descrição')} value={descSel} onChange={(e) => aplicaDesc(e.target.value)}>
          <option value="">{tr('Selecionar')}</option>
          <option value="50">{tr('Sinal de 50%')}</option>
          <option value="50">{tr('50% restante')}</option>
          <option value="int">{tr('Pagamento integral')}</option>
          <option value="outro">{tr('Outro')}</option>
        </select>
      </div>
      {descSel === 'outro' && (
        <div className={styles.nrRotulo}><span>{tr('Outra descrição')}</span>
          <input className={styles.glCampo} placeholder={tr('Digite a descrição')} aria-label={tr('Descrição')} value={desc} onChange={(e) => setDesc(e.target.value.toUpperCase())} />
        </div>
      )}
      <div className={styles.nrRotulo}><span>{tr('Local')}</span>
        <select aria-label={tr('Local')} value={localSel} onChange={(e) => setLocalSel(e.target.value)}>
          <option value="">{tr('Selecionar')}</option>
          <option value="pres">{tr('Pagamento presencial')}</option>
          <option value="on">{tr('Pagamento on-line')}</option>
          <option value="outro">{tr('Outro')}</option>
        </select>
      </div>
      {localSel === 'outro' && (
        <div className={styles.nrRotulo}><span>{tr('Outro local')}</span>
          <input className={styles.glCampo} placeholder={tr('Digite o local')} aria-label={tr('Local')} value={local} onChange={(e) => setLocal(e.target.value)} />
        </div>
      )}
      <div className={styles.nrRotulo} data-largo=""><span>{tr('Nome do pagador')}<i className={styles.glReq} aria-hidden="true"> *</i></span>
        <input className={styles.glCampo} placeholder={tr('Nome completo')} aria-label={tr('Pagador')} value={nome} onChange={(e) => setNome(e.target.value.toUpperCase())} />
      </div>
      <div className={styles.glAcaoLinha} style={{ gap: 8 }}>
        <CalendarButton variant="outline" type="button" className={styles.glAplicar} style={{ background: 'var(--cell)', color: 'var(--ink)' }} onClick={onClose}>{tr('Cancelar')}</CalendarButton>
        <CalendarButton variant="primary" type="button" className={styles.glAplicar} disabled={!ok}
          data-faltam={ok ? undefined : [!tipo && tr('Escolha o tipo de pagamento'), !nome.trim() && tr('Informe o nome do pagador'), v <= 0 && tr('Informe um valor maior que zero'), excede && tr('O valor não pode passar do pendente')].filter(Boolean).map((x) => `• ${x}`).join('\n')}
          onClick={() => onConfirm({ tipo_pagamento: { id: Number(tipo) }, nome_pagador: nome.trim(), descricao: [descTxt, localTxt].filter(Boolean).join(' · ') || undefined, valor: v })}>
          {tr('Confirmar')}
        </CalendarButton>
      </div>
    </div>
  );
}
