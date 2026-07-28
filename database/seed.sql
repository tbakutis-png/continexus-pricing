-- Seed data for MVP scope: ITALY -> LITHUANIA only

insert into countries (id, iso_code, name) values
  ('11111111-1111-1111-1111-111111111111', 'IT', 'Italy'),
  ('22222222-2222-2222-2222-222222222222', 'LT', 'Lithuania');

insert into lanes (id, origin_country_id, dest_country_id, curve_method, active) values
  ('33333333-3333-3333-3333-333333333333',
   '11111111-1111-1111-1111-111111111111',
   '22222222-2222-2222-2222-222222222222',
   'custom_curve', true);

-- LDM anchor points (admin-entered, example prices)
insert into ldm_price_points (lane_id, ldm, price_eur) values
  ('33333333-3333-3333-3333-333333333333', 0.5,  180.00),
  ('33333333-3333-3333-3333-333333333333', 1,    260.00),
  ('33333333-3333-3333-3333-333333333333', 3,    560.00),
  ('33333333-3333-3333-3333-333333333333', 5,    780.00),
  ('33333333-3333-3333-3333-333333333333', 10,  1180.00),
  ('33333333-3333-3333-3333-333333333333', 13.6,1350.00);

-- Zones for Italy
insert into zones (id, country_id, code, coefficient) values
  ('a1111111-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'A', 1.00),
  ('a1111111-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'B', 1.05),
  ('a1111111-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'C', 1.10),
  ('a1111111-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', 'D', 1.15);

-- Postal prefix -> zone mapping for Italy (example set from spec)
insert into postal_prefix_rules (country_id, prefix, zone_id) values
  ('11111111-1111-1111-1111-111111111111', '20', 'a1111111-0000-0000-0000-000000000001'), -- Milano -> Zone A
  ('11111111-1111-1111-1111-111111111111', '35', 'a1111111-0000-0000-0000-000000000001'), -- Padova -> Zone A
  ('11111111-1111-1111-1111-111111111111', '10', 'a1111111-0000-0000-0000-000000000002'), -- Torino -> Zone B
  ('11111111-1111-1111-1111-111111111111', '00', 'a1111111-0000-0000-0000-000000000003'); -- Roma -> Zone C

-- Extra services
insert into extra_services (code, label, price_eur) values
  ('ADR',       'ADR (dangerous goods)', 90.00),
  ('TAIL_LIFT', 'Tail lift',             45.00),
  ('EXPRESS',   'Express delivery',      120.00);
