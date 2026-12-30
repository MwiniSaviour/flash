-- Flash schema.
--
-- GENERATED FILE — do not edit.
-- Source: supabase/migrations (32 migrations)
-- Refresh: npm run db:schema
--
-- supabase/migrations/20261116115441_init.sql
-- Flash — initial schema.
--
-- The browser never talks to Postgres. Every read and write goes through the
-- Next.js server (the repository in src/lib/flash/repository.ts), which holds
-- the only credentials in the system. Row Level Security is therefore
-- deny-all for anon/authenticated — they have no grants and no policies — and
-- the service role is the only role that can touch a table.
--
-- Conventions:
--   * ids are stable text slugs ('evt-…', 'rst-…', 'tkt-…'), minted by the
--     app for runtime rows and by the seed for demo rows;
--   * money is whole cedis (integer) — Flash never shows decimals;
--   * clock times on events are wall-clock and are stored as UTC instants;
--   * user_id holds a Clerk user id ('user_…') for signed-in customers and
--     the demo user id ('usr-saviour-mwini') for the seeded demo account.

-- ---------------------------------------------------------------------------
-- Shared helpers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles — Clerk owns identity, this owns the product profile
-- ---------------------------------------------------------------------------

create table public.profiles (
  id                    text primary key,
  name                  text not null,
  email                 text not null,
  avatar_src            text not null default '',
  avatar_alt            text not null default '',
  member_since          text not null default '',
  notifications_enabled boolean not null default true,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

comment on table public.profiles is
  'Product profile per customer. Keyed by the Clerk user id.';

-- ---------------------------------------------------------------------------
-- events + tiers — what you can go to
-- ---------------------------------------------------------------------------

create table public.events (
  id            text primary key,
  slug          text not null unique,
  title         text not null,
  subtitle      text not null default '',
  description   text not null default '',
  venue         text not null,
  neighbourhood text not null default '',
  city          text not null default 'Accra',
  distance_km   numeric(4, 1) not null default 0,
  event_date    date not null,
  start_time    time not null,
  end_time      time not null,
  image_src     text not null,
  image_alt     text not null,
  categories    text[] not null default '{}',
  featured      boolean not null default false,
  trending      boolean not null default false,
  live          boolean not null default false,
  price_from    integer not null default 0,
  going         integer not null default 0,
  capacity      integer not null default 0,
  owner_user_id text references public.profiles (id) on delete set null,
  discount_percent integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint events_slug_format check (slug ~ '^[a-z0-9-]+$'),
  constraint events_categories_allowed check (
    categories <@ array[
      'Music', 'Comedy', 'Festival', 'Food & Drink',
      'Sports', 'Wellness', 'Party', 'Live Show'
    ]::text[]
  ),
  constraint events_distance_positive check (distance_km >= 0),
  constraint events_price_positive check (price_from >= 0),
  constraint events_capacity_positive check (going >= 0 and capacity >= 0),
  constraint events_discount_range check (discount_percent >= 0 and discount_percent <= 100)
);

comment on table public.events is
  'Events on the Events screen. event_date + start_time are wall-clock and are read as UTC instants.';

create table public.event_tiers (
  id          text primary key,
  event_id    text not null references public.events (id) on delete cascade,
  name        text not null,
  description text not null default '',
  price       integer not null,
  perks       text[] not null default '{}',
  available   integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint event_tiers_price_positive check (price >= 0),
  constraint event_tiers_available_positive check (available >= 0)
);

comment on table public.event_tiers is
  'Ticket tiers per event. price is per ticket, in whole cedis.';

create table public.tickets (
  id           text primary key,
  user_id      text not null references public.profiles (id) on delete cascade,
  event_id     text not null references public.events (id) on delete restrict,
  tier_id      text references public.event_tiers (id) on delete set null,
  tier_name    text not null,
  quantity     integer not null default 1,
  status       text not null default 'confirmed',
  reference    text not null unique,
  purchased_at timestamptz not null default now(),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint tickets_quantity_range check (quantity between 1 and 10),
  constraint tickets_status_allowed check (status in ('confirmed', 'pending', 'used'))
);

comment on table public.tickets is
  'The ticket wallet. tier_name is a snapshot so a renamed tier never rewrites history.';

-- ---------------------------------------------------------------------------
-- businesses — who runs what
--
-- One record is both the application and the business: the customer fills it
-- in, the platform approves it, and the same row then says what the account
-- runs and whether it may publish. The driver side of the product is not built
-- yet, so a driver application stays a record without a console.
-- ---------------------------------------------------------------------------

create table public.businesses (
  id            text primary key,
  user_id       text not null references public.profiles (id) on delete cascade,
  kind          text not null,
  name          text not null,
  email         text not null default '',
  phone         text not null default '',
  neighbourhood text not null default '',
  about         text not null default '',
  status        text not null default 'pending',
  created_at    timestamptz not null default now(),
  decided_at    timestamptz,
  updated_at    timestamptz not null default now(),
  constraint businesses_kind_allowed check (kind in ('restaurant', 'events', 'driver')),
  constraint businesses_status_allowed check (status in ('pending', 'approved', 'declined'))
);

comment on table public.businesses is
  'A business application and, once approved, the business itself.';

-- ---------------------------------------------------------------------------
-- restaurants + menu — what you can eat
-- ---------------------------------------------------------------------------

create table public.restaurants (
  id             text primary key,
  slug           text not null unique,
  name           text not null,
  tagline        text not null default '',
  cuisine        text not null,
  neighbourhood  text not null default '',
  rating         numeric(2, 1) not null default 0,
  rating_count   integer not null default 0,
  delivery_fee   integer not null default 0,
  eta_minutes    integer not null default 30,
  distance_km    numeric(4, 1) not null default 0,
  badge          text,
  discount_percent integer not null default 0,
  owner_user_id  text references public.profiles (id) on delete set null,
  image_src      text not null,
  image_alt      text not null,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint restaurants_slug_format check (slug ~ '^[a-z0-9-]+$'),
  constraint restaurants_cuisine_allowed check (
    cuisine in (
      'Ghanaian', 'Street Food', 'Grill', 'Seafood',
      'Continental', 'Pizza', 'Burgers', 'Breakfast'
    )
  ),
  constraint restaurants_rating_range check (rating >= 0 and rating <= 5),
  constraint restaurants_counts_positive check (
    rating_count >= 0 and delivery_fee >= 0 and eta_minutes >= 0 and distance_km >= 0
  ),
  constraint restaurants_discount_range check (
    discount_percent >= 0 and discount_percent <= 100
  )
);

comment on table public.restaurants is
  'Kitchens on the Food screen. delivery_fee is the base charge; the app adds a per-kilometre rate for the distance beyond the base radius. discount_percent is what the kitchen takes off the food this week. Ratings and prices are demo data.';

create table public.menu_items (
  id            text primary key,
  restaurant_id text not null references public.restaurants (id) on delete cascade,
  name          text not null,
  description   text not null default '',
  tagline       text not null default '',
  price         integer not null,
  image_src     text not null,
  image_alt     text not null,
  popular       boolean not null default false,
  vegetarian    boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint menu_items_price_positive check (price >= 0)
);

comment on table public.menu_items is
  'Menu lines per kitchen. price is the regular portion, in whole cedis.';

create table public.menu_item_sizes (
  id           text primary key,
  menu_item_id text not null references public.menu_items (id) on delete cascade,
  name         text not null,
  price        integer not null,
  position     integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint menu_item_sizes_price_positive check (price >= 0)
);

comment on table public.menu_item_sizes is
  'The portions a dish comes in. The regular portion carries the menu price.';

create table public.menu_item_toppings (
  id           text primary key,
  menu_item_id text not null references public.menu_items (id) on delete cascade,
  name         text not null,
  price        integer not null default 0,
  position     integer not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint menu_item_toppings_price_positive check (price >= 0)
);

comment on table public.menu_item_toppings is
  'What can be added to a dish, and what that costs.';

-- ---------------------------------------------------------------------------
-- drivers + ride classes — who drives, and what you book
-- ---------------------------------------------------------------------------

create table public.drivers (
  id              text primary key,
  name            text not null,
  rating          numeric(3, 2) not null default 0,
  photo_src       text not null default '',
  photo_alt       text not null default '',
  plate           text not null default '',
  vehicle         text not null default '',
  completed_rides integer not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint drivers_rating_range check (rating >= 0 and rating <= 5),
  constraint drivers_completed_positive check (completed_rides >= 0)
);

comment on table public.drivers is
  'Riders and couriers. One catalogue for rides, food runs and parcels.';

create table public.ride_classes (
  id          text primary key,
  name        text not null,
  description text not null default '',
  seats       integer not null default 1,
  eta_minutes integer not null default 10,
  price       integer not null,
  perk        text not null default '',
  position    integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint ride_classes_id_allowed check (
    id in ('flash-bike', 'flash-go', 'flash-comfort', 'flash-xl')
  ),
  constraint ride_classes_price_positive check (price >= 0 and seats > 0)
);

comment on table public.ride_classes is
  'The four ride products. price is the fare for the standard Accra route.';

-- ---------------------------------------------------------------------------
-- orders + lines — food on the way
-- ---------------------------------------------------------------------------

create table public.orders (
  id            text primary key,
  user_id       text not null references public.profiles (id) on delete cascade,
  restaurant_id text not null references public.restaurants (id) on delete restrict,
  rider_id      text references public.drivers (id) on delete set null,
  number        text not null unique,
  fulfilment    text not null default 'delivery',
  status        text not null default 'preparing',
  subtotal      integer not null default 0,
  discount      integer not null default 0,
  delivery_fee  integer not null default 0,
  address       text not null default '',
  eta_minutes   integer not null default 30,
  reference     text not null unique,
  placed_at     timestamptz not null default now(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint orders_fulfilment_allowed check (fulfilment in ('delivery', 'pickup', 'dine_in')),
  constraint orders_status_allowed check (
    status in ('awaiting confirmation', 'preparing', 'on the way', 'delivered')
  ),
  constraint orders_money_positive check (subtotal >= 0 and discount >= 0 and delivery_fee >= 0),
  constraint orders_eta_positive check (eta_minutes >= 0)
);

comment on table public.orders is
  'Food orders. fulfilment says whether the order is delivered, collected or eaten in; a collected order carries no delivery fee. subtotal + delivery_fee is the total charged to the customer.';

create table public.order_lines (
  id           text primary key,
  order_id     text not null references public.orders (id) on delete cascade,
  menu_item_id text references public.menu_items (id) on delete set null,
  name         text not null,
  size         text not null default '',
  toppings     text[] not null default '{}',
  quantity     integer not null default 1,
  price        integer not null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint order_lines_quantity_positive check (quantity > 0),
  constraint order_lines_price_positive check (price >= 0)
);

comment on table public.order_lines is
  'Order lines. name, size, toppings and price are snapshots taken when the order is placed.';

-- ---------------------------------------------------------------------------
-- rides — a seat booked
-- ---------------------------------------------------------------------------

create table public.rides (
  id                text primary key,
  user_id           text not null references public.profiles (id) on delete cascade,
  rider_id          text references public.drivers (id) on delete set null,
  ride_class        text not null references public.ride_classes (id) on delete restrict,
  pickup            text not null,
  pickup_area       text not null default '',
  dropoff           text not null,
  dropoff_area      text not null default '',
  distance_km       numeric(4, 1) not null default 0,
  duration_minutes  integer not null default 0,
  eta_minutes       integer not null default 10,
  price             integer not null default 0,
  status            text not null default 'requested',
  number            text not null unique,
  reference         text not null unique,
  requested_at      timestamptz not null default now(),
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint rides_status_allowed check (
    status in ('requested', 'accepted', 'arriving', 'in progress', 'completed', 'cancelled')
  ),
  constraint rides_money_positive check (price >= 0 and duration_minutes >= 0 and eta_minutes >= 0)
);

comment on table public.rides is
  'Booked rides. pickup/pickup_area and dropoff/dropoff_area are the street and the area, kept apart so the card can show both.';

-- ---------------------------------------------------------------------------
-- parcels — a courier run
-- ---------------------------------------------------------------------------

create table public.parcels (
  id              text primary key,
  user_id         text not null references public.profiles (id) on delete cascade,
  courier_id      text references public.drivers (id) on delete set null,
  parcel_type     text not null,
  parcel_size     text not null default 'small',
  pickup          text not null,
  pickup_area     text not null default '',
  dropoff         text not null,
  dropoff_area    text not null default '',
  distance_km     numeric(4, 1) not null default 0,
  price           integer not null default 0,
  eta_minutes     integer not null default 30,
  status          text not null default 'booked',
  tracking_number text not null unique,
  scheduled_for   timestamptz,
  requested_at    timestamptz not null default now(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint parcels_size_allowed check (parcel_size in ('small', 'medium', 'large')),
  constraint parcels_status_allowed check (status in ('booked', 'assigned', 'picked up', 'delivered')),
  constraint parcels_money_positive check (price >= 0 and eta_minutes >= 0)
);

comment on table public.parcels is
  'Courier jobs. tracking_number is what the customer reads on the card.';

-- ---------------------------------------------------------------------------
-- saved places — pickup and drop-off shortcuts
-- ---------------------------------------------------------------------------

create table public.saved_places (
  user_id    text not null references public.profiles (id) on delete cascade,
  id         text not null,
  label      text not null,
  detail     text not null default '',
  position   integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

comment on table public.saved_places is
  'Personal shortcuts for the Ride screen, scoped to the customer.';

-- ---------------------------------------------------------------------------
-- Indexes
-- ---------------------------------------------------------------------------

create index events_event_date_idx on public.events (event_date);
create index events_featured_idx on public.events (featured) where featured;
create index events_trending_idx on public.events (trending) where trending;
create index events_owner_user_id_idx on public.events (owner_user_id);

create index event_tiers_event_id_idx on public.event_tiers (event_id);

create index tickets_user_id_idx on public.tickets (user_id);
create index tickets_event_id_idx on public.tickets (event_id);
create index tickets_status_idx on public.tickets (status);

create index menu_items_restaurant_id_idx on public.menu_items (restaurant_id);
create index menu_items_popular_idx on public.menu_items (popular) where popular;

create index menu_item_sizes_menu_item_id_idx on public.menu_item_sizes (menu_item_id);
create index menu_item_toppings_menu_item_id_idx on public.menu_item_toppings (menu_item_id);

create index orders_user_id_idx on public.orders (user_id);
create index orders_restaurant_id_idx on public.orders (restaurant_id);
create index orders_status_idx on public.orders (status);
create index orders_placed_at_idx on public.orders (placed_at desc);

create index order_lines_order_id_idx on public.order_lines (order_id);

create index rides_user_id_idx on public.rides (user_id);
create index rides_status_idx on public.rides (status);
create index rides_requested_at_idx on public.rides (requested_at desc);

create index parcels_user_id_idx on public.parcels (user_id);
create index parcels_status_idx on public.parcels (status);

create index businesses_user_id_idx on public.businesses (user_id);
create index businesses_status_idx on public.businesses (status);

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------

create trigger profiles_set_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger events_set_updated_at before update on public.events
  for each row execute function public.set_updated_at();
create trigger event_tiers_set_updated_at before update on public.event_tiers
  for each row execute function public.set_updated_at();
create trigger tickets_set_updated_at before update on public.tickets
  for each row execute function public.set_updated_at();
create trigger restaurants_set_updated_at before update on public.restaurants
  for each row execute function public.set_updated_at();
create trigger menu_items_set_updated_at before update on public.menu_items
  for each row execute function public.set_updated_at();
create trigger menu_item_sizes_set_updated_at before update on public.menu_item_sizes
  for each row execute function public.set_updated_at();
create trigger menu_item_toppings_set_updated_at before update on public.menu_item_toppings
  for each row execute function public.set_updated_at();
create trigger drivers_set_updated_at before update on public.drivers
  for each row execute function public.set_updated_at();
create trigger ride_classes_set_updated_at before update on public.ride_classes
  for each row execute function public.set_updated_at();
create trigger orders_set_updated_at before update on public.orders
  for each row execute function public.set_updated_at();
create trigger order_lines_set_updated_at before update on public.order_lines
  for each row execute function public.set_updated_at();
create trigger rides_set_updated_at before update on public.rides
  for each row execute function public.set_updated_at();
create trigger parcels_set_updated_at before update on public.parcels
  for each row execute function public.set_updated_at();
create trigger saved_places_set_updated_at before update on public.saved_places
  for each row execute function public.set_updated_at();
create trigger businesses_set_updated_at before update on public.businesses
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Access control
--
-- RLS is enabled on every table and no policy grants anything, so anon and
-- authenticated read nothing: a row is only visible to a role the table has a
-- policy for, and there are none. The service role bypasses RLS and is the
-- only role the Next.js server uses.
--
-- The anon and authenticated roles keep the ordinary select grants, because
-- that is the shape the REST layer expects: it only exposes a table it can
-- see. The grants are not the wall - Row Level Security is. A request that
-- arrives without the service role reads zero rows.
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.events enable row level security;
alter table public.event_tiers enable row level security;
alter table public.tickets enable row level security;
alter table public.restaurants enable row level security;
alter table public.menu_items enable row level security;
alter table public.menu_item_sizes enable row level security;
alter table public.menu_item_toppings enable row level security;
alter table public.drivers enable row level security;
alter table public.ride_classes enable row level security;
alter table public.orders enable row level security;
alter table public.order_lines enable row level security;
alter table public.rides enable row level security;
alter table public.parcels enable row level security;
alter table public.saved_places enable row level security;
alter table public.businesses enable row level security;

grant usage on schema public to anon, authenticated, service_role;

grant select on table public.profiles to anon, authenticated;
grant select on table public.events to anon, authenticated;
grant select on table public.event_tiers to anon, authenticated;
grant select on table public.tickets to anon, authenticated;
grant select on table public.restaurants to anon, authenticated;
grant select on table public.menu_items to anon, authenticated;
grant select on table public.menu_item_sizes to anon, authenticated;
grant select on table public.menu_item_toppings to anon, authenticated;
grant select on table public.drivers to anon, authenticated;
grant select on table public.ride_classes to anon, authenticated;
grant select on table public.orders to anon, authenticated;
grant select on table public.order_lines to anon, authenticated;
grant select on table public.rides to anon, authenticated;
grant select on table public.parcels to anon, authenticated;
grant select on table public.saved_places to anon, authenticated;
grant select on table public.businesses to anon, authenticated;

grant select, insert, update, delete on table public.profiles to service_role;
grant select, insert, update, delete on table public.events to service_role;
grant select, insert, update, delete on table public.event_tiers to service_role;
grant select, insert, update, delete on table public.tickets to service_role;
grant select, insert, update, delete on table public.restaurants to service_role;
grant select, insert, update, delete on table public.menu_items to service_role;
grant select, insert, update, delete on table public.menu_item_sizes to service_role;
grant select, insert, update, delete on table public.menu_item_toppings to service_role;
grant select, insert, update, delete on table public.drivers to service_role;
grant select, insert, update, delete on table public.ride_classes to service_role;
grant select, insert, update, delete on table public.orders to service_role;
grant select, insert, update, delete on table public.order_lines to service_role;
grant select, insert, update, delete on table public.rides to service_role;
grant select, insert, update, delete on table public.parcels to service_role;
grant select, insert, update, delete on table public.saved_places to service_role;
grant select, insert, update, delete on table public.businesses to service_role;

-- supabase/migrations/20261117013000_ride_passengers.sql
-- Flash — the size of the party on a ride.
--
-- The Ride screen lets the customer say how many are travelling, and the
-- server checks that the ride they picked actually seats them. The fare still
-- follows the ride, not the head count, so this column records who is going
-- rather than what it costs.

alter table public.rides
  add column passengers integer not null default 1;

alter table public.rides
  add constraint rides_passengers_allowed check (passengers between 1 and 6);

comment on column public.rides.passengers is
  'How many are travelling. The fare follows the ride class, not this number.';

-- supabase/migrations/20261117013500_parcel_quantity.sql
-- Flash — how many parcels a booking carries.
--
-- The parcel screen asks how many parcels are going, and every parcel is
-- charged on its own, so the count is what moves the price. The server keeps
-- the count with the booking so the receipt and the tracker agree.

alter table public.parcels
  add column quantity integer not null default 1;

alter table public.parcels
  add constraint parcels_quantity_allowed check (quantity between 1 and 6);

comment on column public.parcels.quantity is
  'How many parcels this booking carries. Each one is charged on its own.';

-- supabase/migrations/20261117014000_parcel_recipient.sql
-- Flash — who a parcel is for, and what is inside it.
--
-- A courier needs a name to hand the parcel to and a number to call, and the
-- sender often wants to say what is inside. The server keeps all three with
-- the booking so the receipt, the tracker and the door all agree.

alter table public.parcels
  add column recipient_name text not null default '',
  add column recipient_phone text not null default '',
  add column details text not null default '';

comment on column public.parcels.recipient_name is
  'The person the courier hands the parcel to.';
comment on column public.parcels.recipient_phone is
  'How the courier reaches that person.';
comment on column public.parcels.details is
  'What is inside, in the sender''s own words.';

-- supabase/migrations/20261118090000_business_ownership.sql
-- ---------------------------------------------------------------------------
-- business ownership — a business runs its venue rows
--
-- Until now a console row was claimed by `owner_user_id` alone: whoever owned
-- the profile owned the kitchen or the event. That cannot tell two approved
-- businesses of the same kind apart on one account. The console reads now scope
-- by the business, and `owner_user_id` stays as the historical owner for the
-- customer-facing screens.
--
-- Rows are backfilled to the owner's oldest business of the matching kind, the
-- same row the console used to pick first. Both columns stay nullable because a
-- seeded venue (or a profile that never applied) has no business yet.
-- ---------------------------------------------------------------------------

alter table public.events
  add column business_id text references public.businesses (id) on delete cascade;

alter table public.restaurants
  add column business_id text references public.businesses (id) on delete cascade;

update public.events e
set business_id = b.id
from (
  select distinct on (user_id) id, user_id
  from public.businesses
  where kind = 'events'
  order by user_id, created_at asc, id asc
) b
where b.user_id = e.owner_user_id
  and e.business_id is null;

update public.restaurants r
set business_id = b.id
from (
  select distinct on (user_id) id, user_id
  from public.businesses
  where kind = 'restaurant'
  order by user_id, created_at asc, id asc
) b
where b.user_id = r.owner_user_id
  and r.business_id is null;

-- A kitchen belongs to at most one business; an events business may run many
-- event rows, so events keep a plain lookup index.
create unique index restaurants_business_id_key
  on public.restaurants (business_id);

create index events_business_id_idx
  on public.events (business_id);

comment on column public.events.business_id is
  'The events business that runs this event. Null for seeded rows that predate a business.';

comment on column public.restaurants.business_id is
  'The restaurant business that runs this kitchen. At most one kitchen per business.';

-- supabase/migrations/20261118100000_product_discounts.sql
-- Product-level offers. The restaurant-level discount column stays for old
-- data, but the console now edits discounts on the dish or ticket tier itself.

alter table public.menu_items add column tags text[] not null default '{}';
alter table public.menu_items add column discount_percent integer not null default 0;
alter table public.menu_items add column discount_starts_at date;
alter table public.menu_items add column discount_ends_at date;

alter table public.event_tiers add column discount_percent integer not null default 0;
alter table public.event_tiers add column discount_starts_at date;
alter table public.event_tiers add column discount_ends_at date;

alter table public.menu_items
  add constraint menu_items_discount_percent_check check (discount_percent between 0 and 100),
  add constraint menu_items_discount_window_check check (
    discount_starts_at is null or discount_ends_at is null or discount_ends_at >= discount_starts_at
  );

alter table public.event_tiers
  add constraint event_tiers_discount_percent_check check (discount_percent between 0 and 100),
  add constraint event_tiers_discount_window_check check (
    discount_starts_at is null or discount_ends_at is null or discount_ends_at >= discount_starts_at
  );

comment on column public.menu_items.tags is
  'Short searchable labels the kitchen uses to describe the dish, e.g. vegetarian or spicy.';
comment on column public.menu_items.discount_percent is
  'Percentage off this dish. Replaces the old restaurant-wide offer.';
comment on column public.menu_items.discount_starts_at is
  'First day the discount applies. Null means it applies as soon as it is saved.';
comment on column public.menu_items.discount_ends_at is
  'Last day the discount applies. Null means it does not expire.';
comment on column public.event_tiers.discount_percent is
  'Percentage off this ticket tier. Replaces the old event-wide offer.';
comment on column public.event_tiers.discount_starts_at is
  'First day the discount applies. Null means it applies as soon as it is saved.';
comment on column public.event_tiers.discount_ends_at is
  'Last day the discount applies. Null means it does not expire.';

-- supabase/migrations/20261118110000_payments_admin.sql
-- Flash — payments, commission and platform administration.
--
-- The platform is the merchant of record: one Paystack charge holds the whole
-- amount, and payouts happen after the customer confirms delivery. Commission
-- rates are data, not code, so the admin dashboard can change them.

-- Who can administer the platform.
alter table public.profiles
  add column role text not null default 'customer',
  add constraint profiles_role_allowed check (role in ('customer', 'business', 'admin')),
  add column settlement_bank text not null default '',
  add column settlement_account text not null default '',
  add column transfer_recipient_code text not null default '',
  add column recipient_verified boolean not null default false;

-- Where a driver's delivery fee is sent after confirmation.
alter table public.drivers
  add column payout_recipient_code text not null default '',
  add column payout_name text not null default '';

-- Payment state travels with the things bought.
alter table public.orders
  add column payment_reference text,
  add column commission_pesewas integer not null default 0,
  add column delivery_confirmed_at timestamptz,
  add column self_delivery boolean not null default false;

alter table public.tickets
  add column payment_reference text,
  add column commission_pesewas integer not null default 0;

-- One row holds every rate the platform charges. Basis points, not decimals.
create table public.platform_settings (
  id                                  text primary key,
  goods_commission_bps                integer not null default 300,
  self_delivery_goods_commission_bps  integer not null default 400,
  delivery_commission_bps             integer not null default 300,
  payout_hold_hours                   integer not null default 48,
  updated_at                          timestamptz not null default now(),
  constraint platform_settings_rates check (
    goods_commission_bps between 0 and 10000
    and self_delivery_goods_commission_bps between 0 and 10000
    and delivery_commission_bps between 0 and 10000
    and payout_hold_hours between 0 and 720
  )
);

insert into public.platform_settings (id) values ('platform')
  on conflict (id) do nothing;

comment on table public.platform_settings is
  'The single source for platform commission rates, in basis points.';

-- One payment per checkout attempt, whether electronic or cash on delivery.
create table public.payments (
  id                  text primary key,
  user_id             text not null references public.profiles (id) on delete cascade,
  kind                text not null,
  reference           text not null unique,
  provider            text not null default 'paystack',
  status              text not null default 'pending',
  amount_pesewas      integer not null default 0,
  commission_pesewas  integer not null default 0,
  seller_net_pesewas  integer not null default 0,
  driver_pesewas      integer not null default 0,
  order_id            text references public.orders (id) on delete set null,
  ticket_id           text references public.tickets (id) on delete set null,
  paid_at             timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint payments_kind_allowed check (kind in ('order', 'ticket')),
  constraint payments_provider_allowed check (provider in ('paystack', 'cash')),
  constraint payments_status_allowed check (status in ('pending', 'success', 'failed', 'cash'))
);

-- Seller and driver payouts are held until delivery is confirmed.
create table public.payouts (
  id                  text primary key,
  payment_id          text not null references public.payments (id) on delete cascade,
  -- A payout goes to a seller (a Clerk id in profiles) or a driver (a driver
  -- id), so this is deliberately not a foreign key.
  user_id             text not null,
  kind                text not null,
  amount_pesewas      integer not null default 0,
  status              text not null default 'pending',
  recipient_code      text not null default '',
  transfer_code       text not null default '',
  reason              text not null default '',
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  paid_at             timestamptz,
  constraint payouts_kind_allowed check (kind in ('seller', 'driver')),
  constraint payouts_status_allowed check (status in ('pending', 'processing', 'paid', 'failed'))
);

-- A signed webhook is recorded before it is processed so redelivery is safe.
create table public.paystack_events (
  id            text primary key,
  event         text not null default '',
  reference     text not null default '',
  status        text not null default 'received',
  payload       jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now(),
  constraint paystack_events_status_allowed check (
    status in ('received', 'processed', 'failed', 'duplicate', 'ignored')
  )
);

create index payments_user_id_idx on public.payments (user_id);
create index payments_status_idx on public.payments (status);
create index payouts_payment_id_idx on public.payouts (payment_id);
create index payouts_status_idx on public.payouts (status);

create trigger platform_settings_set_updated_at
  before update on public.platform_settings
  for each row execute function public.set_updated_at();

create trigger payments_set_updated_at
  before update on public.payments
  for each row execute function public.set_updated_at();

create trigger payouts_set_updated_at
  before update on public.payouts
  for each row execute function public.set_updated_at();

alter table public.platform_settings enable row level security;
alter table public.payments enable row level security;
alter table public.payouts enable row level security;
alter table public.paystack_events enable row level security;

grant usage on schema public to anon, authenticated, service_role;

grant select on table public.platform_settings to anon, authenticated;
grant select on table public.payments to anon, authenticated;
grant select on table public.payouts to anon, authenticated;
grant select on table public.paystack_events to anon, authenticated;

grant select, insert, update, delete on table public.platform_settings to service_role;
grant select, insert, update, delete on table public.payments to service_role;
grant select, insert, update, delete on table public.payouts to service_role;
grant select, insert, update, delete on table public.paystack_events to service_role;

comment on table public.payments is
  'One charge per purchase. The platform collects it; payouts follow delivery confirmation.';
comment on table public.payouts is
  'Held seller and driver payouts. A driver payout is never created before the customer confirms delivery.';

-- supabase/migrations/20261119120000_dispatch_jobs.sql
-- Flash — shared dispatch for rides and parcels.
--
-- Ride and parcel jobs are posted to the ecommerce repo's dispatch engine. The
-- engine owns assignment and task state; Flash keeps the ids, a status snapshot
-- and the last payload it saw so a screen can render without the engine being
-- up. The local `status` column keeps Flash's own vocabulary (extended with the
-- states the engine sends), while `dispatch_task_status` holds the raw engine
-- state. Both are written by one adapter in src/lib/dispatch/status.ts.

-- Rides and parcels carry the same dispatch snapshot.
alter table public.rides add column dispatch_job_id text;
alter table public.rides add column dispatch_app_id text;
alter table public.rides add column dispatch_task_id text;
alter table public.rides add column dispatch_task_status text;
alter table public.rides add column dispatch_status_synced_at timestamptz;
alter table public.rides add column dispatch_last_payload jsonb not null default '{}'::jsonb;
alter table public.rides add column dispatch_idempotency_key text;
alter table public.rides add column scheduled_for timestamptz;

alter table public.parcels add column dispatch_job_id text;
alter table public.parcels add column dispatch_app_id text;
alter table public.parcels add column dispatch_task_id text;
alter table public.parcels add column dispatch_task_status text;
alter table public.parcels add column dispatch_status_synced_at timestamptz;
alter table public.parcels add column dispatch_last_payload jsonb not null default '{}'::jsonb;
alter table public.parcels add column dispatch_idempotency_key text;

-- The engine's states travel with the booking, not just in the payload.
alter table public.rides drop constraint rides_status_allowed;
alter table public.rides add constraint rides_status_allowed check (
  status in (
    'requested', 'accepted', 'arriving', 'in progress', 'completed', 'cancelled',
    'offered', 'en-route', 'scheduled', 'due'
  )
);

alter table public.parcels drop constraint parcels_status_allowed;
alter table public.parcels add constraint parcels_status_allowed check (
  status in (
    'booked', 'assigned', 'picked up', 'delivered', 'cancelled',
    'offered', 'en-route', 'scheduled', 'due'
  )
);

-- A paid ride or parcel has the same ledger row as an order or a ticket.
alter table public.payments add column ride_id text references public.rides (id) on delete set null;
alter table public.payments add column parcel_id text references public.parcels (id) on delete set null;

alter table public.payments drop constraint payments_kind_allowed;
alter table public.payments add constraint payments_kind_allowed check (
  kind in ('order', 'ticket', 'ride', 'parcel')
);

create index rides_dispatch_job_id_idx on public.rides (dispatch_job_id);
create index rides_dispatch_task_id_idx on public.rides (dispatch_task_id);
create index rides_scheduled_for_idx on public.rides (scheduled_for);
create unique index rides_dispatch_idempotency_key_idx
  on public.rides (dispatch_app_id, dispatch_idempotency_key)
  where dispatch_idempotency_key is not null;

create index parcels_dispatch_job_id_idx on public.parcels (dispatch_job_id);
create index parcels_dispatch_task_id_idx on public.parcels (dispatch_task_id);
create index parcels_scheduled_for_idx on public.parcels (scheduled_for);
create unique index parcels_dispatch_idempotency_key_idx
  on public.parcels (dispatch_app_id, dispatch_idempotency_key)
  where dispatch_idempotency_key is not null;

create index payments_ride_id_idx on public.payments (ride_id);
create index payments_parcel_id_idx on public.payments (parcel_id);

comment on column public.rides.dispatch_task_status is
  'Raw engine task state; the status column holds Flash''s mapped state.';
comment on column public.parcels.dispatch_task_status is
  'Raw engine task state; the status column holds Flash''s mapped state.';

-- supabase/migrations/20261119130000_free_events_tickets.sql
-- Flash — free events, ticket caps and commission settlement.
--
-- A tier with price = 0 is free. The attendee pays nothing; the planner owes
-- a flat per-attendee fee that they settle through Paystack. Inventory is
-- reserved in one locked transaction so a popular event cannot oversell.

-- The flat fee is data, editable by superadmin like every other rate.
alter table public.platform_settings
  add column free_event_attendee_fee_pesewas integer not null default 100;

alter table public.platform_settings
  add constraint platform_settings_free_fee_allowed
  check (free_event_attendee_fee_pesewas between 0 and 100000);

-- Planners can close sales without deleting a tier.
alter table public.event_tiers
  add column sales_closed boolean not null default false;

-- Commission on a free ticket is owed by the planner, not the buyer.
alter table public.payments
  add column payer_user_id text;

-- The price actually charged at the time of booking (0 for free tickets).
alter table public.tickets
  add column unit_price_pesewas integer not null default 0;

-- A sold-out event still takes requests, visible to planner and platform.
create table public.ticket_requests (
  id            text primary key,
  event_id      text not null references public.events (id) on delete cascade,
  tier_id       text not null references public.event_tiers (id) on delete cascade,
  user_id       text references public.profiles (id) on delete set null,
  name          text not null,
  phone         text not null default '',
  email         text not null default '',
  quantity      integer not null default 1,
  status        text not null default 'pending',
  note          text not null default '',
  created_at    timestamptz not null default now(),
  decided_at    timestamptz,
  constraint ticket_requests_quantity_allowed check (quantity between 1 and 10),
  constraint ticket_requests_status_allowed check (status in ('pending', 'fulfilled', 'declined'))
);

create index ticket_requests_event_id_idx on public.ticket_requests (event_id);
create index ticket_requests_tier_id_idx on public.ticket_requests (tier_id);
create index ticket_requests_status_idx on public.ticket_requests (status);
create unique index ticket_requests_open_unique
  on public.ticket_requests (tier_id, user_id)
  where status = 'pending' and user_id is not null;

comment on table public.ticket_requests is
  'Requests from people who wanted a ticket after a tier sold out.';

-- One locked write reserves the ticket, moves the counters and records the
-- commissioned price. Returns the saved ticket as jsonb.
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
begin
  select * into v_tier from public.event_tiers where id = p_tier_id for update;

  if not found then
    raise exception 'That ticket tier is no longer available.';
  end if;

  if v_tier.sales_closed then
    raise exception 'Ticket sales for this tier are closed.';
  end if;

  if v_tier.available < p_quantity then
    raise exception 'Only % tickets are left.', v_tier.available;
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

comment on function public.reserve_ticket is
  'Atomically checks capacity, decrements available, increments going and inserts a ticket.';

-- A failed payment gives the slot back.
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
    set available = available + v_ticket.quantity, sales_closed = false
    where id = v_ticket.tier_id;

  update public.events
    set going = greatest(0, going - v_ticket.quantity)
    where id = v_ticket.event_id;

  delete from public.tickets where id = p_ticket_id;
end;
$$;

-- Same access shape as the rest of the schema.
grant usage on schema public to anon, authenticated, service_role;

grant select on table public.ticket_requests to anon, authenticated;
grant select, insert, update, delete on table public.ticket_requests to service_role;

grant execute on function public.reserve_ticket(text, text, text, text, integer, integer, integer, text) to service_role;
grant execute on function public.release_ticket(text) to service_role;

-- supabase/migrations/20261119140000_notification_reads.sql
-- Read state for the in-app notification inbox.
--
-- Notifications themselves are derived from real rows (pending tickets, active
-- orders, business decisions, failed payments). This table stores only which
-- of those events the customer has already seen.

create table public.notification_reads (
  user_id          text not null references public.profiles (id) on delete cascade,
  notification_key text not null,
  read_at          timestamptz not null default now(),
  primary key (user_id, notification_key)
);

comment on table public.notification_reads is
  'Per-customer read state for notifications derived from platform data.';

create index notification_reads_user_id_idx on public.notification_reads (user_id);

alter table public.notification_reads enable row level security;

grant usage on schema public to anon, authenticated, service_role;
grant select, insert, delete on table public.notification_reads to service_role;

-- supabase/migrations/20261119150000_business_settlement.sql
-- Flash — how a business gets paid.
--
-- The platform collects the customer's money through Paystack. Sellers are
-- paid out to the recipient they register here, so the details belong to the
-- business, not to the person's profile.

alter table public.businesses
  add column settlement_bank text not null default '',
  add column settlement_account text not null default '',
  add column settlement_type text not null default 'mobile_money',
  add column transfer_recipient_code text not null default '',
  add column settlement_verified boolean not null default false;

alter table public.businesses
  add constraint businesses_settlement_type_allowed
  check (settlement_type in ('mobile_money', 'nuban'));

comment on column public.businesses.transfer_recipient_code is
  'The Paystack transfer recipient Flash pays after a fulfilled sale.';

-- supabase/migrations/20261120100000_transport_fares.sql
-- Transport fare settings, adjustable from the superadmin console.
alter table public.platform_settings
  add column if not exists ride_per_km_pesewas integer not null default 100,
  add column if not exists parcel_per_km_pesewas integer not null default 100,
  add column if not exists delivery_per_km_pesewas integer not null default 200,
  add column if not exists delivery_base_km integer not null default 3;

alter table public.platform_settings
  add constraint platform_settings_transport_rates check (
    ride_per_km_pesewas between 0 and 100000
    and parcel_per_km_pesewas between 0 and 100000
    and delivery_per_km_pesewas between 0 and 100000
    and delivery_base_km between 0 and 50
  );

-- supabase/migrations/20261121120000_notifications.sql
-- Smart notifications: one persisted event per recipient, with the outcome of
-- each delivery channel recorded on the same row. Notifications come from real
-- writes; nothing here is invented.

create table public.notifications (
  id text primary key,
  user_id text not null references public.profiles (id) on delete cascade,
  business_id text,
  kind text not null,
  title text not null,
  body text not null,
  speak_text text,
  priority text not null default 'normal' check (priority in ('normal', 'high')),
  ref_type text,
  ref_id text,
  read_at timestamptz,
  push_status text not null default 'skipped' check (push_status in ('skipped', 'sent', 'failed')),
  email_status text not null default 'skipped' check (email_status in ('skipped', 'sent', 'failed')),
  created_at timestamptz not null default now()
);

create table public.notification_tokens (
  token text primary key,
  user_id text not null references public.profiles (id) on delete cascade,
  platform text not null default 'web' check (platform in ('web', 'fcm', 'android', 'ios')),
  app_id text not null default 'flash',
  p256dh text,
  auth text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create index notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index notifications_user_unread_idx on public.notifications (user_id, read_at);
create index notifications_business_created_idx on public.notifications (business_id, created_at desc);
create index notification_tokens_user_idx on public.notification_tokens (user_id);

alter table public.notifications enable row level security;
alter table public.notification_tokens enable row level security;

grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on table public.notifications to service_role;
grant select, insert, update, delete on table public.notification_tokens to service_role;

-- supabase/migrations/20261124100000_sellers_and_ownership.sql
-- Seller ownership for the product tables.
--
-- The migration source of truth remains supabase/migrations/*.sql. A seller is
-- a Clerk user id, not a row invented in code. The column is initially nullable
-- so the existing seeded catalogue keeps loading; the provisioning script in
-- Task 2 assigns real owners before the application enforces ownership on every
-- write. Application code must never treat a null owner as "anyone may edit".

create table if not exists public.sellers (
  clerk_user_id text primary key,
  display_name text not null,
  email text not null,
  created_at timestamptz not null default now()
);

alter table public.sellers enable row level security;

grant usage on schema public to service_role;
grant select, insert, update, delete on table public.sellers to service_role;

alter table public.events
  add column if not exists seller_user_id text references public.sellers(clerk_user_id),
  add column if not exists image_url text,
  add column if not exists image_public_id text;

alter table public.event_tiers
  add column if not exists seller_user_id text references public.sellers(clerk_user_id);

alter table public.restaurants
  add column if not exists seller_user_id text references public.sellers(clerk_user_id),
  add column if not exists image_url text,
  add column if not exists image_public_id text;

alter table public.menu_items
  add column if not exists seller_user_id text references public.sellers(clerk_user_id),
  add column if not exists image_url text,
  add column if not exists image_public_id text;

alter table public.ride_classes
  add column if not exists seller_user_id text references public.sellers(clerk_user_id);

create index if not exists events_seller_user_id_idx on public.events (seller_user_id);
create index if not exists event_tiers_seller_user_id_idx on public.event_tiers (seller_user_id);
create index if not exists restaurants_seller_user_id_idx on public.restaurants (seller_user_id);
create index if not exists menu_items_seller_user_id_idx on public.menu_items (seller_user_id);
create index if not exists ride_classes_seller_user_id_idx on public.ride_classes (seller_user_id);

comment on column public.events.seller_user_id is
  'Owning seller Clerk user id. Writes require currentUserId() to equal this value, or an admin role.';
comment on column public.event_tiers.seller_user_id is
  'Owning seller Clerk user id. Writes require currentUserId() to equal this value, or an admin role.';
comment on column public.restaurants.seller_user_id is
  'Owning seller Clerk user id. Writes require currentUserId() to equal this value, or an admin role.';
comment on column public.menu_items.seller_user_id is
  'Owning seller Clerk user id. Writes require currentUserId() to equal this value, or an admin role.';
comment on column public.ride_classes.seller_user_id is
  'Owning seller Clerk user id. Writes require currentUserId() to equal this value, or an admin role.';

-- supabase/migrations/20261126120000_fcm_web_tokens.sql
-- FCM web tokens share the same table as Web Push and native tokens.
alter table public.notification_tokens
  drop constraint if exists notification_tokens_platform_check;

alter table public.notification_tokens
  add constraint notification_tokens_platform_check
  check (platform in ('web', 'fcm', 'android', 'ios'));

-- supabase/migrations/20261220130000_commission_rates_five_percent.sql
-- Platform commission is 5% (500 bps) for both arranged delivery and
-- seller self-delivery. Move the defaults and the legacy rows off 3%/4%
-- without overriding a different custom rate an admin may already have saved.
alter table public.platform_settings
  alter column delivery_commission_bps set default 500,
  alter column self_delivery_goods_commission_bps set default 500;

update public.platform_settings
set delivery_commission_bps = 500
where id = 'platform' and delivery_commission_bps = 300;

update public.platform_settings
set self_delivery_goods_commission_bps = 500
where id = 'platform' and self_delivery_goods_commission_bps = 400;

-- supabase/migrations/20261222100000_promo_banners.sql
-- Sidebar promo banners managed from /admin/banners.
-- Text-led seeded flyers plus optional Cloudinary flyers; public reads filter
-- active rows inside their date window. Only the service role touches the table.
create table if not exists public.promo_banners (
  id text primary key,
  category text not null check (category in ('app', 'affiliate', 'update')),
  title text not null check (btrim(title) <> ''),
  body text not null check (btrim(body) <> ''),
  cta_label text not null check (btrim(cta_label) <> ''),
  cta_href text not null check (btrim(cta_href) <> ''),
  image_src text,
  image_alt text,
  image_public_id text,
  active boolean not null default true,
  position integer not null default 0 check (position >= 0),
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint promo_banners_window_check
    check (ends_at is null or starts_at is null or ends_at >= starts_at),
  constraint promo_banners_image_alt_check
    check (image_src is null or (image_alt is not null and btrim(image_alt) <> ''))
);

create index if not exists promo_banners_active_position_idx
  on public.promo_banners (active, position, created_at);

alter table public.promo_banners enable row level security;

grant select, insert, update, delete on table public.promo_banners to service_role;

create trigger promo_banners_set_updated_at before update on public.promo_banners
  for each row execute function public.set_updated_at();

-- supabase/migrations/20261222110000_backfill_sellers.sql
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

-- supabase/migrations/20261224120000_venue_city.sql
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

-- supabase/migrations/20261224130000_update_seeded_promo_banners.sql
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

-- supabase/migrations/20261225120000_ghana_ride_classes.sql
-- Rename the four ride classes after the vehicles Ghana actually runs, keeping
-- their stable fixture ids so existing rides and foreign keys stay intact.
-- Safe to run more than once: a row that already matches is left untouched.

update public.ride_classes as rc
set name = v.name,
    description = v.description,
    seats = v.seats,
    eta_minutes = v.eta_minutes,
    price = v.price,
    perk = v.perk,
    position = v.position
from (
  values
    ('flash-bike', 'Keke', 'The three-wheeler for short trips around town', 6, 6, 8, 'Neighbourhood', 1),
    ('flash-go', 'Taxi', 'Hired car for trips between towns', 4, 12, 28, 'Intercity', 2),
    ('flash-xl', 'Minibus', 'Minibus for groups and longer trips', 30, 16, 35, 'Groups & intercity', 3),
    ('flash-comfort', 'Bus', 'Coach bus for long-distance travel', 60, 20, 45, 'Long-distance', 4)
) as v (id, name, description, seats, eta_minutes, price, perk, position)
where rc.id = v.id
  and (
    rc.name is distinct from v.name
    or rc.description is distinct from v.description
    or rc.seats is distinct from v.seats
    or rc.eta_minutes is distinct from v.eta_minutes
    or rc.price is distinct from v.price
    or rc.perk is distinct from v.perk
    or rc.position is distinct from v.position
  );

-- supabase/migrations/20261225130000_backfill_seller_user_id.sql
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

-- supabase/migrations/20261226150000_ride_fares_per_passenger.sql
-- Ride fares are charged per passenger, and a ride must be able to carry the
-- full party the 60-seat Bus offers. The old six-passenger limit was left over
-- from before the Ghana ride classes.
--
-- Safe to run more than once: the constraint is replaced with the same name
-- and definition.

alter table public.rides
  drop constraint if exists rides_passengers_allowed;

alter table public.rides
  add constraint rides_passengers_allowed check (passengers between 1 and 60);

comment on column public.rides.passengers is
  'How many are travelling. The ride fare is charged per passenger.';

comment on column public.rides.price is
  'The total fare for the booking: the per-passenger fare multiplied by passengers.';

-- supabase/migrations/20261226160000_event_closed_at.sql
-- Closing is separate from "doors are open now" (events.live).
-- A closed event keeps its tickets and sales history but leaves public discovery.
alter table public.events add column if not exists closed_at timestamptz;

comment on column public.events.closed_at is
  'When the promoter closed the event. Closed events are hidden from public discovery.';

-- supabase/migrations/20261226170000_event_end_date_and_unlimited_tickets.sql
-- Multi-day events and ticket tiers with no fixed capacity.
--
-- Existing events default to their start date as the end date. Ticket tiers
-- keep `available` for bounded inventory; `unlimited = true` means reservations
-- never decrement or reject on capacity.

alter table public.events add column if not exists end_date date;
update public.events set end_date = event_date where end_date is null;
alter table public.events alter column end_date set not null;

comment on column public.events.end_date is
  'Last calendar day of the event, inclusive. Same as event_date for single-day events.';

create or replace function public.default_event_end_date()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.end_date is null then
    new.end_date := new.event_date;
  end if;
  return new;
end;
$$;

drop trigger if exists events_default_end_date on public.events;
create trigger events_default_end_date
  before insert on public.events
  for each row execute function public.default_event_end_date();

alter table public.event_tiers add column if not exists unlimited boolean not null default false;

comment on column public.event_tiers.unlimited is
  'When true, available is ignored and tickets are not capped.';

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
begin
  select * into v_tier from public.event_tiers where id = p_tier_id for update;

  if not found then
    raise exception 'That ticket tier is no longer available.';
  end if;

  if v_tier.sales_closed then
    raise exception 'Ticket sales for this tier are closed.';
  end if;

  if not v_tier.unlimited and v_tier.available < p_quantity then
    raise exception 'Only % tickets are left.', v_tier.available;
  end if;

  update public.event_tiers
    set available = case
      when unlimited then available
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
          when unlimited then available
          else available + v_ticket.quantity
        end,
        sales_closed = false
    where id = v_ticket.tier_id;

  update public.events
    set going = greatest(0, going - v_ticket.quantity)
    where id = v_ticket.event_id;

  delete from public.tickets where id = p_ticket_id;
end;
$$;

-- supabase/migrations/20261228120000_business_archive.sql
-- Owner-facing business archive.
--
-- Archiving removes a business from public discovery and owner consoles without
-- deleting the row: orders, tickets, products and settlement history stay put.
-- Events belonging to an archived business are closed atomically in the same
-- transaction, keeping their ticket history resolvable by id.

alter table public.businesses add column if not exists archived_at timestamptz;

comment on column public.businesses.archived_at is
  'When the owner archived the business; null while it is active.';

create index if not exists businesses_owner_active_idx
  on public.businesses (user_id)
  where archived_at is null;

create or replace function public.close_events_for_archived_business()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.archived_at is not null and old.archived_at is null then
    update public.events
       set closed_at = coalesce(closed_at, now()),
           live = false,
           featured = false,
           trending = false
     where business_id = new.id
       and closed_at is null;
  end if;
  return new;
end;
$$;

drop trigger if exists businesses_archive_closes_events on public.businesses;
create trigger businesses_archive_closes_events
  after update of archived_at on public.businesses
  for each row execute function public.close_events_for_archived_business();

-- Archive one or more owned businesses in one transaction. Callers pass the
-- signed-in account explicitly because the service role bypasses RLS; every id
-- must belong to that account or the whole call fails.
create or replace function public.archive_businesses(
  p_business_ids text[],
  p_owner_user_id text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ids text[];
  v_owned integer;
  v_archived text[];
  v_remaining integer;
begin
  if p_owner_user_id is null or btrim(p_owner_user_id) = '' then
    raise exception 'Sign in to manage your business.';
  end if;

  select array_agg(distinct id)
    into v_ids
    from unnest(coalesce(p_business_ids, array[]::text[])) as id
   where id is not null and btrim(id) <> '';

  if coalesce(array_length(v_ids, 1), 0) = 0 then
    raise exception 'Choose a business to delete.';
  end if;

  perform 1
    from public.businesses
   where id = any(v_ids)
     and user_id = p_owner_user_id
     for update;

  select count(*)
    into v_owned
    from public.businesses
   where id = any(v_ids)
     and user_id = p_owner_user_id;

  if v_owned <> array_length(v_ids, 1) then
    raise exception 'That business is not yours to manage.';
  end if;

  with archived as (
    update public.businesses
       set archived_at = now()
     where id = any(v_ids)
       and user_id = p_owner_user_id
       and archived_at is null
    returning id
  )
  select coalesce(array_agg(id order by id), array[]::text[])
    into v_archived
    from archived;

  select count(*)
    into v_remaining
    from public.businesses
   where user_id = p_owner_user_id
     and archived_at is null;

  return jsonb_build_object(
    'archivedIds', to_jsonb(v_archived),
    'remaining', v_remaining
  );
end;
$$;

revoke all on function public.archive_businesses(text[], text) from public, anon, authenticated;
grant execute on function public.archive_businesses(text[], text) to service_role;

-- supabase/migrations/20261228120000_ticket_payment_guards.sql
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

-- supabase/migrations/20261228130000_seller_withdrawals.sql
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

-- supabase/migrations/20261229120000_security_remediation.sql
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

-- supabase/migrations/20261229130000_ticket_and_withdrawal_rpc_hardening.sql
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

-- supabase/migrations/20261230120000_ticket_release_and_withdrawal_reconciliation.sql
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

-- supabase/migrations/20261230130000_dispatch_webhook_events.sql
-- Shared dispatch lifecycle webhook ledger and completion notification dedupe.
--
-- The engine delivers each driver transition once (retrying on failure) with a
-- unique event id. Recording the id before touching a booking makes retries
-- and overlapping deliveries no-ops, while a handoff race (the booking row not
-- yet stamped with the engine job id) can safely release the marker and let the
-- engine retry.

create table public.dispatch_webhook_events (
  id text primary key,
  app_id text not null,
  job_id text not null,
  task_id text,
  status text not null,
  received_at timestamptz not null default now()
);

create index if not exists dispatch_webhook_events_received_idx
  on public.dispatch_webhook_events (received_at desc);

alter table public.notifications add column if not exists dedupe_key text;

create unique index if not exists notifications_dedupe_key_unique
  on public.notifications (dedupe_key)
  where dedupe_key is not null;

alter table public.dispatch_webhook_events enable row level security;
revoke all on table public.dispatch_webhook_events from public, anon, authenticated;
grant select, insert, update, delete on table public.dispatch_webhook_events to service_role;
