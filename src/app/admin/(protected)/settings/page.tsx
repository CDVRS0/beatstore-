"use client";

import { useState, type FormEvent } from "react";
import { signOut } from "next-auth/react";

export default function Settings() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch("/api/admin/password", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      if (res.status === 429) throw new Error("Too many attempts. Try again in 15 minutes.");
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || "Please sign in again.");
    } catch (error) {
      setMessage(error instanceof Error && !(error instanceof TypeError || error instanceof SyntaxError)
        ? error.message : "Could not confirm the change. Check your connection and sign in again.");
      setBusy(false);
      return;
    }
    form.reset();
    setMessage("Password changed. Signing out…");
    try { await signOut({ redirect: false }); } finally { window.location.replace("/admin/login"); }
  }
  return <section className="max-w-md">
    <h1 className="font-display text-3xl font-bold">Settings</h1>
    <h2 className="mt-8 text-xl font-bold">Change password</h2>
    <p className="mt-2 text-sm text-lo">Use at least 12 characters, up to 72 bytes. Changing your password signs you out on all devices.</p>
    <form onSubmit={save} className="mt-6 space-y-5">
      {[["current", "Current password"], ["password", "New password"], ["confirm", "Confirm new password"]].map(([name, label]) =>
        <label key={name} className="block text-sm">{label}
          <input className="input mt-2 w-full" type="password" name={name} required
            autoComplete={name === "current" ? "current-password" : "new-password"} />
        </label>)}
      <p role="status" className="text-sm">{message}</p>
      <button disabled={busy} className="rounded-xs bg-blue px-5 py-3 font-bold disabled:opacity-50">{busy ? "Saving…" : "Change password"}</button>
    </form>
  </section>;
}
