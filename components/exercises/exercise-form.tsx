"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/field";
import { saveExercise } from "@/lib/actions/exercises";
import { DIFFICULTY_LABELS, MUSCLE_GROUPS, MUSCLE_LABELS } from "@/lib/constants";
import { friendlyError } from "@/lib/errors";
import type { Difficulty, Exercise, MuscleGroup, Tracking } from "@/types";

const number = (value: FormDataEntryValue | null) => (value === null || value === "" ? null : Number(value));
const text = (value: FormDataEntryValue | null) => String(value ?? "");
const lines = (value: FormDataEntryValue | null) => text(value).split("\n");

export function ExerciseForm({ exercise, equipment }: { exercise?: Exercise; equipment: string[] }) {
  const router = useRouter();
  const [tracking, setTracking] = useState<Tracking>(exercise?.tracking ?? "reps");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  // onSubmit rather than action, so a rejected form keeps what was typed.
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    start(async () => {
      setError(null);
      try {
        const result = await saveExercise(exercise?.id ?? null, {
          name: text(form.get("name")),
          muscle_group: form.get("muscle_group") as MuscleGroup,
          secondary_muscles: text(form.get("secondary_muscles")).split(",").map((s) => s.trim().toLowerCase()),
          equipment: text(form.get("equipment")),
          difficulty: form.get("difficulty") as Difficulty,
          tracking,
          description: text(form.get("description")),
          starting_position: text(form.get("starting_position")),
          instructions: lines(form.get("instructions")),
          breathing: text(form.get("breathing")),
          common_mistakes: lines(form.get("common_mistakes")),
          safety_tips: lines(form.get("safety_tips")),
          default_sets: number(form.get("sets")) as number,
          default_reps: tracking === "reps" ? number(form.get("reps")) : null,
          default_duration_seconds: tracking === "time" ? number(form.get("seconds")) : null,
          default_rest_seconds: number(form.get("rest")) as number,
        });
        if (!result.ok) return setError(result.error);
        toast.success(exercise ? "Exercise saved." : "Exercise added. Now add its pictures.");
        router.push(exercise ? `/exercises/${result.data.slug}` : `/exercises/${result.data.slug}/edit#pictures`);
      } catch (e) {
        setError(friendlyError(e));
      }
    });
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <Field label="Name"><Input name="name" defaultValue={exercise?.name} required minLength={2} maxLength={80} /></Field>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label="Muscle group">
          <Select name="muscle_group" defaultValue={exercise?.muscle_group ?? "chest"}>
            {MUSCLE_GROUPS.map((m) => <option key={m} value={m}>{MUSCLE_LABELS[m]}</option>)}
          </Select>
        </Field>
        <Field label="Difficulty">
          <Select name="difficulty" defaultValue={exercise?.difficulty ?? "beginner"}>
            {Object.entries(DIFFICULTY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
        </Field>
        <Field label="Equipment">
          <Input name="equipment" list="equipment-options" defaultValue={exercise?.equipment ?? "Bodyweight"} required maxLength={60} />
          <datalist id="equipment-options">{equipment.map((e) => <option key={e} value={e} />)}</datalist>
        </Field>
        <Field label="Other muscles used" hint="Separate them with commas.">
          <Input name="secondary_muscles" defaultValue={exercise?.secondary_muscles.join(", ")} />
        </Field>
      </div>

      <fieldset className="grid grid-cols-2 gap-5 sm:grid-cols-4">
        <legend className="sr-only">Usual sets, reps and rest</legend>
        <Field label="Measured in">
          <Select value={tracking} onChange={(e) => setTracking(e.target.value as Tracking)}>
            <option value="reps">Reps</option><option value="time">Time</option>
          </Select>
        </Field>
        <Field label="Sets"><Input name="sets" type="number" inputMode="numeric" min={1} max={20} required defaultValue={exercise?.default_sets ?? 3} /></Field>
        {tracking === "reps"
          ? <Field label="Reps"><Input key="reps" name="reps" type="number" inputMode="numeric" min={1} max={200} required defaultValue={exercise?.default_reps ?? 10} /></Field>
          : <Field label="Seconds"><Input key="seconds" name="seconds" type="number" inputMode="numeric" min={5} max={14400} required defaultValue={exercise?.default_duration_seconds ?? 45} /></Field>}
        <Field label="Rest (seconds)"><Input name="rest" type="number" inputMode="numeric" min={0} max={600} required defaultValue={exercise?.default_rest_seconds ?? 60} /></Field>
      </fieldset>

      <Field label="Description"><Textarea name="description" defaultValue={exercise?.description} maxLength={2000} /></Field>
      <Field label="Starting position"><Textarea name="starting_position" defaultValue={exercise?.starting_position} maxLength={2000} /></Field>
      <Field label="Steps" hint="One step per line."><Textarea name="instructions" rows={5} defaultValue={exercise?.instructions.join("\n")} /></Field>
      <Field label="Breathing"><Input name="breathing" defaultValue={exercise?.breathing} maxLength={1000} /></Field>
      <Field label="Common mistakes" hint="One per line."><Textarea name="common_mistakes" defaultValue={exercise?.common_mistakes.join("\n")} /></Field>
      <Field label="Safety tips" hint="One per line."><Textarea name="safety_tips" defaultValue={exercise?.safety_tips.join("\n")} /></Field>
      <FormError>{error}</FormError>
      <Button type="submit" size="lg" loading={pending} className="w-full sm:w-auto">{exercise ? "Save exercise" : "Add exercise"}</Button>
    </form>
  );
}
