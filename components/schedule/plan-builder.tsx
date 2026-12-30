"use client";

import { Copy, Plus, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, FormError, Input, Select } from "@/components/ui/field";
import { createPlan } from "@/lib/actions/schedule";
import { CATEGORY_LABELS } from "@/lib/constants";
import { addDays, formatDate, WEEKDAYS } from "@/lib/dates";
import { friendlyError } from "@/lib/errors";
import { applyTemplate, PLAN_TEMPLATES } from "@/lib/plan-templates";
import { plural } from "@/lib/utils";
import { defaultTitle, nextKey, toPayload, type DayDraft } from "@/lib/workout-draft";
import type { ExerciseSummary } from "@/types";
import { AssigneeSelect, DayFields } from "./day-fields";

export function PlanBuilder({ exercises, members, thisMonday }: {
  exercises: ExerciseSummary[]; members: { id: string; name: string }[]; thisMonday: string;
}) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [assignedTo, setAssignedTo] = useState<string | null>(null);
  const [startDate, setStartDate] = useState(thisMonday);
  const [weeks, setWeeks] = useState(4);
  const [days, setDays] = useState<(DayDraft | null)[]>(Array(7).fill(null));
  const [open, setOpen] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const setDay = (index: number, day: DayDraft | null) => setDays((all) => all.map((d, i) => (i === index ? day : d)));
  const copyFrom = (index: number, from: number) => {
    const source = days[from]!;
    setDay(index, { ...source, exercises: source.exercises.map((e) => ({ ...e, key: nextKey() })) });
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    start(async () => {
      setError(null);
      try {
        const result = await createPlan({
          name, assignedTo, startDate, weeks,
          days: days.flatMap((d, day) => (d ? [{ day, workout: toPayload(d) }] : [])),
        });
        if (!result.ok) return setError(result.error);
        const { created, kept } = result.data;
        toast.success(`${plural(created, "day")} added to the schedule.${kept ? ` ${plural(kept, "day")} kept because training had started.` : ""}`);
        router.push(`/schedule?date=${startDate}${assignedTo ? `&member=${assignedTo}` : ""}`);
      } catch (e) {
        setError(friendlyError(e));
      }
    });
  };

  return (
    <form onSubmit={submit} className="space-y-8">
      <section>
        <h2 className="mb-3 font-semibold">Start from a template, or build your own below</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {PLAN_TEMPLATES.map((t) => (
            <button key={t.id} type="button" className="rounded-card border border-line bg-surface p-4 text-left transition-colors hover:border-lime"
              onClick={() => { setDays(applyTemplate(t, exercises)); setName((n) => n || t.name); setOpen(null); }}>
              <span className="block font-semibold">{t.name}</span>
              <span className="mt-1 block text-sm text-muted">{t.description}</span>
            </button>
          ))}
        </div>
      </section>

      <Card className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        <Field label="Plan name"><Input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required placeholder="For example, Winter strength" /></Field>
        <AssigneeSelect value={assignedTo} onChange={setAssignedTo} members={members} />
        <Field label="First week">
          <Select value={startDate} onChange={(e) => setStartDate(e.target.value)}>
            {Array.from({ length: 8 }, (_, i) => addDays(thisMonday, i * 7)).map((d, i) => (
              <option key={d} value={d}>{i === 0 ? "This week" : i === 1 ? "Next week" : "Week of"} ({formatDate(d, { day: "numeric", month: "short" })})</option>
            ))}
          </Select>
        </Field>
        <Field label="Repeat for">
          <Select value={weeks} onChange={(e) => setWeeks(Number(e.target.value))}>
            {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{plural(i + 1, "week")}</option>)}
          </Select>
        </Field>
      </Card>

      <section>
        <h2 className="mb-3 font-semibold">The week</h2>
        <ol className="space-y-2">
          {WEEKDAYS.map((label, i) => {
            const day = days[i];
            const isOpen = open === i;
            const filled = days.flatMap((d, j) => (d && j !== i && d.category !== "rest" ? [j] : []));
            return (
              <li key={label} className="rounded-card border border-line bg-surface">
                <div className="flex items-center gap-2 p-2 pl-4">
                  <button type="button" className="min-h-11 min-w-0 flex-1 text-left" aria-expanded={isOpen}
                    onClick={() => { if (!day) setDay(i, { category: "full_body", title: defaultTitle("full_body"), exercises: [] }); setOpen(isOpen ? null : i); }}>
                    <span className="block text-sm text-muted">{label}</span>
                    <span className="block truncate font-semibold">
                      {day ? day.title || CATEGORY_LABELS[day.category] : <span className="font-normal text-muted">Nothing planned</span>}
                      {day && day.category !== "rest" && <span className="ml-2 text-sm font-normal text-muted">{plural(day.exercises.length, "exercise")}</span>}
                    </span>
                  </button>
                  {day
                    ? <Button variant="ghost" size="icon" aria-label={`Clear ${label}`} onClick={() => { setDay(i, null); if (isOpen) setOpen(null); }}><X /></Button>
                    : <Plus className="mr-3 size-5 text-muted" aria-hidden />}
                </div>
                {isOpen && day && (
                  <div className="space-y-4 border-t border-line p-4">
                    <DayFields day={day} onChange={(d) => setDay(i, d)} exercises={exercises} />
                    {filled.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
                        <Copy className="size-4" aria-hidden /> Copy from
                        {filled.map((j) => <Button key={j} variant="secondary" size="sm" onClick={() => copyFrom(i, j)}>{WEEKDAYS[j]}</Button>)}
                      </div>
                    )}
                    <Button variant="secondary" className="w-full" onClick={() => setOpen(null)}>Done with {label}</Button>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      </section>

      <div className="space-y-4">
        <FormError>{error}</FormError>
        <Button type="submit" size="lg" loading={pending} disabled={!days.some(Boolean)} className="w-full">Add to schedule</Button>
        <p className="text-center text-sm text-muted">Workouts already planned on these days are replaced, unless someone has started them.</p>
      </div>
    </form>
  );
}
