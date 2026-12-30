"use client";

import { Heart } from "lucide-react";
import { useOptimistic, useTransition } from "react";
import { toast } from "sonner";
import { toggleFavorite } from "@/lib/actions/exercises";
import { friendlyError } from "@/lib/errors";
import { cn } from "@/lib/utils";

export function FavoriteButton({ exerciseId, name, favorite, className }: {
  exerciseId: string; name: string; favorite: boolean; className?: string;
}) {
  const [shown, setShown] = useOptimistic(favorite);
  const [, start] = useTransition();
  return (
    <button
      type="button" aria-pressed={shown} aria-label={`Favorite ${name}`}
      onClick={() => start(async () => {
        setShown(!shown);
        try {
          const result = await toggleFavorite(exerciseId, !shown);
          if (!result.ok) toast.error(result.error);
        } catch (error) {
          toast.error(friendlyError(error));
        }
      })}
      className={cn("grid size-11 place-items-center rounded-full transition-transform active:scale-90", className)}
    >
      <Heart className={cn("size-5", shown && "animate-pop text-lime")} fill={shown ? "currentColor" : "none"} aria-hidden />
    </button>
  );
}
