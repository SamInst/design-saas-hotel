# Diagnóstico e plano: refatoração do calendário

Branch `refactor/calendar-structure`, criada a partir de `update-design-ap-ui` (decisão sua; a `main` está 3 commits atrás). Build inicial: passou.

## Diagnóstico

| Arquivo (em `src/pages/calendar`) | Linhas | Conteúdo |
|---|---|---|
| `BookingCalendar.jsx` | 12.164 | tudo: utils, componentes, estado, API |
| `BookingCalendar.module.css` | 8.016 | todos os estilos |
| `gerarVoucherReserva.js` | 295 | voucher (também usado pela Recepção) |
| `calendarMocks.js` | 208 | só `addDaysStr` é importado |

Fora da pasta: `hooks/useCalendarSocket.js` (só o calendário usa), `services/api.js`, `components/ui/*`. `src/booking-calendar.jsx` (1.030 linhas) não é importado: é código antigo, não será tocado.

### Blocos do BookingCalendar.jsx

| Linhas | Bloco |
|---|---|
| 31-721 | constantes, formatadores, datas, cálculos e pequenos componentes |
| 739-1482 | componentes base: calendário do mês, esqueletos, gavetas, balões, painéis, pagamento |
| 1483-4631 | `ReservaModal` |
| 4634-4971 | listas laterais, resumo do dia, `useReservasDoDia` |
| 4973-5835 | detalhe de pagamento, grupos, apartamento |
| 5836-6310 | filtro por status, detalhe de orçamento |
| 6311-7150 | orçamentos e solicitações |
| 7152-7888 | seletores de apartamento e hóspedes |
| 7889-10477 | `CreateModal` |
| 10480-12163 | página `BookingCalendar` e exports |

No arquivo todo: 290 `useState`, 73 efeitos, 62 memo/ref, 86 chamadas de API, 53 funções dentro do `ReservaModal`. Sem `<form>`, portanto nenhum botão sem `type` envia formulário. Datas são montadas com `new Date(iso + 'T00:00:00')`; serão movidas sem alteração.

APIs: `reservaApi`, `hospedagemApi`, `quartoApi`, `quartoCategoriApi`, `cadastroApi`, `enumApi`, `orcamentoApi`, `arquivoApi`, `relatorioApi`, `sazonalidadeApi`.

### Compartilhado

| Item | Usado também por | Impacto | Recomendação |
|---|---|---|---|
| `ReservaModal`, `CreateModal`, `normalizeReserva`, `JanelaCtx`, `JanelaDirCtx`, `rotulo*Tipo`, `tiposDaCategoria`, `BalaoConfirma` | Recepção | mover quebra imports; recolorir muda a Recepção | `pages/calendar/shared/`; cores só quando abertos pelo calendário (contexto) |
| `Balao`, `BalaoAcoes` | Cadastros | idem | `pages/calendar/shared/` |
| `calendarStyles` (`page`, `direita`, `slotDireita` e balões) | Recepção, Cadastros | nomes de classe precisam continuar no mesmo módulo CSS | manter um único módulo |
| `gerarVoucherReserva.js` | Recepção | mover quebra import | `pages/calendar/shared/` |
| `Button` | 15+ arquivos | mudar variantes muda outras telas | novo `components/ui/CalendarButton` |
| `PaymentModal` | Financeiro, Recepção | botões compartilhados | aceitar o componente de botão/tema do calendário por contexto |
| `PriceAdjustmentModal` | Recepção | idem | idem |
| `Modal`, `DatePicker`, `TimePicker`, `Notification` | várias | botões de fechar e navegação | não recolorir |

### CSS

- 4.133 regras, 202 `!important`, 234 `:global`, 588 declarações com hex, 266 seletores repetidos (dependem da ordem), 157 referências ao tema escuro, várias `@media` e `@container`.
- 197 `style={}` inline, 301 `className` dinâmicos, 32 hex no JSX.
- `.page` redefine `--surface`, `--border`, `--text`, `--violet` etc.
- Classes globais em `globals.css` pintam botões: `.lg-light`, `.glass-blue`, `.action` (há `!important`).
- Há portais (`createPortal`), então escopo por seletor ancestral não alcança tudo.

### Tokens

`--primary` e `--border` já existem em `globals.css`; `--border` é redefinido no calendário e `--accent` na Recepção. Portanto **todos os tokens novos usarão `--btn-`**. Não existe `styles/tokens.css`. O tema escuro do app é `[data-theme='dark']`, não `.dark`: o bloco `.dark` não será usado e as variantes valerão só com `:root:not([data-theme='dark'])`.

## Plano

### Árvore

```
src/
  styles/tokens.css
  components/ui/CalendarButton.jsx
  components/ui/Button.module.css        (variantes novas, sem mexer nas atuais)
  pages/calendar/
    CalendarPage.jsx
    BookingCalendar.module.css           (só @import, na ordem original)
    styles/01-base.css ... NN.css
    constants/calendarConstants.js
    utils/dateUtils.js  formatters.js  reservaUtils.js
    services/calendarService.js
    hooks/useCalendarPage.js  useReservasDoDia.js
    components/grade/  listas/  grupos/  orcamentos/  solicitacoes/
    shared/ReservaModal/  CreateModal/  janelas/  pickers/  gerarVoucherReserva.js
    docs/
```

### De → para

| De (linhas) | Para |
|---|---|
| 31-721 constantes | `constants/`, `utils/`; componentes pequenos para `shared/` |
| 739-1482 | `shared/janelas/`, `components/grade/` |
| 1483-4631 | `shared/ReservaModal/` (componente + hook) |
| 4634-4971 | `hooks/useReservasDoDia.js`, `components/listas/` |
| 4973-6096 | `components/grupos/`, `components/listas/` |
| 6099-7150 | `components/orcamentos/`, `components/solicitacoes/` |
| 7152-7888 | `shared/pickers/` |
| 7889-10477 | `shared/CreateModal/` (componente + hook) |
| 10480-12163 | `CalendarPage.jsx` + `hooks/useCalendarPage.js` |

`App.jsx`, `RecepcaoPage.jsx` e `RegistersPage.jsx` mudam apenas as linhas de import.

### Commits

Os 7 do prompt, na ordem. No commit 3, o CSS é dividido com `@import` dentro do mesmo módulo, preservando cascata e nomes; o CSS gerado será comparado com o de antes (ignorando hashes). Build em todos os commits.

### Riscos

1. `ReservaModal` (~3.150 linhas) e `CreateModal` (~2.600): extrair hook pode mudar ordem de efeitos ou closures. Só o build não detecta isso e não há testes; precisa de teste manual seu.
2. Ordem do CSS: mitigado pelo `@import` e pela comparação.
3. Botões com vidro/gradiente ficam chapados ao receber as variantes.
4. Paleta lavanda destoa do tema atual (liquid glass verde-acinzentado e azul).
5. Sem lint e sem conferência visual no navegador (sua preferência); posso abrir o Chrome se quiser.

## Dúvidas (com recomendação)

