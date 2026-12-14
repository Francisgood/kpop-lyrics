import Link from "next/link";
import type { Metadata } from "next";
import { T, LangToggle } from "@/components/LangProvider";

export const metadata: Metadata = {
  title: "Aegyo Arena — Where Your Attention Is Rewarded",
  description:
    "Social media farms your attention. Aegyo Arena pays it back. Earn points for playing, dancing, learning slang, voting in polls and contributing — then climb the Arcade leaderboard and redeem real K-pop merch, plushies and concert tickets.",
  openGraph: {
    title: "Aegyo Arena — Where Your Attention Is Rewarded",
    description:
      "Earn points for everything you already do as a K-pop fan. The Arcade leaderboard decides who redeems.",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

/** A localized string. `es` is omitted where the copy is identical in both languages. */
type L = { en: string; es?: string };

// ── Monthly tournament ──────────────────────────────────────────────────────
// The arcade championship is the homepage's headline earn surface: whoever
// finishes #1 on points each month wins a real photocard from one of these.
const TOURNAMENT_ARTISTS = ["BTS", "Stray Kids", "aespa", "LE SSERAFIM"];

// ── Reward tiers ────────────────────────────────────────────────────────────
// Points redeem at ~$0.02 each, so the point cost tracks each reward's MSRP.
const TIERS: { tier: L; icon: string; name: L; pts: L; usd?: string; accent: string; note: L; link?: string; linkLabel?: L }[] = [
  {
    tier: { en: "Tier 1", es: "Nivel 1" }, icon: "🧸", name: { en: "BABY-T-S Plushie", es: "Peluche BABY-T-S" },
    pts: { en: "1,250 points", es: "1,250 puntos" }, usd: "≈ $25", accent: "var(--volt)",
    note: { en: "Our chibi plush pendants — seven characters that spell DAEBAK! Collect your bias, or the whole set. A $25 value.", es: "Nuestros colgantes de peluche chibi — siete personajes que deletrean DAEBAK! Colecciona a tu bias, o el set completo. Un valor de $25." },
    link: "/shop", linkLabel: { en: "🧸 See the BABY-T-S collection →", es: "🧸 Ver la colección BABY-T-S →" },
  },
  {
    tier: { en: "Tier 2", es: "Nivel 2" }, icon: "👕", name: { en: "Merch Drop", es: "Drop de Merch" },
    pts: { en: "2,500 points", es: "2,500 puntos" }, usd: "≈ $50", accent: "var(--sakura)",
    note: { en: "Early access to limited-run Aegyo Arena apparel & accessories. A $50 value.", es: "Acceso anticipado a ropa y accesorios de edición limitada de Aegyo Arena. Un valor de $50." },
    link: "/merch", linkLabel: { en: "See the tees →", es: "Ver las camisetas →" },
  },
  {
    tier: { en: "Tier 3", es: "Nivel 3" }, icon: "🎫", name: { en: "Concert Tickets", es: "Boletos de Concierto" },
    pts: { en: "5,000 points", es: "5,000 puntos" }, accent: "var(--tangerine)",
    note: { en: "Just 2 fans can redeem — 5,000 points each for 1 concert ticket. First qualified, first served.", es: "Solo 2 fans pueden canjear — 5,000 puntos cada uno por 1 boleto de concierto. El primero que califique se lo lleva." },
    link: "/giveaways", linkLabel: { en: "🎟 See what's live →", es: "🎟 Ver qué está activo →" },
  },
];

export default function HomePage() {
  return (
    <main>
      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      <section style={{ background: "var(--bg-card)", borderBottom: "1px solid var(--border)", padding: "56px 24px 50px" }}>
        <div style={{ maxWidth: 1060, margin: "0 auto", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 44, alignItems: "center" }} className="hm-hero">
          <div>
            <LangToggle align="flex-start" marginBottom={16} />
            <div style={{ fontFamily: "var(--mono)", fontSize: "0.72rem", letterSpacing: "0.18em", textTransform: "uppercase", color: "var(--sakura)", marginBottom: 16 }}>
              <T en="Daebak Rewards" es="Daebak Rewards" />
            </div>
            <h1 style={{ fontFamily: "var(--serif)", fontSize: "clamp(2.1rem, 5.4vw, 3.2rem)", fontWeight: 700, color: "var(--ink)", margin: "0 0 18px", lineHeight: 1.1 }}>
              <T
                en="They farm your attention."
                es="Ellos explotan tu atención."
              />
              <br />
              <T
                en="We reward it."
                es="Nosotros la recompensamos."
              />
            </h1>
            <p style={{ color: "var(--ink-dim)", fontSize: "1.08rem", lineHeight: 1.7, marginBottom: 26 }}>
              <T
                en="Every other platform turns the hours you spend on K-pop into someone else’s ad revenue. Aegyo Arena turns them into points — and points into real merch, plushies and concert tickets."
                es="Las demás plataformas convierten las horas que dedicas al K-pop en ingresos publicitarios ajenos. Aegyo Arena las convierte en puntos — y los puntos en merch real, peluches y boletos de concierto."
              />
            </p>
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
              <a
                href="https://arcade.aegyoarena.com"
                style={{ padding: "14px 30px", borderRadius: 100, background: "var(--sakura)", color: "var(--on-accent)", fontWeight: 900, fontSize: "0.95rem", textDecoration: "none", boxShadow: "0 8px 26px rgba(255,111,168,0.4)" }}
              >
                <T en="Start earning in the Arcade →" es="Empieza a ganar en el Arcade →" />
              </a>
              <Link
                href="/feed"
                style={{ padding: "14px 28px", borderRadius: 100, border: "1px solid var(--border-strong)", color: "var(--ink)", fontWeight: 700, fontSize: "0.95rem", textDecoration: "none" }}
              >
                <T en="Read the feed" es="Leer el feed" />
              </Link>
            </div>
            <div style={{ marginTop: 14 }}>
              <Link href="/how-it-works" style={{ color: "var(--ink-dim)", fontSize: "0.88rem", fontWeight: 700, textDecoration: "underline", textUnderlineOffset: 3 }}>
                <T en="How it works →" es="Cómo funciona →" />
              </Link>
            </div>
          </div>

          {/* The plushie reel — the clearest picture of what points actually buy. */}
          <video
            src="/videos/daebak-plushies.mp4"
            poster="/images/redesign/hero-plush.png"
            autoPlay
            loop
            muted
            playsInline
            aria-label="The BABY-T-S plush collection"
            style={{ width: "100%", borderRadius: 18, border: "1px solid var(--border-strong)", boxShadow: "0 24px 64px rgba(0,0,0,0.4)", display: "block", background: "#000" }}
          />
        </div>
      </section>

      {/* ── Monthly tournament ───────────────────────────────────────────── */}
      <section id="tournament" style={{ maxWidth: 1060, margin: "0 auto", padding: "56px 24px 10px" }}>
        <a
          href="https://arcade.aegyoarena.com/championship"
          style={{
            display: "block", textDecoration: "none", borderRadius: 20, overflow: "hidden",
            border: "1px solid rgba(255,255,255,0.16)",
            background:
              "radial-gradient(120% 90% at 10% 0%, rgba(255,111,168,0.38), rgba(0,0,0,0) 60%), " +
              "radial-gradient(120% 90% at 100% 100%, rgba(184,160,255,0.34), rgba(0,0,0,0) 58%), #0b0b11",
            boxShadow: "0 18px 50px rgba(0,0,0,0.35)", padding: "clamp(28px, 5vw, 48px)",
          }}
        >
          <div style={{ fontFamily: "var(--mono)", fontSize: "0.72rem", letterSpacing: "0.2em", textTransform: "uppercase", color: "var(--lavender)", marginBottom: 14 }}>
            <T en="Monthly Tournament · Live on the Arcade" es="Torneo Mensual · En vivo en el Arcade" />
          </div>
          <h2 style={{ fontFamily: "var(--serif)", fontSize: "clamp(2rem, 5.2vw, 3rem)", fontWeight: 700, color: "#fff", margin: "0 0 16px", lineHeight: 1.1 }}>
            <T en="Every month, the top gamer wins a real photocard" es="Cada mes, el mejor jugador gana una photocard real" />
          </h2>
          <p style={{ color: "rgba(255,255,255,0.9)", fontSize: "1.08rem", lineHeight: 1.7, maxWidth: 640, margin: "0 0 22px" }}>
            <T
              en="Climb the championship leaderboard on the Arcade. Whoever finishes #1 on points each month wins a real K-pop photocard — pulled from a mixed box of BTS, Stray Kids, aespa, and LE SSERAFIM. Rankings reset every month, so it’s always a fresh shot at the top."
              es="Sube en el ranking del campeonato en el Arcade. Quien termine #1 en puntos cada mes gana una photocard real de K-pop — sacada de una caja mixta de BTS, Stray Kids, aespa y LE SSERAFIM. El ranking se reinicia cada mes, así que siempre es una nueva oportunidad de llegar arriba."
            />
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginBottom: 28 }}>
            {TOURNAMENT_ARTISTS.map((a) => (
              <span key={a} style={{ display: "inline-block", padding: "7px 16px", borderRadius: 100, background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.2)", color: "#fff", fontWeight: 700, fontSize: "0.85rem", letterSpacing: "0.02em" }}>
                {a}
              </span>
            ))}
          </div>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8, padding: "15px 34px", borderRadius: 100, background: "linear-gradient(90deg, var(--sakura), var(--lavender))", color: "#fff", fontWeight: 900, fontSize: "0.95rem", letterSpacing: "0.02em", textTransform: "uppercase", boxShadow: "0 10px 30px rgba(255,111,168,0.4)" }}>
            <T en="Play the tournament →" es="Jugar el torneo →" />
          </span>
        </a>
      </section>

      {/* ── Reward tiers ─────────────────────────────────────────────────── */}
      <section style={{ maxWidth: 1060, margin: "0 auto", padding: "56px 24px 10px" }}>
        <h2 style={{ fontFamily: "var(--serif)", fontSize: "2rem", color: "var(--ink)", margin: "0 0 10px" }}>
          <T en="What the points are worth" es="Cuánto valen los puntos" />
        </h2>
        <p style={{ color: "var(--ink-dim)", fontSize: "1rem", margin: "0 0 30px", lineHeight: 1.65 }}>
          <T
            en="The more you contribute, the higher you climb. Points are cumulative — nothing expires out from under you."
            es="Mientras más contribuyas, más alto llegas. Los puntos son acumulables — nada se vence a tus espaldas."
          />
        </p>

        <div style={{ display: "grid", gap: 14 }}>
          {TIERS.map((t) => (
            <div key={t.name.en} style={{ display: "flex", alignItems: "center", gap: 20, background: "var(--bg-card)", border: "1px solid var(--border)", borderLeft: `4px solid ${t.accent}`, borderRadius: 14, padding: "22px 26px" }} className="hm-tier">
              <div style={{ fontSize: "2.2rem", flexShrink: 0, width: 56, textAlign: "center" }} aria-hidden>{t.icon}</div>
              <div className="hm-tier-body" style={{ flex: 1, minWidth: 0 }}>
                <div className="hm-tier-head" style={{ display: "flex", alignItems: "baseline", gap: 12, flexWrap: "wrap" }}>
                  <span style={{ fontWeight: 800, fontSize: "1.2rem", color: "var(--ink)" }}><T en={t.name.en} es={t.name.es} /></span>
                  <span style={{ fontFamily: "var(--mono)", fontSize: "0.7rem", letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--ink-faint)" }}><T en={t.tier.en} es={t.tier.es} /></span>
                </div>
                <div style={{ color: "var(--ink-dim)", fontSize: "0.92rem", marginTop: 4, lineHeight: 1.55 }}><T en={t.note.en} es={t.note.es} /></div>
                {t.link && t.linkLabel && (
                  <Link href={t.link} className="hm-tier-cta" style={{ display: "inline-block", marginTop: 12, padding: "9px 20px", borderRadius: 100, background: "var(--sakura)", color: "var(--on-accent)", fontWeight: 800, fontSize: "0.85rem", textDecoration: "none" }}>
                    <T en={t.linkLabel.en} es={t.linkLabel.es} />
                  </Link>
                )}
              </div>
              <div className="hm-tier-pts" style={{ flexShrink: 0, textAlign: "right" }}>
                <div style={{ fontWeight: 800, fontSize: "1.05rem", color: t.accent }}><T en={t.pts.en} es={t.pts.es} /></div>
                {t.usd && <div style={{ fontSize: "0.72rem", color: "var(--ink-faint)", marginTop: 3 }}>{t.usd}</div>}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Close ────────────────────────────────────────────────────────── */}
      <section style={{ maxWidth: 1060, margin: "0 auto", padding: "56px 24px 76px" }}>
        <div style={{ textAlign: "center", background: "var(--sakura-light)", border: "1px solid var(--sakura)", borderRadius: 18, padding: "48px 28px" }}>
          <h2 style={{ fontFamily: "var(--serif)", fontSize: "clamp(1.7rem, 4vw, 2.2rem)", color: "var(--ink)", margin: "0 0 12px", lineHeight: 1.2 }}>
            <T
              en="Your attention is already being spent. Start getting paid for it."
              es="Tu atención ya se está gastando. Empieza a cobrar por ella."
            />
          </h2>
          <p style={{ color: "var(--ink-dim)", fontSize: "1.05rem", marginBottom: 26, maxWidth: 560, marginLeft: "auto", marginRight: "auto", lineHeight: 1.65 }}>
            <T
              en="Make an account, play a round, vote on a rumor. Points start banking from the first thing you do."
              es="Crea una cuenta, juega una ronda, vota un rumor. Los puntos empiezan a acumularse desde lo primero que hagas."
            />
          </p>
          <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            <Link href="/signup" style={{ padding: "14px 30px", borderRadius: 100, background: "var(--sakura)", color: "var(--on-accent)", fontWeight: 900, fontSize: "0.95rem", textDecoration: "none" }}>
              <T en="Create an account" es="Crea una cuenta" />
            </Link>
            <Link href="/contribute" style={{ padding: "14px 28px", borderRadius: 100, border: "1px solid var(--border-strong)", color: "var(--ink)", fontWeight: 700, fontSize: "0.95rem", textDecoration: "none" }}>
              <T en="How to earn points" es="Cómo ganar puntos" />
            </Link>
          </div>
        </div>
      </section>

      <style>{`
        @media (max-width: 860px) {
          .hm-hero  { grid-template-columns: 1fr !important; gap: 28px !important; }
          .hm-tier  { flex-wrap: wrap; }
        }
      `}</style>
    </main>
  );
}
