import {
  Lane,
  LdmPricePoint,
  PriceCurveSegment,
  PostalPrefixRule,
  ExtraService,
  QuoteRequest,
  QuoteResult,
  Zone,
} from "./types";

/**
 * Finds the zone (A-D) for a given country + postal code, based on the
 * first two digits of the postal code. Falls back to Zone A if no rule
 * matches, so the calculator never breaks — but callers should surface
 * a warning to the sales user in that case.
 */
export function findZoneByPostalPrefix(
  countryIso: string,
  postalCode: string,
  rules: PostalPrefixRule[]
): { zoneCode: "A" | "B" | "C" | "D"; matched: boolean } {
  const prefix = postalCode.trim().slice(0, 2);
  const rule = rules.find(
    (r) => r.country_iso === countryIso && r.prefix === prefix
  );
  if (rule) return { zoneCode: rule.zone_code, matched: true };
  return { zoneCode: "A", matched: false };
}

/**
 * Calculates the base transport price for a given LDM quantity on a lane.
 *
 * Two interpolation modes:
 *  - "linear": straight-line interpolation between the two nearest
 *    admin-entered price points.
 *  - "custom_curve": same bracketing points, but the interpolation
 *    fraction is warped by a per-segment "curve_weight" so admins can
 *    make small shipments disproportionately expensive (weight > 1)
 *    or full-truck segments disproportionately cheap (weight < 1),
 *    without needing to define a full mathematical curve.
 *
 * LDM values below the lowest point or above the highest point are
 * clamped to the nearest defined point (no silent extrapolation).
 */
export function calculateLDMPrice(
  points: LdmPricePoint[],
  method: "linear" | "custom_curve",
  ldm: number,
  curveSegments: PriceCurveSegment[] = []
): number {
  if (points.length === 0) {
    throw new Error("No LDM price points configured for this lane.");
  }

  const sorted = [...points].sort((a, b) => a.ldm - b.ldm);

  if (ldm <= sorted[0].ldm) return sorted[0].price_eur;
  if (ldm >= sorted[sorted.length - 1].ldm) {
    return sorted[sorted.length - 1].price_eur;
  }

  // find bracketing points
  let lower = sorted[0];
  let upper = sorted[sorted.length - 1];
  for (let i = 0; i < sorted.length - 1; i++) {
    if (ldm >= sorted[i].ldm && ldm <= sorted[i + 1].ldm) {
      lower = sorted[i];
      upper = sorted[i + 1];
      break;
    }
  }

  const span = upper.ldm - lower.ldm;
  const t = span === 0 ? 0 : (ldm - lower.ldm) / span;

  if (method === "linear") {
    return lower.price_eur + t * (upper.price_eur - lower.price_eur);
  }

  // custom_curve: warp t by the matching segment's weight, if any
  const segment = curveSegments.find(
    (s) => lower.ldm >= s.segment_from - 1e-9 && upper.ldm <= s.segment_to + 1e-9
  );
  const weight = segment?.curve_weight ?? 1;
  const tAdjusted = weight === 1 ? t : Math.pow(t, weight);

  return lower.price_eur + tAdjusted * (upper.price_eur - lower.price_eur);
}

/** Applies a zone coefficient to a base price. Returns both the loaded
 * total and the adjustment amount on its own (useful for showing the
 * "+X EUR zone adjustment" line in the quote breakdown). */
export function applyZoneAdjustment(
  basePriceEur: number,
  coefficient: number
): { total: number; adjustment: number } {
  const total = basePriceEur * coefficient;
  return { total, adjustment: total - basePriceEur };
}

/** Sums the fixed prices of selected additional services. */
export function calculateExtras(
  selectedCodes: string[],
  catalog: ExtraService[]
): { total: number; breakdown: ExtraService[] } {
  const breakdown = catalog.filter((s) => selectedCodes.includes(s.code));
  const total = breakdown.reduce((sum, s) => sum + s.price_eur, 0);
  return { total, breakdown };
}

/**
 * Orchestrates a full price calculation for a lane + request.
 * `zones` should contain the coefficients for the destination-side
 * country whose zone was detected (per the spec, zone is based on the
 * pickup/destination postal code depending on lane direction).
 */
export function calculateFinalPrice(params: {
  lane: Lane;
  request: QuoteRequest;
  zones: Zone[];
  postalRules: PostalPrefixRule[];
  extraServicesCatalog: ExtraService[];
  /** which side of the shipment the zone rules apply to for this lane */
  zoneAppliesTo: "pickup" | "destination";
}): QuoteResult & { zoneMatched: boolean } {
  const { lane, request, zones, postalRules, extraServicesCatalog, zoneAppliesTo } =
    params;

  const zoneTarget =
    zoneAppliesTo === "pickup"
      ? { countryIso: request.originCountryIso, postalCode: request.pickupPostalCode }
      : { countryIso: request.destCountryIso, postalCode: request.destPostalCode };

  const { zoneCode, matched } = findZoneByPostalPrefix(
    zoneTarget.countryIso,
    zoneTarget.postalCode,
    postalRules
  );

  const zone = zones.find((z) => z.code === zoneCode) ?? { code: "A", coefficient: 1 };

  const basePriceEur = calculateLDMPrice(
    lane.pricePoints,
    lane.curve_method,
    request.ldm,
    lane.curveSegments
  );

  const { total: zonedTotal, adjustment } = applyZoneAdjustment(
    basePriceEur,
    zone.coefficient
  );

  const { total: extrasEur, breakdown } = calculateExtras(
    request.extraServiceCodes,
    extraServicesCatalog
  );

  const finalPriceEur = zonedTotal + extrasEur;

  return {
    route: `${lane.origin_country_iso} → ${lane.dest_country_iso}`,
    pickup: {
      city: request.pickupCity,
      postalCode: request.pickupPostalCode,
      zoneCode,
    },
    destination: {
      city: request.destCity,
      postalCode: request.destPostalCode,
    },
    ldm: request.ldm,
    basePriceEur: round2(basePriceEur),
    zoneCoefficient: zone.coefficient,
    zoneAdjustmentEur: round2(adjustment),
    extrasEur: round2(extrasEur),
    extrasBreakdown: breakdown.map((b) => ({
      code: b.code,
      label: b.label,
      price_eur: b.price_eur,
    })),
    finalPriceEur: round2(finalPriceEur),
    zoneMatched: matched,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}
