"use client";

import { useState } from "react";
import { POSITION_LABELS } from "@/lib/constants";
import { exerciseImageUrl } from "@/lib/images";
import { cn } from "@/lib/utils";
import type { ExerciseImageRow } from "@/types";
import { ExerciseImage } from "./exercise-image";

/** The demonstration: one large picture with a button for each position. */
export function ImageViewer({ name, images, className }: { name: string; images: ExerciseImageRow[]; className?: string }) {
  const [index, setIndex] = useState(0);
  const has = (position: string) => images.some((i) => i.position === position);

  // Most lifts end where they began, so without a separate finish picture the
  // start picture is shown again as the finish.
  const start = images.find((i) => i.position === "start");
  const steps = images.map((i) => ({ key: i.id, label: POSITION_LABELS[i.position], image: i }));
  if (start && has("movement") && !has("finish")) {
    const at = images.filter((i) => i.position !== "extra").length;
    steps.splice(at, 0, { key: "finish", label: "Finish", image: start });
  }
  const step = steps[Math.min(index, steps.length - 1)];

  return (
    <div className={className}>
      <ExerciseImage
        eager className="w-full rounded-card" src={step ? exerciseImageUrl(step.image.storage_path) : null}
        alt={step ? `${name}: ${step.label.toLowerCase()} position` : name}
      />
      {steps.length > 1 && (
        <div className="mt-3 flex gap-2" role="group" aria-label="Positions">
          {steps.map((s, i) => (
            <button key={s.key} type="button" onClick={() => setIndex(i)} aria-pressed={s === step}
              className={cn("min-h-11 flex-1 rounded-xl border px-2 text-sm font-semibold transition-colors",
                s === step ? "border-lime bg-lime-dim text-ink" : "border-line bg-surface text-muted hover:text-ink")}>
              <span className="max-[359px]:sr-only">{i + 1}.</span> {s.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
