-- Toda sexta às 18:00 (America/Sao_Paulo) apaga as tarefas concluídas do Kanban. Exclusão definitiva.
-- O pg_cron roda em UTC: 21:00 UTC = 18:00 em Brasília (sem horário de verão).
-- delivery_items.task_id vira null sozinho (on delete set null).
create extension if not exists pg_cron;

-- cron.schedule com nome é idempotente: reaplicar só atualiza o job.
select cron.schedule(
  'limpa-tarefas-concluidas',
  '0 21 * * 5',
  $$delete from public.ops_tasks where status = 'concluida'$$
);
