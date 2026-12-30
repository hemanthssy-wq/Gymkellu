"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useState } from "react";
import { POSITION_LABELS } from "@/lib/constants";
import { exerciseImageUrl } from "@/lib/images";
import { cn } from "@/lib/utils";
import type { ExerciseImageRow } from "@/types";
import { ExerciseImage } from "./exercise-image";

/** How long each position stays on screen, including the short fade into it. */
const FRAME_MS = 1000;

/** The demonstration: tap the picture to play the movement in a loop, tap again to pause. */
export function ImageViewer({ name, images, className }: { name: string; images: ExerciseImageRow[]; className?: string }) {
  const [playing, setPlaying] = useState(false);
  const [frame, setFrame] = useState(0);

  const positions = images.filter((i) => i.position !== "extra");
  const extras = images.filter((i) => i.position === "extra");
  // An exercise that only has extra pictures still gets a large one.
  const frames = positions.length ? positions : extras.splice(0, 1);
  const count = frames.length;
  const canPlay = count > 1;

  useEffect(() => {
    if (!playing || count < 2) return;
    const id = setInterval(() => setFrame((f) => (f + 1) % count), FRAME_MS);
    return () => clearInterval(id);
  }, [playing, count]);

  const toggle = () => {
    // Move at once, so the tap has a visible effect.
    if (!playing) setFrame((f) => (f + 1) % count);
    setPlaying(!playing);
  };
  const alt = (image: ExerciseImageRow) => `${name}: ${POSITION_LABELS[image.position].toLowerCase()} position`;

  return (
    <div className={className}>
      <div className="relative aspect-square overflow-hidden rounded-card">
        {!count && <ExerciseImage eager className="w-full" src={null} alt={name} />}
        {/* All pictures are loaded up front and stacked. The ones below stay solid, so a fade never shows the background. */}
        {frames.map((image, i) => (
          <div key={image.id} aria-hidden={i !== frame}
            className={cn("absolute inset-0 transition-opacity duration-300 ease-in-out", i > frame && "opacity-0")}>
            <ExerciseImage eager className="size-full" src={exerciseImageUrl(image.storage_path)} alt={alt(image)} />
          </div>
        ))}
        {canPlay && (
          <button type="button" onClick={toggle} aria-label={`${playing ? "Pause" : "Play"} the ${name} movement`}
            className="group absolute inset-0 rounded-card focus-visible:-outline-offset-4">
            {playing ? (
              <span className="absolute right-3 bottom-3 grid size-11 place-items-center rounded-full bg-bg/70 text-ink">
                <Pause className="size-5 fill-current" aria-hidden />
              </span>
            ) : (
              <span className="absolute inset-0 m-auto grid size-18 place-items-center rounded-full bg-lime text-on-lime shadow-lg ring-4 ring-bg/25 transition-transform group-hover:scale-105 group-active:scale-95">
                <Play className="ml-1 size-8 fill-current" aria-hidden />
              </span>
            )}
          </button>
        )}
      </div>
      {extras.length > 0 && (
        <div className="mt-3 grid grid-cols-2 gap-3">
          {extras.map((image) => (
            <ExerciseImage key={image.id} className="w-full rounded-xl" src={exerciseImageUrl(image.storage_path)} alt={`${name}: extra picture`} />
          ))}
        </div>
      )}
    </div>
  );
}
