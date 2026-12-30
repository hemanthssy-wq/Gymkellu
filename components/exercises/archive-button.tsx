"use client";

import { Eye, EyeOff } from "lucide-react";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { setExerciseArchived } from "@/lib/actions/exercises";

export function ArchiveButton({ id, archived }: { id: string; archived: boolean }) {
  return archived ? (
    <ConfirmButton variant="secondary" title="Show this exercise again?" description="It will be back in the library and in the planner."
      confirmLabel="Show" success="Exercise is visible again." action={() => setExerciseArchived(id, false)}><Eye aria-hidden /> Show in library</ConfirmButton>
  ) : (
    <ConfirmButton variant="secondary" title="Hide this exercise?" description="It leaves the library and the planner. Planned and past workouts keep it, and you can show it again from this page."
      confirmLabel="Hide" success="Exercise hidden." action={() => setExerciseArchived(id, true)}><EyeOff aria-hidden /> Hide</ConfirmButton>
  );
}
