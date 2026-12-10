import Link from "next/link";
import { services } from "@/lib/services";

export const metadata = {
  title: "Remote music production and engineering",
  description: "Enquire about custom beats, remote mixing and mastering, or full song production from CDVLABS.",
};

export default function ServicesPage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-12 md:px-8">
      <h1 className="font-display text-3xl font-bold">Production and engineering</h1>
      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {services.map((service) => (
          <section key={service.name} className="space-y-3 rounded-xs border border-line bg-panel p-5">
            <h2 className="font-display text-xl font-bold">{service.name}</h2>
            <p className="text-sm text-lo">{service.description}</p>
            <p className="text-sm text-lo">{service.deliverables}</p>
            <p className="text-sm text-lo">Pricing and estimated turnaround are confirmed after reviewing your brief.</p>
            <Link href={{ pathname: "/contact", query: { service: service.name } }} className="inline-block font-bold text-blue underline">
              Enquire about {service.name.toLowerCase()}
            </Link>
          </section>
        ))}
      </div>
    </main>
  );
}
