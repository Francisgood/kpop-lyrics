// BABY-T-S merchant domain — pure types + helpers shared by the admin order API,
// the public reserve/track endpoints, the /admin/orders dashboard and the
// `merchant` operator agent. No I/O here (see lib/merch-db.ts for persistence,
// lib/merch-emails.ts for mail). Money is handled in integer cents throughout.
//
// There is no payment processor on the shop, so orders are either (a) recorded
// by an operator (status `paid`) or (b) captured as a no-charge public
// RESERVATION (status `pending`) that an operator later confirms.

import {
  PLUSHIES,
  SET_SLUG,
  SET_TITLE,
  PRICE_SINGLE,
  PRICE_SET,
  productTitle,
} from "@/lib/plushies";

export const SET_SKU = "AA-2026-SET";

export type OrderStatus =
  | "pending"
  | "paid"
  | "packed"
  | "shipped"
  | "delivered"
  | "return_initiated"
  | "return_received"
  | "cancelled";

export const ORDER_STATUSES: OrderStatus[] = [
  "pending",
  "paid",
  "packed",
  "shipped",
  "delivered",
  "return_initiated",
  "return_received",
  "cancelled",
];

export const STATUS_LABEL: Record<OrderStatus, { en: string; es: string }> = {
  pending: { en: "Reserved", es: "Reservado" },
  paid: { en: "Order confirmed", es: "Pedido confirmado" },
  packed: { en: "Packed", es: "Empacado" },
  shipped: { en: "Shipped", es: "Enviado" },
  delivered: { en: "Delivered", es: "Entregado" },
  return_initiated: { en: "Return started", es: "Devolución iniciada" },
  return_received: { en: "Return received", es: "Devolución recibida" },
  cancelled: { en: "Cancelled", es: "Cancelado" },
};

export type OrderItem = {
  sku: string;
  slug: string;
  member: string;
  letter: string;
  title: string;
  qty: number;
  unitPriceCents: number;
};

export type Attribution = {
  referrer?: string;
  landingPath?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
  gaClientId?: string;
  gaSessionId?: string;
};

/** Resolve a cart/admin line (by slug or sku) into a priced order item. */
export function resolveItem(ref: { sku?: string; slug?: string; qty?: number }): OrderItem | null {
  const qty = Math.max(1, Math.min(99, Math.floor(Number(ref.qty) || 1)));
  const isSet = ref.slug === SET_SLUG || ref.sku === SET_SKU;
  if (isSet) {
    return {
      sku: SET_SKU,
      slug: SET_SLUG,
      member: "DAEBAK! Set",
      letter: "DAEBAK!",
      title: SET_TITLE,
      qty,
      unitPriceCents: PRICE_SET * 100,
    };
  }
  const p = PLUSHIES.find((x) => x.slug === ref.slug || x.sku === ref.sku);
  if (!p) return null;
  return {
    sku: p.sku,
    slug: p.slug,
    member: p.member,
    letter: p.letter,
    title: productTitle(p),
    qty,
    unitPriceCents: PRICE_SINGLE * 100,
  };
}

/** Merge duplicate lines (same sku) and drop anything unresolvable. */
export function normalizeItems(refs: { sku?: string; slug?: string; qty?: number }[]): OrderItem[] {
  const byKey = new Map<string, OrderItem>();
  for (const ref of refs) {
    const it = resolveItem(ref);
    if (!it) continue;
    const existing = byKey.get(it.sku);
    if (existing) existing.qty = Math.min(99, existing.qty + it.qty);
    else byKey.set(it.sku, it);
  }
  return [...byKey.values()];
}

export function computeTotals(items: OrderItem[], shippingCents = 0) {
  const subtotalCents = items.reduce((n, it) => n + it.unitPriceCents * it.qty, 0);
  const itemCount = items.reduce((n, it) => n + it.qty, 0);
  return { subtotalCents, shippingCents, totalCents: subtotalCents + shippingCents, itemCount };
}

/** Expand order items into the underlying per-character inventory SKUs. A set
 *  draws one unit from each of the seven characters. */
export function inventorySkusFor(items: OrderItem[]): { sku: string; qty: number }[] {
  const out = new Map<string, number>();
  for (const it of items) {
    if (it.sku === SET_SKU) {
      for (const p of PLUSHIES) out.set(p.sku, (out.get(p.sku) ?? 0) + it.qty);
    } else {
      out.set(it.sku, (out.get(it.sku) ?? 0) + it.qty);
    }
  }
  return [...out.entries()].map(([sku, qty]) => ({ sku, qty }));
}

/** Acquisition channel from first-touch attribution — utm_source wins, else the
 *  referrer host is bucketed into a known platform or passed through. */
