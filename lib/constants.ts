import type { Difficulty, ImagePosition, MuscleGroup, WorkoutCategory } from "@/types";

export const APP_NAME = "Gymkellu";

export const CATEGORY_LABELS: Record<WorkoutCategory, string> = {
  push: "Push",
  pull: "Pull",
  legs: "Legs",
  full_body: "Full Body",
  chest: "Chest",
  back: "Back",
  shoulders: "Shoulders",
  biceps: "Biceps",
  triceps: "Triceps",
  core: "Core",
  cardio: "Cardio",
  rest: "Rest Day",
};
export const CATEGORIES = Object.keys(CATEGORY_LABELS) as WorkoutCategory[];

export const MUSCLE_LABELS: Record<MuscleGroup, string> = {
  chest: "Chest",
  back: "Back",
  shoulders: "Shoulders",
  biceps: "Biceps",
  triceps: "Triceps",
  quadriceps: "Quadriceps",
  hamstrings: "Hamstrings",
  glutes: "Glutes",
  calves: "Calves",
  core: "Abs & Core",
  cardio: "Cardio",
};
export const MUSCLE_GROUPS = Object.keys(MUSCLE_LABELS) as MuscleGroup[];

export const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

export const POSITION_LABELS: Record<ImagePosition, string> = {
  start: "Start",
  movement: "Movement",
  finish: "Finish",
  extra: "Extra",
};

export const REST_OPTIONS = [30, 45, 60, 90, 120] as const;
export const MIN_PASSWORD_LENGTH = 8;
export const EXERCISE_BUCKET = "exercise-images";
export const AVATAR_BUCKET = "avatars";
/** Everything the app keeps in this browser starts with this, so logging out can clear it. */
export const STORAGE_PREFIX = "gymkellu:";
