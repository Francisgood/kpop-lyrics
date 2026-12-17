"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { PLUSHIES, SET_SLUG, SET_TITLE, PRICE_SINGLE, PRICE_SET, productTitle } from "@/lib/plushies";
import { SET_SKU, ORDER_STATUSES, STATUS_LABEL, type OrderStatus } from "@/lib/merch";

// Operator surface for the merchant system. Talks to /api/admin/orders and
// /api/admin/inventory using the signed-in moderator session (same-origin cookie)
// — the API also accepts a Bearer token so the `merchant` agent can drive the
// exact same endpoints headlessly.

type Item = { sku: string; slug: string; member: string; letter: string; title: string; qty: number; unitPriceCents: number };
type Order = {
  id: string; orderNumber: string; status: OrderStatus;
  buyerName: string | null; buyerEmail: string;
  ship: { name?: string | null; line1?: string | null; line2?: string | null; city?: string | null; state?: string | null; postal?: string | null; country?: string | null };
  items: Item[]; itemCount: number; subtotalCents: number; shippingCents: number; totalCents: number; currency: string;
  channel: string | null; referrer: string | null; landingPath: string | null;
  utmSource: string | null; utmMedium: string | null; utmCampaign: string | null;
  gaClientId: string | null; parcelId: string | null; carrier: string | null; trackingNumber: string | null; notes: string | null;
  placedAt: string | null; paidAt: string | null; packedAt: string | null; shippedAt: string | null;
  deliveredAt: string | null; returnInitiatedAt: string | null; returnReceivedAt: string | null; cancelledAt: string | null; createdAt: string | null;
};
type Inv = { sku: string; slug: string | null; member: string | null; letter: string | null; onHand: number; reserved: number; committed: number; available: number };

