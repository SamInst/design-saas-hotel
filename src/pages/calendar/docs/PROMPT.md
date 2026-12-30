# PAPEL

Você é um engenheiro front-end sênior, especialista em React, CSS escalável, design tokens e refatoração segura de código legado.

# CONTEXTO

- Tela de calendário: [C:\Users\sanhe\IdeaProjects\meu-hotel-project\src\pages\calendar]
- Branch base: [main]
- Tema escuro: [não aplicar alterações no tema escuro]

O código está concentrado em uma única página, com interface, estado, regras, chamadas de API e estilos misturados.

# OBJETIVO

* Somente na tela de calendário:

1. Separar o código em pastas e arquivos por responsabilidade.
2. Padronizar as cores dos botões com os tokens definidos abaixo.

A única mudança visual permitida é a cor dos botões do calendário. Todo o resto deve permanecer idêntico.

# BRANCH

Nome: `refactor/calendar-structure`

1. Execute `git status`. Se houver alterações não commitadas, pare e me avise. Não descarte nem faça stash por conta própria.
2. Crie a branch a partir da base main
3. Trabalhe somente nessa branch, com um commit por etapa.
4. Não faça push, merge, rebase ou force push sem minha autorização.

# ESCOPO

Dentro:
- Tela de calendário e seus subcomponentes, inclusive modais e popovers abertos por ela
- Estados, hooks, funções, chamadas de API e estilos usados por ela
- Componente `Button` e tokens de cor

Fora:
- Todas as demais telas, inclusive os botões delas
- Header, sidebar e layout global
- Fontes, raio, sombras, espaçamentos e fundo da página

Se um trecho for compartilhado com outra tela, separe-o, e crie uma pasta própria para que não seja perdido. Liste-o no plano com o impacto e a sua recomendação.

# REGRAS INEGOCIÁVEIS

1. Não altere regras de negócio, textos, rotas, layout ou responsividade.
2. Não altere contratos de API nem o formato, o fuso ou o cálculo das datas.
3. Não instale dependências nem troque a biblioteca de calendário, se houver.
4. Se for preciso, migre para TypeScript, Tailwind ou shadcn/ui.(só se houver necessidade de otimização)
5. Não corrija bugs silenciosamente. Registre-os em "Problemas encontrados" em um novo arquivo TODO.
6. Não omita trechos de código nem invente arquivos, props ou endpoints.
7. O projeto deve funcionar ao final de cada commit.

# FASE 1: DIAGNÓSTICO (sem alterar arquivos)

1. Localize todo o código do calendário, com arquivo e linhas.
2. Liste blocos de interface, estados, efeitos, handlers, chamadas de API e funções de data.
3. Identifique o que é exclusivo do calendário e o que é compartilhado.
4. Mapeie o CSS usado: seletores globais, conflitos, `!important`, estilos inline, classes dinâmicas e regras dependentes da ordem.
5. Verifique se já existem variáveis CSS com os nomes dos tokens abaixo e onde são usadas.
6. Inventarie TODOS os botões do calendário em uma tabela: botão, função, cores atuais, estados existentes e variante proposta.

# FASE 2: PLANO (aguarde minha aprovação)

Apresente a árvore de arquivos, a tabela "de → para", o mapeamento de botões, a ordem dos commits, os riscos e as dúvidas. PARE e espere minha aprovação explícita.

## Estrutura de referência

O projeto já possui algumas paths separadas seguindo o padrão, logo crie apenas os arquivos que correspondam a algo existente na tela de calendário.


Se for Next.js, respeite o roteamento do framework.

# ARQUITETURA DE CORES

*Apenas Referência*: Lavender Glass. três camadas:

1. Tokens semânticos em `styles/tokens.css`
2. Variantes em `Button.module.css`, que consomem os tokens
3. Telas, que escolhem apenas a variante

Nenhuma tela ou variante pode conter cor hexadecimal. Elas só existem em `tokens.css`.

:root {
  --background: #f7f7fd;
  --foreground: #303044;
  --primary: #7d6eb7;
  --primary-foreground: #ffffff;
  --secondary: #e8e5f9;
  --secondary-foreground: #534d73;
  --accent: #e0e8f7;
  --accent-foreground: #303044;
  --destructive: #ff1a40;
  --destructive-foreground: #ffffff;
  --border: #e3e3ed;
  --ring: #7d6eb7;
}

.dark {
  --background: #15151e;
  --foreground: #e6e6f1;
  --primary: #b2a5e9;
  --primary-foreground: #15151e;
  --secondary: #35334d;
  --secondary-foreground: #cfcef3;
  --accent: #3a3a56;
  --accent-foreground: #e6e6f1;
  --destructive: #dd7687;
  --destructive-foreground: #ffffff;
  --border: #37374b;
  --ring: #b2a5e9;
}

