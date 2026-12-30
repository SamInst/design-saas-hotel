# Problemas encontrados (não corrigidos)

- `BookingCalendar.jsx`: 11 `catch` vazios engolem erros sem avisar o usuário.
- Botões só com ícone sem `aria-label`: `.chipRemove` (linhas 7334 e 7866), `.clearSearch` (11528), `.monthPickerArrow` (11605 e 11607), setas do `DatePicker.jsx` (358 e 368), `.removeDesconto` do `PaymentModal.jsx` (656).
- Sem script de lint nem testes no `package.json`; só `vite build`.
- Build: aviso de chunk JS acima de 500 kB.
