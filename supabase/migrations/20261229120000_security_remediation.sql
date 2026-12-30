-- Security remediation: private ticket RPCs and waitlists, atomic ticket
-- fulfilment, seller snapshots, payout claim/reconciliation, order delivery
-- confirmation and upload quotas.

-- ---------------------------------------------------------------------------
-- 1. Ticket requests and RPC privileges
-- ---------------------------------------------------------------------------

alter table public.ticket_requests enable row level security;
revoke all on table public.ticket_requests from public, anon, authenticated;
grant select, insert, update, delete on table public.ticket_requests to service_role;

-- reserve_ticket and release_ticket are intentionally not redefined here.
-- 20261229130000_ticket_and_withdrawal_rpc_hardening.sql later replaces both
-- with the canonical limits, pricing checks and service_role-only grants.

-- Releases stale holds so abandoned checkouts do not strand inventory forever.
create or replace function public.release_expired_ticket_reservations(
  p_older_than_minutes integer default 30,
  p_limit integer default 100
) returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ticket public.tickets%rowtype;
  v_current public.tickets%rowtype;
  v_released integer := 0;
begin
  if p_older_than_minutes is null or p_older_than_minutes < 1 then
    raise exception 'Invalid reservation age.';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 500 then
    raise exception 'Invalid reservation cleanup limit.';
  end if;

  for v_ticket in
    select * from public.tickets
    where status = 'pending'
      and purchased_at < now() - make_interval(mins => p_older_than_minutes)
    order by purchased_at
    limit p_limit
  loop
    -- Claim the checkout before releasing inventory. Fulfilment locks the
    -- payment row first too, so an expired checkout can never succeed after
    -- its ticket lines are cascaded away by the delete below.
    update public.payments p
    set status = 'failed',
        updated_at = now()
    where p.status = 'pending'
      and (
        p.ticket_id = v_ticket.id
        or exists (
          select 1
          from public.payment_ticket_lines l
          where l.payment_id = p.id
            and l.ticket_id = v_ticket.id
        )
      );

    if exists (
      select 1
      from public.payments p
      where p.status = 'success'
        and (
          p.ticket_id = v_ticket.id
          or exists (
            select 1
            from public.payment_ticket_lines l
            where l.payment_id = p.id
              and l.ticket_id = v_ticket.id
          )
        )
    ) then
      continue;
    end if;

    select * into v_current
    from public.tickets
    where id = v_ticket.id
      and status = 'pending'
    for update;
    if not found then
      continue;
    end if;

    perform public.release_ticket(v_ticket.id);
    v_released := v_released + 1;
  end loop;

  return v_released;
end;
$$;

revoke all on function public.release_expired_ticket_reservations(integer, integer)
  from public, anon, authenticated;
grant execute on function public.release_expired_ticket_reservations(integer, integer)
  to service_role;

-- ---------------------------------------------------------------------------
-- 2. Ticket payment attribution and order seller snapshots
-- ---------------------------------------------------------------------------

alter table public.payments
  add column if not exists business_id text references public.businesses (id) on delete set null;

update public.payments p
set business_id = e.business_id
from public.tickets t
join public.events e on e.id = t.event_id
where p.ticket_id = t.id
  and p.business_id is null;

create index if not exists payments_business_id_idx on public.payments (business_id);

alter table public.orders
  add column if not exists business_id text,
  add column if not exists seller_user_id text;

update public.orders o
set business_id = coalesce(o.business_id, r.business_id),
    seller_user_id = coalesce(o.seller_user_id, r.seller_user_id, r.owner_user_id)
from public.restaurants r
where o.restaurant_id = r.id
  and (o.business_id is null or o.seller_user_id is null);

alter table public.order_lines
  add column if not exists business_id text,
  add column if not exists seller_user_id text;

update public.order_lines l
set business_id = coalesce(l.business_id, o.business_id),
    seller_user_id = coalesce(l.seller_user_id, o.seller_user_id)
from public.orders o
where l.order_id = o.id
  and (l.business_id is null or l.seller_user_id is null);

