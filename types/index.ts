import type { Database } from "./database";

type Tables = Database["public"]["Tables"];
type Enums = Database["public"]["Enums"];

export type Role = Enums["group_role"];
export type MuscleGroup = Enums["muscle_group"];
export type Difficulty = Enums["difficulty"];
export type Tracking = Enums["tracking_type"];
export type ImagePosition = Enums["image_position"];
export type WorkoutCategory = Enums["workout_category"];
export type WeightUnit = "kg" | "lb";

export type Exercise = Tables["exercises"]["Row"];
export type ExerciseImageRow = Pick<
  Tables["exercise_images"]["Row"],
  "id" | "storage_path" | "position" | "sort_order" | "alt_text"
>;
export type ExerciseWithImages = Exercise & { exercise_images: ExerciseImageRow[] };

/** The light version used in lists and pickers. */
export type ExerciseSummary = Pick<
  Exercise,
  | "id" | "slug" | "name" | "muscle_group" | "equipment" | "difficulty" | "tracking"
  | "default_sets" | "default_reps" | "default_duration_seconds" | "default_rest_seconds"
> & { thumbnail: string | null };

export type MemberProfile = {
  id: string;
  name: string;
  role: Role;
  avatarUrl: string | null;
};

/** The signed-in member, plus the date where they are. */
export type CurrentMember = MemberProfile & {
  groupId: string;
  groupName: string;
  maxMembers: number;
  weightUnit: WeightUnit;
  defaultRest: number;
  avatarPath: string | null;
  today: string;
};

export type SessionSummary = Pick<
  Tables["workout_sessions"]["Row"],
  | "id" | "user_id" | "title" | "category" | "workout_date" | "status" | "completed_at"
  | "duration_seconds" | "exercises_total" | "exercises_completed" | "sets_completed" | "total_volume_kg"
>;

/** A dated workout together with everybody's sessions for it. */
export type ScheduledWorkout = Pick<
  Tables["scheduled_workouts"]["Row"],
  "id" | "scheduled_date" | "assigned_to" | "category" | "title" | "plan_id"
> & { workout_sessions: { id: string; user_id: string; status: Enums["session_status"] }[] };

/** One line of a workout while an admin is editing it. */
export type PrescribedExercise = {
  exercise_id: string;
  sets: number;
  reps: number | null;
  duration_seconds: number | null;
  rest_seconds: number;
};

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string };
