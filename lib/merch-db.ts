// Persistence for the BABY-T-S merchant system. Three self-contained tables,
// created additively on first use (same CREATE TABLE IF NOT EXISTS pattern as
// ScannedEvent / RestockAlert / PlushieNotify — no Prisma migration, never
// touches existing tables). All writes that carry user data use parameterized
// queries ($1 placeholders via $executeRawUnsafe/$queryRawUnsafe), never string
// interpolation.
import { prisma } from "@/lib/prisma";
import { randomUUID } from "crypto";
import { PLUSHIES, STOCK_PER_CHARACTER } from "@/lib/plushies";
import {
  computeTotals,
  formatOrderNumber,
  genParcelId,
  inventorySkusFor,
  inventoryEffectFor,
  ALLOWED_NEXT,
  STATUS_TS_FIELD,
  type Attribution,
  type OrderItem,
  type OrderStatus,
} from "@/lib/merch";

let ready = false;
async function ensureReady() {
  if (ready) return;
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "MerchOrder" (
      "id"            TEXT PRIMARY KEY,
      "orderNumber"   TEXT NOT NULL,
      "status"        TEXT NOT NULL DEFAULT 'pending',
      "buyerName"     TEXT,
      "buyerEmail"    TEXT NOT NULL,
      "shipName"      TEXT, "shipLine1" TEXT, "shipLine2" TEXT, "shipCity" TEXT,
      "shipState"     TEXT, "shipPostal" TEXT, "shipCountry" TEXT,
      "items"         TEXT NOT NULL,
      "itemCount"     INTEGER NOT NULL DEFAULT 0,
      "subtotalCents" INTEGER NOT NULL DEFAULT 0,
      "shippingCents" INTEGER NOT NULL DEFAULT 0,
      "totalCents"    INTEGER NOT NULL DEFAULT 0,
      "currency"      TEXT NOT NULL DEFAULT 'USD',
      "channel"       TEXT,
      "referrer"      TEXT, "landingPath" TEXT,
      "utmSource"     TEXT, "utmMedium" TEXT, "utmCampaign" TEXT, "utmContent" TEXT, "utmTerm" TEXT,
      "gaClientId"    TEXT, "gaSessionId" TEXT,
      "parcelId"      TEXT, "carrier" TEXT DEFAULT 'USPS', "trackingNumber" TEXT,
      "notes"         TEXT,
      "placedAt"      TIMESTAMP, "paidAt" TIMESTAMP, "packedAt" TIMESTAMP, "shippedAt" TIMESTAMP,
      "deliveredAt"   TIMESTAMP, "returnInitiatedAt" TIMESTAMP, "returnReceivedAt" TIMESTAMP, "cancelledAt" TIMESTAMP,
      "createdAt"     TIMESTAMP NOT NULL DEFAULT now(),
      "updatedAt"     TIMESTAMP NOT NULL DEFAULT now()
    )`);
  await prisma.$executeRawUnsafe(`CREATE UNIQUE INDEX IF NOT EXISTS "MerchOrder_orderNumber_key" ON "MerchOrder" ("orderNumber")`);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "MerchOrder_status_idx" ON "MerchOrder" ("status")`);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "MerchOrder_buyerEmail_idx" ON "MerchOrder" ("buyerEmail")`);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "MerchOrder_createdAt_idx" ON "MerchOrder" ("createdAt")`);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "MerchOrderEvent" (
      "id"          TEXT PRIMARY KEY,
      "orderId"     TEXT NOT NULL,
      "orderNumber" TEXT,
      "type"        TEXT NOT NULL,
      "fromStatus"  TEXT, "toStatus" TEXT,
      "message"     TEXT,
      "actor"       TEXT,
      "createdAt"   TIMESTAMP NOT NULL DEFAULT now()
    )`);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "MerchOrderEvent_orderId_idx" ON "MerchOrderEvent" ("orderId")`);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "MerchOrderEvent_createdAt_idx" ON "MerchOrderEvent" ("createdAt")`);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "MerchInventory" (
      "sku"       TEXT PRIMARY KEY,
      "slug"      TEXT, "member" TEXT, "letter" TEXT,
      "onHand"    INTEGER NOT NULL DEFAULT 0,
      "reserved"  INTEGER NOT NULL DEFAULT 0,
      "committed" INTEGER NOT NULL DEFAULT 0,
      "updatedAt" TIMESTAMP NOT NULL DEFAULT now()
    )`);

  // Seed one row per character at the production run size. ON CONFLICT keeps a
  // re-run from clobbering live counts.
  for (const p of PLUSHIES) {
    await prisma.$executeRawUnsafe(
      `INSERT INTO "MerchInventory" ("sku","slug","member","letter","onHand") VALUES ($1,$2,$3,$4,$5) ON CONFLICT ("sku") DO NOTHING`,
      p.sku, p.slug, p.member, p.letter, STOCK_PER_CHARACTER,
    );
  }
  ready = true;
}

