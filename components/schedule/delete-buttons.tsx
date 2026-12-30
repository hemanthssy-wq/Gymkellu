"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { deletePlan, deleteWorkout } from "@/lib/actions/schedule";

export function DeletePlanButton({ id, name, children }: { id: string; name: string; children: ReactNode }) {
  return (
    <ConfirmButton variant="ghost" size="icon" aria-label={`Delete ${name}`} title={`Delete “${name}”?`}
      description="Its workouts from today on are removed from the schedule. Past and started workouts stay."
      confirmLabel="Delete" success="Plan deleted." action={() => deletePlan(id)}>{children}</ConfirmButton>
  );
}

export function DeleteWorkoutButton({ id, date }: { id: string; date: string }) {
  const router = useRouter();
  return (
    <ConfirmButton variant="secondary" title="Delete this workout?" description="It is removed from the schedule. This can't be undone."
      confirmLabel="Delete" success="Workout deleted." action={() => deleteWorkout(id)} onDone={() => router.push(`/schedule?date=${date}`)}><Trash2 aria-hidden /> Delete</ConfirmButton>
  );
}
