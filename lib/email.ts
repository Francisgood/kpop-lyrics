// Transactional email. Resend is the preferred provider (set RESEND_API_KEY);
// Mailjet remains as a fallback for environments still configured for it. Beehiiv
// is the newsletter ESP and has no transactional-send API. Degrades gracefully:
// if no provider is configured it logs and returns false rather than throwing, so
// flows don't break — a send is best-effort, never a hard dependency.

export async function sendMail(opts: { to: string; subject: string; text: string; html?: string; from?: string; replyTo?: string }): Promise<boolean> {
  const fromEmail = opts.from || process.env.MAIL_FROM || "no-reply@aegyoarena.com";
  const fromName = process.env.MAIL_FROM_NAME || "Aegyo Arena";

  // 1) Resend — the preferred transactional provider.
  const resendKey = process.env.RESEND_API_KEY;
  if (resendKey) {
    try {
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: `${fromName} <${fromEmail}>`,
          to: [opts.to],
          subject: opts.subject,
          text: opts.text,
          ...(opts.html ? { html: opts.html } : {}),
          ...(opts.replyTo ? { reply_to: opts.replyTo } : {}),
        }),
      });
      if (res.ok) return true;
      const t = await res.text().catch(() => "");
      console.error(`[email] resend send failed ${res.status}: ${t}`);
      // fall through to Mailjet if available
    } catch (e) {
      console.error("[email] resend error:", e);
    }
  }

  // 2) Mailjet — legacy fallback.
  const pub = process.env.MJ_APIKEY_PUBLIC;
  const priv = process.env.MJ_APIKEY_PRIVATE;
  if (!pub || !priv) {
    console.warn(`[email] no provider configured (set RESEND_API_KEY or MJ_APIKEY_*) — skipped send to ${opts.to}`);
    return false;
  }

  try {
    const auth = Buffer.from(`${pub}:${priv}`).toString("base64");
    const res = await fetch("https://api.mailjet.com/v3.1/send", {
      method: "POST",
      headers: { Authorization: `Basic ${auth}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        Messages: [
          {
            From: { Email: fromEmail, Name: fromName },
            To: [{ Email: opts.to }],
            Subject: opts.subject,
            TextPart: opts.text,
            ...(opts.html ? { HTMLPart: opts.html } : {}),
          },
        ],
      }),
    });
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      console.error(`[email] send failed ${res.status}: ${t}`);
      return false;
    }
    return true;
  } catch (e) {
    console.error("[email] send error:", e);
    return false;
  }
}
