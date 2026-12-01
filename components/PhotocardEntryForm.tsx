"use client";

import { useState } from "react";
import Link from "next/link";
import { T, useT } from "@/components/LangProvider";

/**
 * Email capture for the monthly photocard giveaway. On submit it hits
 * /api/photocard-giveaway, which stores the entry and subscribes the address to
 * beehiiv — beehiiv then sends the welcome/onboarding email.
 */
export default function PhotocardEntryForm() {
  const t = useT();
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "done" | "error">("idle");
  const [already, setAlready] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (state === "saving") return;
    if (!email.includes("@") || email.trim().length < 5) {
      setState("error"); setMsg(t("Please enter a valid email.", "Ingresa un correo válido."));
      return;
    }
    setState("saving"); setMsg(null);
    try {
      const r = await fetch("/api/photocard-giveaway", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), firstName: firstName.trim() || undefined }),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok) { setState("done"); setAlready(!!d.alreadyEntered); }
      else { setState("error"); setMsg(d.error ?? t("Something went wrong — try again.", "Algo salió mal — intenta de nuevo.")); }
    } catch {
      setState("error"); setMsg(t("Something went wrong — try again.", "Algo salió mal — intenta de nuevo."));
    }
  }

  const field: React.CSSProperties = { width: "100%", padding: "13px 15px", border: "1px solid var(--border-strong)", borderRadius: 10, fontSize: "0.95rem", outline: "none", background: "#fff", color: "#000", boxSizing: "border-box" };

  if (state === "done") {
    return (
      <div style={{ textAlign: "center", padding: "20px 8px" }}>
        <div style={{ fontSize: "2.6rem", marginBottom: 10 }}>🎉</div>
        <div style={{ fontFamily: "var(--serif)", fontSize: "1.5rem", fontWeight: 700, color: "var(--ink)", marginBottom: 10 }}>
          {already ? <T en="You're already in the draw." es="Ya estás en el sorteo." /> : <T en="You're in!" es="¡Ya estás dentro!" />}
        </div>
        <p style={{ color: "var(--ink-dim)", fontSize: "0.98rem", lineHeight: 1.6, margin: "0 auto", maxWidth: 420 }}>
          <T
            en="Check your inbox for a welcome email from Aegyo Arena. Your entry rolls over to every monthly photocard draw while you stay subscribed — we'll email you if you win."
            es="Revisa tu bandeja de entrada: te llegará un correo de bienvenida de Aegyo Arena. Tu participación cuenta en cada sorteo mensual de photocards mientras sigas suscrita — te escribimos si ganas."
          />
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} style={{ display: "flex", flexDirection: "column", gap: 13 }}>
      {state === "error" && msg && (
        <div style={{ background: "rgba(255,90,90,0.1)", border: "1px solid rgba(255,90,90,0.35)", borderRadius: 9, padding: "10px 14px", fontSize: "0.85rem", color: "#ff9a9a" }}>{msg}</div>
      )}
      <input
        type="text" value={firstName} onChange={(e) => setFirstName(e.target.value)}
        placeholder={t("First name (optional)", "Nombre (opcional)")} style={field} autoComplete="given-name"
      />
      <input
        type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
        placeholder={t("Your email", "Tu correo")} style={field} autoComplete="email"
      />
      <button type="submit" disabled={state === "saving"} className="btn-yellow" style={{ width: "100%", padding: "15px", fontSize: "0.92rem", opacity: state === "saving" ? 0.6 : 1 }}>
        {state === "saving" ? <T en="Entering…" es="Participando…" /> : <T en="ENTER THE GIVEAWAY" es="PARTICIPAR EN EL SORTEO" />}
      </button>
      <p style={{ fontSize: "0.72rem", color: "var(--ink-faint)", textAlign: "center", lineHeight: 1.6, margin: 0 }}>
        <T en="By entering you join the Aegyo Arena newsletter and agree to the " es="Al participar te unes al boletín de Aegyo Arena y aceptas las " />
        <Link href="/photocard-giveaway-rules" style={{ color: "var(--ink-dim)", textDecoration: "underline" }}>
          <T en="Official Rules" es="Reglas Oficiales" />
        </Link>
        <T en=". No purchase necessary. Unsubscribe anytime." es=". No es necesario comprar. Cancela cuando quieras." />
      </p>
    </form>
  );
}
