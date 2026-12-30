import type { Metadata } from "next";
import { WorkoutEditor } from "@/components/schedule/workout-editor";
import { PageHeader } from "@/components/ui/misc";
import { getExercises } from "@/lib/data/exercises";
import { getMembers, requireAdminPage } from "@/lib/data/member";
import { isIsoDate } from "@/lib/dates";

export const metadata: Metadata = { title: "Add workout" };

export default async function NewWorkoutPage({ searchParams }: PageProps<"/schedule/workouts/new">) {
  const me = await requireAdminPage();
  const [params, exercises, members] = await Promise.all([searchParams, getExercises(), getMembers()]);
  // Added from somebody else's schedule: assume it is meant for them.
  const other = members.find((m) => m.id === params.member && m.id !== me.id);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Add workout" />
      <WorkoutEditor date={isIsoDate(params.date) ? params.date : me.today} assignedTo={other?.id ?? null}
        exercises={exercises} members={members.map(({ id, name }) => ({ id, name }))} />
    </div>
  );
}
