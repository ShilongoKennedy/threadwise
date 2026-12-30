-- Fairway live cohort persistence.
-- Additive only. The client never reads these tables directly; all access goes
-- through the Fairway server endpoints using the service role.

create table if not exists public.fairway_cohorts (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-Z0-9]{6,12}$'),
  title text not null default 'Fairway cohort' check (char_length(title) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.fairway_cohort_records (
  id uuid primary key default gen_random_uuid(),
  cohort_id uuid not null references public.fairway_cohorts(id) on delete cascade,
  record_code text not null,
  run_key text not null,
  seat text not null check (seat in ('producer', 'buyer', 'intermediary')),
  payload jsonb not null,
  created_at timestamptz not null default now(),
  unique (cohort_id, record_code),
  unique (cohort_id, run_key)
);

create index if not exists fairway_cohort_records_cohort_created_idx
  on public.fairway_cohort_records (cohort_id, created_at);

create or replace function public.fairway_touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists fairway_cohorts_touch_updated_at on public.fairway_cohorts;
create trigger fairway_cohorts_touch_updated_at
before update on public.fairway_cohorts
for each row execute function public.fairway_touch_updated_at();

alter table public.fairway_cohorts enable row level security;
alter table public.fairway_cohort_records enable row level security;

-- No anon/authenticated policies. The server is the only reader and writer.
revoke all on public.fairway_cohorts from anon, authenticated;
revoke all on public.fairway_cohort_records from anon, authenticated;
grant usage on schema public to service_role;
grant select, insert, update, delete on public.fairway_cohorts to service_role;
grant select, insert, update, delete on public.fairway_cohort_records to service_role;

comment on table public.fairway_cohorts is
  'Fairway instructor cohort containers. Code is the capability; no accounts.';
comment on table public.fairway_cohort_records is
  'Anonymous FWR1 learning records submitted to a Fairway cohort.';
