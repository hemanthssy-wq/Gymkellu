import { CalendarDays, ChevronLeft, ChevronRight, ClipboardList, List, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PersonPicker } from "@/components/schedule/person-picker";
import { StatusBadge, StatusIcon } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/misc";
import { CATEGORY_LABELS } from "@/lib/constants";
import { getMember, getMembers } from "@/lib/data/member";
import { getSchedule } from "@/lib/data/workouts";
import { addDays, addMonths, formatDate, isIsoDate, startOfMonth, startOfWeek, weekDates, WEEKDAYS } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { statusOf, weekProgress, workoutsFor } from "@/lib/workout-logic";
import type { ScheduledWorkout } from "@/types";

export const metadata: Metadata = { title: "Schedule" };

export default async function SchedulePage({ searchParams }: PageProps<"/schedule">) {
  const [params, me, members] = await Promise.all([searchParams, getMember(), getMembers()]);
  const view = params.view === "month" ? "month" : "week";
  const date = isIsoDate(params.date) ? params.date : me.today;
  const person = members.find((m) => m.id === params.member) ?? members[0];
  const isAdmin = me.role === "admin";

  const from = view === "week" ? startOfWeek(date) : startOfWeek(startOfMonth(date));
  const to = view === "week" ? addDays(from, 6) : addDays(startOfWeek(addDays(addMonths(date, 1), -1)), 6);
  const schedule = await getSchedule(from, to);
  const byDate = workoutsFor(person.id, schedule);

  const href = (change: { date?: string; view?: string; member?: string }) => {
    const next = { date, view, member: person.id, ...change };
    const query = new URLSearchParams();
    if (next.date !== me.today) query.set("date", next.date);
    if (next.view !== "week") query.set("view", next.view);
    if (next.member !== me.id) query.set("member", next.member);
    return query.size ? `/schedule?${query}` : "/schedule";
  };
  const step = (n: number) => (view === "week" ? addDays(date, n * 7) : addMonths(date, n));
  const showsToday = me.today >= from && me.today <= to;

  return (
    <>
      <PageHeader
        title="Schedule"
        action={isAdmin && (
          <div className="flex gap-2">
            <Button asChild variant="secondary"><Link href="/schedule/plans"><ClipboardList aria-hidden /> Plans</Link></Button>
            <Button asChild><Link href="/schedule/plans/new"><Plus aria-hidden /> New plan</Link></Button>
          </div>
        )}
      />
      <PersonPicker members={members} selected={person.id} href={(member) => href({ member })} />

      <div className="my-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center">
          <Button asChild variant="ghost" size="icon"><Link href={href({ date: step(-1) })} aria-label={`Previous ${view}`}><ChevronLeft /></Link></Button>
          <h2 className="min-w-36 text-center font-semibold">
            {view === "week"
              ? `${formatDate(from, { day: "numeric", month: "short" })} – ${formatDate(to, { day: "numeric", month: "short" })}`
              : formatDate(date, { month: "long", year: "numeric" })}
          </h2>
          <Button asChild variant="ghost" size="icon"><Link href={href({ date: step(1) })} aria-label={`Next ${view}`}><ChevronRight /></Link></Button>
          {!showsToday && <Button asChild variant="ghost" size="sm"><Link href={href({ date: me.today })}>Today</Link></Button>}
        </div>
        <nav aria-label="View" className="flex rounded-xl bg-surface p-1">
          {([["week", "List", List], ["month", "Calendar", CalendarDays]] as const).map(([key, label, Icon]) => (
            <Link key={key} href={href({ view: key })} scroll={false} aria-current={view === key ? "true" : undefined}
              className={cn("flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold", view === key ? "bg-raised text-ink" : "text-muted hover:text-ink")}>
              <Icon className="size-4" aria-hidden /> {label}
            </Link>
          ))}
        </nav>
      </div>

      {view === "week"
        ? <WeekList dates={weekDates(from)} byDate={byDate} userId={person.id} today={me.today} isAdmin={isAdmin} progress={weekProgress(person.id, schedule, from)} />
        : <MonthGrid from={from} to={to} month={date.slice(0, 7)} byDate={byDate} userId={person.id} today={me.today} />}
    </>
  );
}

