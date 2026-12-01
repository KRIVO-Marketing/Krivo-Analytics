-- Conhecimento da KRIVO IA (chat da Home) sobre a plataforma, lido pela função ai-chat a cada pergunta.
-- Antes o mapa de abas e o guia de produtos ficavam fixos no código da função e ficavam defasados.
-- Agora: nova aba/recurso/produto = uma linha aqui (sem redeploy). Mesmo padrão das demais tabelas:
-- RLS ativo, sem policies, só service_role.
create table if not exists public.ai_platform_map (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('tab', 'absent', 'guide')),
  name        text not null check (char_length(name) between 2 and 80),   -- aba / assunto / produto
  body        text not null check (char_length(body) between 2 and 900),
  admin_only  boolean not null default false,
  position    integer not null default 0,
  active      boolean not null default true,
  updated_at  timestamptz not null default now()
);
alter table public.ai_platform_map enable row level security;
revoke all on public.ai_platform_map from anon, authenticated;
grant select, insert, update, delete on public.ai_platform_map to service_role;

insert into public.ai_platform_map (kind, name, body, admin_only, position) values
('tab','Home','Resumo do dia (indicadores e gráficos) e este chat.',false,10),
('tab','Tarefas','Kanban em tempo real para a equipe (A fazer, Em andamento, Em revisão, Concluída), com botão de atualizar. Dá para criar, editar e apagar tarefas, mover entre colunas, definir um ou mais responsáveis (que recebem e-mail), prazo, etiquetas, @menções e vincular a um contato do CRM. Toda sexta às 18h as tarefas concluídas são apagadas automaticamente.',false,20),
('tab','CRM','Cadastro de contatos com funil (Triagem, A abordar, Abordado, Respondeu, Reunião marcada, Proposta enviada, Fechado, Perdido). Dá para mudar o estágio, registrar interações (nota, WhatsApp, ligação, reunião, e-mail), definir valor e data de retorno, e abrir WhatsApp, ligação ou Instagram do contato.',false,30),
('tab','Entrega','Acompanha cada cliente que fechou: checklist de entrega por fases e por produto, com responsável, prazo e mensagens modelo; botão para criar a tarefa de um item; modelos de checklist editáveis. Gera o contrato do cliente em PDF com o visual da marca, a partir de um contrato modelo (KRIVO Eventos e Diagnóstico usam contrato simplificado, por serem pontuais). Também guarda notas e documentos da entrega.',false,40),
('tab','Diagnóstico','Gera o relatório KRIVO Diagnóstico de um negócio (Instagram + Google Meu Negócio) em versão Essencial ou Completa (plano de 13 semanas, bios, Reels, mensagens, concorrentes), com exportação em PDF. Pode ser ligado a um contato do CRM.',false,50),
('tab','Análise IA','Análise de IA de um perfil de Instagram: nota, diagnóstico por dimensão e plano de conteúdo, com materiais gerados.',false,60),
('tab','KRIVO','Meta de lucro e performance própria da agência.',false,70),
('tab','Métricas','Propriedades do GA4 dos clientes, resultados e gerador de links UTM.',false,80),
('tab','Caixa','Fluxo de caixa interno da KRIVO: entradas e saídas, pendentes e recebidos/pagos, lançamentos recorrentes, categorias, gráficos e anexos (notas fiscais, comprovantes).',true,90),
('tab','Catálogo','Ver e editar produtos, escopos, preços e regras comuns.',true,100),
('tab','Equipe','Sócios, acessos e redefinição de senha.',true,110),
('absent','Propostas e orçamentos','A plataforma NÃO gera propostas nem orçamentos. Só o contrato de uma entrega é gerado (aba Entrega). Alternativa: registrar a proposta como interação no CRM e mover o contato para "Proposta enviada".',false,10),
('absent','Envio de mensagens','A plataforma NÃO envia WhatsApp nem e-mails (a única exceção é o aviso por e-mail ao responsável de uma tarefa). Ela só abre o WhatsApp do contato e oferece mensagens modelo na Entrega.',false,20),
('absent','Agenda','NÃO existe agenda ou calendário. Alternativa: tarefa com prazo ou data de retorno no CRM.',false,30),
('guide','KRIVO Diagnóstico','Cliente não sabe o que falta no digital: porta de entrada, paga e pontual.',false,10),
('guide','KRIVO Social','Instagram parado, sem padrão visual ou sem constância.',false,20),
('guide','KRIVO Local','Depende de busca local (tem endereço ou área de atendimento): Google Meu Negócio.',false,30),
('guide','KRIVO Site','Sem site, ou site antigo, lento ou que não aparece no Google: site com SEO.',false,40),
('guide','KRIVO Atende','Muitas mensagens repetidas ou perde contatos por demora: IA no atendimento.',false,50),
('guide','Metodologia KRIVO','Digital desestruturado de ponta a ponta e quer um parceiro só: todos os pilares, um contrato.',false,60),
('guide','KRIVO Eventos','Cliente que realiza evento (inauguração, feira, festa, show, lançamento) e quer aparecer no digital no momento em que acontece: cobertura em tempo real, pontual, por evento.',false,70);
