import { QuoteRequest, QuoteResult, ExtraService } from "./types";

const API_BASE = import.meta.env.VITE_API_BASE ?? "http://localhost:4000";

export async function fetchExtraServices(): Promise<ExtraService[]> {
  const res = await fetch(`${API_BASE}/api/extra-services`);
  if (!res.ok) throw new Error("Failed to load additional services.");
  return res.json();
}

export async function fetchQuote(payload: QuoteRequest): Promise<QuoteResult> {
  const res = await fetch(`${API_BASE}/api/quote`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Quote request failed." }));
    throw new Error(err.error ?? "Quote request failed.");
  }
  return res.json();
}
