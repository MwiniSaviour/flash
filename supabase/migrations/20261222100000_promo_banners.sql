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
