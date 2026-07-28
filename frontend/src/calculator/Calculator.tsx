import React, { useEffect, useState } from "react";
import { fetchExtraServices, fetchQuote } from "../api";
import { ExtraService, QuoteResult } from "../types";

const LANES = [
  { origin: "IT", dest: "LT", label: "Italy → Lithuania" },
  // Future lanes plug in here once admin activates them:
  // { origin: "LT", dest: "PL", label: "Lithuania → Poland" }, ...
];

export default function Calculator() {
  const [lane, setLane] = useState(LANES[0]);
  const [pickupCity, setPickupCity] = useState("Milano");
  const [pickupPostal, setPickupPostal] = useState("20100");
  const [destCity, setDestCity] = useState("Vilnius");
  const [destPostal, setDestPostal] = useState("01100");
  const [ldm, setLdm] = useState("5");
  const [extras, setExtras] = useState<ExtraService[]>([]);
  const [selectedExtras, setSelectedExtras] = useState<string[]>([]);
  const [result, setResult] = useState<QuoteResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchExtraServices().then(setExtras).catch(() => setExtras([]));
  }, []);

  function toggleExtra(code: string) {
    setSelectedExtras((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  }

  async function handleCalculate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);

    const ldmValue = parseFloat(ldm.replace(",", "."));
    if (!ldmValue || ldmValue <= 0) {
      setError("Enter a valid LDM quantity.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetchQuote({
        originCountryIso: lane.origin,
        destCountryIso: lane.dest,
        pickupCity,
        pickupPostalCode: pickupPostal,
        destCity,
        destPostalCode: destPostal,
        ldm: ldmValue,
        extraServiceCodes: selectedExtras,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="calc-layout">
      <form className="calc-card" onSubmit={handleCalculate}>
        <h1 className="calc-title">Transport price calculator</h1>
        <p className="calc-hint">
          Enter pickup and destination details to get the selling price for this shipment.
        </p>

        <div className="field-group">
          <label className="field-label">Lane</label>
          <select
            value={`${lane.origin}-${lane.dest}`}
            onChange={(e) => {
              const [o, d] = e.target.value.split("-");
              setLane(LANES.find((l) => l.origin === o && l.dest === d)!);
            }}
          >
            {LANES.map((l) => (
              <option key={`${l.origin}-${l.dest}`} value={`${l.origin}-${l.dest}`}>
                {l.label}
              </option>
            ))}
          </select>
        </div>

        <div className="field-row">
          <fieldset className="field-fieldset">
            <legend>Pickup</legend>
            <label className="field-label">City</label>
            <input value={pickupCity} onChange={(e) => setPickupCity(e.target.value)} />
            <label className="field-label">Postal code</label>
            <input
              value={pickupPostal}
              onChange={(e) => setPickupPostal(e.target.value)}
              placeholder="e.g. 20100"
            />
          </fieldset>

          <fieldset className="field-fieldset">
            <legend>Destination</legend>
            <label className="field-label">City</label>
            <input value={destCity} onChange={(e) => setDestCity(e.target.value)} />
            <label className="field-label">Postal code</label>
            <input
              value={destPostal}
              onChange={(e) => setDestPostal(e.target.value)}
              placeholder="e.g. 01100"
            />
          </fieldset>
        </div>
        <p className="calc-note">
          Location search (Google Maps autocomplete) plugs in here — this MVP takes
          manual entry so the zone logic can be verified first.
        </p>

        <div className="field-group">
          <label className="field-label">Cargo — LDM</label>
          <input
            className="ldm-input"
            value={ldm}
            onChange={(e) => setLdm(e.target.value)}
            inputMode="decimal"
          />
        </div>

        {extras.length > 0 && (
          <div className="field-group">
            <label className="field-label">Additional services</label>
            <div className="extras-list">
              {extras.map((s) => (
                <label key={s.code} className="extra-chip">
                  <input
                    type="checkbox"
                    checked={selectedExtras.includes(s.code)}
                    onChange={() => toggleExtra(s.code)}
                  />
                  {s.label} <span className="extra-price">+{s.price_eur} EUR</span>
                </label>
              ))}
            </div>
          </div>
        )}

        <button className="calc-submit" type="submit" disabled={loading}>
          {loading ? "Calculating…" : "Calculate price"}
        </button>
        {error && <div className="calc-error">{error}</div>}
      </form>

      <div className="result-card">
        {!result && !error && (
          <div className="result-placeholder">
            Quotation details will appear here once you calculate a price.
          </div>
        )}
        {result && <QuoteResultView result={result} />}
      </div>
    </div>
  );
}

function QuoteResultView({ result }: { result: QuoteResult }) {
  return (
    <div className="result-content">
      <div className="result-route">{result.route}</div>

      <div className="result-block">
        <div className="result-block-title">Pickup</div>
        <div>{result.pickup.city}</div>
        <div className="result-muted">{result.pickup.postalCode}</div>
        <div className={`zone-badge zone-${result.pickup.zoneCode}`}>
          ZONE {result.pickup.zoneCode}
        </div>
        {!result.zoneMatched && (
          <div className="zone-warning">
            No exact postal rule matched — defaulted to Zone A. Verify with admin.
          </div>
        )}
      </div>

      <div className="result-block">
        <div className="result-block-title">Cargo</div>
        <div>{result.ldm} LDM</div>
      </div>

      <table className="price-table">
        <tbody>
          <tr>
            <td>Base transport price</td>
            <td className="num">{result.basePriceEur.toFixed(2)} EUR</td>
          </tr>
          <tr>
            <td>Zone adjustment ({((result.zoneCoefficient - 1) * 100).toFixed(0)}%)</td>
            <td className="num">{result.zoneAdjustmentEur.toFixed(2)} EUR</td>
          </tr>
          {result.extrasBreakdown.map((e) => (
            <tr key={e.code}>
              <td>{e.label}</td>
              <td className="num">{e.price_eur.toFixed(2)} EUR</td>
            </tr>
          ))}
          <tr className="price-total-row">
            <td>FINAL SELLING PRICE</td>
            <td className="num">{result.finalPriceEur.toFixed(2)} EUR</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
