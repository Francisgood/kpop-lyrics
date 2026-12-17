import { NextRequest, NextResponse } from "next/server";
import { authedAdmin } from "@/lib/admin-auth";
import { getInventory, adjustInventory } from "@/lib/merch-db";
import { PLUSHIES } from "@/lib/plushies";

export const dynamic = "force-dynamic";

const VALID_SKUS = new Set(PLUSHIES.map((p) => p.sku));

export async function GET(req: NextRequest) {
  if (!(await authedAdmin(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ inventory: await getInventory() });
}

// Adjust on-hand stock: either set an absolute `onHand` or apply a `delta`
// (e.g. a restock of +50, or a correction after a count).
export async function POST(req: NextRequest) {
  if (!(await authedAdmin(req))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const b = await req.json().catch(() => ({} as Record<string, unknown>));
  const sku = String((b as { sku?: string }).sku ?? "").trim();
  if (!VALID_SKUS.has(sku)) return NextResponse.json({ error: "unknown sku" }, { status: 400 });

  const onHandRaw = (b as { onHand?: unknown }).onHand;
  const deltaRaw = (b as { delta?: unknown }).delta;
  const change: { onHand?: number; delta?: number } = {};
  if (typeof onHandRaw === "number") change.onHand = onHandRaw;
  else if (typeof deltaRaw === "number") change.delta = deltaRaw;
  else return NextResponse.json({ error: "provide onHand or delta" }, { status: 400 });

  const row = await adjustInventory(sku, change);
  return NextResponse.json({ ok: true, row });
}
