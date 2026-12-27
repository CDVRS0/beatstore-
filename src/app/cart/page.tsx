"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useCartStore } from "@/context/CartContext";
import CheckoutReminder from "@/components/CheckoutReminder";
import { readCheckoutAttempt, saveCheckoutAttempt } from "@/lib/checkout-reminder";
import { analyticsPreference, trackJourney } from "@/lib/journey";
import { formatPrice } from "@/lib/utils";
import { IMMEDIATE_ACCESS_CONSENT, TERMS_VERSION } from "@/lib/licensing";
import toast from "react-hot-toast";

export default function CartPage() {
  const { items, removeItem, total } = useCartStore();
  const { data: session } = useSession();
  const [email, setEmail] = useState(session?.user?.email || "");
  const [address, setAddress] = useState("");
  const [name, setName] = useState("");
  const [songTitles, setSongTitles] = useState<Record<string, string>>({});
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [immediateAccess, setImmediateAccess] = useState(false);
  const [adult, setAdult] = useState(false);
  const [loading, setLoading] = useState(false);
  const [canEmailReminder, setCanEmailReminder] = useState(false);
  const [emailReminder, setEmailReminder] = useState(false);
  useEffect(() => {
    let active = true;
    fetch("/api/checkout/options").then((response) => response.json())
      .then((options) => { if (active) setCanEmailReminder(options.reminder === true); }).catch(() => {});
    return () => { active = false; };
  }, []);
  const [reminder, setReminder] = useState(false);
  const promptShown = useRef(false);
  const cart = JSON.stringify(items.map(({ beatId, licenseId }) => [beatId, licenseId]).sort());

  useEffect(() => {
    if (!items.length) return;
    function checkReturn() {
      const url = new URL(window.location.href);
      const cancelled = url.searchParams.get("checkout") === "cancelled";
      const attempt = readCheckoutAttempt();
      if (cancelled) {
        url.searchParams.delete("checkout");
        history.replaceState(history.state, "", url.pathname + url.search + url.hash);
      }
      if (attempt?.cart === cart) {
        setLoading(false);
        setEmail((current) => current || attempt.email);
      }
      if (promptShown.current || attempt?.shown || (!cancelled && attempt?.cart !== cart)) return;
      promptShown.current = true;
      if (attempt) saveCheckoutAttempt({ ...attempt, shown: true });
      setReminder(true);
    }
    checkReturn();
    window.addEventListener("pageshow", checkReturn);
    return () => window.removeEventListener("pageshow", checkReturn);
  }, [cart, items.length]);

  async function handleCheckout() {
    if (!address.trim() || !name.trim() || !termsAccepted || !immediateAccess || !adult) {
      toast.error("Enter your legal name and complete each checkout confirmation");
      return;
    }
    if (!email) {
      toast.error("Enter your email to receive the receipt and downloads");
      return;
    }
    if (items.some((i) => !i.agreementAccepted)) {
      toast.error("One or more items are missing an accepted license agreement");
      return;
    }
    const saved = readCheckoutAttempt();
    if (saved && saved.cart === cart && saved.email === email.trim().toLowerCase() && saved.expiresAt > Date.now()) {
      setLoading(true);
      window.location.assign(saved.url);
      return;
    }
    if (name.trim().length < 2 || name.trim().length > 200) {
      toast.error("Enter your full legal name for the license contract");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reminder: canEmailReminder && emailReminder, visitor: analyticsPreference() === "off" ? undefined : analyticsPreference() ?? undefined, email, customerName: name.trim(), customerAddress: address.trim(), termsVersion: TERMS_VERSION, termsAccepted, immediateAccess, adult,
          items: items.map((i) => ({ beatId: i.beatId, licenseId: i.licenseId, expectedPrice: i.price, newSongTitle: songTitles[i.licenseId]?.trim() })),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.url) throw new Error(data.error || "Checkout failed");
      if (typeof data.expiresAt === "number") {
        saveCheckoutAttempt({ url: data.url, expiresAt: data.expiresAt * 1000, email: email.trim().toLowerCase(), cart, shown: false });
      }
      trackJourney("checkout_start");
      window.location.href = data.url;
    } catch (err: any) {
      toast.error(err.message || "Something went wrong");
      setLoading(false);
    }
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center md:px-8">
        <h1 className="font-display text-2xl font-bold text-hi">Your cart is empty</h1>
        <p className="mt-2 text-sm text-lo">Find something that fits your sound.</p>
        <Link href="/shop" className="mt-6 inline-block rounded-xs bg-blue px-5 py-3 text-sm font-bold text-hi">
          Browse beats
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 md:px-8">
      {reminder && <CheckoutReminder loading={loading} onContinue={handleCheckout} onClose={() => setReminder(false)} />}
      <h1 className="mb-6 font-display text-2xl font-bold text-hi">Your cart</h1>

      <div className="divide-y divide-line rounded-xs border border-line bg-panel">
        {items.map((item) => (
          <div key={`${item.beatId}-${item.licenseId}`} className="flex items-center gap-4 p-4">
            <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xs bg-panel2">
              {item.artworkUrl && <Image src={item.artworkUrl} alt="" fill className="object-cover" sizes="56px" />}
            </div>
            <div className="min-w-0 flex-1">
              <Link href={`/beats/${item.beatSlug}`} className="truncate font-bold text-hi hover:text-blue">
                {item.beatTitle}
              </Link>
              <div className="text-xs text-lo">{item.licenseName}</div>
              <label className="mt-3 block text-xs text-lo" htmlFor={`song-title-${item.licenseId}`}>New song title (optional, for your split sheet)</label>
              <input id={`song-title-${item.licenseId}`} value={songTitles[item.licenseId] || ""} onChange={(e) => setSongTitles((current) => ({ ...current, [item.licenseId]: e.target.value }))} maxLength={200} className="mt-1 w-full rounded-xs border border-line bg-panel px-3 py-2 text-sm text-hi" />
              <p className="mt-1 text-xs text-lo">You can complete this later if your song does not have a title yet.</p>
            </div>
            <div className="text-sm font-bold text-hi">{formatPrice(item.price)}</div>
            <button
              onClick={() => removeItem(item.beatId, item.licenseId)}
              className="text-xs text-lo hover:text-red"
              aria-label={`Remove ${item.beatTitle}`}
            >
              Remove
            </button>
          </div>
        ))}
      </div>

      <div className="mt-6 flex items-center justify-between text-lg font-bold text-hi">
        <span>Subtotal</span>
        <span>{formatPrice(total())}</span>
      </div>

      <div className="mt-6">
        <label className="mb-1 block text-xs text-lo" htmlFor="buyer-name">Legal name (for your licence)</label>
        <input id="buyer-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={150} className="mb-4 w-full rounded-xs border border-line bg-panel px-4 py-3 text-sm text-hi" />
        <label className="mb-1 block text-xs text-lo" htmlFor="buyer-email">Email (for receipt & downloads)</label>
        <input
          id="buyer-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@email.com"
          className="w-full rounded-xs border border-line bg-panel px-4 py-3 text-sm text-hi placeholder:text-lo focus:border-blue"
        />
      </div>

      <label className="mt-4 block text-xs text-lo" htmlFor="buyer-address">Artist postal address (for your agreement)</label>
      <textarea id="buyer-address" value={address} onChange={(e) => setAddress(e.target.value)} autoComplete="street-address" maxLength={1000} required className="mt-1 w-full rounded-xs border border-line bg-panel px-4 py-3 text-sm text-hi" />
      <div className="mt-6 space-y-4 rounded-xs border border-line bg-panel p-5 text-sm text-lo">
        <label className="flex items-start gap-3"><input type="checkbox" checked={termsAccepted} onChange={(e) => setTermsAccepted(e.target.checked)} className="mt-1 accent-blue" /><span>I accept the <Link href="/licensing#standard-terms" className="text-blue">Standard terms</Link> and each tier licence listed below (version {TERMS_VERSION}).</span></label>
        <ul className="space-y-2 pl-7">{items.map((item) => <li key={item.licenseId}><Link href={`/license-agreement/${item.beatId}/${item.licenseId}`} className="text-blue">{item.beatTitle} — {item.licenseName}</Link></li>)}</ul>
        <label className="flex items-start gap-3"><input type="checkbox" checked={immediateAccess} onChange={(e) => setImmediateAccess(e.target.checked)} className="mt-1 accent-blue" /><span>{IMMEDIATE_ACCESS_CONSENT}</span></label>
        <label className="flex items-start gap-3"><input type="checkbox" checked={adult} onChange={(e) => setAdult(e.target.checked)} className="mt-1 accent-blue" /><span>I confirm I am 18 or over.</span></label>
        <p>Read the <Link href="/privacy" className="text-blue">store privacy notice</Link>. GBP prices include VAT where applicable. Digital downloads are non-refundable once delivery starts except where the law requires otherwise, including remedies for faulty content. For complaints or upgrades, email <a href="mailto:itscdvrs@gmail.com" className="text-blue">itscdvrs@gmail.com</a>.</p>
      </div>

      <button
        onClick={handleCheckout}
        disabled={loading || !address.trim() || !termsAccepted || !immediateAccess || !adult || !name.trim()}
        className="mt-4 w-full rounded-xs bg-blue py-3.5 text-sm font-bold text-hi transition hover:opacity-90 disabled:opacity-50"
      >
        {loading ? "Redirecting to payment…" : "Proceed to checkout"}
      </button>
      <p className="mt-3 text-center text-[11px] text-lo">Secure payment via Stripe. You'll be redirected to complete payment.</p>
    </div>
  );
}
