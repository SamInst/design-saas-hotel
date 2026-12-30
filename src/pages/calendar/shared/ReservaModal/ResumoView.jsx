import { Fragment } from 'react';
import { Loader2, Phone, MessageCircle, Mail } from 'lucide-react';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { toBrDate, idadeEm } from '../../utils/dateUtils';
import { fmtBRL, fmtRoom, rotuloTipo } from '../../utils/formatters';
import { STATUS_LABEL } from '../../constants/calendarConstants';
import { linhasMenores, EsqueletoValores } from '../comum';
import { CalendarButton } from '../../../../components/ui/CalendarButton';

export function resumoFinanceiro(c) {
  const { effectiveDetalhes, cardTotal, groupInfo, baseTotal, dias, pagamentoDeGrupo, reserva, totalPago,
    pagoIntegral } = c;
  const linhaValor = (rotulo, valor, classe) => (
    <div className={classe}><span>{rotulo}</span><span>{valor}</span></div>
  );
  const resumoFinEl = (effectiveDetalhes.length > 0 || cardTotal > 0 || groupInfo) && (() => {
    const criancas = effectiveDetalhes.reduce((t, d) => t + (d.valor_criancas > 0 ? d.valor_criancas : 0), 0);
    const ajuste = baseTotal > 0 ? cardTotal - baseTotal : 0;
    const noites = effectiveDetalhes.length || dias;
    return (
      <div className={styles.bkValores}>
        {linhaValor(noites === 1 ? tr('1 diária') : tr('{{n}} diárias', { n: noites }), fmtBRL((baseTotal || cardTotal) - criancas))}
        {linhasMenores(effectiveDetalhes).map((m) => <Fragment key={m.k}>{linhaValor(m.rotulo, m.valor)}</Fragment>)}
        {Math.abs(ajuste) >= 0.005 && linhaValor(ajuste > 0 ? tr('Acréscimo') : tr('Desconto'), `${ajuste > 0 ? '' : '- '}${fmtBRL(Math.abs(ajuste))}`)}
        <hr />
        {linhaValor(tr('Total'), fmtBRL(cardTotal), styles.bkTotal)}
        {!pagamentoDeGrupo && reserva.status !== 'orcamento' && <>
          {linhaValor(tr('Pago'), fmtBRL(totalPago))}
          {linhaValor(tr('Pendente'), fmtBRL(pagoIntegral ? 0 : Math.max(0, cardTotal - totalPago)), styles.bkPend)}
        </>}
        {groupInfo && <>
          <hr />
          {linhaValor(tr('Total do grupo'), fmtBRL(groupInfo.total))}
          {linhaValor(tr('Pago · grupo'), fmtBRL(groupInfo.pago))}
          {linhaValor(tr('Pendente · grupo'), fmtBRL(groupInfo.pendente), styles.bkPend)}
        </>}
      </div>
    );
  })();
  return resumoFinEl;
}

export function observacaoView({
  temOpcoes, obsAberta, obsTexto, reserva, setAcoesOpen, setObsTexto, setObsAberta, obsSaving, handleSaveObs,
}) {
  const obsEl = (
    <div className={styles.bkObsBloco}>
              <label className={styles.bkObs}>
                <span>{tr('Observação')}</span>
                <textarea rows={2} readOnly={!temOpcoes} data-busca=""
                  placeholder={tr('Observação sobre a reserva')}
                  value={obsAberta ? obsTexto : (reserva.observacao ?? '')}
                  onFocus={() => { if (temOpcoes && !obsAberta) { setAcoesOpen(false); setObsTexto(reserva.observacao ?? ''); setObsAberta(true); } }}
                  onChange={(e) => setObsTexto(e.target.value)} />
              </label>
              {obsAberta && obsTexto.trim() !== (reserva.observacao ?? '').trim() && (
                <CalendarButton variant="primary" type="button" className={styles.bkSalvar} disabled={obsSaving} onClick={handleSaveObs}>
                  {obsSaving && <Loader2 size={13} className={styles.spin} />} {tr('Salvar observação')}
                </CalendarButton>
              )}
            </div>
  );
  return obsEl;
}

