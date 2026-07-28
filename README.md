# CONTINEXUS — European LTL Pricing Calculator (MVP)

Internal tool for sales reps to calculate LTL transport selling prices.
This MVP implements exactly one lane end-to-end — **Italy → Lithuania** —
built so every other lane in the spec (Poland, Germany, Netherlands...)
is just new rows in the database, not new code.

---

## 1. Database architecture

Nine tables, all in `database/schema.sql`:

| Table | Purpose |
|---|---|
| `countries` | ISO codes + names |
| `lanes` | directional origin→destination pairs, each with its own `curve_method` |
| `ldm_price_points` | admin-entered anchor prices per lane (0.5, 1, 3, 5, 10, 13.6 LDM...) |
| `price_curves` | optional per-segment "curve_weight" so admin can bias interpolation (small shipments pricier, full truck cheaper per LDM) |
| `zones` | 4 zones (A–D) per country with a price coefficient |
| `postal_prefix_rules` | first-2-digits → zone mapping per country |
| `extra_services` | fixed-price add-ons (ADR, tail lift, express) |
| `users` | sales reps / admins |
| `quotes` | every calculated quote, for audit and reporting |

Nothing is hardcoded — the pricing engine only ever reads these tables (or,
in this MVP, the in-memory store in `backend/src/db.ts` that mirrors them
exactly). Swapping to real Postgres/Supabase means rewriting the functions
in `db.ts` to run SQL — no other file changes.

`database/seed.sql` loads the Italy → Lithuania MVP data set.

## 2. Pricing algorithm

All logic lives in `backend/src/pricingEngine.ts` as pure, testable functions:

1. **`findZoneByPostalPrefix`** — takes the first 2 digits of the postal
   code and looks up the zone. Falls back to Zone A (flagged, not silent)
   if no rule is configured yet, so the calculator never hard-fails.

2. **`calculateLDMPrice`** — the core interpolation:
   - Admin enters only a handful of LDM/price anchor points.
   - For any LDM in between, the engine finds the two bracketing points
     and interpolates.
   - **Linear mode**: straight-line interpolation.
   - **Custom curve mode** (the recommended default): the interpolation
     fraction between two points is warped by a `curve_weight` assigned
     to that price segment. A weight > 1 makes the price rise slowly at
     first then catch up — i.e. small shipments stay expensive per LDM
     for longer. A weight < 1 does the opposite — full-truck volumes get
     cheaper per LDM faster. This reproduces real LTL pricing behavior
     (small shipments cost more per LDM, full truckloads cost less)
     without needing a full spline/regression model, and admins can
     tune it per segment without touching code.

   Verified numerically: on the seeded Italy→Lithuania lane, the
   effective €/LDM rate falls from **~€360/LDM at 0.5 LDM** down to
   **~€99/LDM at 13.6 LDM (full truck)** — exactly the shape the spec
   describes.

3. **`applyZoneAdjustment`** — multiplies the base price by the zone
   coefficient (1.00 / 1.05 / 1.10 / 1.15) and returns both the loaded
   total and the adjustment amount for the quote breakdown.

4. **`calculateExtras`** — sums the fixed prices of any selected
   additional services.

5. **`calculateFinalPrice`** — orchestrates all of the above into the
   full `QuoteResult` shown to the sales user.

## 3. Folder structure

```
continexus-pricing/
├── database/
│   ├── schema.sql          # full Postgres schema
│   └── seed.sql             # MVP seed data (Italy → Lithuania)
├── backend/
│   ├── src/
│   │   ├── types.ts         # shared types (Lane, Zone, QuoteRequest...)
│   │   ├── pricingEngine.ts # pure pricing logic (no DB/HTTP deps)
│   │   ├── db.ts            # data access layer (swap for real Postgres/Supabase later)
│   │   └── server.ts        # Express API — /api/quote, /api/admin/*
│   ├── package.json
│   └── tsconfig.json
└── frontend/
    ├── src/
    │   ├── App.tsx
    │   ├── api.ts            # fetch wrapper for the backend
    │   ├── types.ts
    │   ├── styles.css
    │   └── calculator/
    │       └── Calculator.tsx  # the sales user panel
    ├── index.html / vite.config.ts
    └── package.json
```

Admin console UI (editing lanes, price points, zones, postal rules) is
not built yet in this MVP — the backend already exposes the endpoints
(`PUT /api/admin/lanes/:origin/:dest/ldm-point`, `.../curve-method`,
`PUT /api/admin/postal-rules`) so the admin screens are the next slice
of work once this MVP is approved.

## 4. Running the MVP

```bash
# backend
cd backend
npm install
npm run dev        # http://localhost:4000

# frontend (separate terminal)
cd frontend
npm install
npm run start       # http://localhost:5173
```

The frontend calls the backend at `http://localhost:4000` by default
(override with `VITE_API_BASE`).

## 5. What's implemented vs. what's next

**Implemented (MVP scope, per spec):**
- Admin-defined LDM price points, only for Italy → Lithuania
- Configurable curve method (linear / custom curve) per lane
- Italian postal-code → zone detection (first 2 digits)
- Zone coefficient pricing (A–D)
- Sales calculator: pickup/destination, LDM, additional services, full
  price breakdown ending in **FINAL SELLING PRICE**
- Full DB schema for all 9 tables, ready for every future lane

**Deliberately deferred to the next slice:**
- Admin console UI (schema + API exist; screens don't yet)
- Google Maps location autocomplete (manual entry for now, so the zone
  logic can be verified independently first, as the spec's MVP scope
  requests)
- Additional cargo units (pallets, weight, stackable)
- Auth / user roles enforcement, `quotes` history view
- Remaining 22 lanes (Lithuania ↔ 11 other countries) — pure data entry
  once this lane is approved, no code changes needed
