"use client";

import { Field, Input, Select } from "@/components/ui/field";
import { CATEGORIES, CATEGORY_LABELS } from "@/lib/constants";
import { withCategory, type DayDraft } from "@/lib/workout-draft";
import { estimateMinutes } from "@/lib/workout-logic";
import type { ExerciseSummary, WorkoutCategory } from "@/types";
import { ExerciseListEditor } from "./exercise-list-editor";

/** Category, name and exercises: shared by the plan builder and the workout editor. */
export function DayFields({ day, onChange, exercises }: { day: DayDraft; onChange: (day: DayDraft) => void; exercises: ExerciseSummary[] }) {
  const minutes = estimateMinutes(day.exercises);
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Category">
          <Select value={day.category} onChange={(e) => onChange(withCategory(day, e.target.value as WorkoutCategory))}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
          </Select>
        </Field>
        <Field label="Name"><Input value={day.title} maxLength={80} onChange={(e) => onChange({ ...day, title: e.target.value })} /></Field>
      </div>
      {day.category !== "rest" && (
        <div>
          <p className="mb-1.5 flex justify-between text-sm font-medium">Exercises {minutes > 0 && <span className="font-normal text-muted">about {minutes} min</span>}</p>
          <ExerciseListEditor value={day.exercises} exercises={exercises} onChange={(list) => onChange({ ...day, exercises: list })} />
        </div>
      )}
    </div>
  );
}

export function AssigneeSelect({ value, onChange, members }: { value: string | null; onChange: (id: string | null) => void; members: { id: string; name: string }[] }) {
  return (
    <Field label="For" hint={value ? "On these days, this replaces the shared workout for that person." : "Everyone sees this, unless they have a personal workout that day."}>
      <Select value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}>
        <option value="">Everyone (shared)</option>
        {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
      </Select>
    </Field>
  );
}
