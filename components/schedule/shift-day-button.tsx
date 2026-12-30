"use client";

import { CalendarSync } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormError, Select } from "@/components/ui/field";
import { shiftPlan } from "@/lib/actions/schedule";
import { formatDate, relativeDay } from "@/lib/dates";
import { friendlyError } from "@/lib/errors";
import { cn } from "@/lib/utils";

type Option = { key: string; title: string; days: { date: string; title: string }[] };
type Choice = { person: string | null; label: string; note: string; options: Option[] };

export function ShiftDayButton({ workoutId, date, today, choices, personal, redirectToSchedule }: {
  workoutId: string; date: string; today: string; choices: Choice[]; personal: boolean; redirectToSchedule?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [person, setPerson] = useState(choices[0].person);
  const [key, setKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const choice = choices.find((c) => c.person === person) ?? choices[0];
  const option = choice.options.find((o) => o.key === key);
  const day = date === today ? "today" : formatDate(date, { weekday: "long", day: "numeric", month: "short" });

  const save = () =>
    start(async () => {
      setError(null);
      try {
        const result = await shiftPlan({ workoutId, option: option!.key, person: choice.person });
        if (!result.ok) return setError(result.error);
        setOpen(false);
        toast.success("Schedule changed. The days after it moved too.");
        if (redirectToSchedule) router.push(`/schedule?date=${date}${choice.person ? `&member=${choice.person}` : ""}`);
      } catch (e) {
        setError(friendlyError(e));
      }
    });

  return (
    <>
      <Button variant="secondary" className="w-full" onClick={() => { setKey(null); setError(null); setOpen(true); }}><CalendarSync aria-hidden /> Change this day</Button>
      <Dialog open={open} onOpenChange={setOpen} title={`What should ${day} be?`} description="The days after it follow in the plan's order.">
        <div className="space-y-5 pt-1">
          <div role="group" aria-label="Workout" className="grid grid-cols-2 gap-2">
            {choice.options.map((o) => (
              <Button key={o.key} variant="secondary" aria-pressed={o.key === key} className={cn("whitespace-normal", o.key === key && "border-lime bg-lime-dim hover:border-lime")}
                onClick={() => setKey(o.key)}>{o.title}</Button>
            ))}
          </div>
          {!personal && choices.length > 1 && (
            <Field label="Who is this for?" hint={choice.note}>
              <Select value={choice.person ?? ""} onChange={(e) => setPerson(e.target.value || null)}>
                {choices.map((c) => <option key={c.label} value={c.person ?? ""}>{c.label}</option>)}
              </Select>
            </Field>
          )}
          {choices.length === 1 && choice.person && <p className="text-sm text-muted">{choice.note}</p>}
          {option && (
            <div>
              <p className="mb-2 text-sm font-medium">New schedule</p>
              <ol aria-label="New schedule" className="divide-y divide-line rounded-xl bg-raised px-4">
                {option.days.map((d) => (
                  <li key={d.date} className="flex justify-between gap-4 py-2 text-sm">
                    <span className="text-muted">{relativeDay(d.date, today)}</span>
                    <span className="truncate font-semibold">{d.title}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-2 text-sm text-muted">It carries on like this until the plan ends. Workouts already started stay as they are.</p>
            </div>
          )}
          <FormError>{error}</FormError>
          <Button size="lg" className="w-full" disabled={!option} loading={pending} onClick={save}>Change schedule</Button>
        </div>
      </Dialog>
    </>
  );
}
