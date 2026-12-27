"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { analyticsPreference, setAnalyticsPreference, trackJourney } from "@/lib/journey";

function attributionTag(value: string | null) {
  return value && /^[a-z0-9][a-z0-9_.-]{0,79}$/i.test(value) ? value.toLowerCase() : undefined;
}

export default function AnalyticsPreferences({ showControl = true }: { showControl?: boolean }) {
  const [enabled, setEnabled] = useState(false);
  const [ready, setReady] = useState(false);
  const pathname = usePathname();
  const recorded = useRef<string | null>(null);

  useEffect(() => {
    const saved = analyticsPreference();
    setEnabled(Boolean(saved && saved !== "off"));
    setReady(true);
  }, []);

  useEffect(() => {
    const saved = analyticsPreference();
    if (!ready || !saved || saved === "off" || !/^\/(?:$|(?:shop|services|cart)$|(?:beats|collections)\/)/.test(pathname)) return;
    if (recorded.current !== saved) {
      recorded.current = saved;
      const params = new URLSearchParams(location.search);
      const referrer = document.referrer && new URL(document.referrer).hostname;
      trackJourney("visit", {
        source: attributionTag(params.get("utm_source")) || attributionTag(referrer && referrer !== location.hostname ? referrer : "direct"),
        campaign: attributionTag(params.get("utm_campaign")),
      });
    }
    if (pathname.startsWith("/beats/")) trackJourney("beat_view");
  }, [enabled, pathname, ready]);

  if (!ready || !showControl) return null;
  return (
    <label className="mt-3 flex items-start gap-2 text-xs text-lo">
      <input type="checkbox" checked={enabled} onChange={(event) => {
        const checked = event.target.checked;
        setAnalyticsPreference(checked);
        recorded.current = null;
        setEnabled(checked);
      }} />
      Allow optional store journey analytics
    </label>
  );
}
