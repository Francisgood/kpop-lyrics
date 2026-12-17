// Transactional lifecycle emails for BABY-T-S orders. One builder per stage,
// each bilingual (English then a short Spanish block, matching the site). Sent
// best-effort through lib/email.ts (Resend) — if no provider is configured the
// send is a no-op and the order flow continues. Keep these factual: an order
// receipt, not marketing.
import { sendMail } from "@/lib/email";
import { money, uspsTrackUrl, orderTrackUrl, type OrderItem } from "@/lib/merch";

export type OrderForEmail = {
  orderNumber: string;
  buyerName?: string | null;
  buyerEmail: string;
  items: OrderItem[];
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  currency: string;
  parcelId?: string | null;
  carrier?: string | null;
  trackingNumber?: string | null;
};

export type EmailStage =
  | "reserved"
  | "placed"
  | "packed"
  | "shipped"
  | "delivered"
  | "return_initiated"
  | "return_received";

const esc = (s: string) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const first = (name?: string | null) => (name || "").trim().split(/\s+/)[0] || "there";
const firstEs = (name?: string | null) => (name || "").trim().split(/\s+/)[0] || "hola";

function itemsText(items: OrderItem[]): string {
  return items.map((it) => `  - ${it.qty} × ${it.title} (${money(it.unitPriceCents)})`).join("\n");
}

function itemsHtml(items: OrderItem[]): string {
  return items
    .map(
      (it) =>
        `<tr><td style="padding:6px 0;color:#2b2b33">${esc(String(it.qty))} × ${esc(it.title)}</td><td style="padding:6px 0;text-align:right;color:#2b2b33">${money(it.unitPriceCents * it.qty)}</td></tr>`,
    )
    .join("");
}

function shell(bodyHtml: string): string {
  return `<div style="font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;max-width:560px;margin:0 auto;color:#2b2b33">
  <div style="font-weight:900;letter-spacing:0.12em;font-size:13px;color:#ff6fa8;text-transform:uppercase;margin-bottom:16px">AEGYO ARENA · BABY-T-S</div>
  ${bodyHtml}
  <hr style="border:none;border-top:1px solid #eee;margin:26px 0 14px"/>
  <div style="font-size:12px;color:#9a9aa6">Aegyo Arena LLC · 325 Hudson Street, Floor 4, New York, NY 10013 · <a href="https://www.aegyoarena.com/shop" style="color:#9a9aa6">aegyoarena.com/shop</a></div>
</div>`;
}

function totalsHtml(o: OrderForEmail): string {
  const rows: string[] = [`<tr><td style="padding:4px 0">Subtotal</td><td style="padding:4px 0;text-align:right">${money(o.subtotalCents)}</td></tr>`];
  if (o.shippingCents > 0) rows.push(`<tr><td style="padding:4px 0">Shipping</td><td style="padding:4px 0;text-align:right">${money(o.shippingCents)}</td></tr>`);
  rows.push(`<tr><td style="padding:8px 0 0;font-weight:900">Total</td><td style="padding:8px 0 0;text-align:right;font-weight:900">${money(o.totalCents)}</td></tr>`);
  return `<table style="width:100%;border-collapse:collapse;font-size:14px;margin-top:6px;border-top:1px solid #eee">${rows.join("")}</table>`;
}

