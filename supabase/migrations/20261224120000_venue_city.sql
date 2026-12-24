-- City/town on every venue, from creation onward.
--
-- A kitchen or event is only useful in search when its city is a real,
-- separate value. Neighbourhoods stay neighbourhoods; the city is not buried
-- inside a free-text area and no record is allowed to default to Wa.
--
-- Existing rows are backfilled from an embedded ", Accra"/", Wa" suffix first,
-- then from the linked business, then from known neighbourhoods. Anything
-- genuinely unknown stays blank so the application can ask for it instead of
-- inventing a location.

alter table public.businesses
  add column if not exists city text not null default '';

alter table public.restaurants
  add column if not exists city text not null default '';

alter table public.events
  alter column city set default '';

-- Businesses -----------------------------------------------------------------

update public.businesses
set city = case
  when neighbourhood ~* ',\s*accra\s*$' then 'Accra'
  when neighbourhood ~* ',\s*wa\s*$' then 'Wa'
  when lower(btrim(neighbourhood)) in (
    'osu', 'madina', 'airport residential', 'labadi', 'east legon',
    'cantonments', 'ridge', 'independence'
  ) then 'Accra'
  when lower(btrim(neighbourhood)) in ('wa', 'piisi') then 'Wa'
  else ''
end
where btrim(city) = '';

update public.businesses
set neighbourhood = btrim(regexp_replace(neighbourhood, '\s*,\s*(accra|wa)\s*$', '', 'i'))
where neighbourhood ~* ',\s*(accra|wa)\s*$';

-- Kitchens -------------------------------------------------------------------

update public.restaurants r
set city = btrim(b.city)
from public.businesses b
where r.business_id = b.id
  and btrim(r.city) = ''
  and btrim(b.city) <> '';

update public.restaurants
set city = case
  when neighbourhood ~* ',\s*accra\s*$' then 'Accra'
  when neighbourhood ~* ',\s*wa\s*$' then 'Wa'
  when lower(btrim(neighbourhood)) in (
    'osu', 'madina', 'airport residential', 'labadi', 'east legon',
    'cantonments', 'ridge', 'independence'
  ) then 'Accra'
  when lower(btrim(neighbourhood)) in ('wa', 'piisi') then 'Wa'
  else ''
end
where btrim(city) = '';

update public.restaurants
set neighbourhood = btrim(regexp_replace(neighbourhood, '\s*,\s*(accra|wa)\s*$', '', 'i'))
where neighbourhood ~* ',\s*(accra|wa)\s*$';

-- Events ---------------------------------------------------------------------

update public.events
set city = case
  when neighbourhood ~* ',\s*accra\s*$' then 'Accra'
  when neighbourhood ~* ',\s*wa\s*$' then 'Wa'
end
where neighbourhood ~* ',\s*(accra|wa)\s*$';

update public.events
set city = case
  when lower(btrim(neighbourhood)) in (
    'osu', 'madina', 'airport residential', 'labadi', 'east legon',
    'cantonments', 'ridge', 'independence'
  ) then 'Accra'
  when lower(btrim(neighbourhood)) in ('wa', 'piisi') then 'Wa'
  else city
end
where btrim(city) = '';

update public.events
set neighbourhood = btrim(regexp_replace(neighbourhood, '\s*,\s*(accra|wa)\s*$', '', 'i'))
where neighbourhood ~* ',\s*(accra|wa)\s*$';

-- Lookups --------------------------------------------------------------------

create index if not exists businesses_city_idx on public.businesses (city);
create index if not exists restaurants_city_idx on public.restaurants (city);
create index if not exists events_city_idx on public.events (city);

comment on column public.businesses.city is
  'The city or town the business operates from. Required on every new application.';
comment on column public.restaurants.city is
  'The city or town the kitchen delivers from. Required on every new kitchen.';
comment on column public.events.city is
  'The city or town the event takes place in. Required on every new event.';