const money = (c: number) => `$${(c / 100).toFixed(2)}`;
const when = (iso: string | null) => (iso ? new Date(iso).toLocaleString(undefined, { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "—");

const STATUS_COLOR: Record<OrderStatus, string> = {
  pending: "#B8A0FF", paid: "#4A86E8", packed: "#D98A3C", shipped: "#1F6FEB",
  delivered: "#3FBF6A", return_initiated: "#FFC53D", return_received: "#8a8a93", cancelled: "#E5557A",
};

const NEXT_ACTIONS: Record<OrderStatus, { action: string; label: string; danger?: boolean; needsTracking?: boolean }[]> = {
  pending: [{ action: "confirm", label: "Confirm order" }, { action: "cancel", label: "Cancel", danger: true }],
  paid: [{ action: "pack", label: "Mark packed" }, { action: "return_init", label: "Start return" }, { action: "cancel", label: "Cancel", danger: true }],
  packed: [{ action: "ship", label: "Ship", needsTracking: true }, { action: "return_init", label: "Start return" }, { action: "cancel", label: "Cancel", danger: true }],
  shipped: [{ action: "deliver", label: "Mark delivered" }, { action: "return_init", label: "Start return" }],
  delivered: [{ action: "return_init", label: "Start return" }],
  return_initiated: [{ action: "return_receive", label: "Return received" }],
  return_received: [],
  cancelled: [],
};

const PICKER = [
  ...PLUSHIES.map((p) => ({ sku: p.sku, slug: p.slug, label: `${p.member} “${p.letter}”`, priceCents: PRICE_SINGLE * 100 })),
  { sku: SET_SKU, slug: SET_SLUG, label: "Complete DAEBAK! set", priceCents: PRICE_SET * 100 },
];

const card: React.CSSProperties = { background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 14, padding: 18 };
const input: React.CSSProperties = { padding: "9px 12px", border: "1px solid var(--border-strong)", borderRadius: 8, fontSize: "0.9rem", background: "#fff", color: "#000", boxSizing: "border-box", width: "100%" };
const btn = (bg: string): React.CSSProperties => ({ padding: "9px 16px", borderRadius: 8, border: "none", background: bg, color: "#fff", fontWeight: 800, fontSize: "0.85rem", cursor: "pointer" });

function Badge({ s }: { s: OrderStatus }) {
  return (
    <span style={{ background: `${STATUS_COLOR[s]}22`, color: STATUS_COLOR[s], border: `1px solid ${STATUS_COLOR[s]}`, borderRadius: 100, padding: "3px 10px", fontSize: "0.7rem", fontWeight: 800, whiteSpace: "nowrap" }}>
      {STATUS_LABEL[s].en}
    </span>
  );
}

export default function OrdersDashboard() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [inventory, setInventory] = useState<Inv[]>([]);
  const [filter, setFilter] = useState<string>("all");
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [selected, setSelected] = useState<Order | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setErr(null);
    try {
      const p = new URLSearchParams();
      if (filter !== "all") p.set("status", filter);
      if (q.trim()) p.set("q", q.trim());
      const res = await fetch(`/api/admin/orders?${p.toString()}`, { credentials: "same-origin" });
      if (!res.ok) throw new Error(res.status === 401 ? "Not authorized." : `Error ${res.status}`);
      const d = await res.json();
      setOrders(d.orders ?? []);
      setCounts(d.counts ?? {});
      setInventory(d.inventory ?? []);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [filter, q]);

  useEffect(() => {
    load();
  }, [load]);

  const act = useCallback(
    async (orderNumber: string, action: string, extra: Record<string, unknown> = {}) => {
      setBusy(true);
      try {
        const res = await fetch("/api/admin/orders", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          credentials: "same-origin",
          body: JSON.stringify({ orderNumber, action, ...extra }),
        });
        const d = await res.json().catch(() => ({}));
        if (!res.ok) {
          alert(`Couldn't ${action}: ${d.error ?? res.status}`);
          return;
        }
        setSelected(d.order ?? null);
        await load();
      } finally {
        setBusy(false);
      }
    },
    [load],
  );

  const voidOrder = useCallback(
    async (orderNumber: string) => {
      if (!confirm(`Void ${orderNumber}? This permanently removes it and restores any committed stock.`)) return;
      setBusy(true);
      try {
        const res = await fetch(`/api/admin/orders?order=${encodeURIComponent(orderNumber)}`, { method: "DELETE", credentials: "same-origin" });
        if (!res.ok) {
          const d = await res.json().catch(() => ({}));
          alert(`Couldn't void: ${d.error ?? res.status}`);
          return;
        }
        setSelected(null);
        await load();
      } finally {
        setBusy(false);
      }
    },
    [load],
  );

  const totalRevenue = useMemo(
    () => orders.filter((o) => !["cancelled", "pending"].includes(o.status)).reduce((n, o) => n + o.totalCents, 0),
    [orders],
  );

  return (
    <div style={{ display: "grid", gap: 20 }}>
      {/* Summary + filters */}
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
        <button onClick={() => setFilter("all")} style={chip(filter === "all")}>All ({Object.values(counts).reduce((a, b) => a + b, 0)})</button>
        {ORDER_STATUSES.map((s) =>
          counts[s] ? (
            <button key={s} onClick={() => setFilter(s)} style={chip(filter === s)}>
              {STATUS_LABEL[s].en} ({counts[s]})
            </button>
          ) : null,
        )}
        <div style={{ flex: 1 }} />
        <input placeholder="Search order #, email, name, tracking…" value={q} onChange={(e) => setQ(e.target.value)} style={{ ...input, width: 260 }} />
        <button onClick={() => setShowNew((v) => !v)} style={btn("var(--sakura)")}>{showNew ? "Close" : "+ New order"}</button>
      </div>

      {showNew && <NewOrderForm onDone={() => { setShowNew(false); load(); }} />}

      {err && <div style={{ ...card, borderColor: "#E5557A", color: "#E5557A" }}>{err}</div>}

      <div style={{ display: "grid", gridTemplateColumns: selected ? "1fr 380px" : "1fr", gap: 20, alignItems: "start" }}>
        {/* Orders table */}
        <div style={card}>
          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 12 }}>
            <strong style={{ color: "var(--ink)" }}>{loading ? "Loading…" : `${orders.length} order${orders.length === 1 ? "" : "s"}`}</strong>
            <span style={{ color: "var(--ink-dim)", fontSize: "0.85rem" }}>Revenue (confirmed): <strong style={{ color: "var(--ink)" }}>{money(totalRevenue)}</strong></span>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.85rem" }}>
              <thead>
                <tr style={{ color: "var(--ink-faint)", textAlign: "left" }}>
                  <Th>Order</Th><Th>Date</Th><Th>Buyer</Th><Th>Items</Th><Th>Total</Th><Th>Source</Th><Th>Status</Th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} onClick={() => setSelected(o)} style={{ cursor: "pointer", borderTop: "1px solid var(--border)", background: selected?.id === o.id ? "var(--surface)" : undefined }}>
                    <Td mono>{o.orderNumber}</Td>
                    <Td>{when(o.createdAt)}</Td>
                    <Td>{o.buyerName || o.buyerEmail}</Td>
                    <Td>{o.itemCount}</Td>
                    <Td>{money(o.totalCents)}</Td>
                    <Td>{o.channel || "—"}</Td>
                    <Td><Badge s={o.status} /></Td>
                  </tr>
                ))}
                {!loading && orders.length === 0 && (
                  <tr><Td>—</Td><Td>No orders yet.</Td><Td /><Td /><Td /><Td /><Td /></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {selected && <OrderDetail order={selected} busy={busy} onClose={() => setSelected(null)} onAct={act} onVoid={voidOrder} />}
      </div>

      {/* Inventory */}
      <InventoryPanel inventory={inventory} onChange={load} />
    </div>
  );
}

