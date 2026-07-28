import { Lane, PostalPrefixRule, ExtraService, Zone } from "./types";

/**
 * MVP data layer.
 *
 * This mirrors database/schema.sql + database/seed.sql exactly, kept
 * in memory so the MVP runs without a live database connection.
 *
 * To move to real PostgreSQL/Supabase: replace the bodies of the
 * exported functions below with SQL queries (e.g. via `pg` or
 * `@supabase/supabase-js`) that return the same shapes. Nothing
 * outside this file needs to change — pricingEngine.ts and server.ts
 * only depend on these function signatures.
 */

const lanes: Lane[] = [
  {
    id: "33333333-3333-3333-3333-333333333333",
    origin_country_iso: "IT",
    dest_country_iso: "LT",
    curve_method: "custom_curve",
    pricePoints: [
      { ldm: 0.5, price_eur: 180 },
      { ldm: 1, price_eur: 260 },
      { ldm: 3, price_eur: 560 },
      { ldm: 5, price_eur: 780 },
      { ldm: 10, price_eur: 1180 },
      { ldm: 13.6, price_eur: 1350 },
    ],
    curveSegments: [
      { segment_from: 0.5, segment_to: 3, curve_weight: 1.6, label: "small shipments" },
      { segment_from: 3, segment_to: 10, curve_weight: 1.0, label: "medium shipments" },
      { segment_from: 10, segment_to: 13.6, curve_weight: 0.7, label: "full truck" },
    ],
  },
];

const zonesByCountry: Record<string, Zone[]> = {
  IT: [
    { code: "A", coefficient: 1.0 },
    { code: "B", coefficient: 1.05 },
    { code: "C", coefficient: 1.1 },
    { code: "D", coefficient: 1.15 },
  ],
};

const postalRules: PostalPrefixRule[] = [
  { country_iso: "IT", prefix: "20", zone_code: "A" }, // Milano
  { country_iso: "IT", prefix: "35", zone_code: "A" }, // Padova
  { country_iso: "IT", prefix: "10", zone_code: "B" }, // Torino
  { country_iso: "IT", prefix: "00", zone_code: "C" }, // Roma
];

const extraServices: ExtraService[] = [
  { code: "ADR", label: "ADR (dangerous goods)", price_eur: 90 },
  { code: "TAIL_LIFT", label: "Tail lift", price_eur: 45 },
  { code: "EXPRESS", label: "Express delivery", price_eur: 120 },
];

export async function getLane(
  originIso: string,
  destIso: string
): Promise<Lane | undefined> {
  return lanes.find(
    (l) => l.origin_country_iso === originIso && l.dest_country_iso === destIso
  );
}

export async function getAllLanes(): Promise<Lane[]> {
  return lanes;
}

export async function getZonesForCountry(countryIso: string): Promise<Zone[]> {
  return zonesByCountry[countryIso] ?? [];
}

export async function getPostalRules(): Promise<PostalPrefixRule[]> {
  return postalRules;
}

export async function getExtraServices(): Promise<ExtraService[]> {
  return extraServices;
}

// --- Admin write operations (MVP: mutate in-memory store) -----------------

export async function upsertLdmPricePoint(
  originIso: string,
  destIso: string,
  ldm: number,
  price_eur: number
): Promise<Lane | undefined> {
  const lane = lanes.find(
    (l) => l.origin_country_iso === originIso && l.dest_country_iso === destIso
  );
  if (!lane) return undefined;
  const existing = lane.pricePoints.find((p) => p.ldm === ldm);
  if (existing) existing.price_eur = price_eur;
  else lane.pricePoints.push({ ldm, price_eur });
  return lane;
}

export async function setLaneCurveMethod(
  originIso: string,
  destIso: string,
  method: "linear" | "custom_curve"
): Promise<Lane | undefined> {
  const lane = lanes.find(
    (l) => l.origin_country_iso === originIso && l.dest_country_iso === destIso
  );
  if (!lane) return undefined;
  lane.curve_method = method;
  return lane;
}

export async function upsertPostalRule(
  rule: PostalPrefixRule
): Promise<PostalPrefixRule[]> {
  const idx = postalRules.findIndex(
    (r) => r.country_iso === rule.country_iso && r.prefix === rule.prefix
  );
  if (idx >= 0) postalRules[idx] = rule;
  else postalRules.push(rule);
  return postalRules;
}
