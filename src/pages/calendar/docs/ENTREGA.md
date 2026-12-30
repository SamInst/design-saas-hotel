# Entrega

## Descrição do pull request

**refactor(calendar): organiza o calendário e padroniza as cores dos botões**

- Separa o calendário em constants, utils, hooks, components, shared e styles; a página passa a ser `CalendarPage`.
- Adiciona tokens `--btn-*` (paleta de vidro atual) e `CalendarButton` com as variantes primary, secondary, outline, ghost e destructive.
- Cores novas só no tema claro e só no calendário; Recepção e Cadastros mantêm as atuais.
- Sem dependências novas e sem mudança de API ou de datas.
- Verificação: `npm run build`; CSS gerado idêntico ao original até o commit 4; 10 fluxos comparados por captura em Chrome headless com API simulada. O projeto não tem lint nem testes.
- Testar manualmente: criar, editar, hospedar, pagar e cancelar reservas; grupos; orçamentos; abrir reserva pela Recepção.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

## Árvore

```
src/components/ui/CalendarButton.jsx
src/components/ui/temaCalendario.js
src/pages/calendar/BookingCalendar.module.css
src/pages/calendar/CalendarPage.jsx
src/pages/calendar/components/apartamento/RoomModal.jsx
src/pages/calendar/components/grade/CalendarioMes.jsx
src/pages/calendar/components/grupos/grupos.jsx
src/pages/calendar/components/listas/StatusFilterModal.jsx
src/pages/calendar/components/listas/listas.jsx
src/pages/calendar/components/orcamentos/OrcamentoDetailModal.jsx
src/pages/calendar/components/orcamentos/OrcamentosModal.jsx
src/pages/calendar/components/solicitacoes/SolicitacoesModal.jsx
src/pages/calendar/constants/calendarConstants.js
src/pages/calendar/docs/PLANO.md
src/pages/calendar/docs/PROMPT.md
src/pages/calendar/docs/TODO.md
src/pages/calendar/hooks/useCalendarPage.js
src/pages/calendar/hooks/useReservasDoDia.js
src/pages/calendar/shared/CreateModal/CreateModal.jsx
src/pages/calendar/shared/CreateModal/useCreateModal.js
src/pages/calendar/shared/ReservaModal/ReservaModal.jsx
src/pages/calendar/shared/ReservaModal/useReservaModal.js
src/pages/calendar/shared/balao.jsx
src/pages/calendar/shared/comum.jsx
src/pages/calendar/shared/gerarVoucherReserva.js
src/pages/calendar/shared/index.js
src/pages/calendar/shared/janelas/janelas.jsx
src/pages/calendar/shared/pagamento.jsx
src/pages/calendar/shared/pickers/pickers.jsx
src/pages/calendar/styles/01-base.css
src/pages/calendar/styles/02-status-badges.css
src/pages/calendar/styles/03-periodo-mode-tabs.css
src/pages/calendar/styles/04-payment-section.css
src/pages/calendar/styles/05-meta-line.css
src/pages/calendar/styles/06-reservamodal-mobile-responsive.css
src/pages/calendar/styles/07-resultados-da-busca-dentro.css
src/pages/calendar/styles/08-nova-reserva-destacada-no.css
src/pages/calendar/styles/09-box-esquerda-todo-titulo.css
src/pages/calendar/styles/10-nova-reserva-abas-passos.css
src/pages/calendar/styles/11-edicao-dentro-da-gaveta.css
src/pages/calendar/styles/12-valor-de-cada-reserva.css
src/pages/calendar/styles/13-abas-da-view-da.css
src/pages/calendar/styles/14-selecao-multipla-faixa-em.css
src/pages/calendar/utils/dateUtils.js
src/pages/calendar/utils/formatters.js
src/pages/calendar/utils/reservaUtils.js
src/styles/tokens.css
```

## Botões e variantes (231)

