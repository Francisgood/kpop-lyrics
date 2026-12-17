import { NextRequest, NextResponse } from "next/server";
import { normalizeItems, deriveChannel, type Attribution } from "@/lib/merch";
import { createOrder } from "@/lib/merch-db";
import { sendOrderEmail } from "@/lib/merch-emails";
import { subscribeToBeehiiv } from "@/lib/beehiiv";

export const dynamic = "force-dynamic";

// Public, no-payment reservation. The honest end of the shop funnel while there's
// no payment processor: it holds the shopper's pick, records WHERE THEY CAME FROM
// (referrer / UTM / GA client id) for attribution, and an operator later confirms
// it into a real order. Creates a `pending` order — no inventory is committed and
// nothing is charged until an operator confirms.
export async function POST(req: NextRequest) {
  try {
    const b = await req.json().catch(() => ({} as Record<string, unknown>));
    const email = String((b as { email?: string }).email ?? "").trim().toLowerCase();
    if (!email.includes("@") || email.length > 200) {
      return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
    }

    const rawItems = Array.isArray((b as { items?: unknown[] }).items) ? ((b as { items: unknown[] }).items as { sku?: string; slug?: string; qty?: number }[]) : [];
    if (!rawItems.length || rawItems.length > 12) {
      return NextResponse.json({ error: "Your cart looks empty." }, { status: 400 });
    }
    const items = normalizeItems(rawItems.map((r) => ({ ...r, qty: Math.min(20, Math.max(1, Number(r.qty) || 1)) })));
    if (!items.length) return NextResponse.json({ error: "Your cart looks empty." }, { status: 400 });

    // Attribution from the client, with the Referer header as a fallback.
    const attribution = ((b as { attribution?: Attribution }).attribution ?? {}) as Attribution;
    if (!attribution.referrer) {
      const ref = req.headers.get("referer");
      if (ref && !/aegyoarena\.com/i.test(ref)) attribution.referrer = ref;
    }

    const name = (b as { name?: string }).name ? String((b as { name: string }).name).trim().slice(0, 120) : null;

    const order = await createOrder({
      buyerEmail: email,
      buyerName: name,
      items,
      status: "pending",
      attribution,
      channel: deriveChannel(attribution),
      notes: "Public reservation (no payment taken)",
      actor: "shop",
    });

    sendOrderEmail("reserved", order).catch(() => {});
    // Tag them for the back-in-stock / drop broadcast, no newsletter welcome.
    subscribeToBeehiiv({ email, source: "merch-reserve", sendWelcome: false }).catch(() => {});

    return NextResponse.json({ ok: true, orderNumber: order.orderNumber });
  } catch (e) {
    console.error("reserve error:", e);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}
