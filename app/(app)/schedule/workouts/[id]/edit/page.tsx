import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { WorkoutEditor } from "@/components/schedule/workout-editor";
import { PageHeader } from "@/components/ui/misc";
import { getExercises } from "@/lib/data/exercises";
import { getMembers, requireAdminPage } from "@/lib/data/member";
import { getWorkout } from "@/lib/data/workouts";

export const metadata: Metadata = { title: "Edit workout" };

export default async function EditWorkoutPage({ params }: PageProps<"/schedule/workouts/[id]/edit">) {
  await requireAdminPage();
  const { id } = await params;
  const [workout, exercises, members] = await Promise.all([getWorkout(id), getExercises(), getMembers()]);
  if (!workout) notFound();
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Edit workout" description={workout.workout_sessions.length > 0 ? "Someone has already started this workout. Their record stays as it was." : undefined} />
      <WorkoutEditor
        date={workout.scheduled_date} assignedTo={workout.assigned_to} exercises={exercises} members={members.map(({ id, name }) => ({ id, name }))}
        workout={{
          id, date: workout.scheduled_date, assignedTo: workout.assigned_to, notes: workout.notes, inPlan: workout.plan_id !== null,
          category: workout.category, title: workout.title,
          exercises: workout.workout_exercises.map(({ exercise_id, sets, reps, duration_seconds, rest_seconds }) => ({ exercise_id, sets, reps, duration_seconds, rest_seconds })),
        }}
      />
    </div>
  );
}
