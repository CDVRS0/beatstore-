"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { trackJourney } from "@/lib/journey";
import { usePlayerStore } from "@/context/PlayerContext";

export default function PersistentPlayer() {
  const { track, isPlaying, toggle, close, seekRequest } = usePlayerStore();
  const audioRef = useRef<HTMLAudioElement>(null);
  const [volume, setVolume] = useState(1);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const countedRef = useRef<string | null>(null);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !track) return;
    if (audio.getAttribute("src") !== track.previewUrl) {
      audio.src = track.previewUrl;
      setProgress(0);
      setDuration(0);
      countedRef.current = null;
    }
    if (isPlaying) audio.play().catch(() => usePlayerStore.getState().pause());
    else audio.pause();
  }, [track, isPlaying]);

  function handleTimeUpdate() {
    const audio = audioRef.current;
    if (!audio) return;
    setProgress(audio.currentTime);
    setDuration(Number.isFinite(audio.duration) ? audio.duration : 0);

    // count a play once the listener has heard at least 5s of the preview
    if (track && audio.currentTime > 5 && countedRef.current !== track.beatId) {
      countedRef.current = track.beatId;
      trackJourney("preview");
      fetch(`/api/beats/${track.beatId}`, { method: "PATCH" }).catch(() => {});
    }
  }

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !seekRequest || seekRequest.beatId !== track?.beatId) return;
    const apply = () => {
      if (Number.isFinite(audio.duration)) audio.currentTime = audio.duration * seekRequest.fraction;
      usePlayerStore.setState({ seekRequest: null });
    };
    if (audio.readyState >= 1) apply();
    else audio.addEventListener("loadedmetadata", apply, { once: true });
    return () => audio.removeEventListener("loadedmetadata", apply);
  }, [seekRequest, track]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [track, volume]);

  function seek(seconds: number) {
    const audio = audioRef.current;
    if (audio && duration) audio.currentTime = Math.max(0, Math.min(duration, seconds));
  }

  if (!track) return null;

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-panel/95 backdrop-blur">
      <audio
        ref={audioRef}
        onTimeUpdate={handleTimeUpdate}
        onLoadedMetadata={handleTimeUpdate}
        onEnded={() => usePlayerStore.setState({ isPlaying: false })}
      />
      <input type="range" className="block h-5 w-full accent-blue" aria-label="Preview position"
        min={0} max={duration || 1} step={0.1} value={Math.min(duration, progress)}
        onChange={(event) => seek(Number(event.target.value))} disabled={!duration} />
      <div className="mx-auto flex max-w-7xl items-center gap-2 px-3 py-3 sm:gap-4 md:px-8">
        <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-xs bg-panel2">
          {track.artworkUrl && (
            <Image src={track.artworkUrl} alt="" fill className="object-cover" sizes="40px" />
          )}
        </div>
        <button
          onClick={toggle}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue text-hi"
          aria-label={isPlaying ? "Pause" : "Play"}
        >
          {isPlaying ? "❚❚" : <span className="play-triangle" aria-hidden="true" />}
        </button>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-bold text-hi">{track.title}</div>
          <div className="font-mono text-xs text-lo">
            {formatTime(progress)} / {formatTime(duration)}
          </div>
        </div>
        <button type="button" onClick={() => seek(progress + 10)} disabled={!duration} aria-label="Skip forward 10 seconds" className="text-xs text-hi">+10s</button>
        <input type="range" aria-label="Volume" min={0} max={1} step={0.05} value={volume}
          onChange={(event) => setVolume(Number(event.target.value))} className="hidden accent-blue sm:block sm:w-20" />
        <Link className="rounded-md bg-blue px-3 py-2 text-xs font-bold" href={`/beats/${track.slug}`}>Licences ↗</Link>
        <button onClick={close} className="text-lo hover:text-hi" aria-label="Close player">
          ✕
        </button>
      </div>
    </div>
  );
}

function formatTime(sec: number) {
  if (!isFinite(sec)) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}
