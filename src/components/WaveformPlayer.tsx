"use client";

import type WaveSurferInstance from "wavesurfer.js";
import { useEffect, useRef, useState } from "react";
import { trackJourney } from "@/lib/journey";
import { usePlayerStore } from "@/context/PlayerContext";

export default function WaveformPlayer({
  beatId,
  title,
  artworkUrl,
  previewUrl,
}: {
  beatId: string;
  title: string;
  artworkUrl: string | null;
  previewUrl: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const wavesurferRef = useRef<WaveSurferInstance | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable">("loading");
  const { track, isPlaying, play, toggle } = usePlayerStore();
  const isCurrent = track?.beatId === beatId;

  useEffect(() => {
    let destroyed = false;
    (async () => {
      const WaveSurfer = (await import("wavesurfer.js")).default;
      if (destroyed || !containerRef.current) return;
      const ws = WaveSurfer.create({
        container: containerRef.current,
        waveColor: "#23262C",
        progressColor: "#2E5CFF",
        cursorColor: "#F3F4F1",
        barWidth: 3,
        barGap: 2,
        barRadius: 2,
        height: 96,
        url: previewUrl,
        interact: true,
      });
      ws.on("ready", () => setStatus("ready"));
      ws.on("error", () => { if (!destroyed) setStatus("unavailable"); });
      ws.on("click", (fraction) => usePlayerStore.getState().seekTo({ beatId, title, artworkUrl, previewUrl }, fraction));
      wavesurferRef.current = ws;
    })();
    return () => {
      destroyed = true;
      wavesurferRef.current?.destroy();
    };
  }, [artworkUrl, beatId, previewUrl, title]);

  function handleMainButton() {
    if (isCurrent) toggle();
    else play({ beatId, title, artworkUrl, previewUrl });
  }

  return (
    <div className="rounded-xs border border-line bg-panel p-4">
      <div className="flex items-center gap-4">
        <button
          onClick={handleMainButton}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-blue text-lg text-hi transition hover:opacity-90"
          aria-label={isCurrent && isPlaying ? "Pause" : "Play"}
        >
          {isCurrent && isPlaying ? "❚❚" : "▶"}
        </button>
        <div ref={containerRef} aria-hidden="true" className="w-full flex-1" />
      </div>
      {status === "loading" && <p className="mt-2 text-xs text-lo">Loading waveform…</p>}
      {status === "unavailable" && <p className="mt-2 text-xs text-lo">Use the player to preview and seek.</p>}
      <a href={`/api/demos/${beatId}`} onClick={() => trackJourney("demo")} className="mt-3 inline-block text-sm text-blue underline">Download free tagged demo</a>
    </div>
  );
}
