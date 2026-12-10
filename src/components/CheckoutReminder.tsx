"use client";

import { useEffect, useRef } from "react";

export default function CheckoutReminder({ onClose, onContinue, loading }: {
  onClose: () => void;
  onContinue: () => void;
  loading: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => { if (element.open) element.close(); };
  }, []);

  return (
    <dialog ref={dialog} onCancel={onClose} aria-labelledby="checkout-reminder-title"
      className="mx-auto my-auto w-[calc(100%-2rem)] max-w-md rounded-xs border border-line bg-panel p-6 text-hi backdrop:bg-black/65">
      <h2 id="checkout-reminder-title" className="font-display text-xl font-bold">Still want these beats?</h2>
      <p className="mt-2 text-sm text-lo">Your selections are still in your cart. Return to checkout when you’re ready.</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" onClick={onContinue} disabled={loading} className="rounded-xs bg-blue px-4 py-2 font-bold disabled:opacity-50">
          {loading ? "Opening checkout…" : "Continue to checkout"}
        </button>
        <button type="button" onClick={onClose} className="rounded-xs border border-line px-4 py-2">Not now</button>
      </div>
    </dialog>
  );
}
