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
