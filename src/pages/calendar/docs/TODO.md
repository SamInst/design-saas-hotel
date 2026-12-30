# Problemas encontrados (não corrigidos)

- 11 `catch` vazios do antigo `BookingCalendar.jsx` engolem erros sem avisar o usuário.
- Setas do `DatePicker.jsx` sem `aria-label` (componente compartilhado, fora desta refatoração).
- Sem script de lint nem testes no `package.json`; só `vite build`.
- Build: aviso de chunk JS acima de 500 kB.
- O CSS do calendário pode ter classes sem uso; não foram removidas porque há classes montadas em tempo de execução.