function chip(active: boolean): React.CSSProperties {
  return {
    padding: "7px 13px", borderRadius: 100, cursor: "pointer", fontSize: "0.8rem", fontWeight: 700,
    border: `1px solid ${active ? "var(--sakura)" : "var(--border-strong)"}`,
    background: active ? "var(--sakura)" : "var(--surface)", color: active ? "var(--on-accent)" : "var(--ink-dim)",
  };
}
const Th = ({ children }: { children?: React.ReactNode }) => <th style={{ padding: "6px 10px 10px", fontWeight: 700, fontSize: "0.72rem", letterSpacing: "0.04em", textTransform: "uppercase" }}>{children}</th>;
const Td = ({ children, mono }: { children?: React.ReactNode; mono?: boolean }) => <td style={{ padding: "10px", color: "var(--ink)", fontFamily: mono ? "var(--mono)" : undefined, whiteSpace: "nowrap" }}>{children}</td>;

/* ── Order detail ─────────────────────────────────────────────────────────── */

function OrderDetail({ order, busy, onClose, onAct, onVoid }: { order: Order; busy: boolean; onClose: () => void; onAct: (n: string, a: string, extra?: Record<string, unknown>) => void; onVoid: (n: string) => void }) {
  const [tracking, setTracking] = useState(order.trackingNumber ?? "");
  const actions = NEXT_ACTIONS[order.status] ?? [];

  return (
    <aside style={{ ...card, position: "sticky", top: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
        <strong style={{ fontFamily: "var(--mono)", color: "var(--ink)" }}>{order.orderNumber}</strong>
        <button onClick={onClose} style={{ background: "none", border: "none", color: "var(--ink-dim)", fontSize: "1.3rem", cursor: "pointer" }}>×</button>
      </div>
      <div style={{ marginBottom: 12 }}><Badge s={order.status} /></div>

      <Section title="Buyer">
        <div style={{ color: "var(--ink)" }}>{order.buyerName || "—"}</div>
        <div style={{ color: "var(--ink-dim)", fontSize: "0.85rem" }}>{order.buyerEmail}</div>
        {(order.ship?.line1 || order.ship?.city) && (
          <div style={{ color: "var(--ink-dim)", fontSize: "0.82rem", marginTop: 6, lineHeight: 1.5 }}>
            {[order.ship.name, order.ship.line1, order.ship.line2, [order.ship.city, order.ship.state, order.ship.postal].filter(Boolean).join(", "), order.ship.country].filter(Boolean).map((l, i) => <div key={i}>{l}</div>)}
          </div>
        )}
      </Section>

      <Section title="Items">
        {order.items.map((it) => (
          <div key={it.sku} style={{ display: "flex", justifyContent: "space-between", color: "var(--ink)", fontSize: "0.85rem", padding: "2px 0" }}>
            <span>{it.qty} × {it.title}</span><span>{money(it.unitPriceCents * it.qty)}</span>
          </div>
        ))}
        <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 800, color: "var(--ink)", borderTop: "1px solid var(--border)", marginTop: 6, paddingTop: 6 }}>
          <span>Total</span><span>{money(order.totalCents)}</span>
        </div>
      </Section>

      <Section title="Fulfillment">
        <Row k="Parcel ref" v={order.parcelId} mono />
        <Row k="Carrier" v={order.carrier} />
        <Row k="Tracking" v={order.trackingNumber} mono />
      </Section>

      <Section title="Acquisition">
        <Row k="Channel" v={order.channel} />
        <Row k="Referrer" v={order.referrer} />
        <Row k="UTM source" v={order.utmSource} />
        <Row k="UTM campaign" v={order.utmCampaign} />
        <Row k="Landing" v={order.landingPath} />
        <Row k="GA client" v={order.gaClientId} mono />
      </Section>

      {actions.some((a) => a.needsTracking) && (
        <input placeholder="USPS tracking number" value={tracking} onChange={(e) => setTracking(e.target.value)} style={{ ...input, marginBottom: 10 }} />
      )}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {actions.map((a) => (
          <button
            key={a.action}
            disabled={busy}
            onClick={() => {
              if (a.needsTracking && !tracking.trim()) { alert("Enter the USPS tracking number first."); return; }
              if (a.danger && !confirm(`${a.label} ${order.orderNumber}?`)) return;
              onAct(order.orderNumber, a.action, a.needsTracking ? { trackingNumber: tracking.trim() } : {});
            }}
            style={btn(a.danger ? "#E5557A" : "var(--sakura)")}
          >
            {a.label}
          </button>
        ))}
        {actions.length === 0 && <span style={{ color: "var(--ink-faint)", fontSize: "0.82rem" }}>No further actions — order is {STATUS_LABEL[order.status].en.toLowerCase()}.</span>}
      </div>

      <div style={{ borderTop: "1px solid var(--border)", marginTop: 14, paddingTop: 12 }}>
        <button
          disabled={busy}
          onClick={() => onVoid(order.orderNumber)}
          style={{ background: "none", border: "none", color: "#E5557A", fontSize: "0.78rem", cursor: "pointer", textDecoration: "underline", padding: 0 }}
        >
          Void this order
        </button>
      </div>
    </aside>
  );
}

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <div style={{ borderTop: "1px solid var(--border)", paddingTop: 10, marginTop: 10 }}>
    <div style={{ fontFamily: "var(--mono)", fontSize: "0.66rem", letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--ink-faint)", marginBottom: 6 }}>{title}</div>
    {children}
  </div>
);
const Row = ({ k, v, mono }: { k: string; v?: string | null; mono?: boolean }) => (
  <div style={{ display: "flex", justifyContent: "space-between", gap: 10, fontSize: "0.82rem", padding: "2px 0" }}>
    <span style={{ color: "var(--ink-faint)" }}>{k}</span>
    <span style={{ color: "var(--ink-dim)", fontFamily: mono ? "var(--mono)" : undefined, textAlign: "right", wordBreak: "break-all" }}>{v || "—"}</span>
  </div>
);

