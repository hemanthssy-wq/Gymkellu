// The rules behind the workout screen, kept apart from how it looks.
import type { CardioChoice, SessionDetails, SessionExercise, SetHistory } from "@/lib/data/workouts";
import type { SyncChange } from "@/hooks/use-workout-sync";
import type { MuscleGroup, WeightUnit } from "@/types";
import { fromKg, toKg } from "./units";

/** What is typed in one row. Everything is text until the set is ticked off. */
export type SetRow = { weight: string; amount: string; done: boolean };
export type PlayerExercise = { id: string; exerciseId: string; skipped: boolean; rows: SetRow[]; note: string };

/** Long efforts are typed in minutes, short ones in seconds. */
export const usesMinutes = (e: Pick<SessionExercise, "target_duration_seconds">) => (e.target_duration_seconds ?? 0) >= 300;
export const isTimed = (e: Pick<SessionExercise, "target_duration_seconds">) => e.target_duration_seconds !== null;

/** A longer block of cardio, where the member may do another kind than the plan suggests. */
export const isCardioBlock = (muscleGroup: MuscleGroup, seconds: number | null) => muscleGroup === "cardio" && (seconds ?? 0) >= 300;

/** The planned exercise, or the cardio the member picked instead. */
export function withChoice(e: SessionExercise, exerciseId: string, choices: CardioChoice[]): SessionExercise {
  const choice = exerciseId === e.exercise_id ? undefined : choices.find((c) => c.id === exerciseId);
  return choice ? { ...e, exercise_id: choice.id, exercises: choice } : e;
}

const round = (n: number) => String(Math.round(n * 100) / 100);
const showSeconds = (e: SessionExercise, s: number) => (usesMinutes(e) ? round(s / 60) : String(s));

export function initialRows(e: SessionExercise, last: SetHistory[number] | undefined, unit: WeightUnit): SetRow[] {
  const count = Math.max(e.target_sets, ...e.completed_sets.map((s) => s.set_number));
  return Array.from({ length: count }, (_, i) => {
    const done = e.completed_sets.find((s) => s.set_number === i + 1);
    if (done) {
      return {
        weight: done.weight_kg === null ? "" : String(fromKg(done.weight_kg, unit)),
        amount: done.duration_seconds !== null ? showSeconds(e, done.duration_seconds) : String(done.reps ?? ""),
        done: true,
      };
    }
    // Suggest last time's weight and this workout's target.
    const before = last?.sets[i] ?? last?.sets.at(-1);
    return {
      weight: before?.weight_kg ? String(fromKg(before.weight_kg, unit)) : "",
      amount: isTimed(e) ? showSeconds(e, e.target_duration_seconds!) : String(e.target_reps ?? ""),
      done: false,
    };
  });
}

const parse = (text: string) => {
  const n = Number(text.trim().replace(",", "."));
  return text.trim() === "" || !Number.isFinite(n) || n < 0 ? null : n;
};

/** Checks a row and turns it into a change to save, or says what is wrong. */
export function toChange(e: SessionExercise, row: SetRow, setNumber: number, unit: WeightUnit): SyncChange | string {
  const amount = parse(row.amount);
  const weight = parse(row.weight);
  if (row.weight.trim() && weight === null) return "Enter the weight as a number, or leave it empty.";
  const weight_kg = weight === null ? null : toKg(weight, unit);
  if (weight_kg !== null && weight_kg > 1000) return "That weight looks too high. Check it.";
  const base = { type: "set", exerciseId: e.id, setNumber, weight_kg } as const;

  if (isTimed(e)) {
    const seconds = amount === null ? null : Math.round(usesMinutes(e) ? amount * 60 : amount);
    if (!seconds || seconds > 14400) return "Enter how long you did it for.";
    return { ...base, reps: null, duration_seconds: seconds };
  }
  if (!amount || !Number.isInteger(amount) || amount > 1000) return "Enter how many reps you did.";
  return { ...base, reps: amount, duration_seconds: null };
}

export function initialExercises(session: SessionDetails, history: SetHistory, unit: WeightUnit): PlayerExercise[] {
  return session.session_exercises.map((e) => ({
    id: e.id,
    exerciseId: e.exercise_id,
    skipped: e.status === "skipped",
    rows: initialRows(e, history.find((h) => h.exerciseId === e.exercise_id), unit),
    note: session.workout_notes.find((n) => n.session_exercise_id === e.id)?.body ?? "",
  }));
}

/** Puts changes that never reached the server back on the screen. */
export function applyUnsent(exercises: PlayerExercise[], details: SessionExercise[], changes: SyncChange[], unit: WeightUnit) {
  return exercises.map((exercise, index) => {
    const e = details[index];
    return changes.filter((c) => c.exerciseId === exercise.id).reduce<PlayerExercise>((result, c) => {
      if (c.type === "status") return { ...result, skipped: c.status === "skipped" };
      if (c.type === "exercise") return { ...result, exerciseId: c.choiceId };
      if (c.type === "note") return { ...result, note: c.body };
      const rows = [...result.rows];
      const previous = rows[c.setNumber - 1] ?? { weight: "", amount: "", done: false };
      rows[c.setNumber - 1] = c.type === "unset" ? { ...previous, done: false } : {
        weight: c.weight_kg === null ? "" : String(fromKg(c.weight_kg, unit)),
        amount: c.duration_seconds !== null ? showSeconds(e, c.duration_seconds) : String(c.reps ?? ""),
        done: true,
      };
      return { ...result, rows: rows.filter(Boolean) };
    }, exercise);
  });
}

export const isFinished = (e: PlayerExercise) => e.skipped || e.rows.every((r) => r.done);

export function playerProgress(exercises: PlayerExercise[]) {
  const rows = exercises.filter((e) => !e.skipped).flatMap((e) => e.rows);
  const done = rows.filter((r) => r.done).length;
  return { done, total: rows.length, percent: rows.length ? Math.round((done / rows.length) * 100) : 0 };
}
