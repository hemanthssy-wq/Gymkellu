import type { ExerciseImageRow } from "@/types";
import { EXERCISE_BUCKET } from "./constants";
import { SUPABASE_URL } from "./env";

export function exerciseImageUrl(path: string) {
  return `${SUPABASE_URL}/storage/v1/object/public/${EXERCISE_BUCKET}/${path}`;
}

const ORDER = { start: 0, movement: 1, finish: 2, extra: 3 } as const;

export function sortImages<T extends Pick<ExerciseImageRow, "position" | "sort_order">>(images: T[]) {
  return [...images].sort((a, b) => ORDER[a.position] - ORDER[b.position] || a.sort_order - b.sort_order);
}

/** The picture that shows an exercise best at a small size: mid-movement. */
export function thumbnailUrl(images: Pick<ExerciseImageRow, "position" | "sort_order" | "storage_path">[]) {
  const best = images.find((i) => i.position === "movement") ?? sortImages(images)[0];
  return best ? exerciseImageUrl(best.storage_path) : null;
}
