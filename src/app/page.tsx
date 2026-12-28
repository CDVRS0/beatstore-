import { storeLicenseWhere } from "@/lib/store-licenses";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { toBeatCard } from "@/lib/beat-helpers";

import BeatCard from "@/components/BeatCard";
import HeroPlayer from "@/components/HeroPlayer";

export const dynamic = "force-dynamic";
export const revalidate = 60;

async function getData() {
  const licenseSelect = { where: storeLicenseWhere, select: { price: true, isExclusive: true } };

  const [featured, recent, bestSellerRows, collections] = await Promise.all([
    prisma.beat.findMany({
      where: { status: "PUBLISHED", featured: true },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { licenses: licenseSelect },
    }),
    prisma.beat.findMany({
      where: { status: "PUBLISHED" },
      orderBy: { createdAt: "desc" },
      take: 8,
      include: { licenses: licenseSelect },
    }),
    prisma.orderItem.groupBy({
      by: ["beatId"],
      where: { order: { status: "PAID" }, beat: { status: "PUBLISHED" } },
      _count: { beatId: true },
      orderBy: { _count: { beatId: "desc" } },
      take: 8,
    }),
    prisma.collection.findMany({ where: { beats: { some: { beat: { status: "PUBLISHED" } } } }, orderBy: { name: "asc" } }),
  ]);

  const bestSellerIds = bestSellerRows.map((r) => r.beatId);
  const bestSellers = bestSellerIds.length
    ? await prisma.beat.findMany({
        where: { id: { in: bestSellerIds }, status: "PUBLISHED" },
        include: { licenses: licenseSelect },
      })
    : [];

  const hero = [...featured, ...recent].find(beat => !beat.exclusiveSold && beat.previewKey);
  return { hero, featured, recent, collections, bestSellers: bestSellerIds.flatMap((id) => bestSellers.filter((beat) => beat.id === id)) };
}

export default async function HomePage() {
  const { hero, featured, recent, bestSellers, collections } = await getData();

  return (
    <div>
      {hero ? <HeroPlayer beat={toBeatCard(hero)} /> : (
        <section className="mx-auto max-w-7xl px-4 py-16 md:px-8">
          <h1 className="font-display text-5xl font-bold">Create Your World</h1>
          <Link href="/shop" className="mt-6 inline-block rounded-md bg-blue px-5 py-3">Browse beats</Link>
        </section>
      )}
      <Rail title="Latest beats" beats={recent} />
      <Rail id="featured" title="Featured beats" beats={featured.filter(beat => !recent.some(item => item.id === beat.id))} />
      {collections.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-8 md:px-8">
          <h2 className="mb-5 font-display text-2xl font-bold">Curated collections</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {collections.map((collection) => (
              <Link key={collection.id} href={`/collections/${collection.slug}`} className="rounded-xs border border-line bg-panel p-5 hover:border-blue">
                <h3 className="font-bold text-hi">{collection.name}</h3>
                <p className="mt-2 text-sm text-lo">{collection.description}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      <Rail title="Best sellers" beats={bestSellers} />
      <section className="mx-auto max-w-7xl px-4 py-8 md:px-8">
        <h2 className="font-display text-2xl font-bold">Production and engineering</h2>
        <p className="mb-4 mt-2 text-sm text-lo">Custom beats, remote mixing and mastering, and full song production.</p>
        <Link href="/services" className="font-bold text-blue underline">Explore services</Link>
      </section>
    </div>
  );
}

function Rail({ id, title, beats }: { id?: string; title: string; beats: any[] }) {
  if (!beats.length) return null;
  return (
    <section id={id} className="mx-auto max-w-7xl px-4 py-8 md:px-8">
      <div className="mb-5 flex items-center justify-between">
        <h2 className="font-display text-2xl font-bold text-hi">{title}</h2>
        <Link href="/shop" className="text-xs text-lo hover:text-hi">View all →</Link>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
        {beats.map((b) => (
          <BeatCard key={b.id} beat={toBeatCard(b)} />
        ))}
      </div>
    </section>
  );
}
