-- Tie existing product rows to the seller account that already owns them.
--
-- Seed rows carried owner_user_id (and often a business_id) but left the
-- seller_user_id column empty. Media migration and seller-owned writes need
-- that column, so fill it from the owner, or from the linked business when the
-- row predates owner_user_id. Only rows whose resolved account already has a
-- sellers row are touched; anything unresolved stays null for a human to fix.
-- Safe to run more than once.

update public.events as e
set seller_user_id = e.owner_user_id
where e.seller_user_id is null
  and e.owner_user_id is not null
  and exists (
    select 1 from public.sellers s where s.clerk_user_id = e.owner_user_id
  );

update public.events as e
set seller_user_id = b.user_id
from public.businesses as b
where e.business_id = b.id
  and e.seller_user_id is null
  and b.user_id is not null
  and exists (
    select 1 from public.sellers s where s.clerk_user_id = b.user_id
  );

update public.event_tiers as et
set seller_user_id = e.seller_user_id
from public.events as e
where et.event_id = e.id
  and et.seller_user_id is null
  and e.seller_user_id is not null;

update public.restaurants as r
set seller_user_id = r.owner_user_id
where r.seller_user_id is null
  and r.owner_user_id is not null
  and exists (
    select 1 from public.sellers s where s.clerk_user_id = r.owner_user_id
  );

update public.restaurants as r
set seller_user_id = b.user_id
from public.businesses as b
where r.business_id = b.id
  and r.seller_user_id is null
  and b.user_id is not null
  and exists (
    select 1 from public.sellers s where s.clerk_user_id = b.user_id
  );

update public.menu_items as mi
set seller_user_id = r.seller_user_id
from public.restaurants as r
where mi.restaurant_id = r.id
  and mi.seller_user_id is null
  and r.seller_user_id is not null;
