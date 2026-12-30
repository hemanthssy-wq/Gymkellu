import { Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { ExerciseLibrary } from "@/components/exercises/library";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/misc";
import { getExercises, getFavoriteIds } from "@/lib/data/exercises";
import { getMember } from "@/lib/data/member";

export const metadata: Metadata = { title: "Exercises" };

export default async function ExercisesPage() {
  const me = await getMember();
  const isAdmin = me.role === "admin";
  const [exercises, favorites, hidden] = await Promise.all([
    getExercises(), getFavoriteIds(), isAdmin ? getExercises({ archived: true }) : [],
  ]);
  return (
    <>
      <PageHeader title="Exercises" action={isAdmin && <Button asChild><Link href="/exercises/new"><Plus aria-hidden /> Add exercise</Link></Button>} />
      <ExerciseLibrary exercises={exercises} favorites={favorites} />
      {hidden.length > 0 && (
        <details className="mt-10 rounded-card border border-line bg-surface p-4">
          <summary className="font-semibold">Hidden exercises ({hidden.length})</summary>
          <ul className="mt-3 space-y-1">
            {hidden.map((e) => <li key={e.id}><Link href={`/exercises/${e.slug}/edit`} className="block rounded-lg p-2 hover:bg-raised">{e.name}</Link></li>)}
          </ul>
        </details>
      )}
    </>
  );
}
