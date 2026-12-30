import { Flame, Settings2, Sprout, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { BarChart } from "@/components/bar-chart";
import { Barbell } from "@/components/barbell";
import { Button } from "@/components/ui/button";
import { Card, SectionTitle } from "@/components/ui/card";
import { Avatar, EmptyState, PageHeader, Progress } from "@/components/ui/misc";
import { getMember, getMembers } from "@/lib/data/member";
import { getCompletedSessions, getSchedule, getTotals, HISTORY_DAYS } from "@/lib/data/workouts";
import { addDays, formatDate, relativeDay, startOfWeek } from "@/lib/dates";
import { formatDuration, plural } from "@/lib/utils";
import { currentStreak, weeklyTotals, weekProgress } from "@/lib/workout-logic";

export const metadata: Metadata = { title: "Group" };

const WEEKS = 8;

export default async function GroupPage() {
  const me = await getMember();
  const monday = startOfWeek(me.today);
  const [members, schedule, sessions, totals] = await Promise.all([
    getMembers(),
    getSchedule(addDays(me.today, -HISTORY_DAYS), addDays(monday, 6)),
    getCompletedSessions({ since: addDays(monday, -(WEEKS - 1) * 7), limit: 500 }),
    getTotals(),
  ]);

  const people = members.map((m) => {
    const own = sessions.filter((s) => s.user_id === m.id);
    return {
      ...m,
      week: weekProgress(m.id, schedule, monday),
      doneThisWeek: own.filter((s) => s.workout_date >= monday).length,
      streak: currentStreak(m.id, schedule, me.today),
      total: totals.get(m.id)?.workouts ?? 0,
      weeks: weeklyTotals(own, monday, WEEKS, () => 1),
    };
  });
  const planned = people.reduce((n, p) => n + p.week.planned, 0);
  const done = people.reduce((n, p) => n + p.week.done, 0);
  const groupPercent = planned ? Math.round((done / planned) * 100) : 0;
  const board = [...people].sort((a, b) => b.doneThisWeek - a.doneThisWeek);

  return (
    <>
      <PageHeader title={me.groupName} description={plural(members.length, "member")}
        action={me.role === "admin" && <Button asChild variant="secondary"><Link href="/members"><Settings2 aria-hidden /> Members</Link></Button>} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="font-semibold">The group&apos;s week</h2>
          <p className="display mt-4 text-5xl">{planned ? `${groupPercent}%` : "–"}</p>
          <p className="mt-2 text-muted">{planned ? `${done} of ${plural(planned, "planned workout")} done together` : "Nothing is planned this week."}</p>
          <Progress className="mt-5" value={groupPercent} label="Group progress this week" />
        </Card>

        <Card>
          <h2 className="font-semibold">Workouts this week</h2>
          <ol className="mt-3 space-y-1">
            {board.map((p) => {
              // Equal numbers share a place, so nobody is last by accident.
              const place = 1 + board.filter((other) => other.doneThisWeek > p.doneThisWeek).length;
              return (
                <li key={p.id} className="flex min-h-12 items-center gap-3">
                  <span className="display w-6 text-center text-lg text-muted">{p.doneThisWeek ? place : "–"}</span>
                  <Avatar name={p.name} url={p.avatarUrl} size="sm" />
                  <span className="min-w-0 flex-1 truncate font-semibold">{p.id === me.id ? "You" : p.name}</span>
                  <span className="text-sm text-muted">{p.doneThisWeek ? plural(p.doneThisWeek, "workout") : "warming up"}</span>
                </li>
              );
            })}
          </ol>
          <p className="mt-3 flex items-center gap-2 border-t border-line pt-3 text-sm text-muted"><Sprout className="size-4 shrink-0 text-lime" aria-hidden /> Everyone starts fresh on Monday.</p>
        </Card>
      </div>

      <section className="mt-8">
        <SectionTitle>Members</SectionTitle>
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {people.map((p) => (
            <li key={p.id}>
              <Card className="flex h-full flex-col">
                <div className="flex items-center gap-3">
                  <Avatar name={p.name} url={p.avatarUrl} />
                  <div className="min-w-0">
                    <h3 className="truncate font-semibold">{p.name}{p.id === me.id && <span className="font-normal text-muted"> (you)</span>}</h3>
                    <p className="text-sm text-muted">{plural(p.total, "workout")} in total</p>
                  </div>
                </div>
                <Barbell planned={p.week.planned} done={p.week.done} className="my-4 max-w-56 self-center" />
                <div className="mb-5 flex justify-between gap-3 text-sm">
                  <span>{p.week.planned ? `${p.week.done} of ${p.week.planned} this week` : "Nothing planned this week"}</span>
                  <span className="flex items-center gap-1 whitespace-nowrap"><Flame className={`size-4 ${p.streak ? "text-lime" : "text-muted"}`} aria-hidden /> {p.streak} in a row</span>
                </div>
                <div className="mt-auto">
                  <BarChart compact title={`Last ${WEEKS} weeks`} bars={p.weeks.map((w, i) => ({
                    label: formatDate(w.monday, { day: "numeric", month: "short" }), value: w.total, display: plural(w.total, "workout"),
                    detail: i === WEEKS - 1 ? "this week" : `week of ${formatDate(w.monday, { day: "numeric", month: "short" })}`,
                  }))} />
                </div>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-8">
        <SectionTitle>Recent activity</SectionTitle>
        {sessions.length === 0 ? <EmptyState icon={Users} title="All quiet so far">Finished workouts from everyone appear here.</EmptyState> : (
          <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
            {sessions.slice(0, 10).map((s) => {
              const person = members.find((m) => m.id === s.user_id);
              return (
                <li key={s.id} className="flex items-center gap-3 px-4 py-3">
                  <Avatar name={person?.name ?? "?"} url={person?.avatarUrl ?? null} size="sm" />
                  <p className="min-w-0 flex-1">
                    <span className="block"><span className="font-semibold">{s.user_id === me.id ? "You" : person?.name ?? "A former member"}</span> finished {s.title}</span>
                    <span className="block text-sm text-muted">{relativeDay(s.workout_date, me.today)} · {formatDuration(s.duration_seconds)} · {plural(s.sets_completed, "set")}</span>
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}
