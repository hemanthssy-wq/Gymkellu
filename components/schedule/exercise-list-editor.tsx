"use client";

import { ArrowDown, ArrowUp, Plus, Search, Trash2 } from "lucide-react";
import { useDeferredValue, useMemo, useState } from "react";
import { ExerciseImage } from "@/components/exercises/exercise-image";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/field";
import { MUSCLE_GROUPS, MUSCLE_LABELS } from "@/lib/constants";
import { filterExercises } from "@/lib/filter-exercises";
import { cn } from "@/lib/utils";
import { draftExercise, type ExerciseDraft } from "@/lib/workout-draft";
import type { ExerciseSummary } from "@/types";

export function ExerciseListEditor({ value, onChange, exercises }: {
  value: ExerciseDraft[]; onChange: (next: ExerciseDraft[]) => void; exercises: ExerciseSummary[];
}) {
  const [picking, setPicking] = useState(false);
  const byId = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises]);

  const update = (key: string, change: Partial<ExerciseDraft>) => onChange(value.map((e) => (e.key === key ? { ...e, ...change } : e)));
  const move = (index: number, by: number) => {
    const next = [...value];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    onChange(next);
  };

  return (
    <div>
      <ol className="space-y-2">
        {value.map((row, index) => {
          const exercise = byId.get(row.exercise_id);
          const name = exercise?.name ?? "Hidden exercise";
          return (
            <li key={row.key} className="rounded-xl border border-line bg-raised p-3">
              <div className="flex items-center gap-3">
                <ExerciseImage compact src={exercise?.thumbnail ?? null} alt="" className="size-11 rounded-lg" />
                <p className="min-w-0 flex-1 leading-snug font-semibold">{name}</p>
                <div className="-mr-1 flex">
                  <IconButton label={`Move ${name} up`} disabled={index === 0} onClick={() => move(index, -1)}><ArrowUp /></IconButton>
                  <IconButton label={`Move ${name} down`} disabled={index === value.length - 1} onClick={() => move(index, 1)}><ArrowDown /></IconButton>
                  <IconButton label={`Remove ${name}`} onClick={() => onChange(value.filter((e) => e.key !== row.key))}><Trash2 /></IconButton>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <NumberBox label="Sets" value={row.sets} min={1} max={20} onChange={(n) => update(row.key, { sets: n })} />
                {row.duration_seconds !== null
                  ? <NumberBox label="Seconds" value={row.duration_seconds} min={5} max={14400} onChange={(n) => update(row.key, { duration_seconds: n })} />
                  : <NumberBox label="Reps" value={row.reps ?? NaN} min={1} max={200} onChange={(n) => update(row.key, { reps: n })} />}
                <NumberBox label="Rest (sec)" value={row.rest_seconds} min={0} max={600} onChange={(n) => update(row.key, { rest_seconds: n })} />
              </div>
            </li>
          );
        })}
      </ol>
      <Button variant="secondary" className={cn("w-full border-dashed", value.length > 0 && "mt-2")} onClick={() => setPicking(true)}><Plus aria-hidden /> Add exercises</Button>
      <Dialog open={picking} onOpenChange={setPicking} title="Add exercises" className="h-[88dvh] sm:h-[80dvh]">
        <Picker exercises={exercises} chosen={value} onAdd={(e) => onChange([...value, draftExercise(e)])} onDone={() => setPicking(false)} />
      </Dialog>
    </div>
  );
}

function IconButton({ label, ...props }: { label: string } & React.ComponentProps<typeof Button>) {
  return <Button variant="ghost" size="icon" className="size-10 [&_svg]:size-4" aria-label={label} {...props} />;
}

function NumberBox({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs text-muted">{label}</span>
      <Input type="number" inputMode="numeric" min={min} max={max} required className="h-11 bg-surface px-2 text-center"
        value={Number.isNaN(value) ? "" : value} onChange={(e) => onChange(e.target.value === "" ? NaN : Number(e.target.value))} />
    </label>
  );
}

function Picker({ exercises, chosen, onAdd, onDone }: {
  exercises: ExerciseSummary[]; chosen: ExerciseDraft[]; onAdd: (e: ExerciseSummary) => void; onDone: () => void;
}) {
  const [query, setQuery] = useState("");
  const [muscle, setMuscle] = useState("");
  const deferred = useDeferredValue(query);
  const found = useMemo(() => filterExercises(exercises, { query: deferred, muscle }), [exercises, deferred, muscle]);
  const count = (id: string) => chosen.filter((c) => c.exercise_id === id).length;

  return (
    <div>
      <div className="sticky top-0 z-10 grid grid-cols-[1fr_auto] gap-2 bg-surface pb-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted" aria-hidden />
          <Input type="search" placeholder="Search" aria-label="Search exercises" className="pl-10" value={query} onChange={(e) => setQuery(e.target.value)} />
        </div>
        <Select aria-label="Muscle group" className="w-36" value={muscle} onChange={(e) => setMuscle(e.target.value)}>
          <option value="">All muscles</option>
          {MUSCLE_GROUPS.map((m) => <option key={m} value={m}>{MUSCLE_LABELS[m]}</option>)}
        </Select>
      </div>
      <ul className="divide-y divide-line">
        {found.map((e) => (
          <li key={e.id}>
            <button type="button" onClick={() => onAdd(e)} aria-label={`Add ${e.name}`} className="flex w-full items-center gap-3 py-2 text-left hover:bg-raised">
              <ExerciseImage compact src={e.thumbnail} alt="" className="size-12 rounded-lg" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold">{e.name}</span>
                <span className="block text-sm text-muted">{MUSCLE_LABELS[e.muscle_group]} · {e.equipment}</span>
              </span>
              {count(e.id) > 0 && <span className="text-sm font-semibold text-lime">Added{count(e.id) > 1 ? ` ×${count(e.id)}` : ""}</span>}
              <Plus className="mr-2 size-5 shrink-0 text-muted" aria-hidden />
            </button>
          </li>
        ))}
        {found.length === 0 && <li className="py-10 text-center text-muted">No exercises found. Try another word.</li>}
      </ul>
      <div className="sticky bottom-0 bg-surface pt-3"><Button className="w-full" onClick={onDone}>Done ({chosen.length} chosen)</Button></div>
    </div>
  );
}
