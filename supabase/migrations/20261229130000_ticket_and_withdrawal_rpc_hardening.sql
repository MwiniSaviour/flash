-- Flash - harden the ticket and seller-withdrawal RPCs.
--
-- Completes the two 2026-12-28 follow-up migrations: reserve_ticket keeps the
-- unlimited-tier semantics added by 20261226170000, and every service-role
-- RPC revokes PostgreSQL's default PUBLIC execute grant before granting only
-- service_role.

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

  if p_status is null or p_status not in ('pending', 'confirmed') then
    raise exception 'Invalid ticket status.';
  end if;

  if not coalesce(v_tier.unlimited, false) and v_tier.available < p_quantity then
    raise exception 'Only % tickets are left.', v_tier.available;
  end if;

  v_expected_pesewas := greatest(0, round(v_tier.price * 100))::integer;
  if p_unit_price_pesewas is distinct from v_expected_pesewas then
    raise exception 'The ticket price has changed. Refresh and try again.';
  end if;

  if p_commission_pesewas is null or p_commission_pesewas < 0 then
    raise exception 'Invalid ticket commission.';
  end if;

  if v_expected_pesewas = 0 and p_status <> 'confirmed' then
    raise exception 'Free tickets must be confirmed.';
  end if;
  if v_expected_pesewas > 0 and p_status <> 'pending' then
    raise exception 'Paid tickets cannot be confirmed before payment.';
  end if;

  update public.event_tiers
    set available = case
      when coalesce(unlimited, false) then available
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
      when coalesce(unlimited, false) then available
      else available + v_ticket.quantity
    end
    where id = v_ticket.tier_id;

  update public.events
    set going = greatest(0, going - v_ticket.quantity)
    where id = v_ticket.event_id;

  delete from public.tickets where id = p_ticket_id;
end;
$$;

revoke all on function public.reserve_ticket(text, text, text, text, integer, integer, integer, text)
  from public, anon, authenticated;
grant execute on function public.reserve_ticket(text, text, text, text, integer, integer, integer, text)
  to service_role;

revoke all on function public.release_ticket(text)
  from public, anon, authenticated;
grant execute on function public.release_ticket(text)
  to service_role;

revoke all on function public.claim_seller_payouts(text, text, integer)
  from public, anon, authenticated;
grant execute on function public.claim_seller_payouts(text, text, integer)
  to service_role;

revoke all on function public.restore_seller_payouts(text[], text)
  from public, anon, authenticated;
grant execute on function public.restore_seller_payouts(text[], text)
  to service_role;

revoke all on function public.complete_seller_payouts(text[], text, text)
  from public, anon, authenticated;
grant execute on function public.complete_seller_payouts(text[], text, text)
  to service_role;

revoke all on function public.seller_withdrawal_summary(text, text)
  from public, anon, authenticated;
grant execute on function public.seller_withdrawal_summary(text, text)
  to service_role;