export type ShipTo = {
  name?: string | null;
  line1?: string | null;
  line2?: string | null;
  city?: string | null;
  state?: string | null;
  postal?: string | null;
  country?: string | null;
};

export type Order = {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  buyerName: string | null;
  buyerEmail: string;
  ship: ShipTo;
  items: OrderItem[];
  itemCount: number;
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  currency: string;
  channel: string | null;
  referrer: string | null;
  landingPath: string | null;
  utmSource: string | null;
  utmMedium: string | null;
  utmCampaign: string | null;
  utmContent: string | null;
  utmTerm: string | null;
  gaClientId: string | null;
  gaSessionId: string | null;
  parcelId: string | null;
  carrier: string | null;
  trackingNumber: string | null;
  notes: string | null;
  placedAt: string | null;
  paidAt: string | null;
  packedAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  returnInitiatedAt: string | null;
  returnReceivedAt: string | null;
  cancelledAt: string | null;
  createdAt: string | null;
  updatedAt: string | null;
};

const iso = (v: unknown): string | null => (v instanceof Date ? v.toISOString() : v ? String(v) : null);

function mapRow(r: Record<string, unknown>): Order {
  let items: OrderItem[] = [];
  try {
    items = JSON.parse(String(r.items ?? "[]")) as OrderItem[];
  } catch {
    items = [];
  }
  return {
    id: String(r.id),
    orderNumber: String(r.orderNumber),
    status: String(r.status) as OrderStatus,
    buyerName: (r.buyerName as string) ?? null,
    buyerEmail: String(r.buyerEmail),
    ship: {
      name: (r.shipName as string) ?? null,
      line1: (r.shipLine1 as string) ?? null,
      line2: (r.shipLine2 as string) ?? null,
      city: (r.shipCity as string) ?? null,
      state: (r.shipState as string) ?? null,
      postal: (r.shipPostal as string) ?? null,
      country: (r.shipCountry as string) ?? null,
    },
    items,
    itemCount: Number(r.itemCount ?? 0),
    subtotalCents: Number(r.subtotalCents ?? 0),
    shippingCents: Number(r.shippingCents ?? 0),
    totalCents: Number(r.totalCents ?? 0),
    currency: String(r.currency ?? "USD"),
    channel: (r.channel as string) ?? null,
    referrer: (r.referrer as string) ?? null,
    landingPath: (r.landingPath as string) ?? null,
    utmSource: (r.utmSource as string) ?? null,
    utmMedium: (r.utmMedium as string) ?? null,
    utmCampaign: (r.utmCampaign as string) ?? null,
    utmContent: (r.utmContent as string) ?? null,
    utmTerm: (r.utmTerm as string) ?? null,
    gaClientId: (r.gaClientId as string) ?? null,
    gaSessionId: (r.gaSessionId as string) ?? null,
    parcelId: (r.parcelId as string) ?? null,
    carrier: (r.carrier as string) ?? null,
    trackingNumber: (r.trackingNumber as string) ?? null,
    notes: (r.notes as string) ?? null,
    placedAt: iso(r.placedAt),
    paidAt: iso(r.paidAt),
    packedAt: iso(r.packedAt),
    shippedAt: iso(r.shippedAt),
    deliveredAt: iso(r.deliveredAt),
    returnInitiatedAt: iso(r.returnInitiatedAt),
    returnReceivedAt: iso(r.returnReceivedAt),
    cancelledAt: iso(r.cancelledAt),
    createdAt: iso(r.createdAt),
    updatedAt: iso(r.updatedAt),
  };
}

