import { redirect } from "next/navigation";
import { fullAgreement, findTier, TERMS_VERSION } from "@/lib/licensing";
import LicensingLinks from "@/components/LicensingLinks";
import { storeLicenseWhere } from "@/lib/store-licenses";
import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { publicUrl } from "@/lib/r2";
import { formatPrice } from "@/lib/utils";
import AgreementAccept from "@/components/AgreementAccept";

export default async function LicenseAgreementPage({
  params: paramsPromise,
}: {
  params: Promise<{ beatId: string; licenseId: string }>;
}) {
  const params = await paramsPromise;
  const license = await prisma.license.findFirst({
    where: { id: params.licenseId, ...storeLicenseWhere },
    include: { beat: true },
  });

  if (!license || license.beatId !== params.beatId) notFound();
  if (license.beat.status !== "PUBLISHED" || license.beat.exclusiveSold) notFound();

  if (license.isExclusive) redirect(`/contact?beat=${encodeURIComponent(license.beat.title)}&enquiry=exclusive`);

  const isCurrent = !!findTier(license.name) && license.agreementText === fullAgreement(license.name);
  const artworkUrl = license.beat.artworkKey ? publicUrl(license.beat.artworkKey) : null;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 md:px-8">
      <Link href={`/beats/${license.beat.slug}`} className="text-xs text-lo hover:text-hi">
        ← Back to {license.beat.title}
      </Link>

      <h1 className="mt-3 font-display text-2xl font-bold text-hi">License agreement</h1>
      <p className="mt-1 text-sm text-lo">
        {license.name} — {license.beat.title} — {formatPrice(Number(license.price))}
      </p>

      <p className="my-4 text-xs text-lo">Terms version {TERMS_VERSION}. Standard terms and tier agreement below. Purchase details are completed when payment is confirmed.</p>
      <LicensingLinks />
      <div className="mt-6 max-h-[50vh] overflow-y-auto rounded-xs border border-line bg-panel p-5 text-sm leading-relaxed text-lo">
        <p className="whitespace-pre-wrap">{license.agreementText}</p>
      </div>

      {isCurrent ? <AgreementAccept
        beat={{ id: license.beat.id, title: license.beat.title, slug: license.beat.slug, artworkUrl }}
        license={{ id: license.id, name: license.name, price: Number(license.price) }}
      /> : <p className="mt-6 text-sm text-lo">This licence is being updated. Please <Link href="/contact" className="text-blue">contact us</Link> before purchasing.</p>}
    </div>
  );
}
