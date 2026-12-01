import type { Metadata } from "next";
import Link from "next/link";
import SmartImage from "@/components/SmartImage";
import { T, LangToggle } from "@/components/LangProvider";
import PhotocardEntryForm from "@/components/PhotocardEntryForm";

export const metadata: Metadata = {
  title: "Monthly Photocard Giveaway | Aegyo Arena",
  description:
    "Win a real K-pop photocard every month. Two winners are drawn each month from a mixed box of aespa, Stray Kids, and BTS cards. Enter with your email — free, shipped worldwide.",
  alternates: { canonical: "/photocard-giveaway" },
};

const RULES: { en: string; es: string }[] = [
  { en: "Enter with your email — you'll join the Aegyo Arena newsletter and get a welcome email.", es: "Participa con tu correo — te unes al boletín de Aegyo Arena y recibes un correo de bienvenida." },
  { en: "Two (2) winners are drawn at random every month.", es: "Cada mes se eligen al azar dos (2) ganadores." },
  { en: "Each winner gets one (1) real photocard, randomly pulled from our mixed box of aespa, Stray Kids, and BTS cards — the exact card is luck of the draw.", es: "Cada ganador recibe una (1) photocard real, sacada al azar de nuestra caja mixta de cartas de aespa, Stray Kids y BTS — la carta exacta depende de la suerte." },
  { en: "One entry per person. Your entry rolls over to every monthly draw while you stay subscribed.", es: "Una participación por persona. Tu participación cuenta en cada sorteo mensual mientras sigas suscrita." },
  { en: "Winners are notified by email and reply with a shipping address to claim. Unclaimed prizes are redrawn.", es: "A los ganadores se les avisa por correo y responden con una dirección de envío para reclamar. Los premios no reclamados se vuelven a sortear." },
  { en: "Open worldwide where permitted by law. You must be 18+ or have a parent or guardian's consent. No purchase necessary.", es: "Abierto en todo el mundo donde la ley lo permita. Debes ser mayor de 18 o tener el consentimiento de tu madre, padre o tutor. No es necesario comprar." },
  { en: "Prizes ship worldwide at no cost to the winner.", es: "Los premios se envían a todo el mundo sin costo para el ganador." },
];

