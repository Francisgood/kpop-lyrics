import { NextRequest, NextResponse } from "next/server";
import { getOrderByNumberAndEmail } from "@/lib/merch-db";
import { STATUS_LABEL, uspsTrackUrl, money, type OrderStatus } from "@/lib/merch";

export const dynamic = "force-dynamic";

// Public order tracking. The email acts as the shared secret — an order number
// alone reveals nothing. Returns only what the buyer already knows plus status.
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const orderNumber = (url.searchParams.get("order") || "").trim();
  const email = (url.searchParams.get("email") || "").trim();
  if (!orderNumber || !email.includes("@")) {
    return NextResponse.json({ error: "order and email required" }, { status: 400 });
  }
  const o = await getOrderByNumberAndEmail(orderNumber, email);
  if (!o) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const allSteps: { status: OrderStatus; at: string | null }[] = [
    { status: "pending", at: o.placedAt },
    { status: "paid", at: o.paidAt },
    { status: "packed", at: o.packedAt },
    { status: "shipped", at: o.shippedAt },
    { status: "delivered", at: o.deliveredAt },
    { status: "return_initiated", at: o.returnInitiatedAt },
    { status: "return_received", at: o.returnReceivedAt },
    { status: "cancelled", at: o.cancelledAt },
  ];
  const steps = allSteps.filter((s) => s.at);

  return NextResponse.json({
    orderNumber: o.orderNumber,
    status: o.status,
    statusLabel: STATUS_LABEL[o.status],
    items: o.items.map((it) => ({ title: it.title, letter: it.letter, member: it.member, qty: it.qty })),
    itemCount: o.itemCount,
    total: money(o.totalCents),
    currency: o.currency,
    carrier: o.carrier,
    trackingNumber: o.trackingNumber,
    trackingUrl: o.trackingNumber ? uspsTrackUrl(o.trackingNumber) : null,
    timeline: steps.map((s) => ({ status: s.status, label: STATUS_LABEL[s.status], at: s.at })),
    placedAt: o.placedAt,
  });
}
