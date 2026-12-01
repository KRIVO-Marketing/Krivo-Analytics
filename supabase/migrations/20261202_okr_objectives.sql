-- OKRs de verdade: Objetivo (O) -> indicadores / resultados-chave (KR).
-- okr_indicators.group_name continua existindo como nome do objetivo, mantido pela função ops-api (exibição/IA).
-- objective_id fica nullable no banco para a migração não quebrar a versão anterior da função; a API exige o campo.
create table if not exists public.okr_objectives (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 2 and 120),
  description text check (description is null or char_length(description) <= 300),
  position    integer not null default 0,
  active      boolean not null default true,
  created_by  uuid,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
alter table public.okr_objectives enable row level security;
revoke all on public.okr_objectives from anon, authenticated;
grant select, insert, update, delete on public.okr_objectives to service_role;

alter table public.okr_indicators add column if not exists objective_id uuid references public.okr_objectives(id) on delete restrict;
create index if not exists okr_indicators_objective_idx on public.okr_indicators (objective_id);

-- cada grupo existente vira um objetivo (na ordem do primeiro indicador)
insert into public.okr_objectives (name, position)
select g.group_name, row_number() over (order by g.first_pos, g.group_name)
from (select group_name, min(position) first_pos from public.okr_indicators where objective_id is null group by group_name) g
where not exists (select 1 from public.okr_objectives o where o.name = g.group_name);

update public.okr_indicators i set objective_id = o.id from public.okr_objectives o where i.objective_id is null and o.name = i.group_name;

update public.ai_platform_map set body = body || ' Estrutura: Objetivos (O) com indicadores / resultados-chave (KR) dentro; o progresso de cada objetivo é a média dos seus indicadores.'
where kind = 'tab' and name = 'Metas' and body not like '%Objetivos (O)%';

-- O4 ainda sem indicadores contáveis (itens atrasados e % no prazo dependem de números a definir)
update public.okr_objectives set position = 5 where name like 'O5 ·%';
insert into public.okr_objectives (name, position) select 'O4 · Entregar bem e no prazo', 4
where not exists (select 1 from public.okr_objectives where name like 'O4 ·%');
