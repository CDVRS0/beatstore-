import Image from "next/image";
import Link from "next/link";
import type { BeatCardData } from "./BeatCard";
import { formatPrice } from "@/lib/utils";
import WaveformPlayer from "./WaveformPlayer";

export default function HeroPlayer({ beat }: { beat: BeatCardData }) {
  return (
    <section className="relative isolate overflow-hidden border-b border-line bg-slate-950">
      {beat.artworkUrl && (
        <Image src={beat.artworkUrl} alt="" fill sizes="(max-width: 768px) 50vw, 384px"
          className="-z-20 scale-110 object-cover opacity-50 blur-2xl" />
      )}
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-void via-void/80 to-transparent" />
      <div className="mx-auto grid max-w-7xl items-center gap-6 px-4 py-8 md:grid-cols-2 md:px-8 md:py-12">
        <div className="min-w-0">
          <p className="font-mono text-xs uppercase tracking-widest text-blue-200">Featured beat</p>
          <h1 className="my-4 break-words font-display text-5xl font-bold uppercase leading-none tracking-tighter md:text-7xl xl:text-8xl">{beat.title}</h1>
          <p className="text-slate-300">{beat.genre} · {beat.bpm} BPM · {beat.key}</p>
          {beat.previewUrl && <WaveformPlayer slug={beat.slug} beatId={beat.id} title={beat.title}
            artworkUrl={beat.artworkUrl} previewUrl={beat.previewUrl} />}
          <div className="flex flex-wrap items-center gap-5 text-sm font-bold">
            <Link href={`/beats/${beat.slug}`} className="rounded-md bg-blue px-5 py-4">
              View licences{beat.minPrice != null && ` · From ${formatPrice(beat.minPrice)}`}
            </Link>
            <Link href="/shop">All beats →</Link>
          </div>
        </div>
        {beat.artworkUrl && <Image src={beat.artworkUrl} alt="" width={384} height={384} priority
          sizes="(max-width: 768px) 50vw, 384px"
          className="order-first aspect-square w-44 justify-self-center rounded-md object-cover shadow-2xl md:order-last md:w-full md:max-w-sm" />}
      </div>
    </section>
  );
}
