import type { Metadata } from "next";
import { ExerciseForm } from "@/components/exercises/exercise-form";
import { PageHeader } from "@/components/ui/misc";
import { getExercises } from "@/lib/data/exercises";
import { requireAdminPage } from "@/lib/data/member";

export const metadata: Metadata = { title: "Add exercise" };

export default async function NewExercisePage() {
  await requireAdminPage();
  const exercises = await getExercises();
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Add exercise" description="You can upload its pictures after saving." />
      <ExerciseForm equipment={[...new Set(exercises.map((e) => e.equipment))].sort()} />
    </div>
  );
}
