import { Loader2 } from 'lucide-react';
import { Button } from '../../../../components/ui/Button';
import styles from '../../BookingCalendar.module.css';
import { tr } from '../../../../i18n';
import { CalendarButton } from '../../../../components/ui/CalendarButton';
import { periodoEdicao, resumoEdicao } from './calculoEdicao';
import { valoresLista, comparador, diariasTabela } from './ValoresEdicao';
import { pessoasEdicao } from './PessoasEdicao';
import { salvarReservaEditada } from './salvarReserva';
import { compararMudanca } from './ComparacaoMover';
import { dadosEdicao } from './DadosEdicao';
import { datasEdicao } from './DatasEdicao';
import { pagamentosEdicao, pagamentoConteudo, pagamentoRodape } from './PagamentosEdicao';
import { edicaoEmbutida, edicaoEmJanela } from './JanelasEdicao';

export function montarEdicao(c, embutido) {
  const { hasChanges, saving, handleSaveChanges, hasChangedData, canSave, editSaving, handleSaveEdit,
    editActiveTab, inline, goBackFromEdit, sincronizando, editCalcLoading } = c;
  const v = { ...c };
  Object.assign(v, periodoEdicao(v));
  const { somaDia, podeCheckinDepois, podeCheckoutAntes, podeCheckoutDepois, valGravadas, valPersistidas, valDetalhes, unico, valAdj, valBaseDiarias, valBaseTotal, valAdjResult, valIsDiariaAdj, valDiariaValor, valTotal, valDiff, valPendente, valQuitado, valUnico, valRedundante, valOrigDetalhes, valOrigPorNoite, valDetalhesComAnterior, valGrupos, mostraOcupEd } = v;

  const renderValoresLista = () => valoresLista(v);

  Object.assign(v, resumoEdicao(v));
  const { pessoasMudaram, periodoMudou, totalAntes, difPessoas, mostraDif, pagoAntes, totalNovo, nAddPes, nRemPes, diasNovos, linhaCmp, linhasValores } = v;

  const renderComparador = (linhas) => comparador(v, linhas);

  // Gerenciar diárias: uma linha por diária; o valor anterior aparece riscado quando muda.
  const renderDiariasTabela = () => diariasTabela(v);

  const salvarBtns = (
    <div style={{ display: 'flex', gap: 8 }}>
      {hasChanges && (
        <CalendarButton as={Button} variant="primary" baseVariant="primary" disabled={saving} onClick={handleSaveChanges}>
          {saving && <Loader2 size={13} className={styles.spin} />} {tr('Salvar alterações')}
        </CalendarButton>
      )}
      {hasChangedData && (
        <CalendarButton as={Button} variant="primary" baseVariant="primary" disabled={!canSave || editSaving} onClick={handleSaveEdit}>
          {editSaving && <Loader2 size={13} className={styles.spin} />} {tr('Salvar Dados')}
        </CalendarButton>
      )}
    </div>
  );
  // Gerenciar pessoas fecha pelo X do topo: o rodapé só aparece para salvar.
  const naPessoas = editActiveTab === 'pessoas';
  const semVoltar = naPessoas || editActiveTab === 'dados' || inline;
  // Experimental: no painel a edição abre dentro da própria view, e o resumo
  // financeiro fica na janela flutuante à esquerda, acompanhando cada alteração.
  const tituloEdicao = editActiveTab === 'pessoas' ? tr('Editar pessoas')
    : editActiveTab === 'pagamentos' ? tr('Editar pagamentos') : unico ? tr('Editar reserva') : tr('Editar diárias');

  const pessoasEd = () => pessoasEdicao(v);

  const salvarReserva = () => salvarReservaEditada(v);

  const rodapeUnico = (
    <div className={[styles.footerRight, styles.edRodape].join(' ')}>
      <CalendarButton as={Button} variant="outline" baseVariant="secondary" onClick={goBackFromEdit}>{tr('Cancelar')}</CalendarButton>
      <CalendarButton as={Button} variant="primary" baseVariant="primary" disabled={saving || sincronizando || !hasChanges || !canSave || editCalcLoading} onClick={salvarReserva}>
        {saving && <Loader2 size={13} className={styles.spin} />} {tr('Salvar alterações')}
      </CalendarButton>
    </div>
  );

  const comparacaoMover = () => compararMudanca(v);

  Object.assign(v, { renderValoresLista, renderComparador, renderDiariasTabela, salvarBtns, naPessoas,
    semVoltar, tituloEdicao, pessoasEd, rodapeUnico, comparacaoMover });
  const conteudoEdicao = (
      <div className={[styles.detailTabContent, editActiveTab !== 'dados' ? styles.detailTabContentAuto : ''].join(' ')}>
      {dadosEdicao(v)}
      {datasEdicao(v)}

      {editActiveTab === 'pessoas' && pessoasEd()}

      {/* ── Pagamentos — mesmo desenho do card da view e do passo "Resumo & Pagamento" ── */}
      {pagamentosEdicao(v)}
      </div>
  );
  Object.assign(v, { conteudoEdicao });
  const pagConteudo = pagamentoConteudo(v);
  const pagRodape = pagamentoRodape(v);

  Object.assign(v, { pagConteudo, pagRodape });
  if (embutido) return edicaoEmbutida(v);

  return edicaoEmJanela(v);
}
