export type CurveMethod = "linear" | "custom_curve";

export interface LdmPricePoint {
  ldm: number;
  price_eur: number;
}

export interface PriceCurveSegment {
  segment_from: number;
  segment_to: number;
  curve_weight: number; // >1 steeper drop early, <1 flatter
  label?: string;
}

export interface Lane {
  id: string;
  origin_country_iso: string;
  dest_country_iso: string;
  curve_method: CurveMethod;
  pricePoints: LdmPricePoint[];
  curveSegments: PriceCurveSegment[];
}

export interface Zone {
  code: "A" | "B" | "C" | "D";
  coefficient: number;
}

export interface PostalPrefixRule {
  country_iso: string;
  prefix: string; // first 2 digits
  zone_code: "A" | "B" | "C" | "D";
}

export interface ExtraService {
  code: string;
  label: string;
  price_eur: number;
}

export interface QuoteRequest {
  originCountryIso: string;
  destCountryIso: string;
  pickupPostalCode: string;
  pickupCity?: string;
  destPostalCode: string;
  destCity?: string;
  ldm: number;
  extraServiceCodes: string[];
}

export interface QuoteResult {
  route: string;
  pickup: { city?: string; postalCode: string; zoneCode: string };
  destination: { city?: string; postalCode: string };
  ldm: number;
  basePriceEur: number;
  zoneCoefficient: number;
  zoneAdjustmentEur: number;
  extrasEur: number;
  extrasBreakdown: { code: string; label: string; price_eur: number }[];
  finalPriceEur: number;
}
