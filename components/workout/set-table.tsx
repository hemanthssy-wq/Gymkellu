"use client";

import { Check, Play, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { SessionExercise } from "@/lib/data/workouts";
import { cn } from "@/lib/utils";
import { isTimed, usesMinutes, type SetRow } from "@/lib/workout-player";
import type { WeightUnit } from "@/types";

export function SetTable({ exercise, rows, unit, onEdit, onToggle, onAdd, onRunTimer }: {
  exercise: SessionExercise; rows: SetRow[]; unit: WeightUnit;
  onEdit: (index: number, change: Partial<SetRow>) => void;
  onToggle: (index: number) => void;
  onAdd: () => void;
  onRunTimer: (index: number) => void;
}) {
  const timed = isTimed(exercise);
  const amountLabel = timed ? (usesMinutes(exercise) ? "Minutes" : "Seconds") : "Reps";
  const cardio = exercise.exercises.muscle_group === "cardio";
  const columns = cn("grid items-center gap-2", cardio ? "grid-cols-[2rem_1fr_3.5rem]" : "grid-cols-[2rem_1fr_1fr_3.5rem]");
  const next = rows.findIndex((r) => !r.done);

  return (
    <div>
      <div className={cn(columns, "px-2 pb-2 text-center text-xs font-semibold text-muted")} aria-hidden>
        <span>Set</span>{!cardio && <span>Weight ({unit})</span>}<span>{amountLabel}</span><span>Done</span>
      </div>
      <ol className="space-y-2">
        {rows.map((row, i) => (
          <li key={i} className={cn(columns, "rounded-xl border p-2 transition-colors", row.done ? "border-transparent bg-lime-dim" : i === next ? "border-line-strong bg-surface" : "border-line bg-surface")}>
            <span className="display text-center text-lg">{i + 1}</span>
            {!cardio && <Cell label={`Set ${i + 1} weight in ${unit}`} value={row.weight} mode="decimal" disabled={row.done} placeholder="–" onChange={(weight) => onEdit(i, { weight })} />}
            <div className="relative">
              <Cell label={`Set ${i + 1} ${amountLabel.toLowerCase()}`} value={row.amount} mode={usesMinutes(exercise) ? "decimal" : "numeric"} disabled={row.done} onChange={(amount) => onEdit(i, { amount })} />
              {timed && !row.done && i === next && (
                <button type="button" aria-label={`Start the timer for set ${i + 1}`} onClick={() => onRunTimer(i)} className="absolute inset-y-0 right-0 grid w-11 place-items-center text-lime">
                  <Play className="size-5" fill="currentColor" aria-hidden />
                </button>
              )}
            </div>
            <button type="button" aria-pressed={row.done} aria-label={`Set ${i + 1} done`} onClick={() => onToggle(i)}
              className={cn("grid h-12 place-items-center rounded-xl border-2 transition-colors active:scale-95", row.done ? "border-lime bg-lime text-on-lime" : "border-line-strong text-muted hover:border-lime hover:text-lime")}>
              <Check className={cn("size-6", row.done && "animate-pop")} strokeWidth={3} aria-hidden />
            </button>
          </li>
        ))}
      </ol>
      {rows.length < 20 && <Button variant="ghost" className="mt-2 w-full" onClick={onAdd}><Plus aria-hidden /> Add a set</Button>}
    </div>
  );
}

function Cell({ label, value, mode, onChange, ...props }: {
  label: string; value: string; mode: "decimal" | "numeric"; onChange: (value: string) => void; disabled: boolean; placeholder?: string;
}) {
  return (
    <input
      type="text" inputMode={mode} enterKeyHint="done" aria-label={label} value={value} maxLength={7} autoComplete="off"
      onChange={(e) => onChange(e.target.value)} onFocus={(e) => e.target.select()}
      className="h-12 w-full rounded-lg bg-raised text-center text-lg font-semibold placeholder:text-muted focus:outline-2 focus:outline-lime disabled:bg-transparent"
      {...props}
    />
  );
}
