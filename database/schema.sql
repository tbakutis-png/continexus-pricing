-- CONTINEXUS LTL Pricing Engine — Database Schema
-- Target: PostgreSQL 14+ / Supabase

create extension if not exists "pgcrypto";

-- ============================================================
-- COUNTRIES
-- ============================================================
create table countries (
  id            uuid primary key default gen_random_uuid(),
  iso_code      char(2) not null unique,      -- 'IT', 'LT', ...
  name          text not null
);

-- ============================================================
-- LANES  (directional: FROM -> TO, each priced independently)
-- ============================================================
create table lanes (
  id                uuid primary key default gen_random_uuid(),
  origin_country_id uuid not null references countries(id),
  dest_country_id   uuid not null references countries(id),
  curve_method      text not null default 'custom_curve'
                     check (curve_method in ('linear', 'custom_curve')),
  active            boolean not null default true,
  created_at        timestamptz not null default now(),
  unique (origin_country_id, dest_country_id)
);

-- ============================================================
-- LDM PRICE POINTS  (admin-entered anchor points per lane)
-- ============================================================
create table ldm_price_points (
  id          uuid primary key default gen_random_uuid(),
  lane_id     uuid not null references lanes(id) on delete cascade,
  ldm         numeric(6,2) not null,   -- 0.5, 1, 3, 5, 10, 13.6 ...
  price_eur   numeric(10,2) not null,
  unique (lane_id, ldm)
);

-- ============================================================
-- PRICE CURVES  (optional per-segment override / weighting,
-- lets admin bias interpolation e.g. "small shipments steeper")
-- ============================================================
create table price_curves (
  id             uuid primary key default gen_random_uuid(),
  lane_id        uuid not null references lanes(id) on delete cascade,
  segment_from   numeric(6,2) not null,   -- e.g. 0.5
  segment_to     numeric(6,2) not null,   -- e.g. 3
  curve_weight   numeric(4,2) not null default 1.0,
  -- >1 = steeper price drop early in segment, <1 = flatter/cheaper
  label          text                     -- "small shipments", "full truck"...
);

-- ============================================================
-- ZONES  (4 default zones per country, coefficient-based)
-- ============================================================
create table zones (
  id           uuid primary key default gen_random_uuid(),
  country_id   uuid not null references countries(id) on delete cascade,
  code         text not null check (code in ('A','B','C','D')),
  coefficient  numeric(5,4) not null default 1.0000, -- 1.00, 1.05, 1.10, 1.15
  unique (country_id, code)
);

-- ============================================================
-- POSTAL PREFIX RULES  (first 2 digits -> zone)
-- ============================================================
create table postal_prefix_rules (
  id           uuid primary key default gen_random_uuid(),
  country_id   uuid not null references countries(id) on delete cascade,
  prefix       char(2) not null,
  zone_id      uuid not null references zones(id),
  unique (country_id, prefix)
);

-- ============================================================
-- EXTRA / ADDITIONAL SERVICES  (fixed-price add-ons)
-- ============================================================
create table extra_services (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,   -- 'ADR', 'TAIL_LIFT', 'EXPRESS'
  label       text not null,
  price_eur   numeric(10,2) not null,
  active      boolean not null default true
);

-- ============================================================
-- USERS  (sales reps / admins)
-- ============================================================
create table users (
  id            uuid primary key default gen_random_uuid(),
  email         text not null unique,
  full_name     text,
  role          text not null default 'sales' check (role in ('sales','admin')),
  created_at    timestamptz not null default now()
);

-- ============================================================
-- QUOTES  (saved calculation results, audit trail)
-- ============================================================
create table quotes (
  id                  uuid primary key default gen_random_uuid(),
  created_by          uuid references users(id),
  lane_id             uuid not null references lanes(id),
  pickup_postal_code  text not null,
  pickup_city         text,
  dest_postal_code    text not null,
  dest_city           text,
  detected_zone_code  text not null,
  ldm                 numeric(6,2) not null,
  base_price_eur      numeric(10,2) not null,
  zone_adjustment_eur numeric(10,2) not null,
  extras_eur          numeric(10,2) not null default 0,
  extra_service_ids   uuid[] default '{}',
  final_price_eur     numeric(10,2) not null,
  created_at          timestamptz not null default now()
);

create index idx_postal_prefix_lookup on postal_prefix_rules (country_id, prefix);
create index idx_ldm_points_lane on ldm_price_points (lane_id, ldm);
