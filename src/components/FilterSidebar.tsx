"use client";

import { useState } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { categoryKey } from "@/lib/catalogue";

export default function FilterSidebar({ genres, moods, keys }: { genres: string[]; moods: string[]; keys: string[] }) {
  const [expanded, setExpanded] = useState(false);
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  function updateParam(key: string, value: string | null) {
    const next = new URLSearchParams(params.toString());
    next.delete("page");
    if (value) next.set(key, value);
    else next.delete(key);
    router.push(`${pathname}?${next.toString()}`);
  }

  function toggleMulti(key: string, value: string) {
    const current = params.get(key)?.split(",").filter(Boolean) ?? [];
    const next = current.some((v) => categoryKey(v) === categoryKey(value)) ? current.filter((v) => categoryKey(v) !== categoryKey(value)) : [...current, value];
    updateParam(key, next.length ? next.join(",") : null);
  }

  const activeGenres = params.get("genre")?.split(",").filter(Boolean) ?? [];
  const activeMoods = params.get("mood")?.split(",").filter(Boolean) ?? [];

  return (
    <aside className="relative w-full shrink-0 md:w-56">
      <form action={pathname} role="search" className="mr-20 flex gap-1 md:mr-0" onSubmit={(event) => {
        event.preventDefault();
        const value = new FormData(event.currentTarget).get("q");
        updateParam("q", typeof value === "string" ? value.trim() : null);
      }}>
        <label htmlFor="catalogue-query" className="sr-only">Search beats</label>
        <input id="catalogue-query" name="q" placeholder="Search beats…" defaultValue={params.get("q") ?? ""} className="min-w-0 flex-1 rounded-md border border-line bg-panel px-3 py-3 text-sm" />
        <button className="rounded-xs border border-line px-2 py-1 text-xs text-hi">Search</button>
      </form>
      <button aria-expanded={expanded} aria-controls="beat-filters" onClick={() => setExpanded(!expanded)}
        className="absolute right-0 top-0 rounded-md border border-line bg-panel px-3 py-3 text-sm md:hidden">Filters</button>
      <label className="mt-3 block text-xs font-bold uppercase text-lo">
        Sort by
        <select value={params.get("sort") ?? "new"} onChange={(e) => updateParam("sort", e.target.value)}
          className="mt-2 w-full rounded-xs border border-line bg-panel px-2 py-1.5 text-xs text-hi">
          <option value="new">Newest</option>
          <option value="featured">Featured</option>
          <option value="popular">Most played</option>
          <option value="price-asc">Lowest starting price</option>
          <option value="price-desc">Highest starting price</option>
        </select>
      </label>
      <div id="beat-filters" className={`mt-4 space-y-6 ${expanded ? "block" : "hidden"} md:block`}>
      {genres.length > 0 && <div>
        <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-lo">Genre</h3>
        <div className="flex flex-wrap gap-1.5">
          {genres.map((g) => (
            <button
              key={g}
              aria-pressed={activeGenres.some((value) => categoryKey(value) === categoryKey(g))}
              onClick={() => toggleMulti("genre", g)}
              className={`rounded-xs border px-2 py-1 text-xs transition ${
                activeGenres.some((value) => categoryKey(value) === categoryKey(g)) ? "border-blue bg-blue/10 text-blue" : "border-line text-lo hover:text-hi"
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>}

      {moods.length > 0 && <div>
        <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-lo">Mood</h3>
        <div className="flex flex-wrap gap-1.5">
          {moods.map((m) => (
            <button
              key={m}
              aria-pressed={activeMoods.some((value) => categoryKey(value) === categoryKey(m))}
              onClick={() => toggleMulti("mood", m)}
              className={`rounded-xs border px-2 py-1 text-xs transition ${
                activeMoods.some((value) => categoryKey(value) === categoryKey(m)) ? "border-blue bg-blue/10 text-blue" : "border-line text-lo hover:text-hi"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>}

      <div>
        <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-lo">BPM range</h3>
        <div className="flex items-center gap-2">
          <input
            type="number"
            aria-label="Minimum BPM"
            placeholder="Min"
            defaultValue={params.get("bpmMin") ?? ""}
            onBlur={(e) => updateParam("bpmMin", e.target.value || null)}
            className="w-full rounded-xs border border-line bg-panel px-2 py-1.5 text-xs text-hi placeholder:text-lo"
          />
          <span className="text-lo">–</span>
          <input
            type="number"
            aria-label="Maximum BPM"
            placeholder="Max"
            defaultValue={params.get("bpmMax") ?? ""}
            onBlur={(e) => updateParam("bpmMax", e.target.value || null)}
            className="w-full rounded-xs border border-line bg-panel px-2 py-1.5 text-xs text-hi placeholder:text-lo"
          />
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-lo">Key</h3>
        <select
          aria-label="Musical key"
          value={params.get("key") ?? ""}
          onChange={(e) => updateParam("key", e.target.value || null)}
          className="w-full rounded-xs border border-line bg-panel px-2 py-1.5 text-xs text-hi"
        >
          <option value="">Any key</option>
          {keys.map((k) => (
            <option key={k} value={k}>{k}</option>
          ))}
        </select>
      </div>

      <button onClick={() => router.push(pathname)} className="text-xs text-lo underline hover:text-hi">
        Clear all filters
      </button>
      </div>
    </aside>
  );
}
