-- Flash — server-enforced ticket payment guards.
--
-- The booking actions re-read the tier price from the database, but the
-- reserve_ticket RPC accepts price and status from its caller. Enforce the
-- invariant at the database boundary too: a free tier is confirmed, a paid
-- tier is pending until Paystack verifies a matching charge, and the recorded
-- price always equals the tier's stored price.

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
  v_expected_pesewas integer;
begin
  select * into v_tier from public.event_tiers where id = p_tier_id for update;

  if not found then
    raise exception 'That ticket tier is no longer available.';
  end if;

  if v_tier.sales_closed then
    raise exception 'Ticket sales for this tier are closed.';
  end if;

  if p_quantity is null or p_quantity < 1 or p_quantity > 10 then
    raise exception 'Choose between 1 and 10 tickets.';
  end if;

  if v_tier.available < p_quantity then
    raise exception 'Only % tickets are left.', v_tier.available;
  end if;

  -- price is stored in whole cedis; the charge must match it exactly.
  v_expected_pesewas := v_tier.price * 100;
  if p_unit_price_pesewas is distinct from v_expected_pesewas then
    raise exception 'Ticket price does not match the tier.';
  end if;

  if p_commission_pesewas is null or p_commission_pesewas < 0 then
    raise exception 'Invalid ticket commission.';
  end if;

  -- Only a genuinely free tier may be confirmed at reservation time.
  if v_expected_pesewas = 0 and p_status <> 'confirmed' then
    raise exception 'Free tickets must be confirmed.';
  end if;
  if v_expected_pesewas > 0 and p_status <> 'pending' then
    raise exception 'Paid tickets cannot be confirmed before payment.';
  end if;

  update public.event_tiers
    set available = available - p_quantity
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

-- Releasing a failed payment returns inventory without reopening sales that a
-- planner closed in the meantime.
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
    set available = available + v_ticket.quantity
    where id = v_ticket.tier_id;

  update public.events
    set going = greatest(0, going - v_ticket.quantity)
    where id = v_ticket.event_id;

  delete from public.tickets where id = p_ticket_id;
end;
$$;
