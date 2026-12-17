import { NextResponse } from "next/server";
import { availabilityMap } from "@/lib/merch-db";
import { PLUSHIES, SET_SLUG } from "@/lib/plushies";
import { SET_SKU } from "@/lib/merch";

export const dynamic = "force-dynamic";

// Public, cache-light availability for the shop's progressive-enhancement layer.
// Keyed by slug (what the cart/grid use). The set's availability is the smallest
// remaining character — you can't ship a complete DAEBAK! once any one sells out.
export async function GET() {
  try {
    const bySku = await availabilityMap();
    const bySlug: Record<string, number> = {};
    for (const p of PLUSHIES) bySlug[p.slug] = bySku[p.sku] ?? p.stock;
    const setAvailable = Math.min(...PLUSHIES.map((p) => bySku[p.sku] ?? p.stock));
    bySlug[SET_SLUG] = setAvailable;
    return NextResponse.json({ available: bySlug, bySku: { ...bySku, [SET_SKU]: setAvailable } }, {
      headers: { "Cache-Control": "public, max-age=30, stale-while-revalidate=120" },
    });
  } catch {
    // Never break the shop over an inventory read — the page keeps its static run.
    return NextResponse.json({ available: {} }, { status: 200 });
  }
}
