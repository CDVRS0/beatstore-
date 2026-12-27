import { storeLicenseWhere } from "@/lib/store-licenses";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { toBeatCard } from "@/lib/beat-helpers";

export const dynamic = "force-dynamic";
import BeatCard from "@/components/BeatCard";
import FilterSidebar from "@/components/FilterSidebar";
import type { Metadata } from "next";
import type { Prisma } from "@prisma/client";
import { catalogueOptions, expandCategories, positiveInteger } from "@/lib/catalogue";

export const metadata: Metadata = {
  title: "Shop beats",
  description: "Browse lofi hip hop, amapiano, and miami bass beats. Filter by genre, mood, BPM, and key.",
};

const PAGE_SIZE = 24;

export default async function ShopPage({ searchParams: searchParamsPromise }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const searchParams = await searchParamsPromise;
  const { genre, mood, key, bpmMin, bpmMax, sort, page } = searchParams;
  const q = typeof searchParams.q === "string" ? searchParams.q.trim().slice(0, 120) : "";
  const published = await prisma.beat.findMany({
    where: { status: "PUBLISHED" },
    select: { genre: true, mood: true, key: true, tags: true },
    orderBy: { createdAt: "asc" },
  });
  const genres = published.map((beat) => beat.genre);
  const moods = published.map((beat) => beat.mood);
  const tagValues = [...new Set(published.flatMap((beat) => beat.tags))];

  const where: Prisma.BeatWhereInput = {
    status: "PUBLISHED",
    AND: q.replace(/(\d+)\s*bpm\b/gi, "$1").split(/\s+/).filter(Boolean).slice(0, 10).map((word) => {
      const text = { contains: word, mode: "insensitive" as const };
      const bpm = positiveInteger(word);
      return {
        OR: [
          { title: text }, { genre: text }, { mood: text }, { key: text }, { description: text },
          { tags: { hasSome: tagValues.filter((tag) => tag.toLowerCase().includes(word.toLowerCase())) } },
          ...(bpm ? [{ bpm }] : []),
        ],
      };
    }),
    ...(typeof genre === "string" && genre && { genre: { in: expandCategories(genre, genres) } }),
    ...(typeof mood === "string" && mood && { mood: { in: expandCategories(mood, moods) } }),
    ...(typeof key === "string" && key && { key: { equals: key, mode: "insensitive" } }),
  };
  const min = positiveInteger(bpmMin);
  const max = positiveInteger(bpmMax);
  if (min || max) where.bpm = { gte: min, lte: max };

  const orderBy: Prisma.BeatOrderByWithRelationInput[] = [
    ...(sort === "featured" ? [{ featured: "desc" as const }] : []),
    ...(sort === "popular" ? [{ playCount: "desc" as const }] : []),
    { createdAt: "desc" }, { id: "asc" },
  ];
  const total = await prisma.beat.count({ where });
  const currentPage = Math.min(positiveInteger(page) ?? 1, Math.max(1, Math.ceil(total / PAGE_SIZE)));
  const start = (currentPage - 1) * PAGE_SIZE;
  const priceSort = sort === "price-asc" || sort === "price-desc";
  const results = await prisma.beat.findMany({
    where,
    orderBy,
    ...(priceSort ? {} : { skip: start, take: PAGE_SIZE }),
    include: { licenses: { where: storeLicenseWhere, select: { price: true, isExclusive: true } } },
  });
  const startingPrice = (beat: typeof results[number]) => beat.exclusiveSold || !beat.licenses.length
    ? null
    : Math.min(...beat.licenses.map(({ price }) => Number(price)));
  const beats = priceSort ? results.sort((left, right) => {
    const a = startingPrice(left);
    const b = startingPrice(right);
    if (a === null) return b === null ? 0 : 1;
    if (b === null) return -1;
    return sort === "price-asc" ? a - b : b - a;
  }).slice(start, start + PAGE_SIZE) : results;

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 md:px-8">
      <h1 className="mb-6 font-display text-2xl font-bold text-hi">
        {q ? `Results for "${q}"` : "Shop beats"}
      </h1>
      <div className="flex flex-col gap-8 md:flex-row">
        <FilterSidebar genres={catalogueOptions(genres)} moods={catalogueOptions(moods)} keys={catalogueOptions(published.map((beat) => beat.key))} />
        <div className="flex-1">
          <div className="mb-4 text-sm text-lo">{total} beat{total === 1 ? "" : "s"}</div>
          {beats.length === 0 ? (
            <div className="rounded-xs border border-dashed border-line p-12 text-center text-lo">
              No beats match those filters. Try clearing some and searching again.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {beats.map((b) => (
                <BeatCard key={b.id} beat={toBeatCard(b)} />
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <div className="mt-8 flex justify-center gap-2">
              {Array.from({ length: totalPages }).map((_, i) => (
                <Link
                  key={i}
                  aria-current={currentPage === i + 1 ? "page" : undefined}
                  href={`?${new URLSearchParams({ ...searchParams, page: String(i + 1) } as Record<string, string>).toString()}`}
                  className={`rounded-xs border px-3 py-1.5 text-xs ${
                    currentPage === i + 1 ? "border-blue text-blue" : "border-line text-lo hover:text-hi"
                  }`}
                >
                  {i + 1}
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
