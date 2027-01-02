-- Five Day Reading Plan: push reminder subscriptions + schedule.
-- Run once in the Supabase SQL editor (project: fiveday).
-- Replace __CRON_SECRET__ with the CRON_SECRET edge-function secret before running.

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text unique not null,
  subscription jsonb not null,
  reminder_time text not null default '06:30',
  timezone text not null default 'America/Chicago',
  user_id uuid references auth.users (id) on delete set null,
  last_sent_date date,
  created_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;

-- The endpoint URL is an unguessable capability: knowing it is what lets a
-- device update or remove its own subscription. No select policy, so
-- subscriptions cannot be listed through the API.
create policy "anyone can subscribe" on public.push_subscriptions
  for insert with check (true);
create policy "update own subscription" on public.push_subscriptions
  for update using (true) with check (true);
create policy "delete own subscription" on public.push_subscriptions
  for delete using (true);

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'send-reminders',
  '*/15 * * * *',
  $$
  select net.http_post(
    url := 'https://uhylqpawnazhuezrhdub.supabase.co/functions/v1/send-reminders',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', '__CRON_SECRET__'
    ),
    body := '{}'::jsonb
  );
  $$
);

-- Upsert/delete go through security-definer functions: PostgREST upserts
-- would otherwise need a SELECT policy, which would let anyone list
-- subscriptions. These functions only touch the row for the given endpoint.
create or replace function public.upsert_push_subscription(
  p_endpoint text, p_subscription jsonb, p_reminder_time text,
  p_timezone text, p_user_id uuid
) returns void language sql security definer set search_path = public as $$
  insert into public.push_subscriptions (endpoint, subscription, reminder_time, timezone, user_id)
  values (p_endpoint, p_subscription, p_reminder_time, p_timezone, p_user_id)
  on conflict (endpoint) do update set
    subscription = excluded.subscription,
    reminder_time = excluded.reminder_time,
    timezone = excluded.timezone,
    user_id = coalesce(excluded.user_id, public.push_subscriptions.user_id);
$$;

create or replace function public.delete_push_subscription(p_endpoint text)
returns void language sql security definer set search_path = public as $$
  delete from public.push_subscriptions where endpoint = p_endpoint;
$$;

revoke all on function public.upsert_push_subscription(text, jsonb, text, text, uuid) from public;
revoke all on function public.delete_push_subscription(text) from public;
grant execute on function public.upsert_push_subscription(text, jsonb, text, text, uuid) to anon, authenticated;
grant execute on function public.delete_push_subscription(text) to anon, authenticated;
