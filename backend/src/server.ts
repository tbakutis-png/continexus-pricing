import express, { Request, Response } from "express";
import cors from "cors";
import {
  getLane,
  getZonesForCountry,
  getPostalRules,
  getExtraServices,
  getAllLanes,
  upsertLdmPricePoint,
  setLaneCurveMethod,
  upsertPostalRule,
} from "./db";
import { calculateFinalPrice } from "./pricingEngine";
import { QuoteRequest } from "./types";

const app = express();
app.use(cors());
app.use(express.json());

// ---------------------------------------------------------------------
// SALES USER PANEL — quote calculation
// ---------------------------------------------------------------------

app.post("/api/quote", async (req: Request, res: Response) => {
  const body = req.body as QuoteRequest;

  if (
    !body?.originCountryIso ||
    !body?.destCountryIso ||
    !body?.pickupPostalCode ||
    !body?.destPostalCode ||
    typeof body?.ldm !== "number" ||
    body.ldm <= 0
  ) {
    return res.status(400).json({ error: "Missing or invalid quote fields." });
  }

  const lane = await getLane(body.originCountryIso, body.destCountryIso);
  if (!lane) {
    return res.status(404).json({
      error: `No active lane configured for ${body.originCountryIso} → ${body.destCountryIso} yet.`,
    });
  }

  // MVP rule: zone is detected on whichever side is NOT Lithuania,
  // i.e. the international side of the lane.
  const zoneAppliesTo = body.originCountryIso === "LT" ? "destination" : "pickup";
  const zoneCountryIso =
    zoneAppliesTo === "pickup" ? body.originCountryIso : body.destCountryIso;

  const [zones, postalRules, extraServicesCatalog] = await Promise.all([
    getZonesForCountry(zoneCountryIso),
    getPostalRules(),
    getExtraServices(),
  ]);

  const result = calculateFinalPrice({
    lane,
    request: body,
    zones,
    postalRules,
    extraServicesCatalog,
    zoneAppliesTo,
  });

  res.json(result);
});

app.get("/api/lanes", async (_req: Request, res: Response) => {
  res.json(await getAllLanes());
});

app.get("/api/extra-services", async (_req: Request, res: Response) => {
  res.json(await getExtraServices());
});

// ---------------------------------------------------------------------
// ADMIN CONSOLE — edit pricing data without touching code
// ---------------------------------------------------------------------

app.put("/api/admin/lanes/:origin/:dest/ldm-point", async (req, res) => {
  const { origin, dest } = req.params;
  const { ldm, price_eur } = req.body as { ldm: number; price_eur: number };
  if (typeof ldm !== "number" || typeof price_eur !== "number") {
    return res.status(400).json({ error: "ldm and price_eur must be numbers." });
  }
  const lane = await upsertLdmPricePoint(origin, dest, ldm, price_eur);
  if (!lane) return res.status(404).json({ error: "Lane not found." });
  res.json(lane);
});

app.put("/api/admin/lanes/:origin/:dest/curve-method", async (req, res) => {
  const { origin, dest } = req.params;
  const { method } = req.body as { method: "linear" | "custom_curve" };
  if (method !== "linear" && method !== "custom_curve") {
    return res.status(400).json({ error: "method must be 'linear' or 'custom_curve'." });
  }
  const lane = await setLaneCurveMethod(origin, dest, method);
  if (!lane) return res.status(404).json({ error: "Lane not found." });
  res.json(lane);
});

app.put("/api/admin/postal-rules", async (req, res) => {
  const { country_iso, prefix, zone_code } = req.body;
  if (!country_iso || !prefix || !zone_code) {
    return res.status(400).json({ error: "country_iso, prefix, zone_code required." });
  }
  const rules = await upsertPostalRule({ country_iso, prefix, zone_code });
  res.json(rules);
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`CONTINEXUS pricing engine running on http://localhost:${PORT}`);
});
