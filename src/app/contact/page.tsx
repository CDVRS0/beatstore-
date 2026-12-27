"use client";

import { use, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { services } from "@/lib/services";

export default function ContactPage({ searchParams: searchParamsPromise }: { searchParams: Promise<{ service?: string }> }) {
  const searchParams = use(searchParamsPromise);
  const service = services.find(({ name }) => name === searchParams.service)?.name;
  const [form, setForm] = useState({ name: "", email: "", message: "", reference: "" });
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const beat = params.get("beat");
    if (beat) setForm((current) => ({ ...current, message: `I would like to enquire about exclusive rights for “${beat}”.\n\n` }));
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...form, subject: service }),
      });
      if (!res.ok) throw new Error();
      toast.success("Message sent — I'll get back to you soon.");
      setForm({ name: "", email: "", message: "", reference: "" });
    } catch {
      toast.error("Couldn't send that — try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-12 md:px-8">
      <h1 className="font-display text-3xl font-bold text-hi">{service ? `Enquire about ${service.toLowerCase()}` : "Contact"}</h1>
      <p className="mt-2 text-sm text-lo">
        Questions about a license, a custom beat, or something else? Send a message.
      </p>

      <form onSubmit={handleSubmit} className="mt-8 space-y-4">
        <div>
          <label htmlFor="contact-name" className="mb-1 block text-xs text-lo">Name</label>
          <input
            required
            id="contact-name"
            maxLength={100}
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full rounded-xs border border-line bg-panel px-4 py-3 text-sm text-hi focus:border-blue"
          />
        </div>
        <div>
          <label htmlFor="contact-email" className="mb-1 block text-xs text-lo">Email</label>
          <input
            type="email"
            required
            id="contact-email"
            maxLength={254}
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="w-full rounded-xs border border-line bg-panel px-4 py-3 text-sm text-hi focus:border-blue"
          />
        </div>
        <div>
          <label htmlFor="contact-message" className="mb-1 block text-xs text-lo">Message</label>
          <textarea
            required
            rows={5}
            id="contact-message"
            maxLength={4000}
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            className="w-full rounded-xs border border-line bg-panel px-4 py-3 text-sm text-hi focus:border-blue"
          />
        </div>
        {service && (
          <label className="block text-xs text-lo">
            Reference track link (optional)
            <input type="url" maxLength={2048} value={form.reference}
              onChange={(e) => setForm({ ...form, reference: e.target.value })}
              className="mt-1 w-full rounded-xs border border-line bg-panel px-4 py-3 text-sm text-hi" />
          </label>
        )}
        <button
          disabled={loading}
          className="w-full rounded-xs bg-blue py-3 text-sm font-bold text-hi transition hover:opacity-90 disabled:opacity-50"
        >
          {loading ? "Sending…" : "Send message"}
        </button>
      </form>
    </div>
  );
}
