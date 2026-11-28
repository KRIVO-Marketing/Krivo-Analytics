-- Kanban em tempo real: qualquer mudança em ops_tasks envia um aviso (sem dados) no canal privado "ops:tasks".
-- O navegador, ao receber, relê as tarefas pela ops-api. ops_tasks continua sem grants para anon/authenticated.
create schema if not exists private;
grant usage on schema private to authenticated;

create or replace function private.ops_is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.ga4_members m where m.user_id = (select auth.uid()));
$$;
revoke all on function private.ops_is_member() from public, anon;
grant execute on function private.ops_is_member() to authenticated;

-- Só membros escutam o canal. Sem policy de insert: o navegador não consegue enviar avisos.
drop policy if exists "membros recebem avisos de tarefas" on realtime.messages;
create policy "membros recebem avisos de tarefas" on realtime.messages
  for select to authenticated
  using (extension = 'broadcast' and (select realtime.topic()) = 'ops:tasks' and (select private.ops_is_member()));

create or replace function private.ops_tasks_notify() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform realtime.send('{}'::jsonb, 'changed', 'ops:tasks', true); -- realtime.send nunca derruba a escrita
  return null;
end;
$$;
revoke all on function private.ops_tasks_notify() from public, anon, authenticated;

-- por comando (não por linha): a limpeza de sexta gera um único aviso.
drop trigger if exists ops_tasks_notify on public.ops_tasks;
create trigger ops_tasks_notify after insert or update or delete on public.ops_tasks
  for each statement execute function private.ops_tasks_notify();
