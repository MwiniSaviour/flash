-- Shared dispatch lifecycle webhook ledger and completion notification dedupe.
--
-- The engine delivers each driver transition once (retrying on failure) with a
-- unique event id. Recording the id before touching a booking makes retries
-- and overlapping deliveries no-ops, while a handoff race (the booking row not
-- yet stamped with the engine job id) can safely release the marker and let the
-- engine retry.

create table public.dispatch_webhook_events (
  id text primary key,
  app_id text not null,
  job_id text not null,
  task_id text,
  status text not null,
  received_at timestamptz not null default now()
);

create index if not exists dispatch_webhook_events_received_idx
  on public.dispatch_webhook_events (received_at desc);

alter table public.notifications add column if not exists dedupe_key text;

create unique index if not exists notifications_dedupe_key_unique
  on public.notifications (dedupe_key)
  where dedupe_key is not null;

alter table public.dispatch_webhook_events enable row level security;
revoke all on table public.dispatch_webhook_events from public, anon, authenticated;
grant select, insert, update, delete on table public.dispatch_webhook_events to service_role;
