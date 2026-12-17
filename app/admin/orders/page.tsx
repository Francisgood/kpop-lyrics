import type { Metadata } from "next";
import Link from "next/link";
import { getSession } from "@/lib/auth";
import { getRole } from "@/lib/access";
import { RANK, rankOf, ROLE_LABEL } from "@/lib/roles";
import OrdersDashboard from "@/components/admin/OrdersDashboard";

export const metadata: Metadata = {
  title: "Orders — Aegyo Arena admin",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main style={{ maxWidth: 1180, margin: "0 auto", padding: "40px 22px 80px" }}>
      <div style={{ fontFamily: "var(--mono)", fontSize: "0.72rem", letterSpacing: "0.18em", textTransform: "uppercase", color: "var(--sakura)", marginBottom: 10 }}>
        Merchant · Retail &amp; marketplace
      </div>
      <h1 style={{ fontFamily: "var(--serif)", fontSize: "clamp(1.9rem, 5vw, 2.5rem)", fontWeight: 700, color: "var(--ink)", margin: "0 0 18px" }}>
        BABY-T-S orders &amp; inventory
      </h1>
      {children}
    </main>
  );
}

export default async function AdminOrdersPage() {
  const session = await getSession();
  if (!session) {
    return (
      <Shell>
        <p style={{ color: "var(--ink-dim)" }}>
          Please <Link href="/login" style={{ color: "var(--sakura)", fontWeight: 700 }}>sign in</Link> to access the merchant portal.
        </p>
      </Shell>
    );
  }
  const role = await getRole(session.user);
  if (rankOf(role) < RANK.moderator) {
    return (
      <Shell>
        <p style={{ color: "var(--ink-dim)" }}>
          Your role is <strong style={{ color: "var(--ink)" }}>{ROLE_LABEL[role]}</strong>. The merchant portal requires Moderator access or higher.
        </p>
      </Shell>
    );
  }

  return (
    <Shell>
      <p style={{ color: "var(--ink-dim)", fontSize: "0.9rem", margin: "0 0 22px" }}>
        Signed in as <strong style={{ color: "var(--ink)" }}>{session.user.displayName ?? session.user.email}</strong> · role{" "}
        <strong style={{ color: "var(--sakura)" }}>{ROLE_LABEL[role]}</strong>
      </p>
      <OrdersDashboard />
    </Shell>
  );
}
