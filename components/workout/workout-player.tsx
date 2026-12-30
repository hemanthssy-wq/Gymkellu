"use client";

import { BookOpen, Check, ChevronLeft, ChevronRight, CloudOff, Flag, List, LoaderCircle, SkipForward, Undo2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { ImageViewer } from "@/components/exercises/image-viewer";
import { Instructions } from "@/components/exercises/instructions";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Select, Textarea } from "@/components/ui/field";
import { Badge, Progress } from "@/components/ui/misc";
import { useWakeLock } from "@/hooks/use-wake-lock";
import { readUnsent, useWorkoutSync, type SyncState } from "@/hooks/use-workout-sync";
import { deleteSession, finishWorkout } from "@/lib/actions/sessions";
import { MUSCLE_LABELS, REST_OPTIONS } from "@/lib/constants";
import type { CardioChoice, SessionDetails, SetHistory } from "@/lib/data/workouts";
import { relativeDay } from "@/lib/dates";
import { friendlyError } from "@/lib/errors";
import { formatSet, formatTarget } from "@/lib/format-set";
import { sortImages } from "@/lib/images";
import { cn, formatClock, plural } from "@/lib/utils";
import { applyUnsent, initialExercises, isCardioBlock, isFinished, playerProgress, toChange, usesMinutes, withChoice, type PlayerExercise, type SetRow } from "@/lib/workout-player";
import type { WeightUnit } from "@/types";
import { SetTable } from "./set-table";
import { TimerBar, type TimerHandle } from "./timer-bar";

