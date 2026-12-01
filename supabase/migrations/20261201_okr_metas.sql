-- Metas e indicadores (OKRs): cada indicador tem frequência e quantidade por período; a meta do mês é calculada
-- (base fixa: 20 dias úteis e 4 semanas). Conquistas registradas (check-ins) alimentam o atingimento.
-- Mesmo padrão das demais tabelas: RLS ativo, sem policies, só a Edge Function ops-api (service_role) acessa.
create table if not exists public.okr_indicators (
  id             uuid primary key default gen_random_uuid(),
  name           text not null check (char_length(name) between 2 and 80),
  group_name     text not null default 'Geral' check (char_length(group_name) between 2 and 60),
  frequency      text not null check (frequency in ('diaria', 'semanal', 'mensal')),
  per_period     integer not null check (per_period between 1 and 1000),
  monthly_target integer not null check (monthly_target between 1 and 100000),
  position       integer not null default 0,
  active         boolean not null default true,
  created_by     uuid,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create table if not exists public.okr_checkins (
  id           uuid primary key default gen_random_uuid(),
  indicator_id uuid not null references public.okr_indicators(id) on delete cascade,
  done_on      date not null,
  quantity     integer not null default 1 check (quantity between 1 and 1000),
  company      text check (company is null or char_length(company) <= 80),
  owner_id     uuid,
  note         text check (note is null or char_length(note) <= 500),
  created_by   uuid,
  created_at   timestamptz not null default now()
);
create index if not exists okr_checkins_ind_date_idx on public.okr_checkins (indicator_id, done_on desc);
create index if not exists okr_checkins_date_idx on public.okr_checkins (done_on desc);

alter table public.okr_indicators enable row level security;
alter table public.okr_checkins enable row level security;
revoke all on public.okr_indicators, public.okr_checkins from anon, authenticated;
grant select, insert, update, delete on public.okr_indicators, public.okr_checkins to service_role;
