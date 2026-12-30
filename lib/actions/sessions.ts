"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getMember } from "@/lib/data/member";
import { createClient } from "@/lib/supabase/server";
import type { ActionResult } from "@/types";
import { fail, ok } from "./shared";

export async function startWorkout(workoutId: string): Promise<ActionResult> {
  const { today } = await getMember();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("start_workout", { p_workout: workoutId, p_date: today });
  if (error) return fail(error);
  revalidatePath("/", "layout");
  redirect(`/workout/${data}`);
}

export async function finishWorkout(sessionId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("finish_workout", { p_session: sessionId });
  if (error) return fail(error);
  revalidatePath("/", "layout");
  redirect(`/history/${sessionId}?finished=1`);
}

/** Deletes one of the caller's own sessions with everything recorded in it. */
export async function deleteSession(sessionId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("workout_sessions").delete().eq("id", sessionId).select("id");
  if (error) return fail(error);
  if (!data.length) return fail("That workout was already deleted.");
  revalidatePath("/", "layout");
  return ok(undefined);
}

export async function saveSessionNote(sessionId: string, body: string): Promise<ActionResult> {
  const me = await getMember();
  const text = body.trim().slice(0, 2000);
  const supabase = await createClient();
  const { error } = text
    ? await supabase.from("workout_notes").upsert(
        { session_id: sessionId, user_id: me.id, session_exercise_id: null, body: text },
        { onConflict: "session_id,session_exercise_id" },
      )
    : await supabase.from("workout_notes").delete().eq("session_id", sessionId).is("session_exercise_id", null);
  if (error) return fail(error);
  revalidatePath(`/history/${sessionId}`);
  return ok(undefined);
}
