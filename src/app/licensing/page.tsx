import type { Metadata } from "next";
import Link from "next/link";
import LicensingLinks from "@/components/LicensingLinks";
import { LICENSE_TIERS, STANDARD_TERMS, TERMS_VERSION } from "@/lib/licensing";

export const metadata: Metadata = { title: "Licensing & agreements" };

export default function LicensingPage() {
  return <div className="mx-auto max-w-4xl space-y-8 px-4 py-12 md:px-8">
    <header>
      <h1 className="font-display text-3xl font-bold text-hi">Licensing & agreements</h1>
      <p className="mt-3 text-sm text-lo">Version {TERMS_VERSION}. Each licence includes the Standard terms and its tier agreement. Leases have no expiry. You keep recording income; publishing is shared separately.</p>
      <p className="mt-3 text-sm text-blue"><a href="/licensing/updated/agreements.pdf" download>Download all agreements (PDF)</a></p>
    </header>
    <LicensingLinks />
    <section id="standard-terms" className="scroll-mt-24 rounded-xs border border-line bg-panel p-5">
      <h2 className="text-xl font-bold text-hi">Standard terms</h2>
      <p className="my-3 text-sm text-blue"><a href="/licensing/updated/standard-terms.pdf" download>Download Standard terms (PDF)</a> · <Link href="/privacy">Store privacy notice</Link></p>
      <p className="whitespace-pre-wrap text-sm leading-relaxed text-lo">{STANDARD_TERMS}</p>
    </section>
    {LICENSE_TIERS.map((tier) => <section key={tier.slug} id={tier.slug} className="scroll-mt-24 rounded-xs border border-line bg-panel p-5">
      <h2 className="text-xl font-bold text-hi">{tier.name}</h2>
      <p className="my-3 text-sm text-blue"><a href={`/licensing/updated/${tier.slug}.pdf`} download>Download {tier.name} (PDF)</a></p>
      <p className="whitespace-pre-wrap text-sm leading-relaxed text-lo">{tier.agreementText}</p>
    </section>)}
    <p className="text-sm text-lo">Need an upgrade, exclusive rights or help with a licence? <Link href="/contact" className="text-blue">Contact CDVLABS</Link>. Fees already paid are credited towards upgrades. At a cap, your song may stay online for up to 30 days while the upgrade is arranged.</p>
  </div>;
}
