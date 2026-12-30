"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { STORAGE_PREFIX } from "@/lib/constants";
import { isNetworkError } from "@/lib/errors";
import { createClient } from "@/lib/supabase/browser";

export type SyncChange =
  | { type: "set"; exerciseId: string; setNumber: number; weight_kg: number | null; reps: number | null; duration_seconds: number | null }
  | { type: "unset"; exerciseId: string; setNumber: number }
  | { type: "status"; exerciseId: string; status: "pending" | "skipped" }
  | { type: "exercise"; exerciseId: string; choiceId: string }
  | { type: "note"; exerciseId: string | null; body: string };

export type SyncState = "saved" | "saving" | "offline";

const RETRY_MS = 5000;
const keyOf = (c: SyncChange) =>
  c.type === "set" || c.type === "unset" ? `set:${c.exerciseId}:${c.setNumber}` : `${c.type}:${c.exerciseId}`;

async function send(change: SyncChange, sessionId: string, userId: string) {
  const db = createClient();
  switch (change.type) {
    case "set": {
      const { exerciseId, setNumber, weight_kg, reps, duration_seconds } = change;
      return db.from("completed_sets").upsert(
        { session_exercise_id: exerciseId, session_id: sessionId, user_id: userId, set_number: setNumber, weight_kg, reps, duration_seconds },
        { onConflict: "session_exercise_id,set_number" },
      );
    }
    case "unset":
      return db.from("completed_sets").delete().eq("session_exercise_id", change.exerciseId).eq("set_number", change.setNumber);
    case "status":
      return db.from("session_exercises").update({ status: change.status }).eq("id", change.exerciseId);
    case "exercise":
      return db.from("session_exercises").update({ exercise_id: change.choiceId }).eq("id", change.exerciseId);
    case "note":
      if (change.body) {
        return db.from("workout_notes").upsert(
          { session_id: sessionId, user_id: userId, session_exercise_id: change.exerciseId, body: change.body },
          { onConflict: "session_id,session_exercise_id" },
        );
      }
      return change.exerciseId
        ? db.from("workout_notes").delete().eq("session_exercise_id", change.exerciseId)
        : db.from("workout_notes").delete().eq("session_id", sessionId).is("session_exercise_id", null);
  }
}

/** Changes a previous visit could not send, for example because the gym has no signal. */
export function readUnsent(sessionId: string): SyncChange[] {
  try {
    return JSON.parse(localStorage.getItem(`${STORAGE_PREFIX}sync:${sessionId}`) ?? "[]");
  } catch {
    return [];
  }
}

/**
 * Saves changes one at a time, in order, and keeps trying when the connection
 * drops. Unsent changes are also kept on the device, so closing the app is safe.
 */
export function useWorkoutSync(sessionId: string, userId: string) {
  const [state, setState] = useState<SyncState>("saved");
  const pending = useRef(new Map<string, SyncChange>());
  const running = useRef<Promise<boolean> | null>(null);
  const retry = useRef<ReturnType<typeof setTimeout>>(undefined);
  const storageKey = `${STORAGE_PREFIX}sync:${sessionId}`;

  const remember = useCallback(() => {
    if (pending.current.size) localStorage.setItem(storageKey, JSON.stringify([...pending.current.values()]));
    else localStorage.removeItem(storageKey);
  }, [storageKey]);

  /** Resolves to true once everything is saved. */
  const flush = useCallback((): Promise<boolean> => {
    clearTimeout(retry.current);
    running.current ??= (async () => {
      if (pending.current.size) setState("saving");
      while (pending.current.size) {
        const [key, change] = pending.current.entries().next().value!;
        const result = await send(change, sessionId, userId).then((r) => r, (error: unknown) => ({ error, status: 0 }));
        if (result.error) {
          if (!navigator.onLine || isNetworkError({ ...(result.error as object), status: result.status })) {
            setState("offline");
            return false;
          }
          console.error("Could not save a change:", result.error);
          toast.error("One change couldn't be saved. Check your sets, or reload the page.");
        }
        // A newer change to the same set may have arrived while this one was on its way.
        if (pending.current.get(key) === change) pending.current.delete(key);
        remember();
      }
      setState("saved");
      return true;
    })().finally(() => { running.current = null; });
    return running.current;
  }, [sessionId, userId, remember]);

  /** Saves in the background, trying again until it works. */
  const flushSoon = useCallback(() => {
    const attempt = () => {
      void flush().then((saved) => {
        if (!saved) retry.current = setTimeout(attempt, RETRY_MS);
      });
    };
    attempt();
  }, [flush]);

  const save = useCallback((change: SyncChange) => {
    const key = keyOf(change);
    pending.current.delete(key);
    pending.current.set(key, change);
    remember();
    flushSoon();
  }, [remember, flushSoon]);

  useEffect(() => {
    for (const change of readUnsent(sessionId)) {
      const key = keyOf(change);
      if (!pending.current.has(key)) pending.current.set(key, change);
    }
    if (pending.current.size) flushSoon();
    window.addEventListener("online", flushSoon);
    return () => {
      window.removeEventListener("online", flushSoon);
      clearTimeout(retry.current);
    };
  }, [sessionId, flushSoon]);

  const forget = useCallback(() => {
    pending.current.clear();
    remember();
  }, [remember]);

  return { state, save, flush, forget };
}
