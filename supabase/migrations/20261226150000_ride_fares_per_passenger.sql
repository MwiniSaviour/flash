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
