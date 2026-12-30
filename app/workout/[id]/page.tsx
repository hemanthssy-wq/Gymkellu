import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { WorkoutPlayer } from "@/components/workout/workout-player";
import { getMember } from "@/lib/data/member";
import { getCardioChoices, getSession, getSetHistory } from "@/lib/data/workouts";
import { isCardioBlock } from "@/lib/workout-player";

export const metadata: Metadata = { title: "Workout" };

export default async function ActiveWorkoutPage({ params, searchParams }: PageProps<"/workout/[id]">) {
  const [{ id }, { at }, me] = await Promise.all([params, searchParams, getMember()]);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const session = await getSession(id);
  if (!session || session.user_id !== me.id || !session.session_exercises.length) notFound();
  if (session.status === "completed") redirect(`/history/${id}`);

  const hasCardio = session.session_exercises.some((e) => isCardioBlock(e.exercises.muscle_group, e.target_duration_seconds));
  const cardioChoices = hasCardio ? await getCardioChoices() : [];
  const exerciseIds = [...session.session_exercises.map((e) => e.exercise_id), ...cardioChoices.map((c) => c.id)];
  const history = await getSetHistory([...new Set(exerciseIds)], me.today, id);
  const index = Number(at);
  const startAt = typeof at === "string" && Number.isInteger(index) && index >= 0 && index < session.session_exercises.length ? index : null;
  return <WorkoutPlayer key={id} session={session} history={history} cardioChoices={cardioChoices} unit={me.weightUnit} today={me.today} startAt={startAt} />;
}
