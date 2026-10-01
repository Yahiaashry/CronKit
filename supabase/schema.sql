-- ============================================================
-- CronKit API — Supabase schema
-- Run this in the Supabase SQL editor (or `supabase db push`).
-- ============================================================

create extension if not exists pgcrypto;

-- ------------------------------------------------------------
-- api_keys
-- ------------------------------------------------------------
create table public.api_keys (
  id             uuid primary key default gen_random_uuid(),
  key_hash       text not null unique,          -- sha256 hex of the full key (raw key is never stored)
  key_prefix     text not null check (key_prefix in ('cron_live', 'cron_test')),
  key_preview    text not null,                 -- e.g. 'cron_live_abc1…ef23' for dashboards
  email          text not null,
  name           text,
  created_at     timestamptz not null default now(),
  last_used_at   timestamptz,
  revoked_at     timestamptz,
  requests_used  integer not null default 0,
  requests_limit integer not null default 100   -- free tier
);

create index idx_api_keys_hash  on public.api_keys (key_hash);
create index idx_api_keys_email on public.api_keys (email);

-- ------------------------------------------------------------
-- usage_logs
-- ------------------------------------------------------------
create table public.usage_logs (
  id         bigint generated always as identity primary key,
  api_key_id uuid not null references public.api_keys (id) on delete cascade,
  endpoint   text not null,                     -- '/v1/parse', '/v1/next', ...
  status     integer not null,                  -- HTTP status code returned
  created_at timestamptz not null default now()
);

create index idx_usage_logs_key_time on public.usage_logs (api_key_id, created_at desc);

-- ------------------------------------------------------------
-- Row Level Security: the database is only ever touched with the
-- service role key from the server, so no public policies exist.
-- ------------------------------------------------------------
alter table public.api_keys   enable row level security;
alter table public.usage_logs enable row level security;

-- ------------------------------------------------------------
-- reserve_usage: atomically consume one request from the monthly quota
-- ------------------------------------------------------------
create or replace function public.reserve_usage(p_api_key_id uuid)
returns table (requests_used integer, requests_limit integer)
language sql
security definer
set search_path = public
as $$
  update public.api_keys
     set requests_used = requests_used + 1,
         last_used_at = now()
   where id = p_api_key_id
     and revoked_at is null
     and requests_used < requests_limit
  returning public.api_keys.requests_used, public.api_keys.requests_limit;
$$;

-- log_usage: record the response after quota reservation
-- ------------------------------------------------------------
create or replace function public.log_usage(
  p_api_key_id uuid,
  p_endpoint   text,
  p_status     integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.usage_logs (api_key_id, endpoint, status)
  values (p_api_key_id, p_endpoint, p_status);
end;
$$;

-- These functions run only through the server's Supabase service-role client.
revoke all on function public.reserve_usage(uuid) from public, anon, authenticated;
revoke all on function public.log_usage(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.reserve_usage(uuid) to service_role;
grant execute on function public.log_usage(uuid, text, integer) to service_role;

-- ============================================================
-- Creating an API key
--
-- 1) Generate a random key:
--      node -e "console.log('cron_live_' + require('crypto').randomBytes(16).toString('hex'))"
--
-- 2) Hash it (paste the raw key below):
--      node -e "console.log(require('crypto').createHash('sha256').update('PASTE_RAW_KEY').digest('hex'))"
--
-- 3) Insert (show the raw key to the customer once, then discard it):
-- ============================================================
-- insert into public.api_keys (key_hash, key_prefix, key_preview, email, requests_limit)
-- values (
--   '<sha256-hex-of-key>',
--   'cron_live',
--   'cron_live_abc1…ef23',
--   'customer@example.com',
--   100
-- );

-- Reset everyone's monthly counters (wire this to a Vercel Cron job):
-- update public.api_keys set requests_used = 0;
