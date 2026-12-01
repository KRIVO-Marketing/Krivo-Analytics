# KRIVO Analytics

## Mantenha a KRIVO IA (chat da Home) atualizada

O chat da Home (função `supabase/functions/ai-chat`) não tem o mapa da plataforma nem o guia de produtos no código:
ele lê a tabela `ai_platform_map` a cada pergunta. Os dados (tarefas, CRM, entregas, caixa, catálogo) já vêm ao vivo do banco.

Sempre que a mudança abaixo acontecer, faça a migration correspondente em `supabase/migrations/` e aplique no banco:

- **Aba ou recurso novo, ou mudança de comportamento de uma aba** (ex.: nova ação na Entrega, nova regra em Tarefas):
  `insert`/`update` em `ai_platform_map` com `kind = 'tab'` (descrição curta e verdadeira; `admin_only = true` se só admin vê).
- **Recurso removido ou algo que a IA não deve prometer:** ajuste a linha da aba, ou crie `kind = 'absent'`.
- **Produto novo no catálogo:** linha `kind = 'guide'` dizendo para qual cliente indicar.
- **Tabela nova que a IA deva consultar** (ex.: um módulo novo): é a única situação que exige editar `buildContext` em
  `ai-chat/index.ts` e fazer deploy (`supabase functions deploy ai-chat --no-verify-jwt`). Respeite o perfil: dados
  financeiros e preços só para admin.

Mudar só texto do mapa/guia não precisa de deploy.
