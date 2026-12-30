import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { WorkoutPlayer } from "@/components/workout/workout-player";
import { getMember } from "@/lib/data/member";
import { getSession, getSetHistory } from "@/lib/data/workouts";

export const metadata: Metadata = { title: "Workout" };

export default async function ActiveWorkoutPage({ params, searchParams }: PageProps<"/workout/[id]">) {
  const [{ id }, { at }, me] = await Promise.all([params, searchParams, getMember()]);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const session = await getSession(id);
  if (!session || session.user_id !== me.id || !session.session_exercises.length) notFound();
  if (session.status === "completed") redirect(`/history/${id}`);

  const history = await getSetHistory(session.session_exercises.map((e) => e.exercise_id), me.today, id);
  const index = Number(at);
  const startAt = typeof at === "string" && Number.isInteger(index) && index >= 0 && index < session.session_exercises.length ? index : null;
  return <WorkoutPlayer key={id} session={session} history={history} unit={me.weightUnit} today={me.today} startAt={startAt} />;
}
