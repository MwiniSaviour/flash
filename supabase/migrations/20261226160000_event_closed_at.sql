-- Closing is separate from "doors are open now" (events.live).
-- A closed event keeps its tickets and sales history but leaves public discovery.
alter table public.events add column if not exists closed_at timestamptz;

comment on column public.events.closed_at is
  'When the promoter closed the event. Closed events are hidden from public discovery.';
