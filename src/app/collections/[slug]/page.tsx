import { storeLicenseWhere } from "@/lib/store-licenses";
import { cache } from "react";
import { notFound } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import BeatCard from "@/components/BeatCard";
import { prisma } from "@/lib/prisma";
import { toBeatCard } from "@/lib/beat-helpers";
import { getSiteUrl } from "@/lib/utils";
import { publicUrl } from "@/lib/r2";

export const dynamic = "force-dynamic";

const getCollection = cache((slug: string) => prisma.collection.findUnique({
  where: { slug },
  include: {
    beats: {
      where: { beat: { status: "PUBLISHED" } },
      orderBy: { beat: { createdAt: "desc" } },
      include: { beat: { include: { licenses: { where: storeLicenseWhere, select: { price: true } } } } },
    },
  },
}));

export async function generateMetadata({ params: paramsPromise }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const params = await paramsPromise;
  const collection = await getCollection(params.slug);
  if (!collection?.beats.length) return {};
  const artwork = collection.beats.find(({ beat }) => beat.artworkKey)?.beat.artworkKey;
  return {
    title: collection.name,
    description: collection.description,
    alternates: { canonical: `${getSiteUrl()}/collections/${collection.slug}` },
    openGraph: { images: artwork ? [publicUrl(artwork)] : [] },
  };
}

export default async function CollectionPage({ params: paramsPromise }: { params: Promise<{ slug: string }> }) {
  const params = await paramsPromise;
  const collection = await getCollection(params.slug);
  if (!collection?.beats.length) notFound();
  return (
    <main className="mx-auto max-w-7xl px-4 py-10 md:px-8">
      <Link href="/shop" className="text-sm text-blue underline">Browse all beats</Link>
      <h1 className="mt-4 font-display text-3xl font-bold">{collection.name}</h1>
      <p className="mb-6 mt-3 max-w-xl text-lo">{collection.description}</p>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {collection.beats.map(({ beat }) => <BeatCard key={beat.id} beat={toBeatCard(beat)} />)}
      </div>
    </main>
  );
}
