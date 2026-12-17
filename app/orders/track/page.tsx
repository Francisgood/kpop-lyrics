"use client";

import { useEffect, useState, useCallback } from "react";

// Public order tracking. Linked from every lifecycle email with ?order=&email=
// prefilled; also usable standalone. The email is the shared secret, so we don't
// reveal anything without it. Reads params from the URL directly (no
// useSearchParams) to avoid a Suspense boundary.

type TrackData = {
  orderNumber: string;
  status: string;
  statusLabel: { en: string; es: string };
  items: { title: string; letter: string; member: string; qty: number }[];
  itemCount: number;
  total: string;
  carrier: string | null;
  trackingNumber: string | null;
  trackingUrl: string | null;
  timeline: { status: string; label: { en: string; es: string }; at: string | null }[];
  placedAt: string | null;
};

const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "");

export default function TrackPage() {
  const [order, setOrder] = useState("");
  const [email, setEmail] = useState("");
  const [data, setData] = useState<TrackData | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "notfound" | "error">("idle");

  const lookup = useCallback(async (o: string, e: string) => {
    if (!o.trim() || !e.includes("@")) return;
    setStatus("loading");
    setData(null);
    try {
      const res = await fetch(`/api/orders/track?order=${encodeURIComponent(o.trim())}&email=${encodeURIComponent(e.trim())}`);
      if (res.status === 404) { setStatus("notfound"); return; }
      if (!res.ok) { setStatus("error"); return; }
      setData((await res.json()) as TrackData);
      setStatus("idle");
    } catch {
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    try {
      const u = new URL(window.location.href);
      const o = u.searchParams.get("order") || "";
      const e = u.searchParams.get("email") || "";
      if (o) setOrder(o);
      if (e) setEmail(e);
      if (o && e) lookup(o, e);
    } catch {
      /* ignore */
    }
  }, [lookup]);

  return (
    <main style={{ maxWidth: 640, margin: "0 auto", padding: "48px 22px 80px" }}>
      <div style={{ fontFamily: "var(--mono)", fontSize: "0.72rem", letterSpacing: "0.18em", textTransform: "uppercase", color: "var(--sakura)", marginBottom: 10 }}>Aegyo Arena · BABY-T-S</div>
      <h1 style={{ fontFamily: "var(--serif)", fontSize: "clamp(1.9rem, 5vw, 2.5rem)", fontWeight: 700, color: "var(--ink)", margin: "0 0 20px" }}>Track your order</h1>

      <form
        onSubmit={(ev) => { ev.preventDefault(); lookup(order, email); }}
        style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: 10, marginBottom: 26 }}
      >
        <input value={order} onChange={(e) => setOrder(e.target.value)} placeholder="Order number (AA-26-…)" style={inp} />
        <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email on the order" type="email" style={inp} />
        <button type="submit" style={{ padding: "11px 20px", borderRadius: 8, border: "none", background: "var(--sakura)", color: "var(--on-accent)", fontWeight: 800, cursor: "pointer" }}>Track</button>
      </form>

      {status === "loading" && <p style={{ color: "var(--ink-dim)" }}>Looking it up…</p>}
      {status === "notfound" && <p style={{ color: "var(--ink-dim)" }}>No order matches that number and email. Double-check both and try again.</p>}
      {status === "error" && <p style={{ color: "#E5557A" }}>Something went wrong. Please try again.</p>}

      {data && (
        <div style={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 16, padding: "26px 24px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", flexWrap: "wrap", gap: 8 }}>
            <strong style={{ fontFamily: "var(--mono)", color: "var(--ink)", fontSize: "1.05rem" }}>{data.orderNumber}</strong>
            <span style={{ color: "var(--sakura)", fontWeight: 800 }}>{data.statusLabel.en}</span>
          </div>

          <div style={{ margin: "20px 0", display: "grid", gap: 0 }}>
            {data.timeline.map((t, i) => (
              <div key={t.status + i} style={{ display: "grid", gridTemplateColumns: "20px 1fr", gap: 12, alignItems: "start" }}>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
                  <span style={{ width: 11, height: 11, borderRadius: "50%", background: "var(--sakura)", display: "block", marginTop: 4 }} />
                  {i < data.timeline.length - 1 && <span style={{ width: 2, flex: 1, minHeight: 26, background: "var(--border-strong)" }} />}
                </div>
                <div style={{ paddingBottom: 14 }}>
                  <div style={{ color: "var(--ink)", fontWeight: 700, fontSize: "0.92rem" }}>{t.label.en}</div>
                  <div style={{ color: "var(--ink-faint)", fontSize: "0.8rem" }}>{fmt(t.at)}</div>
                </div>
              </div>
            ))}
          </div>

          {data.trackingNumber && (
            <div style={{ background: "var(--surface)", border: "1px solid var(--border-strong)", borderRadius: 12, padding: "14px 16px", marginBottom: 18 }}>
              <div style={{ color: "var(--ink-dim)", fontSize: "0.8rem" }}>{data.carrier || "USPS"} tracking</div>
              <div style={{ fontFamily: "var(--mono)", color: "var(--ink)", fontWeight: 700 }}>{data.trackingNumber}</div>
              {data.trackingUrl && <a href={data.trackingUrl} target="_blank" rel="noopener noreferrer" style={{ color: "var(--sakura)", fontWeight: 700, fontSize: "0.88rem" }}>Track with {data.carrier || "USPS"} →</a>}
            </div>
          )}

          <div style={{ borderTop: "1px solid var(--border)", paddingTop: 14 }}>
            {data.items.map((it, i) => (
              <div key={i} style={{ display: "flex", justifyContent: "space-between", color: "var(--ink-dim)", fontSize: "0.88rem", padding: "2px 0" }}>
                <span>{it.qty} × {it.title}</span>
              </div>
            ))}
            <div style={{ display: "flex", justifyContent: "space-between", color: "var(--ink)", fontWeight: 800, marginTop: 8 }}>
              <span>Total</span><span>{data.total}</span>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

const inp: React.CSSProperties = { padding: "11px 13px", border: "1px solid var(--border-strong)", borderRadius: 8, fontSize: "0.92rem", background: "#fff", color: "#000", boxSizing: "border-box", width: "100%" };