export function WorkoutPlayer({ session, history, cardioChoices, unit, today, startAt }: {
  session: SessionDetails; history: SetHistory; cardioChoices: CardioChoice[]; unit: WeightUnit; today: string; startAt: number | null;
}) {
  const router = useRouter();
  const details = session.session_exercises;
  const [exercises, setExercises] = useState(() => initialExercises(session, history, unit));
  const [index, setIndex] = useState(() => startAt ?? Math.max(0, exercises.findIndex((e) => !isFinished(e))));
  const [panel, setPanel] = useState<"list" | "guide" | "finish" | null>(null);
  const [restOverride, setRestOverride] = useState<Record<string, number>>({});
  const timer = useRef<TimerHandle>(null);
  const top = useRef<HTMLDivElement>(null);
  const { state: syncState, save, flush, forget } = useWorkoutSync(session.id, session.user_id);
  useWakeLock();

  useEffect(() => {
    const unsent = readUnsent(session.id);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser storage is only readable after mounting
    if (unsent.length) setExercises((all) => applyUnsent(all, details, unsent, unit));
  }, [session.id, details, unit]);

  const current = exercises[index];
  const e = withChoice(details[index], current.exerciseId, cardioChoices);
  const isCardio = isCardioBlock(e.exercises.muscle_group, e.target_duration_seconds);
  const progress = useMemo(() => playerProgress(exercises), [exercises]);
  const last = history.find((h) => h.exerciseId === e.exercise_id);
  const rest = restOverride[e.id] ?? e.rest_seconds;
  const isLast = index === exercises.length - 1;

  const patch = (change: (exercise: PlayerExercise) => PlayerExercise, at = index) =>
    setExercises((all) => all.map((x, i) => (i === at ? change(x) : x)));
  const patchRow = (row: number, change: Partial<SetRow>) =>
    patch((x) => ({ ...x, rows: x.rows.map((r, i) => (i === row ? { ...r, ...change } : r)) }));

  const goTo = (next: number) => {
    setIndex(next);
    setPanel(null);
    window.history.replaceState(null, "", `?at=${next}`);
    top.current?.scrollTo({ top: 0 });
  };

  const setSkipped = (skipped: boolean) => {
    patch((x) => ({ ...x, skipped }));
    save({ type: "status", exerciseId: e.id, status: skipped ? "skipped" : "pending" });
  };

  const chooseCardio = (choiceId: string) => {
    patch((x) => ({ ...x, exerciseId: choiceId }));
    save({ type: "exercise", exerciseId: e.id, choiceId });
  };

  const completeSet = (row: number) => {
    const change = toChange(e, current.rows[row], row + 1, unit);
    if (typeof change === "string") return void toast.error(change);
    save(change);
    if (current.skipped) save({ type: "status", exerciseId: e.id, status: "pending" });
    patch((x) => ({
      ...x,
      skipped: false,
      // Carry a new weight over to the sets that are still to come.
      rows: x.rows.map((r, i) => (i === row ? { ...r, done: true } : i > row && !r.done ? { ...r, weight: x.rows[row].weight } : r)),
    }));
    const workoutDone = exercises.every((x, i) => (i === index ? x.rows.every((r, j) => r.done || j === row) : isFinished(x)));
    if (workoutDone) timer.current?.stop();
    else if (rest > 0) timer.current?.start(rest, "rest");
  };

  const toggleSet = (row: number) => {
    if (!current.rows[row].done) return completeSet(row);
    patchRow(row, { done: false });
    save({ type: "unset", exerciseId: e.id, setNumber: row + 1 });
    timer.current?.stop();
  };

  const runTimer = (row: number) => {
    const amount = Number(current.rows[row].amount.replace(",", "."));
    const seconds = Math.round(usesMinutes(e) ? amount * 60 : amount);
    if (!(seconds > 0)) return void toast.error("Enter a time first.");
    timer.current?.start(seconds, "work", () => completeSet(row));
  };

  return (
    <div className="flex h-dvh flex-col">
      <header className="border-b border-line bg-bg pt-safe">
        <div className="mx-auto flex h-14 max-w-5xl items-center gap-2 px-2">
          <Button asChild variant="ghost" size="icon"><Link href="/" aria-label="Leave for now. Your workout is kept."><X /></Link></Button>
          <div className="min-w-0 flex-1 text-center">
            <h1 className="truncate text-sm font-semibold">{session.title}</h1>
            <p className="flex items-center justify-center gap-2 text-xs text-muted"><Elapsed since={session.started_at} /> <SyncLabel state={syncState} /></p>
          </div>
          <Button variant="ghost" size="icon" aria-label="All exercises" onClick={() => setPanel("list")}><List /></Button>
        </div>
        <Progress value={progress.percent} label={`Workout progress: ${progress.done} of ${progress.total} sets`} className="h-1 rounded-none" />
      </header>

      <div ref={top} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <main className="mx-auto grid max-w-5xl gap-6 p-4 pb-8 lg:grid-cols-2 lg:gap-10 lg:p-8">
          <div>
            <ImageViewer key={`${e.id}-${e.exercise_id}`} name={e.exercises.name} images={sortImages(e.exercises.exercise_images)} className="mx-auto max-w-sm lg:max-w-none" />
          </div>
          <div>
            <p className="text-sm text-muted">Exercise {index + 1} of {exercises.length}</p>
            <h2 className="display mt-1 text-2xl sm:text-3xl">{e.exercises.name}</h2>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Badge tone="lime">{formatTarget(e.target_sets, e.target_reps, e.target_duration_seconds)}</Badge>
              <Badge>{MUSCLE_LABELS[e.exercises.muscle_group]}</Badge>
              <Badge>{e.exercises.equipment}</Badge>
            </div>
            {isCardio && (
              <Field label="Which cardio did you do?" hint="Not in the list? Write it in the note below." className="mt-4">
                <Select value={e.exercise_id} onChange={(event) => chooseCardio(event.target.value)}>
                  {!cardioChoices.some((c) => c.id === e.exercise_id) && <option value={e.exercise_id}>{e.exercises.name}</option>}
                  {cardioChoices.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </Field>
            )}
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={() => setPanel("guide")}><BookOpen aria-hidden /> How to do it</Button>
              <Select aria-label="Rest between sets" className="h-11 text-sm font-semibold" value={rest} onChange={(event) => setRestOverride((r) => ({ ...r, [e.id]: Number(event.target.value) }))}>
                {[...new Set([0, ...REST_OPTIONS, e.rest_seconds])].sort((a, b) => a - b).map((s) => <option key={s} value={s}>{s ? `Rest ${s} sec` : "No rest timer"}</option>)}
              </Select>
            </div>
            {last && <p className="mt-4 text-sm text-muted">{relativeDay(last.date, today)}: {last.sets.map((s) => formatSet(s, unit)).join(", ")}</p>}
            {session.scheduled_workouts?.notes && index === 0 && <p className="mt-4 rounded-xl bg-surface p-3 text-sm whitespace-pre-line">{session.scheduled_workouts.notes}</p>}

            <div className="mt-6">
              {current.skipped ? (
                <div className="rounded-card border border-dashed border-line p-6 text-center">
                  <p className="font-semibold">You skipped this exercise</p>
                  <Button variant="secondary" className="mt-4" onClick={() => setSkipped(false)}><Undo2 aria-hidden /> Do it after all</Button>
                </div>
              ) : (
                <SetTable exercise={e} rows={current.rows} unit={unit} onEdit={patchRow} onToggle={toggleSet} onRunTimer={runTimer}
                  onAdd={() => patch((x) => ({ ...x, rows: [...x.rows, { ...x.rows.at(-1)!, done: false }] }))} />
              )}
            </div>
            <Note key={`note-${e.id}`} label="Note for this exercise" initial={current.note} onSave={(note) => {
              patch((x) => ({ ...x, note }));
              save({ type: "note", exerciseId: e.id, body: note });
            }} />
          </div>
        </main>
      </div>

      <footer className="border-t border-line bg-bg">
        <TimerBar ref={timer} />
        <div className="pb-safe">
          <div className="mx-auto flex max-w-5xl items-center gap-2 p-3">
            <Button variant="secondary" size="lg" className="px-4" disabled={index === 0} aria-label="Previous exercise" onClick={() => goTo(index - 1)}><ChevronLeft /></Button>
            {!isFinished(current) && <Button variant="secondary" size="lg" className="px-4" onClick={() => { setSkipped(true); timer.current?.stop(); if (!isLast) goTo(index + 1); }}><SkipForward aria-hidden /> Skip</Button>}
            {isLast || progress.percent === 100
              ? <Button size="lg" className="flex-1" onClick={() => setPanel("finish")}><Flag aria-hidden /> Finish workout</Button>
              : <Button size="lg" className="flex-1" variant={isFinished(current) ? "primary" : "secondary"} onClick={() => goTo(index + 1)}>Next <ChevronRight aria-hidden /></Button>}
          </div>
        </div>
      </footer>

      <Dialog open={panel === "guide"} onOpenChange={() => setPanel(null)} title={e.exercises.name}>
        <Instructions exercise={e.exercises} />
        <Button asChild variant="secondary" className="mt-6 w-full"><Link href={`/exercises/${e.exercises.slug}?session=${session.id}`}>Open the full page</Link></Button>
      </Dialog>

      <Dialog open={panel === "list"} onOpenChange={() => setPanel(null)} title="Exercises" description={`${progress.done} of ${progress.total} sets done`}>
        <ol className="space-y-1">
          {exercises.map((x, i) => (
            <li key={x.id}>
              <button type="button" onClick={() => goTo(i)} aria-current={i === index ? "step" : undefined}
                className={cn("flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left hover:bg-raised", i === index && "bg-raised")}>
                <span className={cn("grid size-7 shrink-0 place-items-center rounded-full text-sm font-semibold", isFinished(x) && !x.skipped ? "bg-lime text-on-lime" : "bg-raised text-muted ring-1 ring-line ring-inset")}>
                  {isFinished(x) && !x.skipped ? <Check className="size-4" strokeWidth={3} aria-label="Done" /> : i + 1}
                </span>
                <span className={cn("min-w-0 flex-1 truncate font-semibold", x.skipped && "text-muted line-through")}>{withChoice(details[i], x.exerciseId, cardioChoices).exercises.name}</span>
                <span className="text-sm text-muted">{x.skipped ? "Skipped" : `${x.rows.filter((r) => r.done).length}/${x.rows.length}`}</span>
              </button>
            </li>
          ))}
        </ol>
        <ConfirmButton variant="danger" className="mt-5 w-full" title="Discard this workout?" description="Everything you recorded in it is deleted. This can't be undone." confirmLabel="Discard"
          action={() => deleteSession(session.id)} onDone={() => { forget(); timer.current?.stop(); router.push("/"); }}>Discard workout</ConfirmButton>
      </Dialog>

      <Dialog open={panel === "finish"} onOpenChange={() => setPanel(null)} title={progress.percent === 100 ? "Great work!" : "Finish now?"}
        description={progress.percent === 100 ? "You did every set." : `You did ${progress.done} of ${plural(progress.total, "set")}. Exercises without a set count as skipped.`}>
        <FinishForm sessionId={session.id} initialNote={session.workout_notes.find((n) => n.session_exercise_id === null)?.body ?? ""} canFinish={progress.done > 0}
          saveNote={(body) => save({ type: "note", exerciseId: null, body })} flush={flush} beforeLeave={() => timer.current?.stop()} />
      </Dialog>
    </div>
  );
}

function FinishForm({ sessionId, initialNote, canFinish, saveNote, flush, beforeLeave }: {
  sessionId: string; initialNote: string; canFinish: boolean; saveNote: (body: string) => void; flush: () => Promise<boolean>; beforeLeave: () => void;
}) {
  const [note, setNote] = useState(initialNote);
  const [pending, start] = useTransition();
  const finish = () => start(async () => {
    if (note.trim() !== initialNote) saveNote(note.trim());
    // Totals are added up by the database, so every set has to be there first.
    if (!(await flush())) return void toast.error("You're offline. Your sets are safe on this device: finish when you're back online.");
    try {
      beforeLeave();
      const result = await finishWorkout(sessionId);
      if (result && !result.ok) toast.error(result.error);
    } catch (error) {
      if (typeof (error as { digest?: unknown })?.digest === "string") throw error;
      toast.error(friendlyError(error));
    }
  });
  return (
    <div className="space-y-4">
      <Field label="How did it go?" hint="Optional. Only you can see your notes."><Textarea value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} /></Field>
      {!canFinish && <p className="text-sm text-coral">Complete at least one set first.</p>}
      <Button size="lg" className="w-full" loading={pending} disabled={!canFinish} onClick={finish}>Save workout</Button>
    </div>
  );
}

function Note({ label, initial, onSave }: { label: string; initial: string; onSave: (note: string) => void }) {
  const [note, setNote] = useState(initial);
  return (
    <Field label={label} className="mt-6">
      <Textarea className="min-h-20" value={note} maxLength={2000} placeholder="How it felt, machine settings…" onChange={(e) => setNote(e.target.value)}
        onBlur={() => note.trim() !== initial && onSave(note.trim())} />
    </Field>
  );
}

function Elapsed({ since }: { since: string }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return <span aria-label="Workout time">{now === null ? "0:00" : formatClock((now - new Date(since).getTime()) / 1000)}</span>;
}

function SyncLabel({ state }: { state: SyncState }) {
  return (
    <span role="status" className="flex items-center gap-1">
      {state === "saving" && <><LoaderCircle className="size-3 animate-spin" aria-hidden /> Saving</>}
      {state === "saved" && <><Check className="size-3" aria-hidden /> Saved</>}
      {state === "offline" && <span className="flex items-center gap-1 text-coral"><CloudOff className="size-3" aria-hidden /> Offline, kept on this device</span>}
    </span>
  );
}
