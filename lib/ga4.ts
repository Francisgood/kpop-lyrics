// Server-side GA4 ecommerce via the Measurement Protocol. Sends a `purchase`
// event stitched to the buyer's GA client id so a recorded sale shows up in GA4
// with its true source/medium — the server half of "which website did the buyer
// come from". Entirely optional: no-ops unless GA4_API_SECRET is set AND the
// order carries a gaClientId. Fire-and-forget; never blocks or throws into a
// request handler.
//
// Create the secret in GA4: Admin → Data Streams → (web stream G-700MXJM1FW) →
// Measurement Protocol API secrets → Create. Put the value in GA4_API_SECRET.

import type { OrderItem } from "@/lib/merch";

const MEASUREMENT_ID = "G-700MXJM1FW";

export type Ga4PurchaseInput = {
  orderNumber: string;
  gaClientId?: string | null;
  gaSessionId?: string | null;
  currency: string;
  totalCents: number;
  items: OrderItem[];
  channel?: string | null;
};

export async function sendGa4Purchase(o: Ga4PurchaseInput): Promise<boolean> {
  const secret = process.env.GA4_API_SECRET;
  if (!secret || !o.gaClientId) return false;
  try {
    const body = {
      client_id: o.gaClientId,
      events: [
        {
          name: "purchase",
          params: {
            transaction_id: o.orderNumber,
            currency: o.currency || "USD",
            value: Math.round(o.totalCents) / 100,
            ...(o.gaSessionId ? { session_id: o.gaSessionId } : {}),
            ...(o.channel ? { source_channel: o.channel } : {}),
            items: o.items.map((it) => ({
              item_id: it.sku,
              item_name: it.title,
              item_category: "BABY-T-S",
              price: Math.round(it.unitPriceCents) / 100,
              quantity: it.qty,
            })),
          },
        },
      ],
    };
    const res = await fetch(
      `https://www.google-analytics.com/mp/collect?measurement_id=${MEASUREMENT_ID}&api_secret=${encodeURIComponent(secret)}`,
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) },
    );
    return res.ok;
  } catch (e) {
    console.error("[ga4] purchase send error:", e);
    return false;
  }
}
