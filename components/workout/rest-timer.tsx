"use client";

import { Timer, X } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useCountdown } from "@/hooks/use-countdown";
import { REST_OPTIONS } from "@/lib/constants";
import { cn, formatClock } from "@/lib/utils";

/** The stand-alone timer on an exercise's page. */
export function RestTimer({ initial }: { initial: number }) {
  const [seconds, setSeconds] = useState(initial);
  const [finished, setFinished] = useState(false);
  const timer = useCountdown(() => setFinished(true));
  const options = [...new Set([...REST_OPTIONS, initial])].filter(Boolean).sort((a, b) => a - b);

  return (
    <Card>
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 font-semibold"><Timer className="size-5 text-lime" aria-hidden /> Rest timer</h2>
          <p className="display mt-2 text-4xl" role="timer">{formatClock(timer.running ? timer.remaining : seconds)}</p>
          <p className="h-5 text-sm text-lime" aria-live="polite">{finished && !timer.running ? "Rest is over. Go!" : ""}</p>
        </div>
        {timer.running
          ? <Button variant="secondary" size="lg" onClick={timer.stop}><X aria-hidden /> Stop</Button>
          : <Button size="lg" onClick={() => { setFinished(false); timer.start(seconds); }}>Start</Button>}
      </div>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Rest length">
        {options.map((s) => (
          <button key={s} type="button" aria-pressed={s === seconds} onClick={() => { setSeconds(s); setFinished(false); if (timer.running) timer.start(s); }}
            className={cn("min-h-11 min-w-14 flex-1 rounded-xl border text-sm font-semibold", s === seconds ? "border-lime bg-lime-dim" : "border-line text-muted hover:text-ink")}>
            {s}s
          </button>
        ))}
      </div>
    </Card>
  );
}
