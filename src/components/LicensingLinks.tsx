import Link from "next/link";
import { LICENSE_TIERS } from "@/lib/licensing";

export default function LicensingLinks() {
  return <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-blue">
    <Link href="/licensing#standard-terms" className="hover:underline">Standard terms</Link>
    {LICENSE_TIERS.map((tier) => <Link key={tier.slug} href={`/licensing#${tier.slug}`} className="hover:underline">{tier.name}</Link>)}
  </div>;
}
