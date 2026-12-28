"use client";

import Image from "next/image";
import Link from "next/link";
import { usePlayerStore } from "@/context/PlayerContext";
import { formatPrice } from "@/lib/utils";

export type BeatCardData = {
  id: string;
  slug: string;
  title: string;
  artworkUrl: string | null;
  previewUrl: string | null;
  bpm: number;
  key: string;
  genre: string;
  mood: string;
  exclusiveSold: boolean;
  minPrice: number | null;
};

export default function BeatCard({ beat }: { beat: BeatCardData }) {
  const { track, isPlaying, play, toggle } = usePlayerStore();
  const isCurrent = track?.beatId === beat.id;

  function handlePlay(e: React.MouseEvent) {
    e.preventDefault();
    if (!beat.previewUrl) return;
    if (isCurrent) toggle();
    else play({ beatId: beat.id, slug: beat.slug, title: beat.title, artworkUrl: beat.artworkUrl, previewUrl: beat.previewUrl });
  }

  return (
    <article className="group relative min-w-0">
      <div className="relative aspect-square overflow-hidden rounded-md bg-panel2">
        {beat.artworkUrl ? (
          <Image src={beat.artworkUrl} alt="" fill sizes="(max-width: 768px) 50vw, 280px"
            className="object-cover transition duration-300 group-hover:scale-105" />
        ) : <div className="grid h-full place-items-center text-lo">CDVLabs</div>}
        {beat.previewUrl && (
          <button onClick={handlePlay} aria-label={isCurrent && isPlaying ? "Pause preview" : "Play preview"}
            className="absolute bottom-2 right-2 z-10 grid h-11 w-11 place-items-center rounded-full bg-void/90 text-hi hover:bg-blue">
            {isCurrent && isPlaying ? "❚❚" : <span className="play-triangle" aria-hidden="true" />}
          </button>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-1">
        <Link className="truncate font-display text-lg font-bold after:absolute after:inset-0" href={`/beats/${beat.slug}`}>
          {beat.title}
        </Link>
        <span className="text-sm text-slate-300">
          {beat.exclusiveSold ? "Exclusive sold" : beat.minPrice != null ? `From ${formatPrice(beat.minPrice)}` : "View licences"}
        </span>
      </div>
      <p className="mt-1 text-xs text-slate-400">{beat.bpm} BPM · {beat.key} · {beat.genre} · {beat.mood}</p>
    </article>
  );
}