- ghost: 85
- primary: 41
- outline: 44
- secondary: 34
- visao === 'linha' ? 'secondary' : 'ghost': 1
- visao === 'mes' ? 'secondary' : 'ghost': 1
- modo === id ? 'secondary' : 'ghost': 1
- perModo === m ? 'secondary' : 'ghost': 1
- destructive: 15
- perigo ? 'destructive' : 'primary': 1
- a.danger ? 'destructive' : 'ghost': 1
- a.primary ? 'primary' : a.danger ? 'destructive' : 'ghost': 2
- tipo === 'porcentagem' ? 'secondary' : 'ghost': 1
- tipo === 'fixo' ? 'secondary' : 'ghost': 1
- sign === k && !signBloqueado ? 'secondary' : 'ghost': 1
- alcance === k ? 'secondary' : 'ghost': 1

| Arquivo:linha | Botão | Variante |
|---|---|---|
| CalendarPage.jsx:410 | 'Limpar busca') | ghost |
| CalendarPage.jsx:431 | (ícone) | primary |
| CalendarPage.jsx:464 | Grupos | outline |
| CalendarPage.jsx:467 | Por status | outline |
| CalendarPage.jsx:480 | 'Anterior') | ghost |
| CalendarPage.jsx:484 | 'Próximo') | ghost |
| CalendarPage.jsx:488 | 'Anterior') | ghost |
| CalendarPage.jsx:490 | 'Próximo') | ghost |
| CalendarPage.jsx:520 | Hoje | secondary |
| CalendarPage.jsx:522 | Grupos | outline |
| CalendarPage.jsx:540 | 'Filtros e visão') | outline |
| CalendarPage.jsx:548 | Linha do tempo | visao === 'linha' ? 'secondary' : 'ghost' |
| CalendarPage.jsx:549 | Mês | visao === 'mes' ? 'secondary' : 'ghost' |
| CalendarPage.jsx:621 | Cancelar | outline |
| CalendarPage.jsx:660 | 'Dia anterior') | ghost |
| CalendarPage.jsx:667 | 'Próximo dia') | ghost |
| CalendarPage.jsx:743 | Cancelar | outline |
| CalendarPage.jsx:878 | Adicionar Pagamento | primary |
| CalendarPage.jsx:886 | Cancelar | outline |
| CalendarPage.jsx:903 | Fechar | outline |
| CalendarPage.jsx:962 | Ver grupo | outline |
| CalendarPage.jsx:972 | Ver reserva | primary |
| CalendarPage.jsx:982 | Nova Reserva | primary |
| CalendarPage.jsx:988 | Fechar Mais opções | ghost |
| CalendarPage.jsx:1001 | Filtrar Status | outline |
| CalendarPage.jsx:1011 | (ícone) | ghost |
| CalendarPage.jsx:1024 | Orçamentos | outline |
| CalendarPage.jsx:1031 | Solicitações | outline |
| RoomModal.jsx:62 | 'Mês anterior') | ghost |
| RoomModal.jsx:64 | 'Próximo mês') | ghost |
| RoomModal.jsx:91 | (ícone) | modo === id ? 'secondary' : 'ghost' |
| RoomModal.jsx:101 | 'Mês anterior') | ghost |
| RoomModal.jsx:103 | 'Próximo mês') | ghost |
| grupos.jsx:70 | 'Voltar') | outline |
| grupos.jsx:97 | Ver comprovante | secondary |
| grupos.jsx:351 | Cancelar | outline |
| grupos.jsx:352 | Salvando… Salvar período | primary |
| grupos.jsx:410 | 'Voltar') | ghost |
| grupos.jsx:420 | 'Fechar') | ghost |
| grupos.jsx:432 | (ícone) | perModo === m ? 'secondary' : 'ghost' |
| grupos.jsx:470 | Adicionar período | secondary |
| grupos.jsx:500 | Cancelar | outline |
| grupos.jsx:501 | Salvar | primary |
| grupos.jsx:556 | Registrar pagamento | primary |
| grupos.jsx:573 | ← Voltar | outline |
| grupos.jsx:584 | 'Fechar') | ghost |
| grupos.jsx:590 | Pagamento | primary |
| grupos.jsx:594 | Nova reserva | secondary |
| grupos.jsx:599 | Responsável | secondary |
| grupos.jsx:688 | Cancelar | outline |
| grupos.jsx:689 | Salvar | primary |
| grupos.jsx:821 | Fechar | outline |
| grupos.jsx:837 | 'Fechar') | ghost |
| listas.jsx:108 | 'Fechar') | ghost |
| listas.jsx:169 | 'Fechar') | ghost |
| listas.jsx:233 | 'Limpar busca') | ghost |
| listas.jsx:244 | 'Página anterior') | ghost |
| listas.jsx:249 | 'Próxima página') | ghost |
| listas.jsx:261 | 'Voltar ao calendário') | ghost |
| StatusFilterModal.jsx:16 | 'Fechar busca') | ghost |
| OrcamentoDetailModal.jsx:91 | ← Voltar | outline |
| OrcamentoDetailModal.jsx:92 | Baixar PDF | secondary |
| OrcamentoDetailModal.jsx:202 | Ver reserva → | ghost |
| OrcamentosModal.jsx:255 | Novo | primary |
| OrcamentosModal.jsx:396 | 'Ações') | ghost |
| OrcamentosModal.jsx:406 | Editar | ghost |
| OrcamentosModal.jsx:409 | Gerar PDF | ghost |
| OrcamentosModal.jsx:413 | Excluir | destructive |
| OrcamentosModal.jsx:527 | (ícone) | primary |
| OrcamentosModal.jsx:620 | Cancelar | outline |
| OrcamentosModal.jsx:621 | Salvar | primary |
| OrcamentosModal.jsx:639 | 'Remover') | ghost |
| OrcamentosModal.jsx:674 | 'Remover') | ghost |
| OrcamentosModal.jsx:678 | Adicionar pessoa | secondary |
| OrcamentosModal.jsx:682 | Adicionar apartamento | secondary |
| SolicitacoesModal.jsx:85 | Aprovar | primary |
| SolicitacoesModal.jsx:135 | Aprovar grupo | secondary |
| balao.jsx:113 | Cancelar | outline |
| balao.jsx:114 | (ícone) | perigo ? 'destructive' : 'primary' |
| comum.jsx:66 | Remover | destructive |
| comum.jsx:227 | Cancelar | outline |
| comum.jsx:228 | Confirmar | primary |
| CreateModal.jsx:137 | 'Remover empresa') | ghost |
| CreateModal.jsx:246 | 'Editar pagamento') | ghost |
| CreateModal.jsx:250 | 'Remover pagamento') | ghost |
| CreateModal.jsx:308 | Confirmar | primary |
| CreateModal.jsx:328 | Adicionar pagamento | secondary |
| CreateModal.jsx:452 | + Adicionar pagamento | secondary |
| CreateModal.jsx:699 | Voltar | outline |
| CreateModal.jsx:707 | Continuar | primary |
| CreateModal.jsx:712 | Criar pernoite Criar solicitação Gerar orçamento C | primary |
| CreateModal.jsx:905 | − | ghost |
| CreateModal.jsx:907 | + | ghost |
| CreateModal.jsx:989 | 'Remover empresa') | ghost |
| CreateModal.jsx:1102 | 'Apartamento anterior') | ghost |
| CreateModal.jsx:1104 | Próximo quarto | secondary |
| CreateModal.jsx:1170 | 'Remover período n', n: i + 1 ) | ghost |
| CreateModal.jsx:1184 | Adicionar período | secondary |
| CreateModal.jsx:1710 | + Registrar pagamento | secondary |
| CreateModal.jsx:1725 | + Registrar pagamento | secondary |
| CreateModal.jsx:1886 | Desconto aplicado + Desconto | secondary |
| CreateModal.jsx:1968 | + Adicionar observação | secondary |
| janelas.jsx:46 | 'Fechar') | ghost |
| janelas.jsx:69 | 'Fechar') | ghost |
| janelas.jsx:131 | 'Fechar') | ghost |
| janelas.jsx:180 | a.title | a.danger ? 'destructive' : 'ghost' |
| janelas.jsx:190 | Opções | ghost |
| janelas.jsx:214 | a.title | a.primary ? 'primary' : a.danger ? 'destructive' : 'ghost' |
| janelas.jsx:224 | Opções | ghost |
| janelas.jsx:285 | 'Voltar ao calendário') | ghost |
| janelas.jsx:318 | 'Voltar') | ghost |
| janelas.jsx:325 | 'Fechar') | ghost |
| janelas.jsx:361 | 'Fechar') | ghost |
| pagamento.jsx:38 | Esconder detalhes Ver detalhes | ghost |
| pagamento.jsx:109 | Cancelar | outline |
| pagamento.jsx:110 | Confirmar | primary |
| pickers.jsx:70 | Concluir ({{n}}) Concluir | primary |
| pickers.jsx:173 | Selecionar quartos ({{n}}) Selecionar quartos | secondary |
| pickers.jsx:197 | 'Remover') | ghost |
| pickers.jsx:286 | − | ghost |
| pickers.jsx:288 | + | ghost |
| pickers.jsx:503 | Voltar | ghost |
| pickers.jsx:558 | Cancelar | outline |
| pickers.jsx:559 | Adicionar → | primary |
| pickers.jsx:565 | Só o titular | outline |
| pickers.jsx:566 | Adicionar → | primary |
| pickers.jsx:609 | 'Remover nome', nome: h.nome ) | ghost |
| pickers.jsx:641 | 'Tornar titular') | ghost |
| pickers.jsx:644 | 'Remover nome', nome: h.nome ) | ghost |
| pickers.jsx:666 | 'Remover') | ghost |
| ReservaModal.jsx:160 | Contatar | secondary |
| ReservaModal.jsx:246 | E-mail | secondary |
| ReservaModal.jsx:251 | WhatsApp | primary |
| ReservaModal.jsx:433 | 'Fechar') | ghost |
| ReservaModal.jsx:528 | Remover | destructive |
| ReservaModal.jsx:550 | + Adicionar diária | secondary |
| ReservaModal.jsx:562 | Salvar alterações | primary |
| ReservaModal.jsx:567 | Salvar Dados | primary |
| ReservaModal.jsx:593 | Voltar | outline |
| ReservaModal.jsx:620 | Só o titular | outline |
| ReservaModal.jsx:621 | Adicionar → | primary |
| ReservaModal.jsx:656 | 'Fechar') | ghost |
| ReservaModal.jsx:696 | − | ghost |
| ReservaModal.jsx:698 | + | ghost |
| ReservaModal.jsx:847 | Cancelar | outline |
| ReservaModal.jsx:848 | Salvar alterações | primary |
| ReservaModal.jsx:991 | 'Remover diária') | ghost |
| ReservaModal.jsx:1141 | Adicionar pagamento | secondary |
| ReservaModal.jsx:1156 | + Adicionar pagamento | secondary |
| ReservaModal.jsx:1161 | 'Fechar') | ghost |
| ReservaModal.jsx:1189 | 'Ver detalhes') | ghost |
| ReservaModal.jsx:1223 | Registrar pagamento | primary |
| ReservaModal.jsx:1255 | Registrar outro | outline |
| ReservaModal.jsx:1256 | Concluir | primary |
| ReservaModal.jsx:1286 | Cancelar | outline |
| ReservaModal.jsx:1287 | Salvar alterações | primary |
| ReservaModal.jsx:1298 | Cancelar | outline |
| ReservaModal.jsx:1298 | Remover | destructive |
| ReservaModal.jsx:1301 | Continuar editando | outline |
| ReservaModal.jsx:1301 | Descartar | destructive |
| ReservaModal.jsx:1314 | Registrar pagamento | primary |
| ReservaModal.jsx:1321 | ← Voltar | outline |
| ReservaModal.jsx:1332 | Cancelar | outline |
| ReservaModal.jsx:1332 | Remover | destructive |
| ReservaModal.jsx:1346 | Continuar editando | outline |
| ReservaModal.jsx:1346 | Descartar | destructive |
| ReservaModal.jsx:1350 | Fechar | outline |
| ReservaModal.jsx:1463 | Pagamento | secondary |
| ReservaModal.jsx:1469 | Finalizar | primary |
| ReservaModal.jsx:1479 | Voucher | ghost |
| ReservaModal.jsx:1483 | Editar diárias | ghost |
| ReservaModal.jsx:1487 | Editar pessoas | ghost |
| ReservaModal.jsx:1490 | Editar pagamentos | ghost |
| ReservaModal.jsx:1496 | Editar preços | ghost |
| ReservaModal.jsx:1501 | Adicionar consumo | ghost |
| ReservaModal.jsx:1506 | Acionar limpeza | ghost |
| ReservaModal.jsx:1513 | Cancelar pernoite | destructive |
| ReservaModal.jsx:1522 | Opções | ghost |
| ReservaModal.jsx:1535 | Voucher | ghost |
| ReservaModal.jsx:1540 | Marcar como ausente | ghost |
| ReservaModal.jsx:1546 | Adicionar pagamento | ghost |
| ReservaModal.jsx:1552 | Editar reserva | ghost |
| ReservaModal.jsx:1556 | Cancelar reserva | destructive |
| ReservaModal.jsx:1563 | Opções | ghost |
| ReservaModal.jsx:1568 | Hospedar | primary |
| ReservaModal.jsx:1577 | Gerando... Voucher | secondary |
| ReservaModal.jsx:1658 | Salvar observação | primary |
| ReservaModal.jsx:1718 | Finalizar Limpeza | secondary |
| ReservaModal.jsx:1719 | Cancelar | destructive |
| ReservaModal.jsx:1720 | Rejeitar | destructive |
| ReservaModal.jsx:1721 | Aprovar | primary |
| ReservaModal.jsx:1727 | 'Voltar') | ghost |
| ReservaModal.jsx:1735 | 'Fechar') | ghost |
| ReservaModal.jsx:1832 | Registrar pagamento | primary |
| ReservaModal.jsx:1860 | 'Voltar') | ghost |
| ReservaModal.jsx:1869 | 'Fechar') | ghost |
| ReservaModal.jsx:2061 | Adicionar pagamento | secondary |
| ReservaModal.jsx:2098 | Finalizar Limpeza | secondary |
| ReservaModal.jsx:2129 | (ícone) | a.primary ? 'primary' : a.danger ? 'destructive' : 'ghost' |
| ReservaModal.jsx:2139 | Opções | ghost |
| ReservaModal.jsx:2146 | Cancelar | destructive |
| ReservaModal.jsx:2150 | Aprovar | primary |
| ReservaModal.jsx:2153 | Rejeitar | destructive |
| ReservaModal.jsx:2160 | Gerando... Voucher | secondary |
| ReservaModal.jsx:2175 | Apenas esta reserva | secondary |
| ReservaModal.jsx:2178 | Grupo ({{count}} apt{{v1}}) | secondary |
| ReservaModal.jsx:2193 | Sem consumos | secondary |
| ReservaModal.jsx:2196 | Com consumos | secondary |
| ReservaModal.jsx:2211 | Cancelar | outline |
| ReservaModal.jsx:2212 | Remover | destructive |
| ReservaModal.jsx:2243 | Fechar | outline |
| ReservaModal.jsx:2325 | Continuar editando | outline |
| ReservaModal.jsx:2326 | Descartar | destructive |
| PaymentModal.jsx:61 | Cancelar | outline |
| PaymentModal.jsx:62 | Aplicar | primary |
| PaymentModal.jsx:66 | Porcentagem | tipo === 'porcentagem' ? 'secondary' : 'ghost' |
| PaymentModal.jsx:71 | Valor Fixo | tipo === 'fixo' ? 'secondary' : 'ghost' |
| PaymentModal.jsx:328 | Cancelar | outline |
| PaymentModal.jsx:329 | Salvando... Confirmar | primary |
| PaymentModal.jsx:345 | 'Ver') | ghost |
| PaymentModal.jsx:349 | 'Remover') | ghost |
| PaymentModal.jsx:360 | 'Cancelar') | ghost |
| PaymentModal.jsx:657 | 'Remover') | ghost |
| PaymentModal.jsx:662 | Aplicar desconto | secondary |
| PriceAdjustmentModal.jsx:234 | Voltar | outline |
| PriceAdjustmentModal.jsx:235 | Confirmar | primary |
| PriceAdjustmentModal.jsx:244 | Aplicar | primary |
| PriceAdjustmentModal.jsx:247 | Cancelar | outline |
| PriceAdjustmentModal.jsx:248 | Aplicar | primary |
| PriceAdjustmentModal.jsx:257 | (ícone) | sign === k && !signBloqueado ? 'secondary' : 'ghost' |
| PriceAdjustmentModal.jsx:293 | (ícone) | alcance === k ? 'secondary' : 'ghost' |
