"use client";

import { useId, useState } from "react";
import { cn } from "@/lib/utils";

export type Bar = { label: string; detail: string; value: number; display: string };

/** One measure over a few weeks. The newest bar is highlighted; tap any bar for its value. */
export function BarChart({ title, bars, compact }: { title: string; bars: Bar[]; compact?: boolean }) {
  const [picked, setPicked] = useState<number | null>(null);
  const id = useId();
  const max = Math.max(...bars.map((b) => b.value), 1);
  const current = bars[picked ?? bars.length - 1];

  return (
    <figure aria-labelledby={id}>
      <figcaption className="flex items-baseline justify-between gap-3 text-sm">
        <span id={id} className="font-semibold">{title}</span>
        <span className="text-right text-muted" aria-live="polite"><span className="font-semibold text-ink">{current.display}</span> {current.detail}</span>
      </figcaption>
      <div className={cn("mt-3 flex items-end border-b border-line-strong", compact ? "h-16" : "h-32")} onPointerLeave={() => setPicked(null)}>
        {bars.map((bar, i) => {
          const active = i === (picked ?? bars.length - 1);
          return (
            <button key={bar.label + i} type="button" onPointerEnter={() => setPicked(i)} onFocus={() => setPicked(i)} onClick={() => setPicked(i)}
              aria-label={`${bar.detail}: ${bar.display}`} className="flex h-full flex-1 items-end justify-center rounded-t">
              <span className={cn("block w-full max-w-6 rounded-t transition-colors", active ? "bg-lime" : "bg-line-strong")}
                style={{ height: bar.value ? `${Math.max(5, (bar.value / max) * 100)}%` : 0 }} />
            </button>
          );
        })}
      </div>
      {!compact && (
        <div className="mt-1.5 flex text-center text-[11px] text-muted" aria-hidden>
          {bars.map((bar, i) => <span key={bar.label + i} className="flex-1 truncate">{bar.label}</span>)}
        </div>
      )}
    </figure>
  );
}