async function addEvent(
  orderId: string,
  orderNumber: string,
  type: string,
  opts: { from?: OrderStatus | null; to?: OrderStatus | null; message?: string | null; actor?: string | null } = {},
) {
  await prisma.$executeRawUnsafe(
    `INSERT INTO "MerchOrderEvent" ("id","orderId","orderNumber","type","fromStatus","toStatus","message","actor")
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    randomUUID(), orderId, orderNumber, type, opts.from ?? null, opts.to ?? null, opts.message ?? null, opts.actor ?? null,
  );
}

async function applyInventory(skus: { sku: string; qty: number }[], effect: "commit" | "restock" | "release") {
  for (const { sku, qty } of skus) {
    if (effect === "commit") {
      await prisma.$executeRawUnsafe(
        `UPDATE "MerchInventory" SET "onHand"="onHand"-$1,"committed"="committed"+$1,"updatedAt"=now() WHERE "sku"=$2`,
        qty, sku,
      );
    } else {
      // restock and release both return units to on-hand and clear the commitment
      await prisma.$executeRawUnsafe(
        `UPDATE "MerchInventory" SET "onHand"="onHand"+$1,"committed"=GREATEST(0,"committed"-$1),"updatedAt"=now() WHERE "sku"=$2`,
        qty, sku,
      );
    }
  }
}

async function nextOrderNumber(): Promise<string> {
  const rows = await prisma.$queryRawUnsafe<{ orderNumber: string }[]>(
    `SELECT "orderNumber" FROM "MerchOrder" ORDER BY "createdAt" DESC LIMIT 300`,
  );
  let max = 0;
  for (const r of rows) {
    const m = /(\d+)\s*$/.exec(r.orderNumber);
    if (m) max = Math.max(max, parseInt(m[1], 10));
  }
  return formatOrderNumber(max + 1);
}

export type CreateOrderInput = {
  buyerEmail: string;
  buyerName?: string | null;
  ship?: ShipTo | null;
  items: OrderItem[];
  status: "pending" | "paid";
  attribution?: Attribution | null;
  channel?: string | null;
  notes?: string | null;
  parcelId?: string | null;
  actor?: string | null;
};

export async function createOrder(input: CreateOrderInput): Promise<Order> {
  await ensureReady();
  const { subtotalCents, shippingCents, totalCents, itemCount } = computeTotals(input.items);
  const a = input.attribution ?? {};
  const parcelId = input.parcelId || genParcelId();
  const now = new Date();
  const paidAt = input.status === "paid" ? now : null;

  const cols = [
    "id", "orderNumber", "status", "buyerName", "buyerEmail",
    "shipName", "shipLine1", "shipLine2", "shipCity", "shipState", "shipPostal", "shipCountry",
    "items", "itemCount", "subtotalCents", "shippingCents", "totalCents", "currency",
    "channel", "referrer", "landingPath", "utmSource", "utmMedium", "utmCampaign", "utmContent", "utmTerm",
    "gaClientId", "gaSessionId", "parcelId", "carrier", "trackingNumber", "notes", "placedAt", "paidAt",
  ];
  const sql = `INSERT INTO "MerchOrder" (${cols.map((c) => `"${c}"`).join(",")}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(",")})`;

  // Retry on the (very unlikely) order-number race — the unique index is the guard.
  let orderNumber = await nextOrderNumber();
  for (let attempt = 0; attempt < 6; attempt++) {
    const id = randomUUID();
    const values = [
      id, orderNumber, input.status, input.buyerName ?? null, input.buyerEmail,
      input.ship?.name ?? null, input.ship?.line1 ?? null, input.ship?.line2 ?? null, input.ship?.city ?? null,
      input.ship?.state ?? null, input.ship?.postal ?? null, input.ship?.country ?? null,
      JSON.stringify(input.items), itemCount, subtotalCents, shippingCents, totalCents, "USD",
      input.channel ?? null, a.referrer ?? null, a.landingPath ?? null, a.utmSource ?? null, a.utmMedium ?? null,
      a.utmCampaign ?? null, a.utmContent ?? null, a.utmTerm ?? null, a.gaClientId ?? null, a.gaSessionId ?? null,
      parcelId, "USPS", null, input.notes ?? null, now, paidAt,
    ];
    try {
      await prisma.$executeRawUnsafe(sql, ...values);
      if (input.status === "paid") await applyInventory(inventorySkusFor(input.items), "commit");
      await addEvent(id, orderNumber, "status", {
        to: input.status,
        message: input.status === "paid" ? "Order recorded" : "Reservation captured",
        actor: input.actor ?? null,
      });
      const created = await getOrder(orderNumber);
      if (created) return created;
      break;
    } catch (e) {
      const msg = String((e as Error)?.message || e);
      if (/orderNumber/i.test(msg) && /unique|duplicate/i.test(msg)) {
        orderNumber = formatOrderNumber(parseInt(/(\d+)\s*$/.exec(orderNumber)?.[1] || "0", 10) + 1);
        continue;
      }
      throw e;
    }
  }
  throw new Error("could not allocate an order number");
}

export async function getOrder(orderNumber: string): Promise<Order | null> {
  await ensureReady();
  const rows = await prisma.$queryRawUnsafe<Record<string, unknown>[]>(
    `SELECT * FROM "MerchOrder" WHERE "orderNumber"=$1 LIMIT 1`,
    orderNumber,
  );
  return rows[0] ? mapRow(rows[0]) : null;
}

export async function getOrderByNumberAndEmail(orderNumber: string, email: string): Promise<Order | null> {
  await ensureReady();
  const rows = await prisma.$queryRawUnsafe<Record<string, unknown>[]>(
    `SELECT * FROM "MerchOrder" WHERE "orderNumber"=$1 AND lower("buyerEmail")=lower($2) LIMIT 1`,
    orderNumber, email,
  );
  return rows[0] ? mapRow(rows[0]) : null;
}

export async function listOrders(opts: { status?: string; q?: string; limit?: number; offset?: number } = {}) {
  await ensureReady();
  const where: string[] = [];
  const params: unknown[] = [];
  if (opts.status && opts.status !== "all") {
    params.push(opts.status);
    where.push(`"status"=$${params.length}`);
  }
  if (opts.q && opts.q.trim()) {
    params.push(`%${opts.q.trim()}%`);
    const i = params.length;
    where.push(`("orderNumber" ILIKE $${i} OR "buyerEmail" ILIKE $${i} OR coalesce("buyerName",'') ILIKE $${i} OR coalesce("trackingNumber",'') ILIKE $${i})`);
  }
  const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
  const limit = Math.min(200, Math.max(1, opts.limit ?? 100));
  const offset = Math.max(0, opts.offset ?? 0);

  const rows = await prisma.$queryRawUnsafe<Record<string, unknown>[]>(
    `SELECT * FROM "MerchOrder" ${whereSql} ORDER BY "createdAt" DESC LIMIT ${limit} OFFSET ${offset}`,
    ...params,
  );
  const totalRows = await prisma.$queryRawUnsafe<{ c: number }[]>(
    `SELECT COUNT(*)::int AS c FROM "MerchOrder" ${whereSql}`,
    ...params,
  );
  return { orders: rows.map(mapRow), total: Number(totalRows[0]?.c ?? 0) };
}

export async function statusCounts(): Promise<Record<string, number>> {
  await ensureReady();
  const rows = await prisma.$queryRawUnsafe<{ status: string; c: number }[]>(
    `SELECT "status", COUNT(*)::int AS c FROM "MerchOrder" GROUP BY "status"`,
  );
  const out: Record<string, number> = {};
  for (const r of rows) out[r.status] = Number(r.c);
  return out;
}

export type TransitionResult =
  | { ok: true; order: Order }
  | { ok: false; error: string };

export async function transitionOrder(
  orderNumber: string,
  to: OrderStatus,
  opts: { trackingNumber?: string | null; carrier?: string | null; note?: string | null; actor?: string | null } = {},
): Promise<TransitionResult> {
  await ensureReady();
  const order = await getOrder(orderNumber);
  if (!order) return { ok: false, error: "not_found" };
  const from = order.status;
  if (from === to) return { ok: false, error: "already_in_status" };
  if (!ALLOWED_NEXT[from]?.includes(to)) return { ok: false, error: `invalid_transition:${from}->${to}` };

  const sets: string[] = [`"status"=$1`, `"${STATUS_TS_FIELD[to]}"=now()`, `"updatedAt"=now()`];
  const params: unknown[] = [to];
  if (to === "shipped" && opts.trackingNumber) {
    params.push(opts.trackingNumber.trim());
    sets.push(`"trackingNumber"=$${params.length}`);
    params.push(opts.carrier?.trim() || order.carrier || "USPS");
    sets.push(`"carrier"=$${params.length}`);
  }
  params.push(orderNumber);
  await prisma.$executeRawUnsafe(
    `UPDATE "MerchOrder" SET ${sets.join(",")} WHERE "orderNumber"=$${params.length}`,
    ...params,
  );

  const effect = inventoryEffectFor(from, to);
  if (effect !== "none") await applyInventory(inventorySkusFor(order.items), effect);

  await addEvent(order.id, orderNumber, "status", {
    from,
    to,
    message: opts.note ?? (to === "shipped" && opts.trackingNumber ? `Tracking ${opts.trackingNumber}` : null),
    actor: opts.actor ?? null,
  });
  const updated = await getOrder(orderNumber);
  return updated ? { ok: true, order: updated } : { ok: false, error: "reload_failed" };
}

export type InventoryRow = {
  sku: string;
  slug: string | null;
  member: string | null;
  letter: string | null;
  onHand: number;
  reserved: number;
  committed: number;
  available: number;
  updatedAt: string | null;
};

const SKU_ORDER = PLUSHIES.map((p) => p.sku);

export async function getInventory(): Promise<InventoryRow[]> {
  await ensureReady();
  const rows = await prisma.$queryRawUnsafe<Record<string, unknown>[]>(`SELECT * FROM "MerchInventory"`);
  const mapped = rows.map((r) => {
    const onHand = Number(r.onHand ?? 0);
    const reserved = Number(r.reserved ?? 0);
    return {
      sku: String(r.sku),
      slug: (r.slug as string) ?? null,
      member: (r.member as string) ?? null,
      letter: (r.letter as string) ?? null,
      onHand,
      reserved,
      committed: Number(r.committed ?? 0),
      available: Math.max(0, onHand - reserved),
      updatedAt: iso(r.updatedAt),
    };
  });
  mapped.sort((a, b) => {
    const ia = SKU_ORDER.indexOf(a.sku);
    const ib = SKU_ORDER.indexOf(b.sku);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
  return mapped;
}

export async function adjustInventory(sku: string, change: { onHand?: number; delta?: number }): Promise<InventoryRow | null> {
  await ensureReady();
  if (typeof change.onHand === "number") {
    await prisma.$executeRawUnsafe(
      `UPDATE "MerchInventory" SET "onHand"=$1,"updatedAt"=now() WHERE "sku"=$2`,
      Math.max(0, Math.round(change.onHand)), sku,
    );
  } else if (typeof change.delta === "number" && change.delta !== 0) {
    await prisma.$executeRawUnsafe(
      `UPDATE "MerchInventory" SET "onHand"=GREATEST(0,"onHand"+$1),"updatedAt"=now() WHERE "sku"=$2`,
      Math.round(change.delta), sku,
    );
  }
  const inv = await getInventory();
  return inv.find((i) => i.sku === sku) ?? null;
}

/** Public, minimal availability map for the shop (sku → units available). */
export async function availabilityMap(): Promise<Record<string, number>> {
  const inv = await getInventory();
  const out: Record<string, number> = {};
  for (const r of inv) out[r.sku] = r.available;
  return out;
}

// Statuses that currently hold committed stock (committed at `paid`, not yet
// restocked). Deleting one of these must give the units back first.
const COMMITTING: OrderStatus[] = ["paid", "packed", "shipped", "delivered", "return_initiated"];

/** Permanently remove an order (a mistake / test). Restores inventory if the
 *  order still holds a commitment, then deletes it and its events. */
export async function deleteOrder(orderNumber: string): Promise<{ ok: boolean; error?: string }> {
  await ensureReady();
  const order = await getOrder(orderNumber);
  if (!order) return { ok: false, error: "not_found" };
  if (COMMITTING.includes(order.status)) {
    await applyInventory(inventorySkusFor(order.items), "release");
  }
  await prisma.$executeRawUnsafe(`DELETE FROM "MerchOrderEvent" WHERE "orderId"=$1`, order.id);
  await prisma.$executeRawUnsafe(`DELETE FROM "MerchOrder" WHERE "orderNumber"=$1`, orderNumber);
  return { ok: true };
}

export async function listOrderEvents(orderId: string) {
  await ensureReady();
  const rows = await prisma.$queryRawUnsafe<Record<string, unknown>[]>(
    `SELECT * FROM "MerchOrderEvent" WHERE "orderId"=$1 ORDER BY "createdAt" ASC`,
    orderId,
  );
  return rows.map((r) => ({
    id: String(r.id),
    type: String(r.type),
    fromStatus: (r.fromStatus as string) ?? null,
    toStatus: (r.toStatus as string) ?? null,
    message: (r.message as string) ?? null,
    actor: (r.actor as string) ?? null,
    createdAt: iso(r.createdAt),
  }));
}
