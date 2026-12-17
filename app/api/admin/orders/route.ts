import { NextRequest, NextResponse } from "next/server";
import { authedAdmin } from "@/lib/admin-auth";
import {
  normalizeItems,
  deriveChannel,
  ACTION_TO_STATUS,
  looksLikeUspsTracking,
  type OrderAction,
  type OrderStatus,
  type Attribution,
} from "@/lib/merch";
import {
  createOrder,
  transitionOrder,
  listOrders,
  statusCounts,
  getInventory,
  getOrder,
  listOrderEvents,
  deleteOrder,
} from "@/lib/merch-db";
import { sendOrderEmail, type EmailStage } from "@/lib/merch-emails";
import { sendGa4Purchase } from "@/lib/ga4";

export const dynamic = "force-dynamic";

const STAGE: Partial<Record<OrderStatus, EmailStage>> = {
  pending: "reserved",
  paid: "placed",
  packed: "packed",
  shipped: "shipped",
  delivered: "delivered",
  return_initiated: "return_initiated",
  return_received: "return_received",
};

// GET — dashboard/agent read: orders (filtered), status counts, inventory, and
// (with ?order=NUMBER) one order's full event timeline.
export async function GET(req: NextRequest) {
  if (!(await authedAdmin(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const url = new URL(req.url);
  const single = url.searchParams.get("order");
  if (single) {
    const order = await getOrder(single);
    if (!order) return NextResponse.json({ error: "not_found" }, { status: 404 });
    const events = await listOrderEvents(order.id);
    return NextResponse.json({ order, events });
  }
  const { orders, total } = await listOrders({
    status: url.searchParams.get("status") || undefined,
    q: url.searchParams.get("q") || undefined,
    limit: Number(url.searchParams.get("limit")) || 100,
    offset: Number(url.searchParams.get("offset")) || 0,
  });
  const [counts, inventory] = await Promise.all([statusCounts(), getInventory()]);
  return NextResponse.json({ orders, total, counts, inventory });
}

// POST — record an order (default) or capture a reservation (status:"pending").
export async function POST(req: NextRequest) {
  if (!(await authedAdmin(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => ({} as Record<string, unknown>));

  const buyerEmail = String((b as { email?: string; buyerEmail?: string }).buyerEmail ?? (b as { email?: string }).email ?? "").trim().toLowerCase();
  if (!buyerEmail.includes("@")) return NextResponse.json({ error: "valid email required" }, { status: 400 });

  const rawItems = Array.isArray((b as { items?: unknown[] }).items) ? ((b as { items: unknown[] }).items as { sku?: string; slug?: string; qty?: number }[]) : [];
  const items = normalizeItems(rawItems);
  if (!items.length) return NextResponse.json({ error: "no valid items" }, { status: 400 });

  const status: "pending" | "paid" = (b as { status?: string }).status === "pending" ? "pending" : "paid";
  const attribution = ((b as { attribution?: Attribution }).attribution ?? {}) as Attribution;
  const ship = (b as { ship?: Record<string, string> }).ship ?? null;

  const order = await createOrder({
    buyerEmail,
    buyerName: (b as { name?: string; buyerName?: string }).buyerName ?? (b as { name?: string }).name ?? null,
    ship,
    items,
    status,
    attribution,
    channel: deriveChannel(attribution),
    notes: (b as { notes?: string }).notes ?? null,
    actor: "admin",
  });

  // Best-effort side-effects — never fail the write on an email/analytics hiccup.
  const stage = STAGE[order.status];
  if (stage) sendOrderEmail(stage, order).catch(() => {});
  if (order.status === "paid") {
    sendGa4Purchase({
      orderNumber: order.orderNumber,
      gaClientId: order.gaClientId,
      gaSessionId: order.gaSessionId,
      currency: order.currency,
      totalCents: order.totalCents,
      items: order.items,
      channel: order.channel,
    }).catch(() => {});
  }
  return NextResponse.json({ ok: true, order });
}

// DELETE — void an order (a mistake or a test). Restores any committed stock.
export async function DELETE(req: NextRequest) {
  if (!(await authedAdmin(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const url = new URL(req.url);
  let orderNumber = (url.searchParams.get("order") || "").trim();
  if (!orderNumber) {
    const b = await req.json().catch(() => ({} as Record<string, unknown>));
    orderNumber = String((b as { orderNumber?: string }).orderNumber ?? "").trim();
  }
  if (!orderNumber) return NextResponse.json({ error: "order required" }, { status: 400 });
  const res = await deleteOrder(orderNumber);
  if (!res.ok) return NextResponse.json({ error: res.error }, { status: res.error === "not_found" ? 404 : 400 });
  return NextResponse.json({ ok: true });
}

// PATCH — advance an order through its lifecycle.
export async function PATCH(req: NextRequest) {
  if (!(await authedAdmin(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => ({} as Record<string, unknown>));
  const orderNumber = String((b as { orderNumber?: string }).orderNumber ?? "").trim();
  const action = String((b as { action?: string }).action ?? "").trim() as OrderAction;
  if (!orderNumber) return NextResponse.json({ error: "orderNumber required" }, { status: 400 });
  const to = ACTION_TO_STATUS[action];
  if (!to) return NextResponse.json({ error: "invalid action" }, { status: 400 });

  const trackingNumber = (b as { trackingNumber?: string }).trackingNumber?.trim() || null;
  if (action === "ship") {
    if (!trackingNumber) return NextResponse.json({ error: "trackingNumber required to ship" }, { status: 400 });
    if (!looksLikeUspsTracking(trackingNumber)) {
      return NextResponse.json({ error: "that doesn't look like a USPS tracking number" }, { status: 400 });
    }
  }

  const before = await getOrder(orderNumber);
  const result = await transitionOrder(orderNumber, to, {
    trackingNumber: action === "ship" ? trackingNumber : null,
    carrier: (b as { carrier?: string }).carrier ?? null,
    note: (b as { note?: string }).note ?? null,
    actor: "admin",
  });
  if (!result.ok) {
    const code = result.error === "not_found" ? 404 : 400;
    return NextResponse.json({ error: result.error }, { status: code });
  }

  const order = result.order;
  const stage = STAGE[order.status];
  if (stage) sendOrderEmail(stage, order).catch(() => {});
  // A reservation that just became a confirmed sale is the GA purchase moment.
  if (order.status === "paid" && before?.status === "pending") {
    sendGa4Purchase({
      orderNumber: order.orderNumber,
      gaClientId: order.gaClientId,
      gaSessionId: order.gaSessionId,
      currency: order.currency,
      totalCents: order.totalCents,
      items: order.items,
      channel: order.channel,
    }).catch(() => {});
  }
  return NextResponse.json({ ok: true, order });
}
