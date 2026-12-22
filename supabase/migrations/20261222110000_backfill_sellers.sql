-- Backfill seller rows for owners that already exist in production.
--
-- The sellers table was created after real businesses and products were already
-- in use. The Clerk webhook only upserts a seller on role changes, so existing
-- owners need their seller row seeded from their real profile before they can
-- create menu items, events or ticket tiers.

insert into public.sellers (clerk_user_id, display_name, email)
select
  p.id,
  coalesce(nullif(btrim(p.name), ''), 'ScalDive seller'),
  coalesce(nullif(btrim(p.email), ''), '')
from public.profiles p
where p.id in (
  select user_id from public.businesses where user_id is not null
  union
  select owner_user_id from public.restaurants where owner_user_id is not null
  union
  select owner_user_id from public.events where owner_user_id is not null
)
on conflict (clerk_user_id) do nothing;
