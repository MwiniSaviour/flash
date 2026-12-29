-- Flash — seller-initiated withdrawals from the console Payments page.
--
-- Payout rows carry the business they came from so a withdrawal is scoped to
-- one business's own sales, never another business of the same owner and never
-- a driver payout. Claiming the rows is one locked write: it verifies the
-- owner, the verified payout recipient, and the expected balance before moving
-- pending rows to processing, so two concurrent clicks cannot pay twice.

alter table public.payouts
  add column business_id text references public.businesses (id) on delete set null;

create index payouts_business_status_idx
  on public.payouts (business_id, kind, status);

-- Backfill existing seller payouts from their linked order or ticket.
update public.payouts as p
  set business_id = r.business_id
  from public.payments as pay
  join public.orders as o on o.id = pay.order_id
  join public.restaurants as r on r.id = o.restaurant_id
 where p.payment_id = pay.id
   and p.business_id is null;

update public.payouts as p
  set business_id = e.business_id
  from public.payments as pay
  join public.tickets as t on t.id = pay.ticket_id
  join public.events as e on e.id = t.event_id
 where p.payment_id = pay.id
   and p.business_id is null;

-- Atomically lock and claim every pending seller payout for one business.
create or replace function public.claim_seller_payouts(
  p_business_id text,
  p_user_id text,
  p_expected_amount_pesewas integer
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_business public.businesses%rowtype;
  v_ids text[];
  v_amount bigint;
begin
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
     set status = 'processing'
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

-- A failed transfer returns the claimed rows to the withdrawable balance.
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
         reason = left(coalesce(p_reason, ''), 200)
   where id = any(p_payout_ids)
     and status = 'processing'
     and kind = 'seller';
end;
$$;

-- A successful transfer marks the claimed rows paid.
create or replace function public.complete_seller_payouts(
  p_payout_ids text[],
  p_transfer_code text,
  p_recipient_code text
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
     set status = 'paid',
         transfer_code = coalesce(p_transfer_code, ''),
         recipient_code = coalesce(p_recipient_code, ''),
         paid_at = now(),
         reason = 'Seller withdrawal'
   where id = any(p_payout_ids)
     and status = 'processing'
     and kind = 'seller';
end;
$$;

-- Exact totals over all payout rows plus a bounded recent list for the screen.
create or replace function public.seller_withdrawal_summary(
  p_business_id text,
  p_user_id text
) returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_business public.businesses%rowtype;
  v_available bigint;
  v_processing bigint;
  v_paid bigint;
  v_recent jsonb;
begin
  select * into v_business
    from public.businesses
   where id = p_business_id
     and user_id = p_user_id;

  if not found then
    raise exception 'That business is not yours to view.';
  end if;

  select
    coalesce(sum(amount_pesewas) filter (where status = 'pending'), 0),
    coalesce(sum(amount_pesewas) filter (where status = 'processing'), 0),
    coalesce(sum(amount_pesewas) filter (where status = 'paid'), 0)
    into v_available, v_processing, v_paid
    from public.payouts
   where business_id = p_business_id
     and kind = 'seller'
     and user_id = p_user_id;

  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]'::jsonb)
    into v_recent
    from (
      select id, amount_pesewas, status, reason, created_at, paid_at
        from public.payouts
       where business_id = p_business_id
         and kind = 'seller'
         and user_id = p_user_id
       order by created_at desc
       limit 8
    ) as x;

  return jsonb_build_object(
    'available_pesewas', v_available,
    'processing_pesewas', v_processing,
    'paid_pesewas', v_paid,
    'ready', coalesce(v_business.settlement_verified, false)
             and nullif(btrim(coalesce(v_business.transfer_recipient_code, '')), '') is not null,
    'recent', v_recent
  );
end;
$$;

grant execute on function public.claim_seller_payouts(text, text, integer) to service_role;
grant execute on function public.restore_seller_payouts(text[], text) to service_role;
grant execute on function public.complete_seller_payouts(text[], text, text) to service_role;
grant execute on function public.seller_withdrawal_summary(text, text) to service_role;
