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
import toast from "react-hot-toast";

export default function CartPage() {
  const { items, removeItem, total } = useCartStore();
  const { data: session } = useSession();
  const [email, setEmail] = useState(session?.user?.email || "");
  const [artistLegalName, setArtistLegalName] = useState("");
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
    if (artistLegalName.trim().length < 2 || artistLegalName.trim().length > 200) {
      toast.error("Enter your full legal name for the license contract");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          artistLegalName: artistLegalName.trim(),
          reminder: canEmailReminder && emailReminder,
          visitor: analyticsPreference() === "off" ? undefined : analyticsPreference() ?? undefined,
          items: items.map((i) => ({ beatId: i.beatId, licenseId: i.licenseId })),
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
        <label htmlFor="checkout-email" className="mb-1 block text-xs text-lo">Email (for receipt & downloads)</label>
        <input
          id="checkout-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@email.com"
          className="w-full rounded-xs border border-line bg-panel px-4 py-3 text-sm text-hi placeholder:text-lo focus:border-blue"
        />
      </div>

      <div className="mt-4">
        <label htmlFor="checkout-legal-name" className="mb-1 block text-xs text-lo">Artist full legal name (for the license contract)</label>
        <input
          id="checkout-legal-name"
          type="text"
          required
          maxLength={200}
          autoComplete="name"
          value={artistLegalName}
          onChange={(event) => setArtistLegalName(event.target.value)}
          placeholder="Your full legal name"
          className="w-full rounded-xs border border-line bg-panel px-4 py-3 text-sm text-hi placeholder:text-lo focus:border-blue"
        />
      </div>

      {canEmailReminder && <label className="mt-3 flex gap-2 text-sm text-lo">
        <input type="checkbox" checked={emailReminder} onChange={(event) => setEmailReminder(event.target.checked)} />
        Email me one reminder if I leave without completing this checkout.
      </label>}
      <button
        onClick={handleCheckout}
        disabled={loading}
        className="mt-4 w-full rounded-xs bg-blue py-3.5 text-sm font-bold text-hi transition hover:opacity-90 disabled:opacity-50"
      >
        {loading ? "Redirecting to payment…" : "Proceed to checkout"}
      </button>
      <p className="mt-3 text-center text-[11px] text-lo">Secure payment via Stripe. You'll be redirected to complete payment.</p>
    </div>
  );
}