function build(stage: EmailStage, o: OrderForEmail): { subject: string; text: string; html: string } {
  const track = orderTrackUrl(o.orderNumber, o.buyerEmail);
  const itemsTxt = itemsText(o.items);
  const tHtml = `<table style="width:100%;border-collapse:collapse;font-size:14px">${itemsHtml(o.items)}</table>${totalsHtml(o)}`;

  switch (stage) {
    case "reserved":
      return {
        subject: `We're holding your BABY-T-S — ${o.orderNumber}`,
        text: `Hi ${first(o.buyerName)},

Your BABY-T-S reservation is saved. Nothing has been charged — this holds your pick while checkout is finalised, and we'll email you a secure link to complete the order.

Reservation ${o.orderNumber}
${itemsTxt}

Subtotal: ${money(o.subtotalCents)}

Track it any time: ${track}

— Aegyo Arena

· · ·

Hola ${firstEs(o.buyerName)}, guardamos tu reserva de BABY-T-S. Aún no se ha cobrado nada — te enviaremos un enlace seguro para completar el pedido. Reserva ${o.orderNumber}. Síguela aquí: ${track}`,
        html: shell(
          `<p>Hi ${esc(first(o.buyerName))}, your BABY-T-S reservation is saved. <strong>Nothing has been charged</strong> — this holds your pick while checkout is finalised, and we'll email a secure link to complete the order.</p>
<p style="font-weight:800">Reservation ${esc(o.orderNumber)}</p>
${tHtml}
<p style="margin-top:18px"><a href="${esc(track)}" style="background:#ff6fa8;color:#fff;font-weight:800;text-decoration:none;padding:11px 20px;border-radius:8px;display:inline-block">Track your reservation</a></p>
<p style="color:#6b6b76;font-size:13px">Hola ${esc(firstEs(o.buyerName))} — guardamos tu reserva. Aún no se ha cobrado nada; te enviaremos un enlace seguro para completar el pedido.</p>`,
        ),
      };

    case "placed":
      return {
        subject: `Order confirmed — ${o.orderNumber}`,
        text: `Hi ${first(o.buyerName)},

Your order is confirmed. We're getting it packed.

Order ${o.orderNumber}
${itemsTxt}

Subtotal: ${money(o.subtotalCents)}
${o.shippingCents > 0 ? `Shipping: ${money(o.shippingCents)}\n` : ""}Total: ${money(o.totalCents)}
Parcel ref: ${o.parcelId ?? "—"}

Track it: ${track}

— Aegyo Arena

· · ·

Hola ${firstEs(o.buyerName)}, tu pedido ${o.orderNumber} está confirmado y lo estamos preparando. Total: ${money(o.totalCents)}. Síguelo aquí: ${track}`,
        html: shell(
          `<p>Hi ${esc(first(o.buyerName))}, your order is <strong>confirmed</strong> — we're getting it packed.</p>
<p style="font-weight:800">Order ${esc(o.orderNumber)}</p>
${tHtml}
<p style="color:#6b6b76;font-size:13px;margin-top:10px">Parcel ref: ${esc(o.parcelId ?? "—")}</p>
<p style="margin-top:14px"><a href="${esc(track)}" style="background:#ff6fa8;color:#fff;font-weight:800;text-decoration:none;padding:11px 20px;border-radius:8px;display:inline-block">Track your order</a></p>
<p style="color:#6b6b76;font-size:13px">Hola ${esc(firstEs(o.buyerName))} — tu pedido ${esc(o.orderNumber)} está confirmado y lo estamos preparando.</p>`,
        ),
      };

    case "packed":
      return {
        subject: `Packed & ready to ship — ${o.orderNumber}`,
        text: `Hi ${first(o.buyerName)},

Good news — order ${o.orderNumber} is packed and ready for the carrier. You'll get a tracking number the moment it ships.

Track it: ${track}

— Aegyo Arena

· · ·

Hola ${firstEs(o.buyerName)}, tu pedido ${o.orderNumber} ya está empacado y listo para enviarse. Te mandaremos el número de rastreo en cuanto salga.`,
        html: shell(
          `<p>Hi ${esc(first(o.buyerName))}, order <strong>${esc(o.orderNumber)}</strong> is packed and ready for the carrier. You'll get a tracking number the moment it ships.</p>
<p style="margin-top:14px"><a href="${esc(track)}" style="background:#ff6fa8;color:#fff;font-weight:800;text-decoration:none;padding:11px 20px;border-radius:8px;display:inline-block">Track your order</a></p>
<p style="color:#6b6b76;font-size:13px">Hola ${esc(firstEs(o.buyerName))} — tu pedido ya está empacado y listo para enviarse.</p>`,
        ),
      };

    case "shipped": {
      const carrier = o.carrier || "USPS";
      const tn = (o.trackingNumber || "").trim();
      const carrierUrl = tn ? uspsTrackUrl(tn) : track;
      return {
        subject: `On its way 📦 — ${o.orderNumber}`,
        text: `Hi ${first(o.buyerName)},

Order ${o.orderNumber} has shipped via ${carrier}.
${tn ? `Tracking number: ${tn}\nTrack with ${carrier}: ${carrierUrl}\n` : ""}
Order status page: ${track}

— Aegyo Arena

· · ·

Hola ${firstEs(o.buyerName)}, tu pedido ${o.orderNumber} ya salió por ${carrier}.${tn ? ` Rastreo: ${tn} — ${carrierUrl}` : ""}`,
        html: shell(
          `<p>Hi ${esc(first(o.buyerName))}, order <strong>${esc(o.orderNumber)}</strong> has shipped via ${esc(carrier)}.</p>
${tn ? `<p style="font-size:14px">Tracking number: <strong>${esc(tn)}</strong></p>` : ""}
<p style="margin-top:14px"><a href="${esc(carrierUrl)}" style="background:#ff6fa8;color:#fff;font-weight:800;text-decoration:none;padding:11px 20px;border-radius:8px;display:inline-block">Track with ${esc(carrier)}</a></p>
<p style="color:#6b6b76;font-size:13px">Hola ${esc(firstEs(o.buyerName))} — tu pedido ya salió por ${esc(carrier)}.${tn ? ` Rastreo: ${esc(tn)}.` : ""}</p>`,
        ),
      };
    }

    case "delivered":
      return {
        subject: `Delivered 💜 — ${o.orderNumber}`,
        text: `Hi ${first(o.buyerName)},

Order ${o.orderNumber} shows as delivered. We hope your BABY-T-S made it safely — tag @aegyoarena if you post it.

Something wrong, or need to return it? Reply to this email and we'll sort it out.

— Aegyo Arena

· · ·

Hola ${firstEs(o.buyerName)}, tu pedido ${o.orderNumber} aparece como entregado. ¿Algo salió mal o necesitas devolverlo? Responde a este correo.`,
        html: shell(
          `<p>Hi ${esc(first(o.buyerName))}, order <strong>${esc(o.orderNumber)}</strong> shows as <strong>delivered</strong>. We hope your BABY-T-S made it safely — tag <strong>@aegyoarena</strong> if you post it.</p>
<p>Something wrong, or need to return it? Just reply and we'll sort it out.</p>
<p style="color:#6b6b76;font-size:13px">Hola ${esc(firstEs(o.buyerName))} — tu pedido aparece como entregado. ¿Necesitas devolverlo? Responde a este correo.</p>`,
        ),
      };

    case "return_initiated":
      return {
        subject: `Return started — ${o.orderNumber}`,
        text: `Hi ${first(o.buyerName)},

We've started the return for order ${o.orderNumber}. Pack the item back up and send it to the return address we'll provide — once it reaches us we'll confirm and process your refund.

Questions? Reply to this email.

— Aegyo Arena

· · ·

Hola ${firstEs(o.buyerName)}, iniciamos la devolución de tu pedido ${o.orderNumber}. En cuanto lo recibamos, confirmamos y procesamos tu reembolso.`,
        html: shell(
          `<p>Hi ${esc(first(o.buyerName))}, we've <strong>started the return</strong> for order ${esc(o.orderNumber)}. Pack the item back up and send it to the return address we'll provide — once it reaches us we'll confirm and process your refund.</p>
<p style="color:#6b6b76;font-size:13px">Hola ${esc(firstEs(o.buyerName))} — iniciamos la devolución de tu pedido ${esc(o.orderNumber)}.</p>`,
        ),
      };

    case "return_received":
      return {
        subject: `Return received — refund on the way — ${o.orderNumber}`,
        text: `Hi ${first(o.buyerName)},

Your return for order ${o.orderNumber} has reached us. Your refund is being processed and should land back on your original payment method within a few business days.

Thanks for giving BABY-T-S a try.

— Aegyo Arena

· · ·

Hola ${firstEs(o.buyerName)}, recibimos tu devolución del pedido ${o.orderNumber}. Tu reembolso se está procesando y llegará en unos días hábiles.`,
        html: shell(
          `<p>Hi ${esc(first(o.buyerName))}, your return for order <strong>${esc(o.orderNumber)}</strong> has reached us. Your refund is being processed and should land back on your original payment method within a few business days.</p>
<p style="color:#6b6b76;font-size:13px">Hola ${esc(firstEs(o.buyerName))} — recibimos tu devolución; tu reembolso se está procesando.</p>`,
        ),
      };
  }
}

/** Build + send the lifecycle email for a stage. Returns whether a provider
 *  actually accepted it (false = no provider configured, or send failed). */
export async function sendOrderEmail(stage: EmailStage, o: OrderForEmail): Promise<boolean> {
  if (!o.buyerEmail || !o.buyerEmail.includes("@")) return false;
  const { subject, text, html } = build(stage, o);
  return sendMail({ to: o.buyerEmail, subject, text, html, replyTo: process.env.MAIL_REPLY_TO || "hello@aegyoarena.com" });
}