1. Contraste: paleta exata ou ajustes? Recomendo os ajustes.
2. `Button` atual é usado em muitas telas: posso criar `CalendarButton` usando o mesmo `Button.module.css`? Recomendo sim.
3. `ReservaModal`/`CreateModal` na Recepção: manter as cores atuais lá? Recomendo sim.
4. Profundidade: mover os dois modais com um hook cada, sem fatiar o JSX interno? Recomendo sim; fatiar numa segunda rodada.
5. Lixeiras e "X" de remover item em rascunho: `ghost` ou `destructive`? Recomendo `ghost`.
6. Linhas, células, cartões de opção, chips e abas não são ações: manter estilo (exceções) e só aplicar `aria-pressed` nos alternadores? Recomendo sim.
7. Botões em vidro (`Hoje`, `Grupos`, `Nova reserva`, setas de dia): aplicar as cores mesmo perdendo o gradiente? Recomendo sim, mantendo sombra e animação.

## Inventário de botões (247 no BookingCalendar.jsx)

Linhas referentes ao arquivo atual. Cores do tema claro, pela regra base da classe (contexto pode sobrepor). A variante é proposta automática revisada por regra; contagem por JSX, não por instância renderizada.

| Linha | Componente | Botão | Função | Cores atuais (fundo/texto/borda) | Estados existentes | Variante |
|---|---|---|---|---|---|---|
| 410 | TabelaPagamentosCriar | 'Remover' | {() => onRemover(pg)} | none / #b91c1c / none | hover, focus, disabled | destructive |
| 768 | CalendarioMes | {d.getDate()} / '{{n}} livres' / 'quarto' / 'quartos' / 'Saz | {() => onDia(ds)} | color-mix(in oklch, var(--text)  / var(--text) / #2a2a2e | hover, focus | exceção (linha, célula ou cartão) |
| 805 | ConfirmModal | 'Cancelar' | {onCancel} | --surface / --text / --card-border | hover, disabled | outline |
| 806 | ConfirmModal | 'Confirmar' | {onConfirm} | --l-primary / branco (hover opacity .9) | hover, disabled | primary |
| 915 | GavetaLado | {tr('Fechar')} | {onClose} | var(--cell) / var(--ink) / 0 | hover | ghost |
| 938 | JanelaGaveta | {tr('Fechar')} | {onClose} | var(--cell) / var(--ink) / 0 | hover | ghost |
| 964 | QuartosOrcamento | 'Apartamentos' / ( / {linhas.length} / ) | {() => setAberto((v) => !v)} | none / var(--soft) / 0 | hover | secondary |
| 973 | QuartosOrcamento | {l.quarto} / {l.hospedagem} / {l.total} | {() => setAbertos((o) => ({ ...o, [l.key]: !o | none / var(--ink) / 0 | hover | exceção (linha, célula ou cartão) |
| 1000 | CabecalhoGaveta | {tr('Fechar')} | {onClose} | var(--cell) / var(--ink) / 0 | hover | ghost |
| 1049 | RodapeOpcoes | {a.icon} / {a.label} | {(e) => { setAberto(false); a.onClick(e, btnR | oklch(0.55 0.19 25) / var(--danger) / 0 | hover, disabled, disabled (prop) | destructive |
| 1059 | RodapeOpcoes | 'Opções' | {() => setAberto((v) => !v)} | none / var(--ink) / 0 | hover, disabled, active | ghost |
| 1083 | MenuOpcoes | {a.icon} / {a.label} | {(e) => { setAberto(false); a.onClick(e); }} | oklch(0.55 0.19 25) / var(--danger) / 0 | hover, disabled, disabled (prop) | destructive |
| 1093 | MenuOpcoes | 'Opções' | {() => setAberto((v) => !v)} | none / var(--ink) / 0 | hover, disabled, active | ghost |
| 1105 | LinhaReserva | 'quarto' / {r.titularNome} / 'hospedado' / 'finalizado' / 'h | {onClick} | transparent / var(--l-fg) / 1px solid transparent | hover | exceção (linha, célula ou cartão) |
| 1153 | Janela | {tr('Voltar ao calendário')} | {onClose} | var(--cell) / var(--ink) / 0 | hover | ghost |
| 1279 | BalaoAcoes | 'Cancelar' | {onCancelar} | none / var(--l-fg, var(--text)) / 1px solid var(--border) | disabled, hover | outline |
| 1280 | BalaoAcoes | {confirmar} | {onConfirmar} | rgb(var(--blue)) / #fff / transparent | disabled, hover, disabled (prop) | destructive |
| 1294 | BalaoConfirma | {label} | {(e) => { const el = e.currentTarget; setAnch | sem classe própria (herda/estilo do container) | - | secondary |
| 1327 | PainelReserva | {tr('Voltar')} | {modal.onClose} | var(--cell) / var(--ink) / 0 | hover | ghost |
| 1334 | PainelReserva | {tr('Fechar')} | {modal.onClose} | var(--cell) / var(--ink) / 0 | hover | ghost |
| 1368 | PainelFolhaAcao | {tr('Fechar')} | {onClose} | var(--cell) / var(--ink) / 0 | hover | ghost |
| 1401 | PagamentoCardGl | 'Esconder detalhes' / 'Ver detalhes' | {() => setAberto((v) => !v)} | none / rgb(var(--blue)) / 0 | hover | secondary |
| 1472 | PagamentoGl | 'Cancelar' | {onClose} | rgb(var(--blue)) / #fff / 0 | disabled, hover | outline |
| 1473 | PagamentoGl | 'Confirmar' | {() => onConfirm({ tipo_pagamento: { id: Numb | rgb(var(--blue)) / #fff / 0 | disabled, hover, disabled (prop) | primary |
| 2369 | ReservaModal | 'Contatar' | {(e) => setBalao({ tipo: 'contato', anchor: e | none / var(--l-primary) / none | hover, focus, disabled | secondary |
| 2455 | ReservaModal | 'E-mail' | {() => { fecharBalao(); window.location.href  | none / var(--l-fg, var(--text)) / 1px solid var(--border) | disabled, hover, disabled (prop) | secondary |
| 2460 | ReservaModal | 'WhatsApp' | {() => { fecharBalao(); window.open(`https:// | rgb(var(--blue)) / #fff / transparent | disabled, hover, disabled (prop) | primary |
| 2642 | ReservaModal | {tr('Fechar')} | {goBackFromEdit} | none / #fff / none | hover | ghost |
| 2737 | ReservaModal | 'Remover' | {() => (ultima ? setEditCheckout(somaDia(edit | none / #b91c1c / none | hover, focus, disabled | destructive |
| 2759 | ReservaModal | '+ Adicionar diária' | {() => setEditCheckout(somaDia(editCheckout,  | none / var(--l-primary) / none | hover, focus, disabled, disabled (prop) | secondary |
| 2771 | ReservaModal | 'Salvar alterações' | {handleSaveChanges} | --l-primary / branco (hover opacity .9) | hover, disabled, disabled (prop) | primary |
| 2776 | ReservaModal | 'Salvar Dados' | {handleSaveEdit} | --l-primary / branco (hover opacity .9) | hover, disabled, disabled (prop) | primary |
| 2802 | ReservaModal | 'Voltar' | {() => setPendingPessoa(null)} | none / var(--ink) / none | hover | ghost |
| 2829 | ReservaModal | 'Só o titular' | {() => confirmAddPessoas(false)} | var(--cell) / var(--ink) / 0 | hover | outline |
| 2830 | ReservaModal | 'Adicionar →' | {() => confirmAddPessoas(true)} | gradiente / #fff / 0 | hover | primary |
| 2865 | ReservaModal | {tr('Fechar')} | {() => { setPessoaQuery(''); setPessoaResults | none / var(--text-2) / none | hover | ghost |
| 2905 | ReservaModal | − | {() => setEditIdades((l) => l.slice(0, -1))} | sem classe própria (herda/estilo do container) | disabled (prop) | ghost |
| 2907 | ReservaModal | + | {() => setEditIdades((l) => [...l, 0])} | sem classe própria (herda/estilo do container) | disabled (prop) | ghost |
| 3056 | ReservaModal | 'Cancelar' | {goBackFromEdit} | --surface / --text / --card-border | hover, disabled | outline |
| 3057 | ReservaModal | 'Salvar alterações' | {salvarReserva} | --l-primary / branco (hover opacity .9) | hover, disabled, disabled (prop) | primary |
| 3200 | ReservaModal | {tr('Remover diária')} | {() => (ultima ? setEditCheckout(somaDia(edit | transparent / #b42318 / 0 | hover | ghost (ícone de remover; dúvida 5) |
| 3350 | ReservaModal | 'Adicionar pagamento' | {() => setShowPayModal(true)} | var(--cell) / var(--ink) / 0 | disabled, hover, disabled (prop) | secondary |
| 3365 | ReservaModal | '+ Adicionar pagamento' | {() => setShowPayModal(true)} | none / var(--l-primary) / none | hover, focus, disabled | secondary |
| 3370 | ReservaModal | {tr('Fechar')} | {goBackFromEdit} | var(--cell) / var(--ink) / 0 | hover | ghost |
| 3398 | ReservaModal | {tr('Ver detalhes')} | {() => setViewPagamento(p)} | none / var(--l-muted-fg, var(--text-2)) / none | focus | ghost |
| 3432 | ReservaModal | 'Registrar pagamento' | {() => setShowPayModal(true)} | var(--surface) / var(--l-primary) / color-mix(in srgb, var(--violet) | hover, disabled | secondary |
| 3464 | ReservaModal | 'Registrar outro' | {() => setPagRegistrado(null)} | var(--l-secondary) / var(--l-secondary-fg) / 1px solid transparent | hover, active | secondary |
| 3465 | ReservaModal | 'Concluir' | {fecharPag} | var(--l-primary) / var(--l-primary-fg) / var(--l-primary) | hover, active | primary |
| 3495 | ReservaModal | 'Cancelar' | {goBackFromEdit} | --surface / --text / --card-border | hover, disabled | outline |
| 3496 | ReservaModal | 'Salvar alterações' | {salvarTudo} | --l-primary / branco (hover opacity .9) | hover, disabled, disabled (prop) | primary |
| 3507 | ReservaModal | 'Cancelar' | {() => setConfirmRemovePessoa(null)} | --surface / --text / --card-border | hover, disabled | outline |
| 3507 | ReservaModal | 'Remover' | {() => { handleRemovePessoa(confirmRemovePess | #ef4444 / branco (hover #dc2626) | hover, disabled | destructive |
| 3510 | ReservaModal | 'Continuar editando' | {() => setShowDiscard(false)} | --surface / --text / --card-border | hover, disabled | outline |
| 3510 | ReservaModal | 'Descartar' | {() => { setShowDiscard(false); discardPendin | #ef4444 / branco (hover #dc2626) | hover, disabled | destructive |
| 3523 | ReservaModal | 'Registrar pagamento' | {() => setShowPayModal(true)} | var(--surface) / var(--l-primary) / color-mix(in srgb, var(--violet) | hover, disabled | secondary |
| 3530 | ReservaModal | '← Voltar' | {goBackFromEdit} | --surface / --text / --card-border | hover, disabled | outline |
| 3541 | ReservaModal | 'Cancelar' | {() => setConfirmRemovePessoa(null)} | --surface / --text / --card-border | hover, disabled | outline |
| 3541 | ReservaModal | 'Remover' | {() => { handleRemovePessoa(confirmRemovePess | #ef4444 / branco (hover #dc2626) | hover, disabled | destructive |
| 3555 | ReservaModal | 'Continuar editando' | {() => setShowDiscard(false)} | --surface / --text / --card-border | hover, disabled | outline |
| 3555 | ReservaModal | 'Descartar' | {() => { setShowDiscard(false); discardPendin | #ef4444 / branco (hover #dc2626) | hover, disabled | destructive |
| 3559 | ReservaModal | 'Fechar' | {() => setViewPagamento(null)} | --surface / --text / --card-border | hover, disabled | outline |
| 3672 | ReservaModal | 'Pagamento' | {() => { setAcoesOpen(false); setAbaView('pag | #FFFFFF / var(--l-fg) / 1px solid #D5DAE1 | hover, focus, disabled, disabled (prop) | secondary |
| 3678 | ReservaModal | 'Finalizar' | {() => { setAcoesOpen(false); pernoite.onFina | var(--gv-hosp) / #FFFFFF / 0 | hover, focus, disabled | primary |
| 3688 | ReservaModal | 'Voucher' | {() => { setAcoesOpen(false); handleVoucherCl | none / var(--ink) / 0 | hover, disabled, disabled (prop) | ghost |
| 3692 | ReservaModal | 'Editar diárias' | {() => { setAcoesOpen(false); setAbaView('dia | none / var(--ink) / 0 | hover, disabled | ghost |
| 3696 | ReservaModal | 'Editar pessoas' | {() => { setAcoesOpen(false); setAbaView('hos | none / var(--ink) / 0 | hover, disabled | ghost |
| 3699 | ReservaModal | 'Editar pagamentos' | {() => { setAcoesOpen(false); setAbaView('pag | none / var(--ink) / 0 | hover, disabled, disabled (prop) | ghost |
| 3705 | ReservaModal | 'Editar preços' | {() => { setAcoesOpen(false); setAbaView('res | none / var(--ink) / 0 | hover, disabled | ghost |
| 3710 | ReservaModal | 'Adicionar consumo' | {() => { setAcoesOpen(false); pernoite.onAdic | none / var(--ink) / 0 | hover, disabled | ghost |
| 3715 | ReservaModal | 'Acionar limpeza' | {() => { setAcoesOpen(false); pernoite.onAcio | none / var(--ink) / 0 | hover, disabled | ghost |
| 3722 | ReservaModal | 'Cancelar pernoite' | {() => { setAcoesOpen(false); pernoite.onCanc | oklch(0.55 0.19 25) / var(--danger) / 0 | hover, disabled | destructive |
| 3731 | ReservaModal | 'Opções' | {() => setAcoesOpen((v) => !v)} | none / var(--ink) / 0 | hover, disabled, active | ghost |
| 3744 | ReservaModal | 'Voucher' | {() => { setAcoesOpen(false); handleVoucherCl | none / var(--ink) / 0 | hover, disabled, disabled (prop) | ghost |
| 3749 | ReservaModal | 'Marcar como ausente' | {() => { setAcoesOpen(false); setBalao({ tipo | none / var(--ink) / 0 | hover, disabled | ghost |
| 3755 | ReservaModal | 'Adicionar pagamento' | {() => { setAcoesOpen(false); setAbaView('pag | none / var(--ink) / 0 | hover, disabled, disabled (prop) | ghost |
| 3761 | ReservaModal | 'Editar reserva' | {abrirEdicaoReserva} | none / var(--ink) / 0 | hover, disabled | ghost |
| 3765 | ReservaModal | 'Cancelar reserva' | {() => { setAcoesOpen(false); setCancelMotivR | oklch(0.55 0.19 25) / var(--danger) / 0 | hover, disabled | destructive |
| 3772 | ReservaModal | 'Opções' | {() => setAcoesOpen((v) => !v)} | none / var(--ink) / 0 | hover, disabled, active | ghost |
| 3777 | ReservaModal | 'Hospedar' | {(e) => { setAcoesOpen(false); setBalao({ tip | gradiente / #fff / 0 | disabled, disabled (prop) | primary |
| 3786 | ReservaModal | 'Gerando...' / 'Voucher' | {handleVoucherClick} | var(--cell) / var(--ink) / 0 | hover, focus, disabled, disabled (prop) | secondary |
| 3867 | ReservaModal | 'Salvar observação' | {handleSaveObs} | var(--cell) / var(--ink) / 0 | disabled (prop) | primary |
| 3927 | ReservaModal | 'Finalizar Limpeza' | {() => limpezaBtnInfo.onFinalizar()} | var(--cell) / var(--ink) / 0 | disabled | secondary |
| 3928 | ReservaModal | 'Cancelar' | {(e) => { setCancelMotivRes(''); setBalao({ t | var(--cell) / #a32c2c / 0 | disabled | destructive (dúvida: confirmar o que cancela) |
| 3929 | ReservaModal | 'Rejeitar' | {async () => { setSaving(true); try { await o | var(--cell) / #a32c2c / 0 | disabled, disabled (prop) | destructive |
| 3930 | ReservaModal | 'Aprovar' | {async () => { if (onAprovarSolicitacao) { on | gradiente / #fff / 0 | disabled, disabled (prop) | primary |
| 3936 | ReservaModal | {tr('Voltar')} | {handleClose} | var(--cell) / var(--ink) / 0 | - | ghost |
| 3940 | ReservaModal | {rotulo} | {() => { if (showAdjPreco) setShowAdjPreco(fa | sem classe própria (herda/estilo do container) | - | secondary |
| 3944 | ReservaModal | {tr('Fechar')} | {handleClose} | var(--cell) / var(--ink) / 0 | hover | ghost |
| 4041 | ReservaModal | 'Registrar pagamento' | {() => setPagInline(true)} | gradiente / #fff / 0 | disabled, disabled (prop) | primary |
| 4069 | ReservaModal | {tr('Voltar')} | {handleClose} | var(--cell) / var(--ink) / 0 | hover | ghost |
| 4078 | ReservaModal | {tr('Fechar')} | {handleClose} | var(--cell) / var(--ink) / 0 | hover | ghost |
| 4160 | ReservaModal | {label} | {() => trocaAba(k)} | var(--thumb) / var(--brand) / 0 | hover, focus | alternador: secondary selecionado / ghost, aria-pressed |
| 4246 | ReservaModal | {fmtDataHoraPag(p.dataRegistro)} / 'Cancelado' / 'Responsáve | {() => setViewPagamento(p)} | var(--border) / var(--l-muted-fg) / 0 | hover, focus | exceção (linha, célula ou cartão) |
| 4270 | ReservaModal | 'Adicionar pagamento' | {() => { setAcoesOpen(false); setEditActiveTa | var(--lt-principal) / #fff / 0 | hover, focus | secondary |
| 4307 | ReservaModal | 'Finalizar Limpeza' | {() => limpezaBtnInfo.onFinalizar()} | - / - / 1px solid transparent | disabled, disabled (prop) | secondary |
| 4338 | ReservaModal | {a.icon} / {a.label} | {() => { setAcoesOpen(false); a.onClick(); }} | oklch(0.55 0.19 25) / var(--danger) / 0 | hover, disabled | destructive |
| 4348 | ReservaModal | 'Opções' | {() => setAcoesOpen((v) => !v)} | none / var(--ink) / 0 | hover, disabled, active | ghost |
| 4355 | ReservaModal | 'Cancelar' | {(e) => { setCancelMotivRes(''); setBalao({ t | var(--cell) / var(--danger) / rgba(239,68,68,0.25) | disabled, hover | destructive |
| 4359 | ReservaModal | 'Aprovar' | {async () => { if (onAprovarSolicitacao) { on | #0f172a / #fff / #0f172a | disabled, hover, disabled (prop) | primary |
| 4362 | ReservaModal | 'Rejeitar' | {async () => { setSaving(true); try { await o | var(--cell) / var(--danger) / rgba(239,68,68,0.25) | disabled, hover, disabled (prop) | destructive |
| 4369 | ReservaModal | 'Gerando...' / 'Voucher' | {handleVoucherClick} | rgba(245,158,11,0.12) / #b45309 / rgba(245,158,11,0.3) | disabled, hover, disabled (prop) | secondary |
| 4384 | ReservaModal | 'Apenas esta reserva' | {() => { setShowVoucherScope(false); requestV | --surface / --text / --card-border | hover, disabled | secondary |
| 4387 | ReservaModal | 'Grupo' / ' ({{count}} apt{{v1}})' / ' : ' / ' }) : ' | {() => { setShowVoucherScope(false); onVouche | --l-primary / branco (hover opacity .9) | hover, disabled | primary |
| 4402 | ReservaModal | 'Sem consumos' | {() => { setShowVoucherChoice(false); handleD | --surface / --text / --card-border | hover, disabled | secondary |
| 4405 | ReservaModal | 'Com consumos' | {() => { setShowVoucherChoice(false); handleD | --l-primary / branco (hover opacity .9) | hover, disabled | primary |
| 4420 | ReservaModal | 'Cancelar' | {() => setConfirmRemovePessoa(null)} | --surface / --text / --card-border | hover, disabled | outline |
| 4421 | ReservaModal | 'Remover' | {() => { handleRemovePessoa(confirmRemovePess | #ef4444 / branco (hover #dc2626) | hover, disabled | destructive |
| 4452 | ReservaModal | 'Fechar' | {() => setViewPagamento(null)} | --surface / --text / --card-border | hover, disabled | outline |
| 4534 | ReservaModal | 'Continuar editando' | {() => setShowDiscard(false)} | --surface / --text / --card-border | hover, disabled | outline |
| 4535 | ReservaModal | 'Descartar' | {handleDiscard} | #ef4444 / branco (hover #dc2626) | hover, disabled | destructive |
| 4737 | ListaDia | # / 'Grupo' | {() => onAbrirGrupo?.(b.gid)} | none / - / 0 | hover, disabled, disabled (prop) | secondary |
| 4769 | LbTopo | {tr('Fechar')} | {onClose} | var(--cell) / var(--ink) / 0 | hover, focus | ghost |
| 4780 | LbLinhaReserva | 'quarto' / {r.titularNome} / {fmtDiaMes(r.dataInicio)} / → / | {onClick} | var(--border) / inherit / 0 | hover, focus | exceção (linha, célula ou cartão) |
| 4800 | LbLinhaDia | {r.titularNome} / {fmtDiaMes(r.dataInicio)} / → / {fmtDiaMes | {onClick} | none / var(--ink) / 0 | hover, focus, active | exceção (linha, célula ou cartão) |
| 4830 | HojeLateral | {tr('Fechar')} | {onFechar} | var(--cell) / var(--ink) / 0 | hover, focus | ghost |
| 4879 | LbAbas | {rot} | {() => onAba(k)} | none / var(--ink) / transparent | hover, focus | alternador: secondary selecionado / ghost, aria-pressed |
| 4894 | LbBusca | {tr('Limpar busca')} | {() => onChange('')} | none / var(--st-mudo) / none | hover | ghost |
| 4918 | Paginacao | {tr('Página anterior')} | {() => onIr(pagina - 1)} | var(--l-card) / var(--l-muted-fg) / 1px solid var(--l-border) | hover, disabled, disabled (prop) | secondary |
| 4923 | Paginacao | {tr('Próxima página')} | {() => onIr(pagina + 1)} | var(--l-card) / var(--l-muted-fg) / 1px solid var(--l-border) | hover, disabled, disabled (prop) | secondary |
| 4935 | TopoDiscreto | {tr('Voltar ao calendário')} | {onClose} | var(--danger) / #fff / transparent | hover | ghost |
| 5021 | DetalhePagamento | {tr('Voltar')} | {onVoltar} | #dc2626 / #fff / none | hover | ghost |
| 5048 | DetalhePagamento | 'Ver comprovante' | {() => arquivoApi.abrir(path)} | var(--l-secondary) / var(--l-fg) / 1px solid var(--l-border) | hover | secondary |
| 5302 | GrupoDetalheModal | 'Cancelar' | {() => setPerAberto(false)} | var(--cell) / var(--ink) / 0 | disabled | outline |
| 5303 | GrupoDetalheModal | 'Salvando…' / 'Salvar período' | {salvarPeriodo} | gradiente / #fff / 0 | disabled, disabled (prop) | primary |
| 5327 | GrupoDetalheModal | 'Apt.' / {fmtRoom(r.quarto)} / {tp ? ` · ${rotuloTipo(tp)}`  | {() => onSelectReserva(r)} | none / var(--ink) / 0 | hover | exceção (linha, célula ou cartão) |
| 5361 | GrupoDetalheModal | {tr('Voltar')} | {() => setPerAberto(false)} | var(--cell) / var(--ink) / 0 | - | ghost |
| 5366 | GrupoDetalheModal | {rot} | {() => trocaAba(k)} | sem classe própria (herda/estilo do container) | - | secondary |
| 5371 | GrupoDetalheModal | {tr('Fechar')} | {onClose} | var(--cell) / var(--ink) / 0 | hover | ghost |
| 5383 | GrupoDetalheModal | {rot} | {() => setPerModo(m)} | var(--l-card, #fff) / var(--l-fg) / 0 | - | alternador: secondary selecionado / ghost, aria-pressed |
| 5421 | GrupoDetalheModal | 'Adicionar período' | {() => { setPerAberto(false); onNovaReservaGr | none / var(--l-fg) / 1px dashed #C9D0D9 | hover | secondary |
| 5451 | GrupoDetalheModal | 'Cancelar' | {() => setNomeEdit(null)} | none / rgb(var(--blue)) / 0 | hover | outline |
| 5452 | GrupoDetalheModal | 'Salvar' | {salvarNome} | none / rgb(var(--blue)) / 0 | hover | primary |
| 5507 | GrupoDetalheModal | 'Registrar pagamento' | {() => setPagAberto(true)} | gradiente / #fff / 0 | disabled, disabled (prop) | primary |
| 5524 | GrupoDetalheModal | '← Voltar' | {onClose} | --surface / --text / --card-border | hover, disabled | outline |
| 5535 | GrupoDetalheModal | {tr('Fechar')} | {onClose} | var(--cell) / var(--ink) / 0 | hover | ghost |
| 5541 | GrupoDetalheModal | 'Pagamento' | {() => setPagAberto(true)} | var(--surface) / var(--l-primary) / color-mix(in srgb, var(--violet) | hover, disabled | secondary |
| 5545 | GrupoDetalheModal | 'Nova reserva' | {() => onNovaReservaGrupo(gid, periodoUnico)} | var(--surface) / var(--text) / 1px solid var(--border) | hover, disabled | secondary |
| 5550 | GrupoDetalheModal | 'Responsável' | {() => setNomeEdit(grupo.descricao ?? '')} | var(--surface) / var(--text) / 1px solid var(--border) | hover, disabled | secondary |
| 5639 | GrupoDetalheModal | 'Cancelar' | {() => setNomeEdit(null)} | --surface / --text / --card-border | hover, disabled | outline |
| 5640 | GrupoDetalheModal | 'Salvar' | {salvarNome} | --l-primary / branco (hover opacity .9) | hover, disabled | primary |
| 5732 | GruposModal | {rot} | {() => setSituacao(k)} | sem classe própria (herda/estilo do container) | - | secondary |
| 5751 | GruposModal | {nomeGrupo(g)} / 'Grupo #' / {g.grupo_id} / · / {qtd} / 'apa | {() => setDetalhe(g)} | none / var(--ink) / 0 | hover, focus, active | exceção (linha, célula ou cartão) |
| 5772 | GruposModal | 'Fechar' | {onClose} | --surface / --text / --card-border | hover, disabled | outline |
| 5788 | GruposModal | {tr('Fechar')} | {onClose} | var(--cell) / var(--ink) / 0 | hover | ghost |
| 5881 | RoomModal | {label} | {() => changeModo(id)} | sem classe própria (herda/estilo do container) | - | secondary |
| 5886 | RoomModal | {tr('Mês anterior')} | {() => shiftMonth(-1)} | sem classe própria (herda/estilo do container) | - | ghost |
| 5888 | RoomModal | {tr('Próximo mês')} | {() => shiftMonth(1)} | sem classe própria (herda/estilo do container) | - | ghost |
| 5915 | RoomModal | {label} | {() => changeModo(id)} | var(--l-primary) / var(--l-primary-fg) / none | hover | alternador: secondary selecionado / ghost, aria-pressed |
| 5925 | RoomModal | {tr('Mês anterior')} | {() => shiftMonth(-1)} | transparent / var(--l-muted-fg) / 1px solid var(--border) | hover, disabled | ghost |
| 5927 | RoomModal | {tr('Próximo mês')} | {() => shiftMonth(1)} | transparent / var(--l-muted-fg) / 1px solid var(--border) | hover, disabled | ghost |
| 5974 | BuscaFechar | {tr('Fechar busca')} | {() => { onLimpar(); document.activeElement?. | sem classe própria (herda/estilo do container) | - | ghost |
| 6038 | StatusFilterModal | {rot} | {() => setStatus(k)} | sem classe própria (herda/estilo do container) | - | secondary |
| 6174 | OrcamentoDetailModal | '← Voltar' | {onClose} | --surface / --text / --card-border | hover, disabled | outline |
| 6175 | OrcamentoDetailModal | 'Baixar PDF' | {handleDownload} | color-mix(in srgb, #ef4444 12%,  / #ef4444 / 1px solid #ef4444 | hover | secondary |
| 6285 | OrcamentoDetailModal | 'Ver reserva →' | {() => onSelectReserva(r)} | sem classe própria (herda/estilo do container) | - | secondary |
| 6547 | OrcamentosModal | 'Novo' | {() => setShowCreate(true)} | var(--l-primary) / var(--l-primary-fg) / var(--l-primary) | hover, active | primary |
| 6569 | OrcamentosModal | {orc.nome_solicitante} / 'às' / 'hospedagem' / ' : ' / {fmtB | {() => setOrcAberto(orcAberto === orc.id ? nu | color-mix(in oklch, var(--l-prim / var(--l-muted-fg) / 0 | hover, focus | exceção (linha, célula ou cartão) |
| 6663 | OrcamentosModal | {orc.nome_solicitante} / ')}>{tr(' / ')}>{tr(' / {orc.data_h | {() => (dirOrc ? setOrcAberto(orcAberto === o | transparent / - / none | hover | exceção (linha, célula ou cartão) |
| 6688 | OrcamentosModal | {tr('Ações')} | {(e) => { e.stopPropagation(); setOpenMenuId( | color-mix(in srgb, var(--violet) / var(--violet) / var(--violet) | hover | ghost |
| 6698 | OrcamentosModal | 'Editar' | {(e) => { setOpenMenuId(null); openEditOrc(e, | none / var(--text) / none | hover, disabled | ghost |
| 6701 | OrcamentosModal | 'Gerar PDF' | {(e) => { setOpenMenuId(null); handleVoucher( | none / var(--text) / none | hover, disabled | ghost |
| 6705 | OrcamentosModal | 'Excluir' | {(e) => { setOpenMenuId(null); openCancelOrc( | none / #ef4444 / none | hover, disabled | destructive |
| 6819 | OrcamentosModal | {tr("Gerar PDF")} | {() => handleVoucher(ev, orc)} | gradiente / #fff / 0 | disabled | primary |
| 6912 | OrcamentosModal | 'Cancelar' | {fecharEdicao} | --surface / --text / --card-border | hover, disabled | outline |
| 6913 | OrcamentosModal | 'Salvar' | {handleSaveEditNome} | --l-primary / branco (hover opacity .9) | hover, disabled, disabled (prop) | primary |
| 6931 | OrcamentosModal | {tr('Remover')} | {() => setEditHosp((l) => l.filter((x) => x.k | none / var(--soft) / 0 | hover | ghost (ícone de remover; dúvida 5) |
| 6966 | OrcamentosModal | {tr('Remover')} | {() => setHosp(h.key, { pessoas: h.pessoas.fi | none / var(--soft) / 0 | hover | ghost (ícone de remover; dúvida 5) |
| 6970 | OrcamentosModal | 'Adicionar pessoa' | {() => setHosp(h.key, { pessoas: [...h.pessoa | none / var(--l-primary) / 0 | hover, disabled, focus | secondary |
| 6974 | OrcamentosModal | 'Adicionar apartamento' | {addApto} | none / var(--l-primary) / 0 | hover, disabled, focus | secondary |
| 7052 | SolicitacoesModal | {fmtDiaMes(r.dataInicio)} / → / {fmtDiaMes(r.dataFim)} / · / | {() => onSelectReserva(r)} | var(--border) / inherit / 0 | hover, focus | exceção (linha, célula ou cartão) |
| 7075 | SolicitacoesModal | 'Aprovar' | {() => onAprovar(membros, gid, membros[0].tit | var(--l-primary) / var(--l-primary-fg) / 0 | - | primary |
| 7125 | SolicitacoesModal | 'Aprovar grupo' | {() => onAprovar(membros, gid, membros[0].tit | #0f172a / #fff / #0f172a | disabled, hover | primary |
| 7184 | AptosMulti | ' : txt // tr(' | {() => setOpen((o) => !o)} | none / var(--soft) / 0 | disabled, disabled (prop) | exceção (chip, seletor ou título) |
| 7197 | AptosMulti | {fmtRoom(r)} / · / 'Livre' / 'Ocupado' | {() => alternar(r)} | none / var(--ink) / 0 | hover, disabled, disabled (prop) | exceção (linha, célula ou cartão) |
| 7207 | AptosMulti | 'Concluir ({{n}})' / 'Concluir' | {() => setOpen(false)} | sem classe própria (herda/estilo do container) | - | primary |
| 7310 | RoomCombobox | 'Selecionar quartos ({{n}})' / 'Selecionar quartos' | {() => setOpen(false)} | none / var(--l-primary) / none | hover, focus, disabled | secondary |
| 7321 | RoomCombobox | 'flex' / 'center' / 'Apartamento' / 'transform 0.18s' / 'rot | {() => { if (!disabled && !loading) setOpen(( | var(--nr-fundo) / var(--nr-fg) / 1px solid var(--nr-campo) | focus, hover, disabled (prop) | exceção (linha, célula ou cartão) |
| 7334 | RoomCombobox | X | {(e) => { e.stopPropagation(); if (singleSele | none / var(--text-2) / none | hover | ghost (ícone de remover; dúvida 5) |
| 7373 | ChipsApartamentos | {fmtRoom(q)} | {() => alternar(q)} | rgb(var(--blue) / 0.9) / #fff / - | disabled (prop) | exceção (chip, seletor ou título) |
| 7425 | SemCadastroHospedesPicker | − | {() => onChange(montar(criancasAtuais.slice(0 | sem classe própria (herda/estilo do container) | disabled (prop) | ghost |
| 7427 | SemCadastroHospedesPicker | + | {() => onChange(montar([...criancasAtuais, no | sem classe própria (herda/estilo do container) | disabled (prop) | ghost |
| 7703 | RoomHospedesPicker | 'Voltar' | {() => setPending(null)} | none / var(--ink) / none | hover | ghost |
| 7758 | RoomHospedesPicker | 'Cancelar' | {() => setPending(null)} | var(--cell) / var(--ink) / 0 | hover | outline |
| 7759 | RoomHospedesPicker | 'Adicionar' / → | {confirmAdd} | gradiente / #fff / 0 | hover, disabled (prop) | primary |
| 7765 | RoomHospedesPicker | 'Só o titular' | {confirmPessoaOnly} | var(--cell) / var(--ink) / 0 | hover | outline |
| 7766 | RoomHospedesPicker | 'Adicionar →' | {confirmAdd} | gradiente / #fff / 0 | hover | primary |
| 7809 | RoomHospedesPicker | {tr('Remover {{nome}}', { nome: h.nome })} | {() => rem(h.id)} | transparent / #b42318 / 0 | hover | ghost (ícone de remover; dúvida 5) |
| 7841 | RoomHospedesPicker | {tr('Tornar titular')} | {() => onChange([h, ...value.filter((x) => x. | none / #f5b301 / 0 | hover, active, disabled | ghost |
| 7844 | RoomHospedesPicker | {tr('Remover {{nome}}', { nome: h.nome })} | {() => rem(h.id)} | transparent / #b42318 / 0 | hover | ghost (ícone de remover; dúvida 5) |
| 7866 | RoomHospedesPicker | X | {() => rem(h.id)} | none / var(--text-2) / none | hover | ghost (ícone de remover; dúvida 5) |
| 8571 | CreateModal | {tr('Remover empresa')} | {() => setEmpresaHosp(null)} | var(--cell) / var(--ink) / 0 | hover | ghost (ícone de remover; dúvida 5) |
| 8576 | CreateModal | {e.nome} | {() => escolherEmpresa(e)} | none / var(--ink) / 0 | hover | exceção (linha, célula ou cartão) |
| 8680 | CreateModal | {tr('Editar pagamento')} | {() => editarPag(pg)} | transparent / #b42318 / 0 | hover | ghost (ícone de remover; dúvida 5) |
| 8684 | CreateModal | {tr('Remover pagamento')} | {() => remover(pg)} | transparent / #b42318 / 0 | hover | ghost (ícone de remover; dúvida 5) |
| 8742 | CreateModal | 'Confirmar' | {() => { const entry = { _localId: Date.now() | rgb(var(--blue)) / #fff / 0 | disabled, hover, disabled (prop) | primary |
| 8762 | CreateModal | 'Adicionar pagamento' | {() => { setNovoPag(chave); setPgNome(nomePad | var(--cell) / var(--ink) / 0 | disabled, hover, disabled (prop) | secondary |
| 8886 | CreateModal | '+ Adicionar pagamento' | {onPagar} | none / var(--l-primary) / none | hover, focus, disabled, disabled (prop) | secondary |
| 9133 | CreateModal | 'Voltar' | {() => { setStep((s) => s - 1); if (step ===  | var(--nr-fundo) / var(--nr-fg) / 1px solid var(--nr-campo) | hover | outline |
| 9141 | CreateModal | 'Continuar' | {step === (PAGS_STEP // PAG_STEP // SUMMARY_S | var(--nr-pri) / #fff / 0 | hover, disabled, disabled (prop) | primary |
| 9146 | CreateModal | 'Criar pernoite' / 'Criar solicitação' / 'Gerar orçamento' / | {handleSave} | var(--nr-pri) / #fff / 0 | hover, disabled, disabled (prop) | primary |
| 9191 | CreateModal | {o.titulo} / {o.desc} | {() => { setTipo(o.v); if (o.v !== 'grupo') { | var(--sel-fundo) / rgb(var(--blue)) / 2px solid var(--nr-pri) | hover, focus | exceção (linha, célula ou cartão) |
| 9207 | CreateModal | {o.titulo} / {o.desc} | {() => setPeriodoMode(o.v)} | var(--sel-fundo) / rgb(var(--blue)) / 2px solid var(--nr-pri) | hover, focus | exceção (linha, célula ou cartão) |
| 9339 | CreateModal | − | {() => setIdadesCriancas((l) => l.slice(0, -1 | sem classe própria (herda/estilo do container) | disabled (prop) | ghost |
| 9341 | CreateModal | + | {() => setIdadesCriancas((l) => [...l, 0])} | sem classe própria (herda/estilo do container) | disabled (prop) | ghost |
| 9423 | CreateModal | {tr('Remover empresa')} | {() => setEmpresaHosp(null)} | var(--cell) / var(--ink) / 0 | hover | ghost (ícone de remover; dúvida 5) |
| 9432 | CreateModal | {e.nome} | {() => escolherEmpresa(e)} | none / var(--ink) / 0 | hover | exceção (linha, célula ou cartão) |
| 9536 | CreateModal | {tr('Apartamento anterior')} | {() => setHospIdx(idx - 1)} | var(--cell) / var(--ink) / 0 | disabled, disabled (prop) | secondary |
| 9538 | CreateModal | 'Próximo quarto' | {() => setHospIdx(idx + 1)} | var(--cell) / var(--ink) / 0 | disabled, disabled (prop) | primary |
| 9604 | CreateModal | {tr('Remover período {{n}}', { n: i + 1 })} | {() => setPeriodos((ps) => ps.filter((_, j) = | transparent / #b42318 / 0 | hover, disabled | ghost (ícone de remover; dúvida 5) |
| 9618 | CreateModal | 'Adicionar período' | {() => setPeriodos((ps) => [...ps, novoPeriod | var(--cell) / var(--ink) / 0 | disabled, hover | secondary |
| 10144 | CreateModal | '+ Registrar pagamento' | {() => setShowPagModal(true)} | none / #fff / none | hover, focus, disabled, disabled (prop) | secondary |
| 10159 | CreateModal | '+ Registrar pagamento' | {() => setShowPagModal(true)} | none / var(--l-primary) / none | hover, focus, disabled, disabled (prop) | secondary |
| 10304 | CreateModal | {aberto ? tr('Ocultar detalhes') : tr('Mostrar detalhes')} | {() => setRoomOpen((prev) => ({ ...prev, [rKe | none / var(--text-2) / none | hover | exceção (chip, seletor ou título) |
| 10320 | CreateModal | 'Desconto aplicado' / '+ Desconto' | {() => setAdjModalKey(rKey)} | none / var(--l-primary) / none | hover, focus, disabled, disabled (prop) | secondary |
| 10402 | CreateModal | '+ Adicionar observação' | {() => setObsOpen((prev) => ({ ...prev, [rKey | none / var(--l-primary) / none | hover, focus, disabled | secondary |
| 11528 | BookingCalendar | X | {() => { setSearchTerm(''); setShowSearchDrop | none / var(--st-mudo) / none | hover | ghost |
| 11548 | BookingCalendar | {novoRotulo} | {abrirNova} | gradiente / #fff / 0 | hover, focus | primary |
| 11581 | BookingCalendar | 'Grupos' | {() => { setGrupoInicial(null); setShowGrupos | sem classe própria (herda/estilo do container) | - | outline |
| 11584 | BookingCalendar | 'Por status' | {() => { const [key, label] = STATUS_FILTER_O | sem classe própria (herda/estilo do container) | - | outline |
| 11597 | BookingCalendar | {tr('Anterior')} | {() => andar(-1)} | transparent / inherit / none | hover | ghost |
| 11598 | BookingCalendar | {monthLabel} | {() => { setPickerYear(viewDate.getFullYear() | none / var(--ink) / none | hover | exceção (chip, seletor ou título) |
| 11601 | BookingCalendar | {tr('Próximo')} | {() => andar(1)} | transparent / inherit / none | hover | ghost |
| 11605 | BookingCalendar | ChevronLeft | {() => setPickerYear((y) => y - 1)} | var(--cell) / var(--ink) / 0 | hover, focus | ghost |
| 11607 | BookingCalendar | ChevronRight | {() => setPickerYear((y) => y + 1)} | var(--cell) / var(--ink) / 0 | hover, focus | ghost |
| 11613 | BookingCalendar | {m} | {() => { const d = new Date(pickerYear, i, 1) | rgb(var(--blue)) / #fff / var(--l-primary) | hover, focus | alternador: secondary selecionado / ghost, aria-pressed |
| 11637 | BookingCalendar | 'Hoje' | {goToToday} | gradiente / var(--ink) / 0 | hover | secondary |
| 11639 | BookingCalendar | 'Grupos' | {() => { setGrupoInicial(null); setShowGrupos | gradiente / var(--ink) / 0 | hover | outline |
| 11650 | BookingCalendar | {s.ic} / {s.rot} / {s.n > 0 && <SinoContagem n={s.n} />} | {s.on} | rgb(var(--blue) / 0.88) / #fff / 0 | hover, focus | alternador: secondary selecionado / ghost, aria-pressed |
| 11657 | BookingCalendar | 'linha' | {() => setFiltroAberto((v) => !v)} | var(--pine) / var(--ink) / 0 | - | ghost |
| 11665 | BookingCalendar | 'Linha do tempo' | {() => escolherVisao('linha')} | sem classe própria (herda/estilo do container) | - | alternador: secondary selecionado / ghost, aria-pressed |
| 11666 | BookingCalendar | 'Mês' | {() => escolherVisao('mes')} | sem classe própria (herda/estilo do container) | - | alternador: secondary selecionado / ghost, aria-pressed |
| 11738 | BookingCalendar | 'Cancelar' | {sairMulti} | none / var(--danger, #b42318) / 0 | hover, focus | outline (desfaz seleção, não exclui) |
| 11777 | BookingCalendar | {tr('Dia anterior')} | {() => shiftDay(-1)} | gradiente / var(--ink) / 0 | hover | ghost |
| 11784 | BookingCalendar | {tr('Próximo dia')} | {() => shiftDay(1)} | gradiente / var(--ink) / 0 | hover | ghost |
| 11838 | BookingCalendar | {fmtRoom(room)} | {multiSel ? undefined : () => setRoomModal({  | gradiente / var(--ink) / 0 | hover | exceção (linha, célula ou cartão) |
| 11860 | BookingCalendar | 'Cancelar' | {(e) => { e.stopPropagation(); if (selIni) li | none / #dc2626 / 0 | hover, focus | outline (desfaz seleção, não exclui) |
| 11995 | BookingCalendar | 'Adicionar Pagamento' | {() => setShowPagMultiploModal(true)} | var(--violet) / #fff / none | hover, disabled, disabled (prop) | primary |
| 12003 | BookingCalendar | 'Cancelar' | {exitSelectionMode} | none / var(--text-2) / none | hover | outline (desfaz seleção, não exclui) |
| 12020 | BookingCalendar | 'Fechar' | {exitSelectionMode} | --surface / --text / --card-border | hover, disabled | outline |
| 12079 | BookingCalendar | 'Ver grupo' | {() => { const gid = escolhaGrupo.reserva.gru | none / var(--l-fg, var(--text)) / 1px solid var(--border) | disabled, hover | secondary |
| 12089 | BookingCalendar | 'Ver reserva' | {() => { const r = escolhaGrupo.reserva; setE | rgb(var(--blue)) / #fff / transparent | disabled, hover | primary |
| 12099 | BookingCalendar | 'Nova Reserva' | {() => { setCreateInit({ room: null, start: n | var(--violet) / #fff / none | hover | primary |
| 12105 | BookingCalendar | 'Fechar' / 'Mais opções' | {() => setFloatExpanded((v) => !v)} | color-mix(in srgb, var(--violet) / var(--violet) / none | hover | ghost |
| 12118 | BookingCalendar | 'Filtrar Status' | {() => setShowStatusFilter((v) => !v)} | color-mix(in srgb, var(--violet) / var(--violet) / none | hover | outline |
| 12128 | BookingCalendar | {label} | {() => { setStatusModalFilter({ key, label }) | none / var(--text) / none | hover | ghost |
| 12141 | BookingCalendar | 'Orçamentos' | {() => setShowOrcamentos(true)} | none / var(--text-2) / none | hover | outline |
| 12148 | BookingCalendar | 'Solicitações' | {() => setShowSolicitacoes(true)} | none / var(--text-2) / none | hover | outline |

### PaymentModal.jsx (compartilhado)
| Linha | Componente | Botão | Função | Cores atuais (fundo/texto/borda) | Estados existentes | Variante |
|---|---|---|---|---|---|---|
| 60 | DiscountModal | 'Cancelar' | {onClose} | --surface / --text / --card-border | hover, disabled | outline |
| 61 | DiscountModal | 'Aplicar' | {handleConfirm} | --l-primary / branco (hover opacity .9) | hover, disabled | primary |
| 65 | DiscountModal | 'Porcentagem' | {() => setTipo('porcentagem')} | rgba(139,92,246,.1) / var(--violet) / var(--violet) | hover | secondary |
| 70 | DiscountModal | 'Valor Fixo' | {() => setTipo('fixo')} | rgba(139,92,246,.1) / var(--violet) / var(--violet) | hover | secondary |
| 327 | PaymentModal | 'Cancelar' | {onClose} | --surface / --text / --card-border | hover, disabled | outline |
| 328 | PaymentModal | 'Salvando...' / 'Confirmar' | {handleConfirm} | --l-primary / branco (hover opacity .9) | hover, disabled, disabled (prop) | primary |
| 344 | PaymentModal | {tr('Ver')} | {() => arquivoApi.abrir(arquivoAtual)} | var(--surface) / var(--text-2) / 1px solid var(--border) | hover | secondary |
| 348 | PaymentModal | {tr('Remover')} | {() => setArquivoRemov(true)} | none / var(--text-2) / 1px solid transparent | hover | ghost (ícone de remover; dúvida 5) |
| 359 | PaymentModal | {tr('Cancelar')} | {() => { setArquivo(null); }} | none / var(--text-2) / 1px solid transparent | hover | secondary |
| 656 | PaymentModal | X | {() => setDesconto(null)} | none / #10b981 / none | hover | secondary |
| 661 | PaymentModal | 'Aplicar desconto' | {() => setShowDesc(true)} | none / var(--text-2) / 1.5px dashed var(--border) | hover | secondary |

### PriceAdjustmentModal.jsx (compartilhado)
| Linha | Componente | Botão | Função | Cores atuais (fundo/texto/borda) | Estados existentes | Variante |
|---|---|---|---|---|---|---|
| 233 | PriceAdjustmentModal | 'Voltar' | {() => setConfirmando(false)} | --surface / --text / --card-border | hover, disabled | outline |
| 234 | PriceAdjustmentModal | 'Confirmar' | {() => { onApply(result, { mode, sign, value: | --l-primary / branco (hover opacity .9) | hover, disabled | primary |
| 243 | PriceAdjustmentModal | 'Aplicar' | {() => setConfirmando(true)} | --l-primary / branco (hover opacity .9) | hover, disabled | primary |
| 246 | PriceAdjustmentModal | 'Cancelar' | {onClose} | --surface / --text / --card-border | hover, disabled | outline |
| 247 | PriceAdjustmentModal | 'Aplicar' | {() => setConfirmando(true)} | --l-primary / branco (hover opacity .9) | hover, disabled, disabled (prop) | primary |
| 256 | PriceAdjustmentModal | {rot} | {() => setSign(k)} | var(--text) / var(--surface) / none | hover, disabled (prop) | secondary |
| 269 | PriceAdjustmentModal | {mode === key && <Check size={11} />} / {modeLabel(key, sign | {() => { setMode(key); setValue(''); }} | color-mix(in srgb, var(--text) 5 / var(--text) / var(--text) | hover | secondary |
| 292 | PriceAdjustmentModal | {rot} | {() => setAlcance(k)} | var(--text) / var(--surface) / none | hover | secondary |

### DatePicker, TimePicker, Modal, Notification (compartilhados, proposta: não recolorir)

| Arquivo:linha | Botão | Cores | Variante equivalente |
|---|---|---|---|
| DatePicker.jsx:358, 368 | setas anterior/próximo | `.nav` | ghost |
| DatePicker.jsx:359 | título do mês/ano | `.headBtn` | ghost |
| DatePicker.jsx:413, 429, 441 | dia, mês, ano | `.day`, `.smCell` | exceção (célula) |
| DatePicker.jsx:500 | limpar | `.clear` | ghost |
| TimePicker.jsx:68 | item da roda | `.rodaItem` | exceção |
| TimePicker.jsx:172-185 | mais/menos hora e minuto | `.passo` | ghost |
| TimePicker.jsx:187 | OK | `.timeOk` | primary |
| Modal.jsx:20, 43 | fechar | `.gavetaFechar`, `.close` | ghost |
| Notification.jsx:64 | fechar aviso | `.fechar` | ghost |