export function resumoView(c) {
  const { guestList, reserva, catNome, checkinTime, checkoutTime, fmtPhone, carregandoView, resumoFinEl } = c;
  const titular = guestList[0] ?? { nome: reserva.titularNome ?? '—' };
  const digitos = String(titular.telefone ?? '').replace(/\D/g, '');
  const wa = digitos ? (digitos.length <= 11 ? `55${digitos}` : digitos) : '';
  const entrada = new Date(`${reserva.dataInicio}T00:00:00`);
  const idadesSemCadastro = reserva.idadesCriancas ?? [];
  const criancasCadastradas = guestList.filter((h) => { const idade = idadeEm(h.dataNascimento, entrada); return idade != null && idade < 18; }).length;
  const qtdCriancas = criancasCadastradas + idadesSemCadastro.length;
  const qtdAdultos = (guestList.length || 1 + (reserva.quantidadeAcompanhantes ?? 0)) - criancasCadastradas;
  const registro = String(reserva.dataHoraRegistro ?? '');
  const dataRegistro = registro.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const dataBr = registro.match(/^(\d{2})\/(\d{2})(?:\/(\d{2,4}))?/);
  const diaRegistro = [
    dataRegistro ? `${dataRegistro[3]}/${dataRegistro[2]}/${dataRegistro[1].slice(2)}` : dataBr && [dataBr[1], dataBr[2], dataBr[3]?.slice(-2)].filter(Boolean).join('/'),
    registro.match(/\d{2}:\d{2}/)?.[0],
  ].filter(Boolean).join(' ');
  const nomesFunc = String(reserva.funcionario ?? '').trim().split(/\s+/);
  const nomeFunc = nomesFunc.length > 1 ? `${nomesFunc[0]} ${nomesFunc[nomesFunc.length - 1]}` : nomesFunc[0];
  const campos = [
    [[tr('Apartamento'), `${fmtRoom(reserva.quarto)}${catNome ? `, ${catNome}` : ''}`], [tr('Status'), <span className={styles.bkEtiqueta} data-status={reserva.status}>{STATUS_LABEL[reserva.status] ?? tr('Ausente')}</span>]],
    [[tr('Tipo de hospedagem'), reserva.tipoHospedagem ? rotuloTipo(reserva.tipoHospedagem) : '-'], [tr('Pessoas'), `${qtdAdultos} ${qtdAdultos === 1 ? tr('adulto') : tr('adultos')}, ${qtdCriancas} ${qtdCriancas === 1 ? tr('criança') : tr('crianças')}${idadesSemCadastro.length ? ` (${idadesSemCadastro.map((i) => (i === 0 ? tr('menos de 1 ano') : `${i} ${i === 1 ? tr('ano') : tr('anos')}`)).join(', ')})` : ''}`]],
    [[tr('Check-in'), toBrDate(reserva.dataInicio)], [tr('Previsão de chegada'), checkinTime]],
    [[tr('Check-out'), toBrDate(reserva.dataFim)], [tr('Hora de saída'), reserva.meiaDiaria ? <span style={{ color: 'var(--q-alerta, #b45309)' }}>{checkoutTime}</span> : checkoutTime]],
    ...(reserva.empresaNome ? [[tr('Empresa'), reserva.empresaNome]] : []),
    ...(reserva.funcionario ? [[tr('Registrada por'), [nomeFunc, diaRegistro].filter(Boolean).join(' ')]] : []),
  ];
  return (
    <div className={styles.bkResumo}>
      <div className={styles.bkPessoa}>
        <span className={styles.bkAvatar}>{String(titular.nome).split(/\s+/).filter(Boolean).map((p) => p[0]).filter((_, k, l) => k === 0 || k === l.length - 1).join('').toUpperCase()}</span>
        <div>
          <b>{titular.nome}</b>
          {(titular.telefone || titular.email) && <small>{[titular.telefone && fmtPhone(titular.telefone), titular.email].filter(Boolean).join(' · ')}</small>}
        </div>
        {digitos && <a className={styles.bkRedondo} href={`tel:${digitos}`} aria-label={tr('Ligar')} title={tr('Ligar')}><Phone size={16} /></a>}
        {wa && <a className={styles.bkRedondo} href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" title="WhatsApp"><MessageCircle size={16} /></a>}
        {titular.email && <a className={styles.bkRedondo} href={`mailto:${titular.email}`} aria-label={tr('E-mail')} title={tr('E-mail')}><Mail size={16} /></a>}
      </div>
      <div className={styles.glDatas}>
        {campos.map((c) => Array.isArray(c[0])
          ? <div key={c[0][0]} className={styles.glPar}>{c.map(([k, v]) => <div key={k} className={styles.nrRotulo}><span>{k}</span><b>{v}</b></div>)}</div>
          : <div key={c[0]} className={styles.nrRotulo}><span>{c[0]}</span><b>{c[1]}</b></div>)}
      </div>
      {carregandoView ? <EsqueletoValores /> : resumoFinEl && <div className={styles.bkCartao}>{resumoFinEl}</div>}
    </div>
  );
}
