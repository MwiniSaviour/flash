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
