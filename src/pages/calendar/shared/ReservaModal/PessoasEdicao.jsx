import { createPortal } from 'react-dom';
import { Star, ChevronLeft, ChevronRight, Trash2, Loader2, X, Search, Check } from 'lucide-react';
import { Select } from '../../../../components/ui/Input';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { fmtCpf } from '../../utils/formatters';
import { tiposDoQuarto, opcoesTipo } from '../../utils/reservaUtils';
import { HospedesResumo, Dica } from '../comum';
import { BalaoConfirma } from '../balao';
import { comoBotao, focarPrimeiro, navegarLista } from '../../utils/acessivel';
import { BuscaFechar } from '../../components/listas/StatusFilterModal';
import { CalendarButton } from '../../../../components/ui/CalendarButton';

export function pessoasEdicao(c) {
  const { reserva, pessoas, showPessoaDrop, pessoaDropRef, pessoaDropStyle, pendingPessoa, setPendingPessoa,
    togglePendingAcomp, confirmAddPessoas, pessoaResults, handlePessoaResultClick, pessoaWrapRef,
    pessoaSearching, pessoaQuery, handlePessoaQuery, setPessoaQuery, setPessoaResults, inline, unico,
    editTipo, handleSetTipo, categorias, editQuarto, editIdades, setEditIdades, handleSetTitular,
    handleRemovePessoa, renderComparador, linhaCmp, nAddPes, nRemPes, linhasValores, contatoTitular,
    acoesPessoa } = c;
  const editavel = reserva.status !== 'hospedado' && reserva.status !== 'finalizado' && reserva.status !== 'orcamento' && reserva.status !== 'cancelado';
  const orcPessoas = reserva.status === 'orcamento' ? (reserva.pessoasOrcamento ?? []) : [];
  const lista = orcPessoas.length > 0 ? orcPessoas : pessoas;

  const voltarBusca = () => {
    pessoaWrapRef.current?.querySelector('input')?.focus();
    setPessoaResults([]); setPendingPessoa(null);
  };
  const irParaLista = (e) => { if (e.key === 'ArrowDown' && showPessoaDrop) { e.preventDefault(); focarPrimeiro(pessoaDropRef.current); } };

  // Resultados em caixa flutuante, como no picker do assistente.
  const dropdown = showPessoaDrop && createPortal(
    <div ref={pessoaDropRef} className={styles.searchResultsList} onKeyDown={(e) => navegarLista(e, voltarBusca)}
      style={{ ...pessoaDropStyle, boxShadow: '0 8px 24px rgba(0,0,0,0.18)', display: 'flex', flexDirection: 'column', overflowY: 'hidden' }}>
      {pendingPessoa ? (
        <>
          <div className={styles.companionHeader}>
            <CalendarButton variant="outline" className={styles.companionBack} onClick={() => setPendingPessoa(null)}><ChevronLeft size={12} /> {tr('Voltar')}</CalendarButton>
          </div>
          <div style={{ overflowY: 'auto', flex: 1 }}>
            <div className={styles.companionRow}>
              <div className={[styles.companionCheck, styles.companionChecked].join(' ')}><Check size={11} /></div>
              <div className={styles.companionInfo}>
                <span className={styles.companionName}>{pendingPessoa.titular.nome}</span>
                {pendingPessoa.titular.cpf && <span className={styles.companionMeta}>{fmtCpf(pendingPessoa.titular.cpf)}</span>}
              </div>
              <span className={styles.titularChip}>{tr('Titular')}</span>
            </div>
            {pendingPessoa.titular.acompanhantes.map((a) => (
              <div key={a.id} {...comoBotao} aria-pressed={pendingPessoa.selected.has(a.id)} aria-disabled={a.bloqueado || undefined}
                className={[styles.companionRow, a.bloqueado ? styles.searchResultBlocked : styles.companionRowClickable].join(' ')}
                onClick={() => !a.bloqueado && togglePendingAcomp(a.id)}>
                <div className={[styles.companionCheck, pendingPessoa.selected.has(a.id) ? styles.companionChecked : ''].join(' ')}>
                  {pendingPessoa.selected.has(a.id) && <Check size={11} />}
                </div>
                <div className={styles.companionInfo}>
                  <span className={styles.companionName}>{a.nome}</span>
                  {a.cpf && <span className={styles.companionMeta}>{fmtCpf(a.cpf)}{a.idade ? tr(' · {{idade}} anos', { idade: a.idade }) : ''}</span>}
                </div>
                {a.bloqueado && <span className={styles.blockedChip}>{tr('Bloqueado')}</span>}
              </div>
            ))}
          </div>
          <div className={styles.companionActions}>
            <CalendarButton variant="outline" className={styles.companionBtnSecondary} onClick={() => confirmAddPessoas(false)}>{tr('Só o titular')}</CalendarButton>
            <CalendarButton variant="primary" className={styles.companionBtnPrimary} onClick={() => confirmAddPessoas(true)}>{tr('Adicionar →')}</CalendarButton>
          </div>
        </>
      ) : (
        <div style={{ overflowY: 'auto', flex: 1 }}>
          {pessoaResults.map((p) => (
            <div key={p.id} {...comoBotao} aria-disabled={p.bloqueado || undefined}
              className={[styles.searchResultItem, p.bloqueado ? styles.searchResultBlocked : ''].join(' ')}
              onClick={() => !p.bloqueado && handlePessoaResultClick(p)}>
              <div className={styles.searchResultName}>{p.nome}</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                {p.cpf && <div className={styles.hospedeCpf}>{fmtCpf(p.cpf)}</div>}
                {p.acompanhantes?.length > 0 && !p.bloqueado && <span className={styles.companionCountChip}>{p.acompanhantes.length} {tr('acomp.')}</span>}
                {p.bloqueado && <span className={styles.blockedChip}>{tr('Bloqueado')}</span>}
              </div>
              <ChevronRight size={13} className={styles.addIcon} />
            </div>
          ))}
        </div>
      )}
    </div>,
    document.body
  );

  const buscaPessoa = editavel && (
    <div className={styles.gpBusca}>
      <div ref={pessoaWrapRef} className={styles.hospSearchWrap}>
        {pessoaSearching
          ? <Loader2 size={13} className={[styles.hospSearchIcon, styles.spin].join(' ')} />
          : <Search size={13} className={styles.hospSearchIcon} />}
        <div className={styles.hospInputInner}>
          <input className={styles.hospInlineInput} placeholder={tr('Buscar hóspede...')} aria-label={tr('Buscar hóspede...')}
            value={pessoaQuery} onKeyDown={irParaLista} onChange={(e) => handlePessoaQuery(e.target.value)} />
        </div>
        {pessoaQuery && (
          <CalendarButton variant="ghost" type="button" className={styles.gpSearchClear} aria-label={tr('Fechar')}
            onClick={() => { setPessoaQuery(''); setPessoaResults([]); setPendingPessoa(null); }}>
            <X size={13} />
          </CalendarButton>
        )}
      </div>
    </div>
  );

  if (inline || unico) {
    const busca = editavel && (
      <div className="busca-linha busca-cheia" data-texto={pessoaQuery ? '' : undefined}>
        <div ref={pessoaWrapRef} className={styles.glBuscaCheia} data-busca="">
          {pessoaSearching
            ? <Loader2 size={18} className={styles.spin} aria-hidden="true" />
            : <Search size={18} aria-hidden="true" />}
          <input type="search" autoFocus={!unico} value={pessoaQuery} onKeyDown={irParaLista} placeholder={tr('Buscar hóspede...')} aria-label={tr('Buscar hóspede...')}
            onChange={(e) => handlePessoaQuery(e.target.value)} />
          <BuscaFechar onLimpar={() => { setPessoaQuery(''); setPessoaResults([]); setPendingPessoa(null); }} />
        </div>
      </div>
    );
    const temTitular = lista.some((h) => h.titular === true);
    const podeMexer  = editavel && orcPessoas.length === 0;
    return (
      <div className={styles.edAba}>
        {busca}
        {editavel && (
          <div className={styles.glDatas}>
            <div className={styles.nrRotulo}>
              <span>{tr('Tipo de hospedagem')}<Dica texto={tr('O tipo de hospedagem vale só para os adultos. As crianças são calculadas à parte, pelas regras da categoria do quarto.')} /></span>
              <select aria-label={tr('Tipo de hospedagem')} value={editTipo} onChange={(e) => handleSetTipo(e.target.value)}>
                <option value="">{tr('Selecione...')}</option>
                {opcoesTipo(tiposDoQuarto(categorias, unico ? Number(editQuarto[0]) : reserva.quarto), editTipo).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </div>
            {unico && (
              <div className={styles.nrRotulo}>
                <span>{tr('Menores de idade')}<Dica texto={tr('Calculados à parte do tipo de hospedagem, pelas regras de criança da categoria do quarto. Informe a idade de cada um.')} /></span>
                <div className={styles.glStep}>
                  <CalendarButton variant="ghost" type="button" disabled={!editIdades.length} onClick={() => setEditIdades((l) => l.slice(0, -1))} aria-label={tr('Diminuir')}>−</CalendarButton>
                  <b>{editIdades.length}</b>
                  <CalendarButton variant="ghost" type="button" disabled={editIdades.length >= 20} onClick={() => setEditIdades((l) => [...l, 0])} aria-label={tr('Aumentar')}>+</CalendarButton>
                </div>
              </div>
            )}
            {unico && editIdades.map((idade, i) => (
              <div key={i} className={styles.nrRotulo}>
                <span>{tr('Idade da criança {{n}}', { n: i + 1 })}</span>
                <select aria-label={tr('Idade da criança {{n}}', { n: i + 1 })} value={idade}
                  onChange={(e) => setEditIdades((l) => l.map((x, k) => (k === i ? Number(e.target.value) : x)))}>
                  {Array.from({ length: 18 }, (_, a) => (
                    <option key={a} value={a}>{a === 0 ? tr('Menos de 1 ano') : `${a} ${a === 1 ? tr('ano') : tr('anos')}`}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
        )}
        {lista.length === 0 ? (
          <div className={styles.pagEmpty}>{tr('Sem hóspedes vinculados')}</div>
        ) : (
          (() => {
            const linhaP = (h, i) => {
              const tit  = h.titular === true || (!temTitular && i === 0);
              return (
                <div key={h.id ?? i} className={styles.nrRotulo}>
                  <span>{h.nome}</span>
                  <small>{h.cpf ? fmtCpf(h.cpf) : '—'}</small>
                  {tit || !podeMexer ? (
                    <span className={[styles.nrEstrela, tit ? styles.nrEstrelaOn : ''].join(' ')} title={tit ? tr('Titular') : undefined} role={tit ? 'img' : undefined} aria-label={tit ? tr('Titular') : undefined} aria-hidden={tit ? undefined : true}>
                      <Star size={18} fill={tit ? 'currentColor' : 'none'} />
                    </span>
                  ) : (
                    <BalaoConfirma className={[styles.nrEstrela, styles.nrEstrelaApagada].join(' ')} label={<Star size={18} />} confirmar={tr('Trocar titular')} rotulo={tr('Tornar {{nome}} titular', { nome: h.nome })}
                      mensagem={<>{tr('Tornar')} <b>{h.nome}</b> {tr('o titular da reserva?')}</>}
                      onConfirm={() => handleSetTitular(h.id)} />
                  )}
                  {!tit && podeMexer ? (
                    <BalaoConfirma className={styles.nrLixo} label={<Trash2 size={16} />} confirmar={tr('Remover')} perigo rotulo={tr('Remover {{nome}}', { nome: h.nome })}
                      mensagem={<>{tr('Remover')} <b>{h.nome}</b> {tr('desta reserva?')}</>}
                      onConfirm={() => handleRemovePessoa(h.id)} />
                  ) : null}
                </div>
              );
            };
            const idxTit = Math.max(0, lista.findIndex((h) => h.titular === true));
            const titP = lista[idxTit];
            const acompP = lista.filter((_, i) => i !== idxTit);
            return (
              <>
                <div className={styles.glDatas}>{linhaP(titP, idxTit)}</div>
                {acompP.length > 0 && <h3 className={styles.glCab}>{acompP.length > 1 ? tr('Acompanhantes') : tr('Acompanhante')}</h3>}
                {acompP.length > 0 && <div className={styles.glDatas}>{acompP.map((h) => linhaP(h, lista.indexOf(h)))}</div>}
              </>
            );
          })()
        )}
        {dropdown}
      </div>
    );
  }

  return (
  <div className={styles.detailBody}>
    {/* Valores — adicionar ou remover pessoa recalcula as diárias */}
    {renderComparador([
      linhaCmp(tr('Hóspedes'), String(pessoas.length - nAddPes + nRemPes), String(pessoas.length)),
      ...linhasValores(false),
    ])}

    {/* Hóspedes — mesma lista do modal de visualização */}
    <div className={styles.rcCard}>
      <div className={styles.rcSection}>
        <div className={styles.rcSectionHead}>
          <span className={styles.rcSectionLabel}>{tr('Hóspedes')}</span>
        </div>
        {/* Busca — campo do assistente, resultados flutuantes */}
        {buscaPessoa}
        {lista.length === 0 ? (
          <div className={styles.pagEmpty}>{tr('Sem hóspedes vinculados')}</div>
        ) : <HospedesResumo lista={lista} acoesTitular={contatoTitular} acoesAcomp={editavel && orcPessoas.length === 0 ? acoesPessoa : null}
              rotuloTitular={reserva.status === 'solicitacao' ? tr('Solicitante') : tr('Titular')} />}
      </div>
      {editavel && (
        <div className={[styles.rcSection, styles.rcSectionNoLine, styles.criarTipoHosp].join(' ')}>
          <span className={styles.rcSectionLabel}>{tr('Tipo de hospedagem')}</span>
          <Select value={editTipo} aria-label={tr('Tipo de hospedagem')} className={!editTipo ? styles.criarTipoVazio : ''} onChange={(e) => handleSetTipo(e.target.value)}>
            <option value="">{tr('Selecione...')}</option>
            {opcoesTipo(tiposDoQuarto(categorias, reserva.quarto), editTipo).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
        </div>
      )}
    </div>

    {dropdown}
  </div>
  );
}
