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
  zoneMatched: boolean;
}

export interface ExtraService {
  code: string;
  label: string;
  price_eur: number;
}
