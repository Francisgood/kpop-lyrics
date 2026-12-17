// Shared admin gate for the merchant endpoints. Two kinds of caller:
//   1. the `merchant` operator agent / server scripts → Bearer IMAGE_REFRESH_SECRET
//   2. a signed-in Moderator+ using the /admin/orders dashboard → session cookie
// Either proves authority. The Bearer path mirrors every other /api/admin route;
// the session path lets the web dashboard call the same API without shipping the
// secret to the browser.
import type { NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { getRole } from "@/lib/access";
import { RANK, rankOf } from "@/lib/roles";

export async function authedAdmin(req: NextRequest): Promise<boolean> {
  const secret = process.env.IMAGE_REFRESH_SECRET;
  if (secret && req.headers.get("authorization") === `Bearer ${secret}`) return true;
  try {
    const session = await getSession();
    if (!session) return false;
    const role = await getRole(session.user);
    return rankOf(role) >= RANK.moderator;
  } catch {
    return false;
  }
}