export default function PhotocardGiveawayPage() {
  return (
    <main>
      {/* Hero */}
      <section style={{ background: "var(--bg-card)", borderBottom: "1px solid var(--border)", padding: "48px 24px 44px" }}>
        <div style={{ maxWidth: 760, margin: "0 auto", textAlign: "center" }}>
          <LangToggle align="center" marginBottom={16} />
          <div style={{ fontFamily: "var(--mono)", fontSize: "0.7rem", letterSpacing: "0.18em", textTransform: "uppercase", color: "var(--lavender)", marginBottom: 14 }}>
            <T en="Monthly Giveaway · Free to enter" es="Sorteo Mensual · Gratis" />
          </div>
          <h1 style={{ fontFamily: "var(--serif)", fontSize: "clamp(2.1rem, 6vw, 3.1rem)", fontWeight: 700, color: "var(--ink)", margin: "0 0 14px", lineHeight: 1.08 }}>
            <T en="Win a K-pop photocard every month" es="Gana una photocard de K-pop cada mes" />
          </h1>
          <p style={{ color: "var(--ink-dim)", fontSize: "1.08rem", lineHeight: 1.7, maxWidth: 560, margin: "0 auto 22px" }}>
            <T
              en="Two winners, every single month. We pull a real photocard from our mixed box of aespa, Stray Kids, and BTS cards and ship it to your door. Drop your email to get in the draw."
              es="Dos ganadores, cada mes. Sacamos una photocard real de nuestra caja mixta de cartas de aespa, Stray Kids y BTS y te la enviamos a tu casa. Deja tu correo para entrar al sorteo."
            />
          </p>
          <a href="#enter" style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "14px 32px", borderRadius: 100, background: "var(--sakura)", color: "var(--on-accent)", fontWeight: 800, fontSize: "0.92rem", letterSpacing: "0.03em", textTransform: "uppercase", textDecoration: "none" }}>
            <T en="Enter now →" es="Participa ahora →" />
          </a>
        </div>
      </section>

      {/* Prize + rules */}
      <section style={{ maxWidth: 1000, margin: "0 auto", padding: "48px 24px 8px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 40, alignItems: "start" }} className="pc-grid">
        <div>
          <div style={{ position: "relative", width: "100%", aspectRatio: "4 / 5", borderRadius: 18, overflow: "hidden", border: "1px solid var(--border-strong)", background: "var(--bg-light)" }}>
            <SmartImage src="/giveaway/aespa.jpg" alt="aespa, Stray Kids and BTS photocards" fill sizes="(max-width: 760px) 100vw, 480px" style={{ objectFit: "cover" }} />
          </div>
          <div style={{ marginTop: 14, fontFamily: "var(--mono)", fontSize: "0.72rem", letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--ink-faint)", textAlign: "center" }}>
            <T en="Cards from: aespa · Stray Kids · BTS" es="Cartas de: aespa · Stray Kids · BTS" />
          </div>
        </div>
        <div>
          <h2 style={{ fontFamily: "var(--serif)", fontSize: "1.8rem", fontWeight: 700, color: "var(--ink)", margin: "0 0 14px" }}>
            <T en="Entry rules" es="Reglas de participación" />
          </h2>
          <ol style={{ margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 14 }}>
            {RULES.map((r, i) => (
              <li key={i} style={{ display: "flex", gap: 12, color: "var(--ink-dim)", fontSize: "0.95rem", lineHeight: 1.6 }}>
                <span style={{ flexShrink: 0, width: 26, height: 26, borderRadius: "50%", background: "var(--sakura)", color: "var(--on-accent)", fontWeight: 800, fontSize: "0.8rem", display: "flex", alignItems: "center", justifyContent: "center" }}>{i + 1}</span>
                <span><T en={r.en} es={r.es} /></span>
              </li>
            ))}
          </ol>
          <Link href="/photocard-giveaway-rules" style={{ display: "inline-block", marginTop: 18, fontSize: "0.85rem", fontWeight: 700, color: "var(--sakura)", textDecoration: "none" }}>
            <T en="Read the full Official Rules →" es="Lee las Reglas Oficiales completas →" />
          </Link>
        </div>
      </section>

      {/* Entry form */}
      <section id="enter" style={{ maxWidth: 520, margin: "0 auto", padding: "40px 24px 80px" }}>
        <div style={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 20, padding: "30px 28px 32px", boxShadow: "0 18px 50px rgba(0,0,0,0.3)" }}>
          <h2 style={{ fontFamily: "var(--serif)", fontSize: "clamp(1.6rem, 5vw, 2rem)", fontWeight: 700, color: "var(--ink)", textAlign: "center", margin: "0 0 8px" }}>
            <T en="Enter the giveaway" es="Participa en el sorteo" />
          </h2>
          <p style={{ textAlign: "center", color: "var(--ink-dim)", fontSize: "0.95rem", lineHeight: 1.6, margin: "0 0 22px" }}>
            <T en="One email, and you're in every monthly draw from here on out." es="Un correo, y entras en cada sorteo mensual de aquí en adelante." />
          </p>
          <PhotocardEntryForm />
        </div>
        <div style={{ textAlign: "center", marginTop: 22 }}>
          <Link href="/giveaways" style={{ color: "var(--ink-dim)", fontSize: "0.85rem", fontWeight: 700, textDecoration: "underline", textUnderlineOffset: 3 }}>
            <T en="← All giveaways" es="← Todos los sorteos" />
          </Link>
        </div>
      </section>

      <style>{`@media (max-width: 720px) { .pc-grid { grid-template-columns: 1fr !important; gap: 28px !important; } }`}</style>
    </main>
  );
}
