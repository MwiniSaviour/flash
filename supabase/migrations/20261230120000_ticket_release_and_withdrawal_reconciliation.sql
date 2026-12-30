-- A failed booking must be able to undo a confirmed free ticket and the
-- pending commission charge that goes with it. Paid tickets still only release
-- while pending, and no ticket with a successful payment is ever released.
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
  if not found then return; end if;

  if exists (
    select 1 from public.payments
     where ticket_id = p_ticket_id
       and status = 'success'
  ) then
    return;
  end if;

  if v_ticket.status = 'pending' then
    null;
  elsif v_ticket.status = 'confirmed'
    and coalesce(v_ticket.unit_price_pesewas, 1) = 0 then
    null;
  else
    return;
  end if;

  delete from public.payments
   where ticket_id = p_ticket_id
     and kind = 'ticket'
     and status = 'pending';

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

revoke all on function public.release_ticket(text) from public, anon, authenticated;
grant execute on function public.release_ticket(text) to service_role;

-- A grouped withdrawal settles several payout rows with one provider
-- reference, so the reference identifies a group rather than one row.
drop index if exists public.payouts_transfer_reference_unique;
create index if not exists payouts_transfer_reference_idx
  on public.payouts (transfer_reference)
  where transfer_reference <> '';

drop function if exists public.claim_seller_payouts(text, text, integer);

create function public.claim_seller_payouts(
  p_business_id text,
  p_user_id text,
  p_expected_amount_pesewas integer,
  p_transfer_reference text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_business public.businesses%rowtype;
  v_ids text[];
  v_amount bigint;
  v_reference text := btrim(coalesce(p_transfer_reference, ''));
begin
  if v_reference = '' or char_length(v_reference) > 100 then
    raise exception 'Transfer reference missing.';
  end if;

  select * into v_business
    from public.businesses
   where id = p_business_id
     and user_id = p_user_id
     for update;

  if not found then
    raise exception 'That business is not yours to withdraw from.';
  end if;

  if v_business.status <> 'approved' then
    raise exception 'Your application must be approved before you can withdraw.';
  end if;

  if not coalesce(v_business.settlement_verified, false)
     or nullif(btrim(coalesce(v_business.transfer_recipient_code, '')), '') is null then
    raise exception 'Verify a payout account before withdrawing.';
  end if;

  select coalesce(array_agg(id order by created_at, id), '{}'::text[]),
         coalesce(sum(amount_pesewas), 0)::bigint
    into v_ids, v_amount
    from public.payouts
   where business_id = p_business_id
     and kind = 'seller'
     and status = 'pending'
     and user_id = p_user_id;

  if v_amount < 100 then
    raise exception 'The minimum withdrawal is GHC1.';
  end if;

  if v_amount <> coalesce(p_expected_amount_pesewas, -1)::bigint then
    raise exception 'The available balance changed. Refresh and try again.';
  end if;

  update public.payouts
     set status = 'processing',
         transfer_reference = v_reference,
         transfer_code = '',
         recipient_code = '',
         paid_at = null
   where id = any(v_ids)
     and status = 'pending'
     and kind = 'seller';

  return jsonb_build_object(
    'amount_pesewas', v_amount,
    'payout_ids', to_jsonb(v_ids),
    'count', coalesce(array_length(v_ids, 1), 0)
  );
end;
$$;

revoke all on function public.claim_seller_payouts(text, text, integer, text)
  from public, anon, authenticated;
grant execute on function public.claim_seller_payouts(text, text, integer, text)
  to service_role;

create or replace function public.restore_seller_payouts(
  p_payout_ids text[],
  p_reason text
) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_payout_ids is null or array_length(p_payout_ids, 1) is null then
    return;
  end if;

  update public.payouts
     set status = 'pending',
         reason = left(coalesce(p_reason, ''), 200),
         transfer_reference = '',
         transfer_code = '',
         recipient_code = '',
         paid_at = null
   where id = any(p_payout_ids)
     and status = 'processing'
     and kind = 'seller';
end;
$$;

revoke all on function public.restore_seller_payouts(text[], text)
  from public, anon, authenticated;
grant execute on function public.restore_seller_payouts(text[], text)
  to service_role;

create or replace function public.record_seller_payout_result(
  p_payout_ids text[],
  p_transfer_code text,
  p_recipient_code text,
  p_paid boolean
) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_payout_ids is null or array_length(p_payout_ids, 1) is null then
    return;
  end if;

  update public.payouts
     set status = case when coalesce(p_paid, false) then 'paid' else 'processing' end,
         transfer_code = coalesce(p_transfer_code, ''),
         recipient_code = coalesce(p_recipient_code, ''),
         paid_at = case when coalesce(p_paid, false) then now() else paid_at end,
         reason = 'Seller withdrawal'
   where id = any(p_payout_ids)
     and status = 'processing'
     and kind = 'seller';
end;
$$;

revoke all on function public.record_seller_payout_result(text[], text, text, boolean)
  from public, anon, authenticated;
grant execute on function public.record_seller_payout_result(text[], text, text, boolean)
  to service_role;

drop function if exists public.complete_seller_payouts(text[], text, text);