/* ── New order ────────────────────────────────────────────────────────────── */

function NewOrderForm({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [ship, setShip] = useState({ line1: "", line2: "", city: "", state: "", postal: "", country: "US" });
  const [qtys, setQtys] = useState<Record<string, number>>({});
  const [status, setStatus] = useState<"paid" | "pending">("paid");
  const [busy, setBusy] = useState(false);

  const items = PICKER.filter((p) => (qtys[p.sku] ?? 0) > 0).map((p) => ({ sku: p.sku, qty: qtys[p.sku] }));
  const total = PICKER.reduce((n, p) => n + (qtys[p.sku] ?? 0) * p.priceCents, 0);

  async function submit() {
    if (!email.includes("@")) { alert("Enter a buyer email."); return; }
    if (!items.length) { alert("Add at least one item."); return; }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/orders", {
        method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin",
        body: JSON.stringify({ buyerEmail: email, name, ship: ship.line1 ? { name, ...ship } : null, items, status }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { alert(`Couldn't create: ${d.error ?? res.status}`); return; }
      onDone();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ ...card, display: "grid", gap: 12 }}>
      <strong style={{ color: "var(--ink)" }}>New order</strong>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        <input placeholder="Buyer email *" value={email} onChange={(e) => setEmail(e.target.value)} style={input} />
        <input placeholder="Buyer name" value={name} onChange={(e) => setName(e.target.value)} style={input} />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr", gap: 10 }}>
        <input placeholder="Address line 1" value={ship.line1} onChange={(e) => setShip({ ...ship, line1: e.target.value })} style={input} />
        <input placeholder="City" value={ship.city} onChange={(e) => setShip({ ...ship, city: e.target.value })} style={input} />
        <input placeholder="State" value={ship.state} onChange={(e) => setShip({ ...ship, state: e.target.value })} style={input} />
        <input placeholder="ZIP" value={ship.postal} onChange={(e) => setShip({ ...ship, postal: e.target.value })} style={input} />
      </div>
      <div style={{ display: "grid", gap: 6 }}>
        {PICKER.map((p) => (
          <div key={p.sku} style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ flex: 1, color: "var(--ink)", fontSize: "0.88rem" }}>{p.label} <span style={{ color: "var(--ink-faint)" }}>· {money(p.priceCents)}</span></span>
            <input type="number" min={0} max={99} value={qtys[p.sku] ?? 0} onChange={(e) => setQtys({ ...qtys, [p.sku]: Math.max(0, Number(e.target.value) || 0) })} style={{ ...input, width: 70 }} />
          </div>
        ))}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
        <label style={{ color: "var(--ink-dim)", fontSize: "0.85rem", display: "flex", gap: 6, alignItems: "center" }}>
          <input type="radio" checked={status === "paid"} onChange={() => setStatus("paid")} /> Record as paid order
        </label>
        <label style={{ color: "var(--ink-dim)", fontSize: "0.85rem", display: "flex", gap: 6, alignItems: "center" }}>
          <input type="radio" checked={status === "pending"} onChange={() => setStatus("pending")} /> Reservation (no charge)
        </label>
        <div style={{ flex: 1 }} />
        <strong style={{ color: "var(--ink)" }}>Total {money(total)}</strong>
        <button onClick={submit} disabled={busy} style={btn("var(--sakura)")}>{busy ? "Saving…" : "Create order"}</button>
      </div>
    </div>
  );
}

