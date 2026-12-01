/**
 * POST /api/photocard-giveaway — enter the recurring monthly photocard giveaway.
 *
 * Email-only capture. Each entry is stored (one per email), the address is
 * subscribed to beehiiv — which sends the welcome/onboarding email, since
 * `send_welcome_email` defaults to true — and enrolled into the welcome
 * automation when one is configured (BEEHIIV_EVENT_AUTOMATION_ID; a no-op
 * otherwise). An entry rolls over to every monthly draw while subscribed.
 */

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { subscribeToBeehiiv, enrollInBeehiivAutomation } from "@/lib/beehiiv";
import { sendRedditConversion, redditSignals } from "@/lib/reddit-capi";
import { randomUUID } from "crypto";

export const dynamic = "force-dynamic";

let tableReady = false;
async function ensureTable() {
  if (tableReady) return;
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "PhotocardEntry" (
      "id"         TEXT PRIMARY KEY,
      "email"      TEXT NOT NULL,
      "firstName"  TEXT,
      "source"     TEXT,
      "createdAt"  TIMESTAMP NOT NULL DEFAULT now()
    )`);
  await prisma.$executeRawUnsafe(`CREATE UNIQUE INDEX IF NOT EXISTS "PhotocardEntry_email_key" ON "PhotocardEntry" ("email")`);
  tableReady = true;
}

export async function POST(req: NextRequest) {
  try {
    await ensureTable();
    const b = await req.json().catch(() => ({}));
    const email = String(b.email ?? "").trim().toLowerCase();
    const firstName = b.firstName ? String(b.firstName).trim().slice(0, 80) : null;

    if (!email.includes("@") || email.length < 5 || email.length > 160) {
      return NextResponse.json({ error: "Please enter a valid email." }, { status: 400 });
    }

    const existing = await prisma.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "PhotocardEntry" WHERE "email" = ${email} LIMIT 1`;
    const alreadyEntered = existing.length > 0;
    if (!alreadyEntered) {
      await prisma.$executeRaw`
        INSERT INTO "PhotocardEntry" ("id","email","firstName","source")
        VALUES (${randomUUID()}, ${email}, ${firstName}, 'photocard-giveaway')`;
    }

    // Subscribe → beehiiv sends the welcome/onboarding email; enroll the welcome
    // automation too (no-op until BEEHIIV_EVENT_AUTOMATION_ID is set).
    await subscribeToBeehiiv({ email, source: "photocard-giveaway", campaign: "photocard-giveaway" });
    await enrollInBeehiivAutomation(email);

    const rdtConversionId = randomUUID();
    await sendRedditConversion({ eventType: "Lead", conversionId: rdtConversionId, email, ...redditSignals(req) }).catch(() => {});

    return NextResponse.json({ ok: true, alreadyEntered, rdtConversionId });
  } catch (e) {
    console.error("photocard-giveaway entry error:", e);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}

export async function GET() {
  try {
    await ensureTable();
    const total = await prisma.$queryRaw<{ c: number }[]>`SELECT COUNT(*)::int AS c FROM "PhotocardEntry"`;
    return NextResponse.json({ totalEntries: Number(total[0]?.c ?? 0) });
  } catch {
    return NextResponse.json({ error: "error" }, { status: 500 });
  }
}