create table if not exists public.payment_ticket_lines (
  payment_id          text not null references public.payments (id) on delete cascade,
  ticket_id           text not null references public.tickets (id) on delete cascade,
  event_id            text references public.events (id) on delete cascade,
  business_id         text references public.businesses (id) on delete set null,
  seller_user_id      text,
  quantity            integer not null,
  unit_price_pesewas  integer not null,
  line_total_pesewas  integer not null,
  commission_pesewas  integer not null,
  seller_net_pesewas  integer not null,
  created_at          timestamptz not null default now(),
  primary key (payment_id, ticket_id),
  constraint payment_ticket_lines_quantity_positive check (quantity > 0),
  constraint payment_ticket_lines_money_positive check (
    unit_price_pesewas >= 0 and line_total_pesewas >= 0
    and commission_pesewas >= 0 and seller_net_pesewas >= 0
  )
);

create index if not exists payment_ticket_lines_ticket_id_idx
  on public.payment_ticket_lines (ticket_id);
create index if not exists payment_ticket_lines_business_id_idx
  on public.payment_ticket_lines (business_id);

alter table public.payment_ticket_lines enable row level security;
revoke all on table public.payment_ticket_lines from public, anon, authenticated;
grant select, insert, update, delete on table public.payment_ticket_lines to service_role;

-- ---------------------------------------------------------------------------
-- 3. Payout claims and idempotent transfers
-- ---------------------------------------------------------------------------

alter table public.payouts
  add column if not exists transfer_reference text not null default '';

create unique index if not exists payouts_transfer_reference_unique
  on public.payouts (transfer_reference)
  where transfer_reference <> '';

-- ---------------------------------------------------------------------------
-- 4. Atomic payment fulfilment
-- ---------------------------------------------------------------------------

