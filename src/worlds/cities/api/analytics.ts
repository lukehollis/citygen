// Dual-channel analytics for Mused Historical Rome (cXNFjbGOE44r):
//   1. Mused City Activity API (POST /city/api/activity/ on struct26, matching
//      backend/cities/activity.py — visible in Mused Admin Activity reports & daily Discord summary)
//   2. Mused site-wide PostHog + Google Analytics (gtag) for both signed-in and anonymous visitors
//      on mused.com (never sends user-typed chat text; scalars & short names only).
//   3. Local in-memory ring buffer (window.__romeAnalyticsLog) for automated QA verification.
import { getMusedToken } from "./musedClient";

export type AnalyticsProps = Record<string, string | number | boolean | null | undefined>;

interface PendingEvent {
  name: string;
  t: number;
  props?: AnalyticsProps;
}

export interface LoggedAnalyticsEvent {
  name: string;
  t: number;
  subject: string;
  props?: AnalyticsProps;
}

const ACTIVITY_URL = "/city/api/activity/";
const FLUSH_EVERY_MS = 15_000;
const HEARTBEAT_MS = 60_000;
const IDLE_AFTER_MS = 90_000;
const MAX_BATCH = 100;
const EVENT_NAME_RE = /^[a-z][a-z0-9_]{1,39}$/;
const PROP_KEY_RE = /^[a-z][a-z0-9_]{0,39}$/;

declare global {
  interface Window {
    posthog?: {
      capture?: (event: string, props?: Record<string, unknown>) => void;
      identify?: (id: string, props?: Record<string, unknown>) => void;
    };
    gtag?: (...args: unknown[]) => void;
    __romeAnalyticsLog?: LoggedAnalyticsEvent[];
  }
}

function isProductionMusedHost(): boolean {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname.toLowerCase();
  return host === "mused.com" || host === "www.mused.com" || host.endsWith(".mused.com");
}

function newSessionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 20);
  }
  return `sess${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`.slice(0, 20);
}

function cleanProps(props?: AnalyticsProps): AnalyticsProps | undefined {
  if (!props) return undefined;
  const out: AnalyticsProps = {};
  let count = 0;
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || !PROP_KEY_RE.test(k)) continue;
    if (count >= 24) break;
    if (typeof v === "string") out[k] = v.trim().slice(0, 200);
    else if (typeof v === "number") out[k] = Number.isFinite(v) ? Math.round(v * 1000) / 1000 : null;
    else out[k] = v;
    count++;
  }
  return count > 0 ? out : undefined;
}

export function deviceProps(): AnalyticsProps {
  if (typeof window === "undefined") return {};
  const mq = (q: string) => {
    try {
      return window.matchMedia(q).matches;
    } catch {
      return false;
    }
  };
  let ref = "";
  try {
    const r = document.referrer ? new URL(document.referrer) : null;
    ref = r ? (r.origin === window.location.origin ? r.pathname : r.hostname) : "";
  } catch {
    ref = "";
  }
  return {
    touch: mq("(pointer: coarse)") && !mq("(any-pointer: fine)"),
    touch_capable: (navigator.maxTouchPoints ?? 0) > 0,
    w: window.innerWidth,
    h: window.innerHeight,
    dpr: Math.round((window.devicePixelRatio || 1) * 100) / 100,
    ref,
  };
}

class RomeAnalyticsTracker {
  private session = newSessionId();
  private subject: string | null = null;
  private opened = 0;
  private queue: PendingEvent[] = [];
  private lastInput = 0;
  private lastTick = 0;
  private activeSec = 0;
  private started = false;
  private last: { subject: string; props?: AnalyticsProps } | null = null;

  begin(subject: string, props?: AnalyticsProps): void {
    if (typeof window === "undefined") return;
    if (this.subject === subject) return;
    if (this.subject) this.end();
    this.subject = subject;
    this.last = { subject, props };
    this.session = newSessionId();
    this.opened = performance.now();
    this.lastTick = this.opened;
    this.lastInput = this.opened;
    this.activeSec = 0;
    this.startListeners();
    this.track("open", { ...deviceProps(), ...props });
  }

  end(): void {
    if (!this.subject || typeof window === "undefined") return;
    this.tick();
    this.track("leave", { active_s: Math.round(this.activeSec) });
    this.activeSec = 0;
    this.flush(true);
    this.subject = null;
  }

