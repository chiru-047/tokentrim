-- TokenTrim Supabase Schema (Idempotent)
-- All application reads and writes execute through server-side Next.js Route Handlers
-- using SUPABASE_SERVICE_ROLE_KEY. RLS is enabled with zero public anon policies.

create extension if not exists pgcrypto;

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  public_slug text unique not null,
  workload_json jsonb not null,
  results_json jsonb not null,
  current_monthly_spend numeric(12, 2) not null,
  optimized_monthly_spend numeric(12, 2) not null,
  monthly_savings numeric(12, 2) not null,
  annual_savings numeric(12, 2) not null,
  created_at timestamptz not null default now()
);

create index if not exists reports_public_slug_idx
  on public.reports (public_slug);

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  report_id uuid references public.reports (id) on delete cascade,
  email text not null,
  company_name text,
  role text,
  monthly_spend_band text,
  alert_only boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists leads_report_id_idx
  on public.leads (report_id);

create table if not exists public.intake_daily_spend (
  utc_day date primary key,
  spend_usd numeric(10, 6) not null default 0,
  updated_at timestamptz not null default now()
);

alter table public.reports enable row level security;
alter table public.leads enable row level security;
alter table public.intake_daily_spend enable row level security;

revoke all on table public.reports, public.leads, public.intake_daily_spend from public, anon, authenticated;
grant usage on schema public to service_role;
grant select, insert, update, delete on table public.reports, public.leads, public.intake_daily_spend to service_role;

-- Atomic daily spend reservation & reconciliation RPCs so concurrent
-- serverless /api/intake calls cannot race past the daily USD cap.
create or replace function public.reserve_intake_spend(
  p_utc_day date,
  p_reserve numeric,
  p_cap numeric
)
returns table (allowed boolean, spent_usd numeric)
language plpgsql
security definer
as $$
declare
  v_new_spend numeric;
  v_existing numeric;
begin
  if p_reserve > p_cap then
    select s.spend_usd into v_existing
      from public.intake_daily_spend s
      where s.utc_day = p_utc_day;
    return query select false, coalesce(v_existing, 0::numeric);
    return;
  end if;

  insert into public.intake_daily_spend (utc_day, spend_usd, updated_at)
  values (p_utc_day, p_reserve, now())
  on conflict (utc_day) do update
    set spend_usd = public.intake_daily_spend.spend_usd + excluded.spend_usd,
        updated_at = now()
    where public.intake_daily_spend.spend_usd + excluded.spend_usd <= p_cap
  returning public.intake_daily_spend.spend_usd into v_new_spend;

  if found and v_new_spend <= p_cap then
    return query select true, v_new_spend;
  else
    select s.spend_usd into v_existing
      from public.intake_daily_spend s
      where s.utc_day = p_utc_day;
    return query select false, coalesce(v_existing, 0::numeric);
  end if;
end;
$$;

create or replace function public.reconcile_intake_spend(
  p_utc_day date,
  p_reserved numeric,
  p_actual numeric
)
returns numeric
language plpgsql
security definer
as $$
declare
  v_updated numeric;
begin
  update public.intake_daily_spend
     set spend_usd = greatest(0, spend_usd - greatest(0, p_reserved) + greatest(0, p_actual)),
         updated_at = now()
   where utc_day = p_utc_day
  returning spend_usd into v_updated;

  return coalesce(v_updated, 0::numeric);
end;
$$;

revoke all on function public.reserve_intake_spend(date, numeric, numeric) from public, anon, authenticated;
grant execute on function public.reserve_intake_spend(date, numeric, numeric) to service_role;

revoke all on function public.reconcile_intake_spend(date, numeric, numeric) from public, anon, authenticated;
grant execute on function public.reconcile_intake_spend(date, numeric, numeric) to service_role;
