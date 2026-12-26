"use client";

import { useEffect, useState } from "react";
import Script from "next/script";

export default function GoogleAnalytics() {
  const gaId = process.env.NEXT_PUBLIC_GA_ID;
  const [choice, setChoice] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => { setChoice(localStorage.getItem("cdvlabs-analytics")); setReady(true); }, []);
  if (!gaId || !ready) return null;
  function choose(value: string) {
    localStorage.setItem("cdvlabs-analytics", value);
    if (value === "deny") {
      (window as unknown as Record<string, unknown>)[`ga-disable-${gaId}`] = true;
      const hostParts = window.location.hostname.split(".");
      const domains = ["", ...hostParts.slice(0, -1).map((_, index) => `; Domain=${hostParts.slice(index).join(".")}`)];
      for (const cookie of document.cookie.split(";")) {
        const name = cookie.trim().split("=")[0];
        if (!/^(_ga(?:_|$)|_gid$|_gat(?:_|$))/.test(name)) continue;
        for (const domain of domains) document.cookie = `${name}=; Max-Age=0; Path=/${domain}; SameSite=Lax`;
      }
    }
    window.location.reload();
  }
  return <>
    {choice === "allow" && <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`} strategy="afterInteractive" />
      <Script id="ga-init" strategy="afterInteractive">{`
        window.dataLayer = window.dataLayer || [];
        function gtag(){dataLayer.push(arguments);}
        gtag('js', new Date());
        gtag('config', ${JSON.stringify(gaId)});
      `}</Script>
    </>}
    {choice === null ? <aside aria-label="Analytics preferences" className="fixed bottom-24 left-4 right-4 z-50 mx-auto max-w-xl rounded-xs border border-line bg-panel p-5 text-sm text-lo shadow-lg">
      <p>Allow optional Google Analytics to help us understand store visits? Shopping works with either choice. <a href="/privacy" className="text-blue">Privacy & cookies</a></p>
      <div className="mt-4 flex gap-3">
        <button onClick={() => choose("deny")} className="rounded-xs border border-line px-4 py-2 text-hi">Decline analytics</button>
        <button onClick={() => choose("allow")} className="rounded-xs border border-line px-4 py-2 text-hi">Allow analytics</button>
      </div>
    </aside> : <button onClick={() => { localStorage.removeItem("cdvlabs-analytics"); setChoice(null); }} className="fixed bottom-24 right-4 z-40 rounded-xs border border-line bg-panel px-3 py-2 text-xs text-lo">Analytics preferences</button>}
  </>;
}
