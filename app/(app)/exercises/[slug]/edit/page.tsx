import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArchiveButton } from "@/components/exercises/archive-button";
import { ExerciseForm } from "@/components/exercises/exercise-form";
import { ImageManager } from "@/components/exercises/image-manager";
import { Button } from "@/components/ui/button";
import { SectionTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/misc";
import { getExercise, getExercises } from "@/lib/data/exercises";
import { requireAdminPage } from "@/lib/data/member";

export const metadata: Metadata = { title: "Edit exercise" };

export default async function EditExercisePage({ params }: PageProps<"/exercises/[slug]/edit">) {
  await requireAdminPage();
  const [exercise, all] = await Promise.all([getExercise((await params).slug), getExercises()]);
  if (!exercise) notFound();
  const others = all.map(({ id, name }) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  return (
    <>
      <Button asChild variant="ghost" className="mb-4 -ml-3"><Link href={`/exercises/${exercise.slug}`}><ArrowLeft aria-hidden /> {exercise.name}</Link></Button>
      <PageHeader title="Edit exercise" action={<ArchiveButton id={exercise.id} archived={exercise.is_archived} />} />
      <section id="pictures" aria-labelledby="pictures-title">
        <SectionTitle id="pictures-title">Pictures</SectionTitle>
        <ImageManager exerciseId={exercise.id} name={exercise.name} images={exercise.exercise_images} exercises={others} />
      </section>
      <section className="mt-10 max-w-2xl" aria-labelledby="details-title">
        <SectionTitle id="details-title">Details</SectionTitle>
        <ExerciseForm key={exercise.updated_at} exercise={exercise} equipment={[...new Set(all.map((e) => e.equipment))].sort()} />
      </section>
    </>
  );
}
