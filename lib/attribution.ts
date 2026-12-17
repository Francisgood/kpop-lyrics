// Client-side acquisition capture for the shop. Answers "which website did this
// buyer come from" by snapshotting the FIRST-touch referrer + UTM params the
// moment someone lands, so it survives their click-through to the reserve form,
// and pairs it with the GA4 client id so the sale can be stitched to the GA
// session server-side (see lib/ga4.ts). All reads are guarded — storage and
// cookies can be blocked, and this must never throw inside a render.

import type { Attribution } from "@/lib/merch";

const FIRST_TOUCH_KEY = "aa_first_touch_v1";

type FirstTouch = {
  referrer?: string;
  landingPath?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
  utmTerm?: string;
};

/** Record the landing referrer + UTM once per browser session. Call on mount of
 *  any shop surface; subsequent calls are no-ops until the session clears. */
export function rememberFirstTouch(): void {
  if (typeof window === "undefined") return;
  try {
    if (sessionStorage.getItem(FIRST_TOUCH_KEY)) return;
    const u = new URL(window.location.href);
    const q = (k: string) => u.searchParams.get(k) || undefined;
    const snap: FirstTouch = {
      referrer: document.referrer || undefined,
      landingPath: window.location.pathname + window.location.search || undefined,
      utmSource: q("utm_source"),
      utmMedium: q("utm_medium"),
      utmCampaign: q("utm_campaign"),
      utmContent: q("utm_content"),
      utmTerm: q("utm_term"),
    };
    sessionStorage.setItem(FIRST_TOUCH_KEY, JSON.stringify(snap));
  } catch {
    /* storage blocked — attribution falls back to live values at submit time */
  }
}

function readFirstTouch(): FirstTouch {
  try {
    const raw = sessionStorage.getItem(FIRST_TOUCH_KEY);
    if (raw) return JSON.parse(raw) as FirstTouch;
  } catch {
    /* ignore */
  }
  return {};
}

/** GA4 stores the client id in the `_ga` cookie as `GA1.1.<id1>.<id2>`; the
 *  client_id the Measurement Protocol expects is `<id1>.<id2>`. */
function readGaClientId(): string | undefined {
  try {
    const m = document.cookie.match(/(?:^|;\s*)_ga=GA\d\.\d\.(\d+\.\d+)/);
    return m ? m[1] : undefined;
  } catch {
    return undefined;
  }
}

/** The GA4 session id lives in a `_ga_<CONTAINER>` cookie — grab the first one. */
function readGaSessionId(): string | undefined {
  try {
    const m = document.cookie.match(/(?:^|;\s*)_ga_[A-Z0-9]+=GS\d\.\d\.([^;]+)/);
    if (!m) return undefined;
    return m[1].split(".")[0] || undefined;
  } catch {
    return undefined;
  }
}

/** Build the attribution payload the reserve endpoint stores on the order. */
export function collectAttribution(): Attribution {
  const ft = readFirstTouch();
  const liveRef = (() => {
    try {
      return document.referrer || undefined;
    } catch {
      return undefined;
    }
  })();
  return {
    referrer: ft.referrer ?? liveRef,
    landingPath: ft.landingPath,
    utmSource: ft.utmSource,
    utmMedium: ft.utmMedium,
    utmCampaign: ft.utmCampaign,
    utmContent: ft.utmContent,
    utmTerm: ft.utmTerm,
    gaClientId: readGaClientId(),
    gaSessionId: readGaSessionId(),
  };
}
