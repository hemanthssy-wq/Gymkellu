import { ArrowLeft, Clock, ListChecks, Moon, Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ExerciseImage } from "@/components/exercises/exercise-image";
import { DeleteWorkoutButton } from "@/components/schedule/delete-buttons";
import { ShiftDay } from "@/components/schedule/shift-day";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Badge, EmptyState } from "@/components/ui/misc";
import { StartWorkoutButton } from "@/components/workout/start-button";
import { CATEGORY_LABELS, MUSCLE_LABELS } from "@/lib/constants";
import { getMember, getMembers } from "@/lib/data/member";
import { getWorkout } from "@/lib/data/workouts";
import { formatDate } from "@/lib/dates";
import { formatTarget } from "@/lib/format-set";
import { formatSeconds, plural } from "@/lib/utils";
import { estimateMinutes, statusOf } from "@/lib/workout-logic";
import { isCardioBlock } from "@/lib/workout-player";

export const metadata: Metadata = { title: "Workout" };

export default async function WorkoutPage({ params }: PageProps<"/schedule/workouts/[id]">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [me, members, workout] = await Promise.all([getMember(), getMembers(), getWorkout(id)]);
  if (!workout) notFound();

  const isRest = workout.category === "rest";
  const forMe = !workout.assigned_to || workout.assigned_to === me.id;
  const session = workout.workout_sessions.find((s) => s.user_id === me.id);
  const status = statusOf(workout, forMe ? me.id : workout.assigned_to!, me.today);
  const finishedBy = members.filter((m) => workout.workout_sessions.some((s) => s.user_id === m.id && s.status === "completed"));

  return (
    <div className="mx-auto max-w-3xl">
      <Button asChild variant="ghost" className="mb-4 -ml-3"><Link href={`/schedule?date=${workout.scheduled_date}`}><ArrowLeft aria-hidden /> Schedule</Link></Button>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="lime">{CATEGORY_LABELS[workout.category]}</Badge>
        {!isRest && <StatusBadge status={status} />}
        <Badge>{workout.assigned_to ? `Personal: ${members.find((m) => m.id === workout.assigned_to)?.name ?? "former member"}` : "Shared"}</Badge>
      </div>
      <h1 className="display mt-3 text-3xl sm:text-4xl">{workout.title}</h1>
      <p className="mt-2 text-muted">{formatDate(workout.scheduled_date, { weekday: "long", day: "numeric", month: "long" })}{workout.workout_plans && ` · ${workout.workout_plans.name}`}</p>
      {!isRest && (
        <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-muted">
          <span className="flex items-center gap-1.5"><ListChecks className="size-4" aria-hidden /> {plural(workout.workout_exercises.length, "exercise")}</span>
          <span className="flex items-center gap-1.5"><Clock className="size-4" aria-hidden /> about {estimateMinutes(workout.workout_exercises)} min</span>
        </p>
      )}
      {workout.notes && <p className="mt-4 rounded-xl bg-surface p-4 whitespace-pre-line">{workout.notes}</p>}

      <div className="mt-6 space-y-3">
        {forMe && !isRest && workout.workout_exercises.length > 0 && (
          session
            ? <Button asChild size="lg" className="w-full"><Link href={session.status === "completed" ? `/history/${session.id}` : `/workout/${session.id}`}>{session.status === "completed" ? "See your summary" : "Continue workout"}</Link></Button>
            : <StartWorkoutButton workoutId={workout.id} className="w-full"
                label={workout.scheduled_date === me.today ? "Start Today's Workout" : workout.scheduled_date < me.today ? "Catch up on this workout" : "Start this workout early"} />
        )}
        <ShiftDay workoutId={id} redirectToSchedule />
        {me.role === "admin" && (
          <div className="grid grid-cols-2 gap-3">
            <Button asChild variant="secondary"><Link href={`/schedule/workouts/${id}/edit`}><Pencil aria-hidden /> Edit or move</Link></Button>
            <DeleteWorkoutButton id={id} date={workout.scheduled_date} />
          </div>
        )}
      </div>
      {finishedBy.length > 0 && <p className="mt-4 text-sm text-muted">Finished by {finishedBy.map((m) => (m.id === me.id ? "you" : m.name)).join(", ")}</p>}

      {isRest ? <div className="mt-8"><EmptyState icon={Moon} title="Rest day">Recovery is part of the plan.</EmptyState></div> : (
        <ol className="mt-8 divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
          {workout.workout_exercises.map((e) => (
            <li key={e.id}>
              <Link href={`/exercises/${e.slug}`} className="flex items-center gap-4 p-3 transition-colors hover:bg-raised">
                <ExerciseImage compact src={e.thumbnail} alt="" className="size-16 rounded-xl" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold">{e.name}</span>
                  <span className="block text-sm text-muted">{MUSCLE_LABELS[e.muscle_group]} · {isCardioBlock(e.muscle_group, e.duration_seconds) ? "or any other cardio you like" : e.equipment}</span>
                </span>
                <span className="text-right text-sm">
                  <span className="block font-semibold">{formatTarget(e.sets, e.reps, e.duration_seconds)}</span>
                  {e.rest_seconds > 0 && <span className="block text-muted">{formatSeconds(e.rest_seconds)} rest</span>}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