create or replace function public.fulfil_payment(p_reference text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_payment public.payments%rowtype;
  v_order public.orders%rowtype;
  v_line record;
  v_seller text;
  v_has_lines boolean := false;
  v_line_count integer := 0;
  v_ready_count integer := 0;
  v_wrong_owner integer := 0;
  v_ticket_total bigint := 0;
  v_legacy_status text;
  v_legacy_user text;
begin
  select * into v_payment
  from public.payments
  where reference = p_reference
  for update;

  if not found then
    return jsonb_build_object('fulfilled', false, 'reason', 'not_found');
  end if;

  if v_payment.status = 'success' then
    return jsonb_build_object(
      'fulfilled', false,
      'reason', 'already_paid',
      'payment_id', v_payment.id,
      'reference', v_payment.reference
    );
  end if;

  if v_payment.status <> 'pending' then
    return jsonb_build_object(
      'fulfilled', false,
      'reason', 'not_pending',
      'payment_id', v_payment.id,
      'reference', v_payment.reference
    );
  end if;

  -- The coupon (payment) must still have every ticket it was sold with before
  -- it can be marked paid. Expired reservations are failed by the sweeper, but
  -- this guard also stops a missing/corrupted ticket line from becoming a
  -- successful payment with no ticket and an orphaned seller payout.
  select count(*) into v_line_count
  from public.payment_ticket_lines
  where payment_id = v_payment.id;

  if v_line_count > 0 then
    select count(*) into v_ready_count
    from public.payment_ticket_lines l
    join public.tickets t on t.id = l.ticket_id
    where l.payment_id = v_payment.id
      and t.status in ('pending', 'confirmed');

    if v_ready_count <> v_line_count then
      return jsonb_build_object(
        'fulfilled', false,
        'reason', 'tickets_expired',
        'payment_id', v_payment.id,
        'reference', v_payment.reference
      );
    end if;

    select coalesce(sum(t.quantity * t.unit_price_pesewas), 0),
           count(*) filter (where t.user_id <> v_payment.user_id)
      into v_ticket_total, v_wrong_owner
    from public.payment_ticket_lines l
    join public.tickets t on t.id = l.ticket_id
    where l.payment_id = v_payment.id;

    if v_wrong_owner > 0 or v_ticket_total > v_payment.amount_pesewas then
      return jsonb_build_object(
        'fulfilled', false,
        'reason', 'ticket_mismatch',
        'payment_id', v_payment.id,
        'reference', v_payment.reference
      );
    end if;
  elsif v_payment.ticket_id is not null then
    select t.status, t.user_id, t.quantity * t.unit_price_pesewas
      into v_legacy_status, v_legacy_user, v_ticket_total
    from public.tickets t
    where t.id = v_payment.ticket_id;

    if v_legacy_status is null or v_legacy_status not in ('pending', 'confirmed') then
      return jsonb_build_object(
        'fulfilled', false,
        'reason', 'tickets_expired',
        'payment_id', v_payment.id,
        'reference', v_payment.reference
      );
    end if;

    if v_legacy_user <> v_payment.user_id or v_ticket_total > v_payment.amount_pesewas then
      return jsonb_build_object(
        'fulfilled', false,
        'reason', 'ticket_mismatch',
        'payment_id', v_payment.id,
        'reference', v_payment.reference
      );
    end if;
  elsif v_payment.kind = 'ticket' then
    return jsonb_build_object(
      'fulfilled', false,
      'reason', 'tickets_expired',
      'payment_id', v_payment.id,
      'reference', v_payment.reference
    );
  end if;

  update public.payments
  set status = 'success', paid_at = now(), updated_at = now()
  where id = v_payment.id;

  if v_payment.order_id is not null then
    update public.orders
    set payment_reference = p_reference,
        commission_pesewas = v_payment.commission_pesewas
    where id = v_payment.order_id
    returning * into v_order;

    if found and v_payment.seller_net_pesewas > 0 then
      select coalesce(
        nullif(v_order.seller_user_id, ''),
        (select coalesce(r.seller_user_id, r.owner_user_id)
         from public.restaurants r where r.id = v_order.restaurant_id),
        v_payment.payer_user_id,
        v_payment.user_id
      ) into v_seller;

      insert into public.payouts (
        id, payment_id, user_id, kind, amount_pesewas, status, reason, business_id
      ) values (
        'pay_seller_' || v_payment.id,
        v_payment.id,
        v_seller,
        'seller',
        v_payment.seller_net_pesewas,
        'pending',
        'Settlement from a paid purchase',
        coalesce(
          v_order.business_id,
          (select r.business_id from public.restaurants r where r.id = v_order.restaurant_id)
        )
      ) on conflict (id) do nothing;
    end if;
  end if;

  if v_payment.driver_pesewas > 0 then
    insert into public.payouts (
      id, payment_id, user_id, kind, amount_pesewas, status, reason
    ) values (
      'pay_driver_' || v_payment.id,
      v_payment.id,
      'driver',
      'driver',
      v_payment.driver_pesewas,
      'pending',
      'Delivery fee, released on confirmation'
    ) on conflict (id) do nothing;
  end if;

  select exists(
    select 1 from public.payment_ticket_lines where payment_id = v_payment.id
  ) into v_has_lines;

  if v_has_lines then
    for v_line in
      select * from public.payment_ticket_lines
      where payment_id = v_payment.id
      order by ticket_id
    loop
      update public.tickets
      set payment_reference = p_reference,
          commission_pesewas = v_line.commission_pesewas,
          status = 'confirmed',
          updated_at = now()
      where id = v_line.ticket_id
        and status in ('pending', 'confirmed');

      if v_line.seller_net_pesewas > 0 then
        select coalesce(
          nullif(v_line.seller_user_id, ''),
          (select coalesce(e.seller_user_id, e.owner_user_id)
           from public.events e where e.id = v_line.event_id),
          (select coalesce(e.seller_user_id, e.owner_user_id)
           from public.tickets t join public.events e on e.id = t.event_id
           where t.id = v_line.ticket_id),
          v_payment.payer_user_id,
          v_payment.user_id
        ) into v_seller;

        insert into public.payouts (
          id, payment_id, user_id, kind, amount_pesewas, status, reason, business_id
        ) values (
          'pay_seller_' || v_payment.id || '_' || v_line.ticket_id,
          v_payment.id,
          v_seller,
          'seller',
          v_line.seller_net_pesewas,
          'pending',
          'Settlement from a paid purchase',
          coalesce(
            v_line.business_id,
            (select e.business_id from public.events e where e.id = v_line.event_id),
            (select e.business_id from public.tickets t join public.events e on e.id = t.event_id
             where t.id = v_line.ticket_id)
          )
        ) on conflict (id) do nothing;
      end if;
    end loop;
  elsif v_payment.ticket_id is not null then
    update public.tickets
    set payment_reference = p_reference,
        commission_pesewas = v_payment.commission_pesewas,
        status = 'confirmed',
        updated_at = now()
    where id = v_payment.ticket_id
      and status in ('pending', 'confirmed');

    if v_payment.seller_net_pesewas > 0 then
      select coalesce(
        nullif(v_payment.payer_user_id, ''),
        (select coalesce(e.seller_user_id, e.owner_user_id)
         from public.tickets t join public.events e on e.id = t.event_id
         where t.id = v_payment.ticket_id),
        v_payment.user_id
      ) into v_seller;

      insert into public.payouts (
        id, payment_id, user_id, kind, amount_pesewas, status, reason, business_id
      ) values (
        'pay_seller_' || v_payment.id,
        v_payment.id,
        v_seller,
        'seller',
        v_payment.seller_net_pesewas,
        'pending',
        'Settlement from a paid purchase',
        coalesce(
          v_payment.business_id,
          (select e.business_id from public.tickets t join public.events e on e.id = t.event_id
           where t.id = v_payment.ticket_id)
        )
      ) on conflict (id) do nothing;
    end if;
  end if;

  return jsonb_build_object(
    'fulfilled', true,
    'payment_id', v_payment.id,
    'reference', v_payment.reference
  );
end;
$$;

revoke all on function public.fulfil_payment(text) from public, anon, authenticated;
grant execute on function public.fulfil_payment(text) to service_role;

-- ---------------------------------------------------------------------------
-- 5. Order delivery confirmation
-- ---------------------------------------------------------------------------

create or replace function public.confirm_order_delivery(
  p_order_id text,
  p_user_id text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
  v_already boolean;
begin
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'not_found');
  end if;
  if v_order.user_id <> p_user_id then
    return jsonb_build_object('ok', false, 'reason', 'not_owner');
  end if;
  if v_order.status <> 'delivered' then
    return jsonb_build_object('ok', false, 'reason', 'not_delivered');
  end if;

  v_already := v_order.delivery_confirmed_at is not null;
  if not v_already then
    update public.orders
    set delivery_confirmed_at = now(), updated_at = now()
    where id = v_order.id;
  end if;

  return jsonb_build_object('ok', true, 'already_confirmed', v_already);
end;
$$;

revoke all on function public.confirm_order_delivery(text, text)
  from public, anon, authenticated;
grant execute on function public.confirm_order_delivery(text, text) to service_role;

-- ---------------------------------------------------------------------------
-- 6. Seller image upload reservations and quota
-- ---------------------------------------------------------------------------

create table if not exists public.media_uploads (
  id          text primary key,
  user_id     text not null references public.profiles (id) on delete cascade,
  business_id text not null references public.businesses (id) on delete cascade,
  kind        text not null,
  status      text not null default 'reserved',
  public_id   text not null default '',
  url         text not null default '',
  bytes       integer not null default 0,
  created_at  timestamptz not null default now(),
  stored_at   timestamptz,
  constraint media_uploads_kind_allowed check (kind in ('cover', 'dish', 'poster')),
  constraint media_uploads_status_allowed check (status in ('reserved', 'stored', 'discarded')),
  constraint media_uploads_bytes_positive check (bytes >= 0)
);

create index if not exists media_uploads_user_created_idx
  on public.media_uploads (user_id, created_at desc);

alter table public.media_uploads enable row level security;
revoke all on table public.media_uploads from public, anon, authenticated;
grant select, insert, update, delete on table public.media_uploads to service_role;

create or replace function public.claim_image_upload(
  p_id text,
  p_user_id text,
  p_business_id text,
  p_kind text,
  p_limit integer
) returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_business public.businesses%rowtype;
  v_used integer;
begin
  if p_kind is null or p_kind not in ('cover', 'dish', 'poster') then
    raise exception 'Invalid upload kind.';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 1000 then
    raise exception 'Invalid upload quota.';
  end if;

  select * into v_business
  from public.businesses
  where id = p_business_id
    and user_id = p_user_id
    and status = 'approved'
    and archived_at is null
    and kind = case when p_kind = 'poster' then 'events' else 'restaurant' end;

  if not found then
    return false;
  end if;

  perform pg_advisory_xact_lock(hashtext('media_upload:' || p_user_id));

  select count(*) into v_used
  from public.media_uploads
  where user_id = p_user_id
    and status <> 'discarded'
    and created_at > now() - interval '24 hours';

  if v_used >= p_limit then
    return false;
  end if;

  insert into public.media_uploads (id, user_id, business_id, kind)
  values (p_id, p_user_id, p_business_id, p_kind);

  return true;
end;
$$;

revoke all on function public.claim_image_upload(text, text, text, text, integer)
  from public, anon, authenticated;
grant execute on function public.claim_image_upload(text, text, text, text, integer)
  to service_role;
