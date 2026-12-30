"use client";

import { Minus, Plus, SkipForward } from "lucide-react";
import { useImperativeHandle, useRef, useState, type Ref } from "react";
import { useCountdown } from "@/hooks/use-countdown";
import { formatClock } from "@/lib/utils";

export type TimerHandle = { start: (seconds: number, kind: "rest" | "work", onDone?: () => void) => void; stop: () => void };

/** The countdown during a workout. Keeps its ticking to itself, so the rest of the screen doesn't redraw. */
export function TimerBar({ ref }: { ref: Ref<TimerHandle> }) {
  const [kind, setKind] = useState<"rest" | "work">("rest");
  const callback = useRef<(() => void) | undefined>(undefined);
  const { running, remaining, total, start, add, stop } = useCountdown(() => callback.current?.(), { persist: true });

  useImperativeHandle(ref, () => ({
    start: (seconds, nextKind, onDone) => {
      callback.current = onDone;
      setKind(nextKind);
      start(seconds);
    },
    stop,
  }), [start, stop]);

  if (!running) return null;
  const button = "grid size-11 shrink-0 place-items-center rounded-xl hover:bg-black/10 [&_svg]:size-5";
  return (
    <div className="relative animate-sheet overflow-hidden bg-lime text-on-lime" role="region" aria-label={kind === "rest" ? "Rest timer" : "Exercise timer"}>
      <div aria-hidden className="absolute inset-y-0 left-0 bg-black/10 transition-[width] duration-300 ease-linear" style={{ width: `${(remaining / total) * 100}%` }} />
      <div className="relative mx-auto flex h-16 max-w-5xl items-center gap-1 px-4">
        <p className="flex-1 font-semibold">{kind === "rest" ? "Rest" : "Keep going"}</p>
        <button type="button" className={button} aria-label="15 seconds less" onClick={() => add(-15)}><Minus /></button>
        <p className="display w-20 text-center text-3xl" role="timer">{formatClock(remaining)}</p>
        <button type="button" className={button} aria-label="15 seconds more" onClick={() => add(15)}><Plus /></button>
        <span className="flex flex-1 justify-end">
          <button type="button" className="flex min-h-11 items-center gap-1.5 rounded-xl px-2 text-sm font-semibold hover:bg-black/10" onClick={stop}>
            <SkipForward className="size-4" aria-hidden /> {kind === "rest" ? "Skip" : "Stop"}
          </button>
        </span>
      </div>
    </div>
  );
}