export function deriveChannel(a: Attribution): string {
  const s = (a.utmSource || "").toLowerCase().trim();
  if (s) return s;
  const ref = (a.referrer || "").toLowerCase().trim();
  if (!ref) return "direct";
  let host = ref;
  try {
    host = new URL(ref).host.replace(/^www\./, "");
  } catch {
    /* not a full URL — use the raw string */
  }
  if (host.includes("aegyoarena") || host.includes("arcade.aegyo")) return "internal";
  const map: [RegExp, string][] = [
    [/google\./, "google"],
    [/bing\./, "bing"],
    [/duckduckgo/, "duckduckgo"],
    [/instagram/, "instagram"],
    [/(^|\.)t\.co$|twitter|x\.com/, "twitter"],
    [/tiktok/, "tiktok"],
    [/facebook|fb\.com|fb\.me/, "facebook"],
    [/youtube|youtu\.be/, "youtube"],
    [/reddit/, "reddit"],
    [/pinterest/, "pinterest"],
    [/weverse/, "weverse"],
    [/discord/, "discord"],
    [/linktr\.ee|linktree/, "linktree"],
  ];
  for (const [re, name] of map) if (re.test(host)) return name;
  return host || "referral";
}

export function formatOrderNumber(seq: number): string {
  const yy = new Date().getUTCFullYear().toString().slice(-2);
  return `AA-${yy}-${String(seq).padStart(5, "0")}`;
}

const PARCEL_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no I/O/0/1 — unambiguous

/** Internal parcel reference assigned at order time. NOT a carrier tracking
 *  number — the real USPS number is attached by the operator at ship time. */
export function genParcelId(): string {
  const d = new Date();
  const ym = `${d.getUTCFullYear().toString().slice(-2)}${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  let rnd = "";
  for (let i = 0; i < 6; i++) rnd += PARCEL_ALPHABET[Math.floor(Math.random() * PARCEL_ALPHABET.length)];
  return `AA-PKG-${ym}-${rnd}`;
}

/** USPS tracking numbers are 20–22 digits (or 13-char international). Loose
 *  validation — we only reject obvious junk so a mistyped number is caught. */
export function looksLikeUspsTracking(raw: string): boolean {
  const s = raw.replace(/\s+/g, "");
  return /^[A-Z0-9]{13}$/i.test(s) || /^\d{16,22}$/.test(s);
}

export function uspsTrackUrl(tracking: string): string {
  return `https://tools.usps.com/go/TrackConfirmAction?tLabels=${encodeURIComponent(tracking.replace(/\s+/g, ""))}`;
}

export type OrderAction =
  | "confirm"
  | "pack"
  | "ship"
  | "deliver"
  | "return_init"
  | "return_receive"
  | "cancel";

export const ACTION_TO_STATUS: Record<OrderAction, OrderStatus> = {
  confirm: "paid",
  pack: "packed",
  ship: "shipped",
  deliver: "delivered",
  return_init: "return_initiated",
  return_receive: "return_received",
  cancel: "cancelled",
};

/** Which transitions are legal from each status (keeps the lifecycle honest). */
export const ALLOWED_NEXT: Record<OrderStatus, OrderStatus[]> = {
  pending: ["paid", "cancelled"],
  paid: ["packed", "return_initiated", "cancelled"],
  packed: ["shipped", "return_initiated", "cancelled"],
  shipped: ["delivered", "return_initiated"],
  delivered: ["return_initiated"],
  return_initiated: ["return_received"],
  return_received: [],
  cancelled: [],
};

/** Column that records when the order entered each status. */
export const STATUS_TS_FIELD: Record<OrderStatus, string> = {
  pending: "placedAt",
  paid: "paidAt",
  packed: "packedAt",
  shipped: "shippedAt",
  delivered: "deliveredAt",
  return_initiated: "returnInitiatedAt",
  return_received: "returnReceivedAt",
  cancelled: "cancelledAt",
};

/** Inventory movement a transition implies.
 *  commit  → units leave on-hand (a sale)
 *  restock → units return to on-hand (a received return)
 *  release → a committed sale is undone (a cancel after confirming) */
export type InventoryEffect = "none" | "commit" | "restock" | "release";

export function inventoryEffectFor(from: OrderStatus, to: OrderStatus): InventoryEffect {
  if (to === "paid" && from === "pending") return "commit"; // reservation confirmed → sale
  if (to === "return_received") return "restock";
  if (to === "cancelled" && from !== "pending") return "release"; // confirmed order cancelled
  return "none";
}

export const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

export function orderTrackUrl(orderNumber: string, email: string, base = "https://www.aegyoarena.com"): string {
  const p = new URLSearchParams({ order: orderNumber, email });
  return `${base}/orders/track?${p.toString()}`;
}
