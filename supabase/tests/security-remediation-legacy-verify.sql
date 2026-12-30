do $$
declare
  r jsonb;
  n integer;
begin
  if (select business_id from public.payments where id = 'legacy-p1') <> 'legacy-biz' then
    raise exception 'legacy ticket payment business_id was not backfilled';
  end if;
  if (select business_id from public.payments where id = 'legacy-p2') is not null then
    raise exception 'legacy order payment business_id should remain null';
  end if;
  if (select business_id from public.payments where id = 'legacy-p3') is not null then
    raise exception 'unlinked legacy payment business_id should remain null';
  end if;
  if (select business_id from public.payments where id = 'legacy-p4') is not null then
    raise exception 'second legacy order payment business_id should remain null';
  end if;

  if (select business_id from public.orders where id = 'legacy-o1') <> 'legacy-biz' then
    raise exception 'legacy order business_id was not backfilled';
  end if;
  if (select seller_user_id from public.orders where id = 'legacy-o1') <> 'legacy-owner' then
    raise exception 'legacy order seller fallback was not backfilled';
  end if;
  if (select business_id from public.orders where id = 'legacy-o2') is not null then
    raise exception 'second legacy order business_id should remain null';
  end if;
  if (select seller_user_id from public.orders where id = 'legacy-o2') <> 'legacy-other' then
    raise exception 'second legacy order owner fallback was not backfilled';
  end if;

  if (select business_id from public.order_lines where id = 'legacy-l1') <> 'legacy-biz'
     or (select seller_user_id from public.order_lines where id = 'legacy-l1') <> 'legacy-owner' then
    raise exception 'legacy order line business/seller not backfilled';
  end if;
  if (select business_id from public.order_lines where id = 'legacy-l2') is not null
     or (select seller_user_id from public.order_lines where id = 'legacy-l2') <> 'legacy-other' then
    raise exception 'second legacy order line backfill wrong';
  end if;

  select count(*) into n from public.payments;
  if n <> 4 then raise exception 'legacy payments count changed: %', n; end if;
  select count(*) into n from public.orders;
  if n <> 2 then raise exception 'legacy orders count changed: %', n; end if;
  select count(*) into n from public.order_lines;
  if n <> 2 then raise exception 'legacy order lines count changed: %', n; end if;
  select count(*) into n from public.tickets;
  if n <> 1 then raise exception 'legacy tickets count changed: %', n; end if;
  select count(*) into n from public.payouts;
  if n <> 3 then raise exception 'legacy payouts count changed: %', n; end if;

  if (select status from public.payments where id = 'legacy-p1') <> 'pending' then
    raise exception 'legacy pending payment status changed';
  end if;
  if (select status from public.payments where id = 'legacy-p2') <> 'success' then
    raise exception 'legacy paid payment status changed';
  end if;
  if (select status from public.tickets where id = 'legacy-t1') <> 'pending' then
    raise exception 'legacy ticket status changed';
  end if;
  if (select status from public.payouts where id = 'legacy-po1') <> 'pending'
     or (select amount_pesewas from public.payouts where id = 'legacy-po1') <> 700 then
    raise exception 'legacy pending payout changed';
  end if;
  if (select status from public.payouts where id = 'legacy-po3') <> 'processing'
     or (select transfer_code from public.payouts where id = 'legacy-po3') <> 'TRF-OLD'
     or (select recipient_code from public.payouts where id = 'legacy-po3') <> 'RCP-LEGACY' then
    raise exception 'legacy processing payout changed';
  end if;

  if to_regclass('public.payment_ticket_lines') is null then
    raise exception 'payment_ticket_lines table missing';
  end if;
  if to_regclass('public.media_uploads') is null then
    raise exception 'media_uploads table missing';
  end if;
  if exists (select 1 from public.payment_ticket_lines) then
    raise exception 'payment_ticket_lines should start empty';
  end if;
  if exists (select 1 from public.media_uploads) then
    raise exception 'media_uploads should start empty';
  end if;
  if not (select relrowsecurity from pg_class where oid = 'public.media_uploads'::regclass) then
    raise exception 'media_uploads RLS missing';
  end if;
  if not (select relrowsecurity from pg_class where oid = 'public.ticket_requests'::regclass) then
    raise exception 'ticket_requests RLS missing';
  end if;
  if not (select relrowsecurity from pg_class where oid = 'public.payment_ticket_lines'::regclass) then
    raise exception 'payment_ticket_lines RLS missing';
  end if;

  if exists (
    select 1 from pg_indexes
     where schemaname = 'public' and indexname = 'payouts_transfer_reference_unique'
  ) then
    raise exception 'payout transfer reference must allow grouped payouts';
  end if;
  if not exists (
    select 1 from pg_indexes
     where schemaname = 'public' and indexname = 'payouts_transfer_reference_idx'
  ) then
    raise exception 'non-unique payout transfer reference index missing';
  end if;

  if has_function_privilege('anon', 'public.claim_seller_payouts(text, text, integer, text)', 'execute') then
    raise exception 'anon must not execute the new claim_seller_payouts';
  end if;
  if has_function_privilege('authenticated', 'public.record_seller_payout_result(text[], text, text, boolean)', 'execute') then
    raise exception 'authenticated must not execute record_seller_payout_result';
  end if;
  if not has_function_privilege('service_role', 'public.release_ticket(text)', 'execute') then
    raise exception 'service_role must execute release_ticket';
  end if;
  if not has_function_privilege('service_role', 'public.restore_seller_payouts(text[], text)', 'execute') then
    raise exception 'service_role must execute restore_seller_payouts';
  end if;
  if to_regprocedure('public.claim_seller_payouts(text, text, integer)') is not null then
    raise exception 'old claim_seller_payouts signature must be gone';
  end if;
  if to_regprocedure('public.complete_seller_payouts(text[], text, text)') is not null then
    raise exception 'old complete_seller_payouts must be gone';
  end if;

  r := public.claim_seller_payouts('legacy-biz', 'legacy-owner', 1000, 'WD-LEGACY-1');
  if (r ->> 'count')::integer <> 2 or (r ->> 'amount_pesewas')::integer <> 1000 then
    raise exception 'legacy pending payouts were not claimable: %', r;
  end if;
  if (select count(*) from public.payouts
       where id in ('legacy-po1', 'legacy-po2')
         and status = 'processing'
         and transfer_reference = 'WD-LEGACY-1') <> 2 then
    raise exception 'legacy grouped payouts must share one reference';
  end if;
  if (select status from public.payouts where id = 'legacy-po3') <> 'processing'
     or (select transfer_code from public.payouts where id = 'legacy-po3') <> 'TRF-OLD' then
    raise exception 'already-processing legacy payout must remain untouched';
  end if;

  perform public.record_seller_payout_result(
    array['legacy-po1', 'legacy-po2'], 'TRF-LEGACY', 'RCP-LEGACY', false
  );
  if (select count(*) from public.payouts
       where id in ('legacy-po1', 'legacy-po2')
         and status = 'processing'
         and transfer_code = 'TRF-LEGACY'
         and paid_at is null) <> 2 then
    raise exception 'pending provider transfer changed payout status';
  end if;

  perform public.record_seller_payout_result(
    array['legacy-po1', 'legacy-po2'], 'TRF-LEGACY', 'RCP-LEGACY', true
  );
  if (select count(*) from public.payouts
       where id in ('legacy-po1', 'legacy-po2')
         and status = 'paid'
         and transfer_code = 'TRF-LEGACY'
         and paid_at is not null) <> 2 then
    raise exception 'settled grouped payouts were not marked paid';
  end if;
end $$;

select 'legacy security-remediation upgrade passed' as result;
