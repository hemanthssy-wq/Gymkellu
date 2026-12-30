"use client";

import { Play } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { startWorkout } from "@/lib/actions/sessions";
import { friendlyError } from "@/lib/errors";

export function StartWorkoutButton({ workoutId, label = "Start workout", className }: {
  workoutId: string; label?: string; className?: string;
}) {
  const [pending, start] = useTransition();
  return (
    <Button
      size="lg" loading={pending} className={className}
      onClick={() => start(async () => {
        try {
          const result = await startWorkout(workoutId);
          if (result && !result.ok) toast.error(result.error);
        } catch (error) {
          if (typeof (error as { digest?: unknown })?.digest === "string") throw error;
          toast.error(friendlyError(error));
        }
      })}
    >
      {!pending && <Play fill="currentColor" aria-hidden />} {label}
    </Button>
  );
}
