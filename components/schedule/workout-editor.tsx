"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FormError, Input, Textarea } from "@/components/ui/field";
import { saveWorkout } from "@/lib/actions/schedule";
import { friendlyError } from "@/lib/errors";
import { defaultTitle, nextKey, toPayload, type DayDraft } from "@/lib/workout-draft";
import type { ExerciseSummary, PrescribedExercise, WorkoutCategory } from "@/types";
import { AssigneeSelect, DayFields } from "./day-fields";

type Existing = {
  id: string; date: string; assignedTo: string | null; notes: string; inPlan: boolean;
  category: WorkoutCategory; title: string; exercises: PrescribedExercise[];
};

export function WorkoutEditor({ workout, date: initialDate, assignedTo: initialAssignee, exercises, members }: {
  workout?: Existing; date: string; assignedTo: string | null; exercises: ExerciseSummary[]; members: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [date, setDate] = useState(workout?.date ?? initialDate);
  const [assignedTo, setAssignedTo] = useState(workout ? workout.assignedTo : initialAssignee);
  const [notes, setNotes] = useState(workout?.notes ?? "");
  const [laterWeeks, setLaterWeeks] = useState(false);
  const [day, setDay] = useState<DayDraft>(() => workout
    ? { category: workout.category, title: workout.title, exercises: workout.exercises.map((e) => ({ ...e, key: nextKey() })) }
    : { category: "full_body", title: defaultTitle("full_body"), exercises: [] });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    start(async () => {
      setError(null);
      try {
        const result = await saveWorkout({ id: workout?.id ?? null, assignedTo, date, notes, laterWeeks, day: toPayload(day) });
        if (!result.ok) return setError(result.error);
        toast.success("Workout saved.");
        router.push(`/schedule/workouts/${result.data.id}`);
      } catch (e) {
        setError(friendlyError(e));
      }
    });
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <Card className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label="Date"><Input type="date" value={date} required onChange={(e) => setDate(e.target.value)} /></Field>
        <AssigneeSelect value={assignedTo} onChange={setAssignedTo} members={members} />
      </Card>
      <Card><DayFields day={day} onChange={setDay} exercises={exercises} /></Card>
      <Card>
        <Field label="Note for the workout" hint="Optional. Shown before and during the workout.">
          <Textarea value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} />
        </Field>
      </Card>
      {workout?.inPlan && (
        <label className="flex min-h-11 items-center gap-3 rounded-xl px-1">
          <input type="checkbox" className="size-5 accent-lime" checked={laterWeeks} onChange={(e) => setLaterWeeks(e.target.checked)} />
          <span>Make the same change in later weeks of this plan <span className="text-muted">(not the date or person)</span></span>
        </label>
      )}
      <FormError>{error}</FormError>
      <Button type="submit" size="lg" className="w-full" loading={pending}>Save workout</Button>
    </form>
  );
}
