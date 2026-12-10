export const journeyKinds = ["visit", "beat_view", "preview", "demo", "add_to_cart", "checkout_start"] as const;
export type JourneyKind = (typeof journeyKinds)[number];

const storageKey = "cdvlabs-analytics-preference";

export function analyticsPreference() {
  try { return localStorage.getItem(storageKey); } catch { return null; }
}

export function setAnalyticsPreference(enabled: boolean) {
  const oldId = analyticsPreference();
  if (enabled && oldId && oldId !== "off") return;
  try {
    localStorage.setItem(storageKey, enabled ? crypto.randomUUID() : "off");
  } catch { return; }
  if (!enabled && oldId && oldId !== "off") {
    void fetch("/api/journey", { method: "DELETE", body: JSON.stringify({ visitor: oldId }), keepalive: true }).catch(() => {});
  }
}

export function trackJourney(kind: JourneyKind, attribution?: { source?: string; campaign?: string }) {
  const visitor = analyticsPreference();
  if (!visitor || visitor === "off") return;
  void fetch("/api/journey", {
    method: "POST",
    body: JSON.stringify({ visitor, kind, ...attribution }),
    keepalive: true,
  }).catch(() => {});
}