/* ── Inventory ────────────────────────────────────────────────────────────── */

function InventoryPanel({ inventory, onChange }: { inventory: Inv[]; onChange: () => void }) {
  const [busy, setBusy] = useState<string | null>(null);

  async function adjust(sku: string, body: Record<string, unknown>) {
    setBusy(sku);
    try {
      await fetch("/api/admin/inventory", { method: "POST", headers: { "Content-Type": "application/json" }, credentials: "same-origin", body: JSON.stringify({ sku, ...body }) });
      onChange();
    } finally {
      setBusy(null);
    }
  }

  return (
    <div style={card}>
      <strong style={{ color: "var(--ink)" }}>Inventory</strong>
      <div style={{ overflowX: "auto", marginTop: 10 }}>
        <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.85rem" }}>
          <thead>
            <tr style={{ color: "var(--ink-faint)", textAlign: "left" }}>
              <Th>Character</Th><Th>SKU</Th><Th>On hand</Th><Th>In open orders</Th><Th>Available</Th><Th>Restock</Th>
            </tr>
          </thead>
          <tbody>
            {inventory.map((r) => (
              <tr key={r.sku} style={{ borderTop: "1px solid var(--border)" }}>
                <Td>{r.member} “{r.letter}”</Td>
                <Td mono>{r.sku}</Td>
                <Td>{r.onHand}</Td>
                <Td>{r.committed}</Td>
                <Td><strong style={{ color: r.available <= 0 ? "#E5557A" : r.available <= 10 ? "#D98A3C" : "var(--ink)" }}>{r.available}</strong></Td>
                <Td>
                  <button disabled={busy === r.sku} onClick={() => adjust(r.sku, { delta: 10 })} style={{ ...btn("var(--surface)"), color: "var(--ink)", border: "1px solid var(--border-strong)", padding: "4px 10px" }}>+10</button>{" "}
                  <button disabled={busy === r.sku} onClick={() => { const v = prompt(`Set on-hand for ${r.member}`, String(r.onHand)); if (v != null) adjust(r.sku, { onHand: Number(v) }); }} style={{ ...btn("var(--surface)"), color: "var(--ink)", border: "1px solid var(--border-strong)", padding: "4px 10px" }}>Set…</button>
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
