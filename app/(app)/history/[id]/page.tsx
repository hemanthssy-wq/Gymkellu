import { ArrowLeft, Flame, PartyPopper } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ExerciseImage } from "@/components/exercises/exercise-image";
import { DeleteSessionButton, SessionNote } from "@/components/workout/session-actions";
import { Button } from "@/components/ui/button";
import { Card, SectionTitle, Stat } from "@/components/ui/card";
import { Badge } from "@/components/ui/misc";
import { CATEGORY_LABELS } from "@/lib/constants";
import { getMember } from "@/lib/data/member";
import { getSchedule, getSession, HISTORY_DAYS } from "@/lib/data/workouts";
import { addDays, formatDate } from "@/lib/dates";
import { formatSet } from "@/lib/format-set";
import { thumbnailUrl } from "@/lib/images";
import { formatVolume } from "@/lib/units";
import { formatDuration } from "@/lib/utils";
import { currentStreak } from "@/lib/workout-logic";

export const metadata: Metadata = { title: "Workout summary" };

export default async function SummaryPage({ params, searchParams }: PageProps<"/history/[id]">) {
  const [{ id }, { finished }, me] = await Promise.all([params, searchParams, getMember()]);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const session = await getSession(id);
  if (!session || session.user_id !== me.id) notFound();
  if (session.status === "in_progress") redirect(`/workout/${id}`);

  const justFinished = finished === "1";
  const streak = justFinished ? currentStreak(me.id, await getSchedule(addDays(me.today, -HISTORY_DAYS), me.today), me.today) : 0;
  const note = session.workout_notes.find((n) => n.session_exercise_id === null)?.body ?? "";

  return (
    <div className="mx-auto max-w-3xl">
      <Button asChild variant="ghost" className="mb-4 -ml-3"><Link href={justFinished ? "/" : "/history"}><ArrowLeft aria-hidden /> {justFinished ? "Home" : "History"}</Link></Button>
      {justFinished && (
        <Card className="mb-6 flex items-center gap-4 border-lime/40 bg-lime-dim">
          <PartyPopper className="size-8 shrink-0 animate-pop text-lime" aria-hidden />
          <div>
            <p className="text-lg font-semibold">Workout done, well played!</p>
            {streak > 1 && <p className="flex items-center gap-1.5 text-muted"><Flame className="size-4 text-lime" aria-hidden /> That&apos;s {streak} workouts in a row.</p>}
          </div>
        </Card>
      )}
      <Badge tone="lime">{CATEGORY_LABELS[session.category]}</Badge>
      <h1 className="display mt-3 text-3xl sm:text-4xl">{session.title}</h1>
      <p className="mt-2 text-muted">{formatDate(session.workout_date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>

      <Card className="mt-6 grid grid-cols-2 gap-5 sm:grid-cols-4">
        <Stat label="Duration" value={formatDuration(session.duration_seconds)} />
        <Stat label="Exercises" value={<>{session.exercises_completed}<span className="text-muted">/{session.exercises_total}</span></>} />
        <Stat label="Sets" value={session.sets_completed} />
        <Stat label="Volume" value={session.total_volume_kg > 0 ? formatVolume(session.total_volume_kg, me.weightUnit) : "–"} hint={session.total_volume_kg > 0 ? "weight × reps" : "no weights recorded"} />
      </Card>

      <section className="mt-8">
        <SectionTitle>What you did</SectionTitle>
        <ul className="space-y-3">
          {session.session_exercises.map((e) => {
            const exerciseNote = session.workout_notes.find((n) => n.session_exercise_id === e.id)?.body;
            return (
              <li key={e.id}>
                <Card className="flex gap-4 p-3 sm:p-3">
                  <ExerciseImage compact src={thumbnailUrl(e.exercises.exercise_images)} alt="" className="size-16 shrink-0 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <Link href={`/exercises/${e.exercises.slug}`} className="font-semibold hover:underline">{e.exercises.name}</Link>
                    {e.completed_sets.length ? (
                      <ol className="mt-1.5 flex flex-wrap gap-1.5">
                        {e.completed_sets.map((s) => <li key={s.set_number} className="rounded-lg bg-raised px-2 py-1 text-sm">{formatSet(s, me.weightUnit)}</li>)}
                      </ol>
                    ) : <p className="mt-1 text-sm text-muted">Skipped</p>}
                    {exerciseNote && <p className="mt-2 text-sm whitespace-pre-line text-muted">{exerciseNote}</p>}
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="mt-8">
        <SessionNote sessionId={id} initial={note} />
      </section>
      <div className="mt-10"><DeleteSessionButton sessionId={id} /></div>
    </div>
  );
}
