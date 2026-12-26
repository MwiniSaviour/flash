-- Multi-day events and ticket tiers with no fixed capacity.
--
-- Existing events default to their start date as the end date. Ticket tiers
-- keep `available` for bounded inventory; `unlimited = true` means reservations
-- never decrement or reject on capacity.

alter table public.events add column if not exists end_date date;
update public.events set end_date = event_date where end_date is null;
alter table public.events alter column end_date set not null;

comment on column public.events.end_date is
  'Last calendar day of the event, inclusive. Same as event_date for single-day events.';

create or replace function public.default_event_end_date()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.end_date is null then
    new.end_date := new.event_date;
  end if;
  return new;
end;
$$;

drop trigger if exists events_default_end_date on public.events;
create trigger events_default_end_date
  before insert on public.events
  for each row execute function public.default_event_end_date();

alter table public.event_tiers add column if not exists unlimited boolean not null default false;

comment on column public.event_tiers.unlimited is
  'When true, available is ignored and tickets are not capped.';

create or replace function public.reserve_ticket(
  p_tier_id text,
  p_user_id text,
  p_ticket_id text,
  p_reference text,
  p_quantity integer,
  p_unit_price_pesewas integer,
  p_commission_pesewas integer,
  p_status text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tier public.event_tiers%rowtype;
  v_ticket jsonb;
begin
  select * into v_tier from public.event_tiers where id = p_tier_id for update;

  if not found then
    raise exception 'That ticket tier is no longer available.';
  end if;

  if v_tier.sales_closed then
    raise exception 'Ticket sales for this tier are closed.';
  end if;

  if not v_tier.unlimited and v_tier.available < p_quantity then
    raise exception 'Only % tickets are left.', v_tier.available;
  end if;

  update public.event_tiers
    set available = case
      when unlimited then available
      else available - p_quantity
    end
    where id = p_tier_id;

  update public.events
    set going = going + p_quantity
    where id = v_tier.event_id;

  insert into public.tickets (
    id, user_id, event_id, tier_id, tier_name, quantity, status, reference,
    purchased_at, unit_price_pesewas, commission_pesewas
  ) values (
    p_ticket_id, p_user_id, v_tier.event_id, v_tier.id, v_tier.name,
    p_quantity, p_status, p_reference, now(), p_unit_price_pesewas,
    p_commission_pesewas
  )
  returning to_jsonb(public.tickets.*) into v_ticket;

  return v_ticket;
end;
$$;

create or replace function public.release_ticket(p_ticket_id text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ticket public.tickets%rowtype;
begin
  select * into v_ticket from public.tickets where id = p_ticket_id for update;
  if not found or v_ticket.status <> 'pending' then return; end if;

  update public.event_tiers
    set available = case
          when unlimited then available
          else available + v_ticket.quantity
        end,
        sales_closed = false
    where id = v_ticket.tier_id;

  update public.events
    set going = greatest(0, going - v_ticket.quantity)
    where id = v_ticket.event_id;

  delete from public.tickets where id = p_ticket_id;
end;
$$;
