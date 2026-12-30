import { ArrowLeft, ChevronLeft, ChevronRight, Pencil } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BarChart } from "@/components/bar-chart";
import { FavoriteButton } from "@/components/exercises/favorite-button";
import { ImageViewer } from "@/components/exercises/image-viewer";
import { Instructions } from "@/components/exercises/instructions";
import { Button } from "@/components/ui/button";
import { Card, Stat } from "@/components/ui/card";
import { Badge } from "@/components/ui/misc";
import { RestTimer } from "@/components/workout/rest-timer";
import { DIFFICULTY_LABELS, MUSCLE_LABELS } from "@/lib/constants";
import { getExercise, getFavoriteIds, getSessionOrder } from "@/lib/data/exercises";
import { getMember } from "@/lib/data/member";
import { getSetHistory } from "@/lib/data/workouts";
import { formatDate, relativeDay } from "@/lib/dates";
import { formatSet } from "@/lib/format-set";
import { fromKg } from "@/lib/units";
import { formatSeconds } from "@/lib/utils";
import type { MuscleGroup } from "@/types";

export async function generateMetadata({ params }: PageProps<"/exercises/[slug]">): Promise<Metadata> {
  return { title: (await getExercise((await params).slug))?.name ?? "Exercise" };
}

const capitalise = (s: string) => MUSCLE_LABELS[s as MuscleGroup] ?? s[0].toUpperCase() + s.slice(1);

export default async function ExercisePage({ params, searchParams }: PageProps<"/exercises/[slug]">) {
  const [{ slug }, { session }, me] = await Promise.all([params, searchParams, getMember()]);
  const exercise = await getExercise(slug);
  if (!exercise) notFound();
  const sessionId = typeof session === "string" && /^[0-9a-f-]{36}$/.test(session) ? session : null;
  const [favorites, order, history] = await Promise.all([
    getFavoriteIds(),
    sessionId ? getSessionOrder(sessionId) : [],
    getSetHistory([exercise.id], me.today),
  ]);

  // Opened from an active workout: use its targets and offer previous and next.
  const at = order.findIndex((e) => e.slug === slug);
  const target = order[at];
  const sets = target?.target_sets ?? exercise.default_sets;
  const reps = target ? target.target_reps : exercise.default_reps;
  const seconds = target ? target.target_duration_seconds : exercise.default_duration_seconds;
  const rest = target?.rest_seconds ?? exercise.default_rest_seconds;

  const heaviest = history.slice(0, 8).reverse().map((h) => {
    const kg = Math.max(...h.sets.map((s) => s.weight_kg ?? 0));
    const value = fromKg(kg, me.weightUnit);
    return { label: formatDate(h.date, { day: "numeric", month: "short" }), detail: `on ${formatDate(h.date, { day: "numeric", month: "short" })}`, value, display: `${value} ${me.weightUnit}` };
  });

  return (
    <>
      <div className="mb-4 flex min-h-11 items-center justify-between">
        <Button asChild variant="ghost" className="-ml-3">
          <Link href={at >= 0 ? `/workout/${sessionId}?at=${at}` : "/exercises"}><ArrowLeft aria-hidden /> {at >= 0 ? "Back to workout" : "Exercises"}</Link>
        </Button>
        {me.role === "admin" && <Button asChild variant="secondary" size="sm"><Link href={`/exercises/${slug}/edit`}><Pencil aria-hidden /> Edit</Link></Button>}
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:gap-10">
        <div className="space-y-4 md:sticky md:top-10 md:self-start">
          <ImageViewer key={exercise.id} name={exercise.name} images={exercise.exercise_images} />
        </div>
        <div>
          <div className="flex items-start justify-between gap-3">
            <h1 className="display text-3xl sm:text-4xl">{exercise.name}</h1>
            <FavoriteButton exerciseId={exercise.id} name={exercise.name} favorite={favorites.includes(exercise.id)} className="-mt-1 shrink-0 bg-surface" />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Badge tone="lime">{MUSCLE_LABELS[exercise.muscle_group]}</Badge>
            <Badge>{exercise.equipment}</Badge>
            <Badge>{DIFFICULTY_LABELS[exercise.difficulty]}</Badge>
            {exercise.is_archived && <Badge tone="coral">Hidden from the library</Badge>}
          </div>
          <p className="mt-4 leading-relaxed text-muted">{exercise.description}</p>
          {exercise.secondary_muscles.length > 0 && (
            <p className="mt-2 text-sm text-muted">Also works: {exercise.secondary_muscles.map(capitalise).join(", ")}</p>
          )}

          <Card className="my-6 grid grid-cols-3 gap-3">
            <Stat label="Sets" value={sets} />
            <Stat label={seconds !== null ? "Time" : "Reps"} value={seconds !== null ? formatSeconds(seconds) : reps} />
            <Stat label="Rest" value={rest ? formatSeconds(rest) : "None"} />
          </Card>

          <Instructions exercise={exercise} />
          <div className="mt-8"><RestTimer initial={target ? rest : rest || me.defaultRest} /></div>

          {history.length > 0 && (
            <Card className="mt-6">
              {heaviest.some((h) => h.value > 0) && heaviest.length > 1 && <div className="mb-5"><BarChart title="Heaviest set" bars={heaviest} /></div>}
              <h2 className="font-semibold">Your last sets</h2>
              <ul className="mt-2 divide-y divide-line">
                {history.slice(0, 3).map((h, i) => (
                  <li key={i} className="flex justify-between gap-4 py-2.5 text-sm">
                    <span className="shrink-0 text-muted">{relativeDay(h.date, me.today)}</span>
                    <span className="text-right">{h.sets.map((s) => formatSet(s, me.weightUnit)).join(", ")}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>

      {at >= 0 && (
        <nav aria-label="Exercises in this workout" className="mt-8 grid grid-cols-2 gap-3">
          {order[at - 1] ? (
            <Button asChild variant="secondary" size="lg" className="justify-start px-4">
              <Link href={`/exercises/${order[at - 1].slug}?session=${sessionId}`}><ChevronLeft aria-hidden /> <span className="truncate">{order[at - 1].name}</span></Link>
            </Button>
          ) : <span />}
          {order[at + 1] && (
            <Button asChild variant="secondary" size="lg" className="justify-end px-4">
              <Link href={`/exercises/${order[at + 1].slug}?session=${sessionId}`}><span className="truncate">{order[at + 1].name}</span> <ChevronRight aria-hidden /></Link>
            </Button>
          )}
        </nav>
      )}
    </>
  );
}