type Shared = { byDate: Map<string, ScheduledWorkout>; userId: string; today: string };

function WeekList({ dates, byDate, userId, today, isAdmin, progress }: Shared & {
  dates: string[]; isAdmin: boolean; progress: { planned: number; done: number };
}) {
  return (
    <>
      <ol className="space-y-2">
        {dates.map((date) => {
          const workout = byDate.get(date);
          const status = workout && statusOf(workout, userId, today);
          return (
            <li key={date} className={cn("flex items-stretch rounded-card border bg-surface", date === today ? "border-lime/60" : "border-line")}>
              <div className="flex w-16 shrink-0 flex-col items-center justify-center border-r border-line py-3">
                <span className={cn("text-xs font-semibold", date === today ? "text-lime" : "text-muted")}>{formatDate(date, { weekday: "short" })}</span>
                <span className="display text-xl">{Number(date.slice(8))}</span>
              </div>
              {workout ? (
                <Link href={`/schedule/workouts/${workout.id}`} className="flex min-w-0 flex-1 items-center justify-between gap-3 rounded-r-card px-4 py-3 transition-colors hover:bg-raised">
                  <span className="min-w-0">
                    <span className={cn("block truncate font-semibold", status === "rest" && "text-muted")}>{workout.title}</span>
                    <span className="block truncate text-sm text-muted">{CATEGORY_LABELS[workout.category]}{workout.assigned_to ? " · Personal" : " · Shared"}</span>
                  </span>
                  <StatusBadge status={status!} />
                </Link>
              ) : (
                <div className="flex min-h-16 flex-1 items-center justify-between gap-3 px-4 text-sm text-muted">
                  Nothing planned
                  {isAdmin && <Button asChild variant="ghost" size="sm"><Link href={`/schedule/workouts/new?date=${date}&member=${userId}`} aria-label={`Add a workout on ${formatDate(date)}`}><Plus aria-hidden /> Add</Link></Button>}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {progress.planned > 0 && <p className="mt-4 text-sm text-muted">{progress.done} of {progress.planned} workouts done this week.</p>}
    </>
  );
}

function MonthGrid({ from, to, month, byDate, userId, today }: Shared & { from: string; to: string; month: string }) {
  const dates: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) dates.push(d);
  return (
    <>
      <div className="grid grid-cols-7 gap-1 sm:gap-1.5" role="list" aria-label="Calendar">
        {WEEKDAYS.map((day) => <div key={day} aria-hidden className="pb-1 text-center text-xs font-semibold text-muted">{day.slice(0, 3)}</div>)}
        {dates.map((date) => {
          const workout = byDate.get(date);
          const status = workout && statusOf(workout, userId, today);
          const cell = cn(
            "flex min-h-16 flex-col rounded-xl border p-1.5 sm:min-h-24 sm:p-2",
            date === today ? "border-lime/60" : "border-line",
            date.startsWith(month) ? "bg-surface" : "opacity-45",
          );
          const number = <span className={cn("text-xs font-semibold", date === today ? "text-lime" : "text-muted")}>{Number(date.slice(8))}</span>;
          if (!workout) return <div key={date} role="listitem" className={cell}>{number}</div>;
          return (
            <div key={date} role="listitem" className="contents">
              <Link href={`/schedule/workouts/${workout.id}`} className={cn(cell, "transition-colors hover:bg-raised")}
                aria-label={`${formatDate(date)}: ${workout.title}, ${status!.replace("_", " ")}`}>
                {number}
                <span className="mt-auto flex items-center gap-1.5">
                  <StatusIcon status={status!} />
                  <span className="hidden truncate text-xs font-semibold sm:block">{workout.title}</span>
                </span>
              </Link>
            </div>
          );
        })}
      </div>
      <ul className="mt-4 flex flex-wrap gap-2" aria-label="What the symbols mean">
        {(["completed", "today", "upcoming", "missed", "rest"] as const).map((s) => <li key={s}><StatusBadge status={s} /></li>)}
      </ul>
    </>
  );
}
