import type { WeightUnit } from "@/types";
import { fromKg } from "./units";
import { formatSeconds } from "./utils";

type RecordedSet = { weight_kg: number | null; reps: number | null; duration_seconds: number | null };

/** "60 kg × 8", "12 reps" or "45 sec" */
export function formatSet(set: RecordedSet, unit: WeightUnit) {
  const weight = set.weight_kg ? `${fromKg(set.weight_kg, unit)} ${unit}` : "";
  if (set.duration_seconds !== null) return [formatSeconds(set.duration_seconds), weight && `at ${weight}`].filter(Boolean).join(" ");
  if (set.reps === null) return weight || "Done";
  return weight ? `${weight} × ${set.reps}` : `${set.reps} reps`;
}

/** "3 × 10" or "3 × 45 sec" */
export function formatTarget(sets: number, reps: number | null, seconds: number | null) {
  return `${sets} × ${seconds !== null ? formatSeconds(seconds) : reps}`;
}