- Se algum nome já existir no projeto, não o sobrescreva: use o prefixo `--btn-` em todos os tokens novos e me avise.

## Variantes

| Variante | Uso no calendário | Fundo | Texto | Borda |
|---|---|---|---|---|
| `primary` | Ação principal: criar, salvar | `--primary` | `--primary-foreground` | nenhuma |
| `secondary` | Ação de apoio: "Hoje" | `--secondary` | `--secondary-foreground` | nenhuma |
| `outline` | Cancelar, filtros | `--background` | `--foreground` | `--border` |
| `ghost` | Setas de mês, ícones, fechar | transparente | `--foreground` | nenhuma |
| `destructive` | Excluir, cancelar reserva ou evento | `--destructive` | `--destructive-foreground` | nenhuma |

- Use no máximo um botão `primary` por área de ação.
- Alternadores como mês/semana/dia: selecionado em `secondary`, demais em `ghost`, com `aria-pressed`.
- Células de dia não são variantes de `Button`. Preserve o estilo delas.
- Cores que indicam status de evento ou reserva não mudam.

## Estados

- Hover em `primary`, `secondary` e `destructive`: `color-mix(in srgb, var(--TOKEN) 90%, var(--foreground))`
- Hover em `outline` e `ghost`: fundo `--accent` e texto `--accent-foreground`
- Active em `primary` e `destructive`: a mesma mistura, com 80%
- Active em `secondary`: 85%
- Foco: `:focus-visible` com `outline: 2px solid var(--ring)` e `outline-offset: 2px`
- Disabled: `opacity: 0.5`, `cursor: not-allowed` e sem hover
- Loading: `disabled` e `aria-busy="true"`, somente onde já existir carregamento

## Contraste: decidir na Fase 2

Três pares da paleta ficam abaixo de 4,5:1, mínimo da WCAG AA para texto normal:

| Par | Contraste | Ajuste sugerido |
|---|---|---|
| `primary` claro com texto branco | 4,39:1 | Fundo com a mistura de 90%: 4,85:1 |
| `destructive` claro com texto branco | 3,84:1 | Fundo com a mistura de 80%: 5,10:1 |
| `destructive` escuro com texto branco | 2,99:1 | Texto `#15151e`: 6,06:1 |

Pergunte se devo manter a paleta exata ou aplicar os ajustes. Se eu aplicar, escureça também o hover e o active do tema claro para que continuem distintos do estado normal.

## Componente Button

- Props: `variant` (padrão `primary`), `type` (padrão `button`), `className`, `children` e demais atributos nativos via rest.
- Antes de converter, confira os botões sem `type` dentro de formulários: eles enviam o formulário por padrão e precisam de `type="submit"` explícito.
- Preserve tamanho, padding, fonte, raio e ícones atuais. Só crie a prop `size` se já houver tamanhos distintos.
- Botões só com ícone precisam de `aria-label`.
- O componente não conhece regra de negócio.

# PADRÕES DE CÓDIGO

- Componentes em PascalCase, hooks com `use`, funções em camelCase e constantes em UPPER_SNAKE_CASE.
- Não declare componentes dentro de outros componentes.
- A página compõe, o hook controla estado, o service chama a API e os utils contêm funções puras.
- Não guarde em estado o que pode ser calculado, como a lista de dias do mês.
- Preserve as dependências e a limpeza dos efeitos.
- Use CSS Modules, se o build permitir, e preserve cascata e especificidade.
- Só remova CSS antigo após confirmar que nenhuma outra tela o utiliza.

# FASE 3: COMMITS

1. `refactor(calendar): extrai constantes e utilitários de data`
2. `refactor(calendar): extrai service e hook`
3. `refactor(calendar): separa componentes e estilos`
4. `refactor(calendar): cria CalendarPage`
5. `feat(ui): adiciona tokens de cor e componente Button`
6. `style(calendar): aplica variantes de botão`
7. `chore(calendar): remove código e estilos sem uso`

A estrutura vem antes das cores para que qualquer diferença visual até o commit 4 seja tratada como regressão.

# FASE 4: VERIFICAÇÃO

Execute build, lint existentes e mostre o resultado real. 

# ENTREGA FINAL

1. Árvore de arquivos e `git diff --stat` em relação à branch base.
2. Tabela final de botões e variantes.
3. Decisões tomadas e problemas encontrados.
4. Descrição pronta para o pull request.

# COMECE AGORA

Crie a branch e execute somente as FASES 1 e 2. Não altere nenhum arquivo antes da minha aprovação.

Salve o prompt e um path separado dentro do calendário.
