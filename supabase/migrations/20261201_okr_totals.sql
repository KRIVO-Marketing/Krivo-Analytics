-- Totais de conquistas por indicador e mês (soma feita no banco: não sofre com o limite de linhas por consulta).
-- Só a função ops-api / ai-chat (service_role) pode chamar.
create or replace function public.okr_totals(p_from date, p_to date)
returns table (indicator_id uuid, ym text, total bigint)
language sql stable security invoker set search_path = public
as $$
  select c.indicator_id, to_char(c.done_on, 'YYYY-MM') as ym, sum(c.quantity)::bigint as total
  from public.okr_checkins c
  where c.done_on >= p_from and c.done_on < p_to
  group by 1, 2
$$;
revoke all on function public.okr_totals(date, date) from public, anon, authenticated;
grant execute on function public.okr_totals(date, date) to service_role;

update public.ai_platform_map set body = body || ' A visão Progresso (Avaliação de Progresso) compara cada meta mês a mês no ano, classificando em evolução, em queda, estável ou sem comparação (variação em pontos percentuais), com filtros e exportação em CSV.'
where kind = 'tab' and name = 'Metas' and body not like '%Avaliação de Progresso%';
