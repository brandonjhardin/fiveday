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