  track(name: string, props?: AnalyticsProps): void {
    if (!this.subject || typeof window === "undefined") return;
    if (!EVENT_NAME_RE.test(name)) return;
    const t = Math.round((performance.now() - this.opened) / 100) / 10;
    const cleaned = cleanProps(props);
    this.queue.push({ name, t, props: cleaned });

    // Record into bounded in-memory log for local QA & inspection
    if (!window.__romeAnalyticsLog) window.__romeAnalyticsLog = [];
    window.__romeAnalyticsLog.push({ name, t, subject: this.subject, props: cleaned });
    if (window.__romeAnalyticsLog.length > 250) {
      window.__romeAnalyticsLog.splice(0, window.__romeAnalyticsLog.length - 250);
    }

    // Forward to Mused's PostHog & gtag on mused.com (captures both signed-in & anonymous sessions)
    if (isProductionMusedHost()) {
      try {
        window.posthog?.capture?.(`city_${name}`, {
          game: "city",
          city: "rome",
          subject: this.subject,
          elapsed_s: t,
          ...(cleaned ?? {}),
        });
      } catch {
        // analytics must never disrupt gameplay
      }
      if (name !== "heartbeat") {
        try {
          window.gtag?.("event", `city_${name}`, {
            event_category: "city_rome",
            subject: this.subject,
            ...(cleaned ?? {}),
          });
        } catch {
          // analytics must never disrupt gameplay
        }
      }
    }

    if (this.queue.length >= MAX_BATCH) this.flush();
  }

  elapsed(): number {
    return typeof performance !== "undefined" ? (performance.now() - this.opened) / 1000 : 0;
  }

  private startListeners(): void {
    if (this.started || typeof window === "undefined") return;
    this.started = true;
    const markInput = () => {
      this.lastInput = performance.now();
    };
    for (const ev of ["pointerdown", "keydown", "wheel", "touchstart"] as const) {
      window.addEventListener(ev, markInput, { passive: true, capture: true });
    }
    let lastMove = 0;
    window.addEventListener(
      "pointermove",
      () => {
        const now = performance.now();
        if (now - lastMove > 2000) {
          lastMove = now;
          markInput();
        }
      },
      { passive: true }
    );
    window.setInterval(() => this.flush(), FLUSH_EVERY_MS);
    window.setInterval(() => {
      this.tick();
      if (this.activeSec >= 1 && this.subject) {
        this.track("heartbeat", { active_s: Math.round(this.activeSec) });
        this.activeSec = 0;
      }
    }, HEARTBEAT_MS);
    document.addEventListener("visibilitychange", () => {
      this.tick();
      if (document.visibilityState === "hidden" && this.subject) {
        if (this.activeSec >= 1) {
          this.track("heartbeat", { active_s: Math.round(this.activeSec), hidden: true });
          this.activeSec = 0;
        }
        this.flush(true);
      }
    });
    window.addEventListener("pagehide", () => this.end());
    window.addEventListener("pageshow", (e) => {
      if ((e as PageTransitionEvent).persisted && !this.subject && this.last) {
        this.begin(this.last.subject, { ...this.last.props, restored: true });
      }
    });
  }

  private tick(): void {
    const now = performance.now();
    if (document.visibilityState === "visible" && now - this.lastInput < IDLE_AFTER_MS) {
      this.activeSec += (now - this.lastTick) / 1000;
    }
    this.lastTick = now;
  }

  flush(leaving = false): void {
    if (!this.queue.length || !this.subject || typeof window === "undefined") return;
    if (!isProductionMusedHost()) {
      this.queue = [];
      return;
    }
    const token = getMusedToken();
    if (!token) {
      // Keep recent queue bounded while sign-in completes on mused.com
      if (this.queue.length > MAX_BATCH) this.queue.splice(0, this.queue.length - MAX_BATCH);
      return;
    }
    const events = this.queue.splice(0, MAX_BATCH);
    const body = JSON.stringify({
      session: this.session,
      game: "city",
      subject: this.subject,
      events,
    });
    fetch(ACTIVITY_URL, {
      method: "POST",
      body,
      keepalive: leaving || body.length < 60_000,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Token ${token}`,
      },
    }).catch(() => {
      // analytics never disrupt gameplay
    });
    if (this.queue.length) this.flush(leaving);
  }
}

export const romeAnalytics = new RomeAnalyticsTracker();
