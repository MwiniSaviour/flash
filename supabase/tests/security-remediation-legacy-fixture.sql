-- Realistic pre-remediation rows for the upgrade regression test.
-- Run after every migration before 20261229120000_security_remediation.sql.
insert into public.profiles (id, name, email) values
  ('legacy-owner', 'Legacy Owner', 'legacy-owner@example.test'),
  ('legacy-other', 'Legacy Other', 'legacy-other@example.test');

insert into public.businesses (
  id, user_id, kind, name, status, settlement_verified, transfer_recipient_code
) values (
  'legacy-biz', 'legacy-owner', 'restaurant', 'Legacy Kitchen', 'approved', true, 'RCP-LEGACY'
);

insert into public.restaurants (
  id, slug, name, cuisine, image_src, image_alt, business_id, owner_user_id
) values
  ('legacy-r1', 'legacy-r1', 'Legacy One', 'Ghanaian', '/assets/x.jpg', 'Legacy one', 'legacy-biz', 'legacy-owner'),
  ('legacy-r2', 'legacy-r2', 'Legacy Two', 'Grill', '/assets/x.jpg', 'Legacy two', null, 'legacy-other');

insert into public.events (
  id, slug, title, venue, event_date, start_time, end_time,
  image_src, image_alt, capacity, end_date, owner_user_id, business_id
) values (
  'legacy-e1', 'legacy-e1', 'Legacy Event', 'Hall',
  '2027-01-01', '18:00', '22:00', '/assets/x.jpg', 'Legacy event', 50,
  '2027-01-01', 'legacy-owner', 'legacy-biz'
);

insert into public.tickets (
  id, user_id, event_id, tier_name, quantity, status, reference, unit_price_pesewas
) values ('legacy-t1', 'legacy-other', 'legacy-e1', 'General', 1, 'pending', 'T-LEGACY-1', 5000);

insert into public.orders (
  id, user_id, restaurant_id, number, status, reference, payment_reference
) values
  ('legacy-o1', 'legacy-other', 'legacy-r1', 'L-1', 'delivered', 'ORD-LEGACY-1', 'REF-ORDER-LEGACY'),
  ('legacy-o2', 'legacy-other', 'legacy-r2', 'L-2', 'preparing', 'ORD-LEGACY-2', 'REF-ORDER-LEGACY-2');

insert into public.order_lines (id, order_id, name, quantity, price) values
  ('legacy-l1', 'legacy-o1', 'Jollof', 1, 50),
  ('legacy-l2', 'legacy-o2', 'Kebab', 1, 40);

insert into public.payments (
  id, user_id, kind, reference, status, amount_pesewas, ticket_id, order_id
) values
  ('legacy-p1', 'legacy-other', 'ticket', 'REF-TICKET-LEGACY', 'pending', 5000, 'legacy-t1', null),
  ('legacy-p2', 'legacy-other', 'order', 'REF-ORDER-LEGACY', 'success', 1000, null, 'legacy-o1'),
  ('legacy-p3', 'legacy-other', 'ticket', 'REF-OTHER-LEGACY', 'success', 0, null, null),
  ('legacy-p4', 'legacy-other', 'order', 'REF-ORDER-LEGACY-2', 'success', 300, null, 'legacy-o2');

insert into public.payouts (
  id, payment_id, user_id, kind, amount_pesewas, status, recipient_code,
  transfer_code, reason, business_id
) values
  ('legacy-po1', 'legacy-p2', 'legacy-owner', 'seller', 700, 'pending', '', '', 'Sale', 'legacy-biz'),
  ('legacy-po2', 'legacy-p4', 'legacy-owner', 'seller', 300, 'pending', '', '', 'Sale', 'legacy-biz'),
  ('legacy-po3', 'legacy-p2', 'legacy-owner', 'seller', 150, 'processing', 'RCP-LEGACY', 'TRF-OLD', 'Seller withdrawal', 'legacy-biz');
