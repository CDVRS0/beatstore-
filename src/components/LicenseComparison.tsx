import Link from "next/link";
import type { License } from "@prisma/client";
import { formatPrice } from "@/lib/utils";

const limit = (value: number | null) => value === null ? "Unlimited" : value.toLocaleString("en-GB");

export default function LicenseComparison({ beatId, licenses }: { beatId: string; licenses: License[] }) {
  const rows = [
    { label: "Files and stems", value: (license: License) => license.fileFormats.join(", ") },
    { label: "Audio streams", value: (license: License) => limit(license.streamLimit) },
    { label: "Distribution units", value: (license: License) => limit(license.distributionLimit) },
    { label: "Music videos", value: (license: License) => license.musicVideos ? "See agreement" : "Not included" },
    { label: "Performance rights", value: (license: License) => license.performanceRights ? "See agreement" : "Not included" },
    { label: "Commercial use", value: (license: License) => license.commercialUse ? "See agreement" : "Not included" },
  ];
  if (!licenses.length) return <p className="text-sm text-lo">Licences are currently unavailable for this beat.</p>;

  return (
    <>
      <div tabIndex={0} role="region" aria-label="Licence comparison" className="overflow-x-auto rounded-xs border border-line">
        <table className="w-full border-collapse bg-panel text-left text-sm">
          <caption className="sr-only">Compare licences and read the agreement before purchasing</caption>
          <thead>
            <tr>
              <th scope="col" className="p-3">Terms</th>
              {licenses.map((license) => (
                <th key={license.id} scope="col" className="min-w-36 p-3 align-top">
                  {license.name}
                  <div className="mt-1">{formatPrice(Number(license.price))}</div>
                  {/\bpremium\b/i.test(license.name) && <div className="text-xs text-blue">Recommended</div>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ label, value }) => (
              <tr key={label} className="border-t border-line">
                <th scope="row" className="p-3 font-medium">{label}</th>
                {licenses.map((license) => <td key={license.id} className="p-3 text-lo">{value(license)}</td>)}
              </tr>
            ))}
            <tr className="border-t border-line">
              <th scope="row" className="p-3 font-medium">Agreement</th>
              {licenses.map((license) => (
                <td key={license.id} className="p-3">
                  <Link href={`/license-agreement/${beatId}/${license.id}`} className="font-bold text-blue underline" aria-label={`Read the ${license.name} agreement`}>
                    Read agreement
                  </Link>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-sm text-lo">MP3 and WAV are stereo audio files. Stems are separate audio tracks for mixing. Check the agreement for the permitted uses and any limits.</p>
      {licenses.some((license) => license.isExclusive) && (
        <p className="mt-2 text-sm text-lo">An exclusive purchase removes the beat from future sale. Ask CDVLABS about any existing non-exclusive licences and review the exclusive agreement before buying.</p>
      )}
      <p className="mt-2 text-sm text-lo">
        To request an upgrade, <Link href="/contact" className="text-blue underline">contact CDVLABS</Link> with your order number, beat name and the licence you want.
      </p>
    </>
  );
}
