-- Replace the seeded promo banners that claimed a Wa-only launch with honest,
-- city-aware copy. Only the three seeded ids are touched; admin-created
-- banners are left alone.

update public.promo_banners
set
  title = 'One app for Ghana',
  body = 'Tickets, food, rides and parcels in one place.',
  cta_label = 'Explore ScalDive',
  cta_href = '/'
where id = 'bnr-scaldive-wa';

update public.promo_banners
set
  title = 'Run a kitchen or host events?',
  body = 'List your business on ScalDive and reach customers in your city.',
  cta_label = 'For businesses',
  cta_href = '/for-business'
where id = 'bnr-for-business';

update public.promo_banners
set
  title = 'Listings by city',
  body = 'Every published kitchen and event shows its own city and neighbourhood.',
  cta_label = 'How it works',
  cta_href = '/how-it-works'
where id = 'bnr-wa-first';
