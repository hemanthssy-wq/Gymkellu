import { ArrowRight, CircleCheck, Clock, Dumbbell, Flame, History, ListChecks, Moon } from "lucide-react";
import Link from "next/link";
import { Barbell } from "@/components/barbell";
import { ShiftDay } from "@/components/schedule/shift-day";
import { SessionList } from "@/components/session-list";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, SectionTitle } from "@/components/ui/card";
import { Avatar, Badge, EmptyState, PageHeader, Progress } from "@/components/ui/misc";
import { StartWorkoutButton } from "@/components/workout/start-button";
import { CATEGORY_LABELS } from "@/lib/constants";
import { getMember, getMembers } from "@/lib/data/member";
import { getActiveSession, getCompletedSessions, getSchedule, getWorkout, HISTORY_DAYS } from "@/lib/data/workouts";
import { addDays, formatDate, relativeDay, startOfWeek } from "@/lib/dates";
import { plural } from "@/lib/utils";
import { currentStreak, estimateMinutes, statusOf, weekProgress, workoutsFor } from "@/lib/workout-logic";

export default async function DashboardPage() {
  const me = await getMember();
  const monday = startOfWeek(me.today);
  const [schedule, members, active, recent] = await Promise.all([
    getSchedule(addDays(me.today, -HISTORY_DAYS), addDays(me.today, 14)),
    getMembers(),
    getActiveSession(me.id),
    getCompletedSessions({ userId: me.id, limit: 4 }),
  ]);

  const mine = workoutsFor(me.id, schedule);
  const todays = mine.get(me.today);
  const next = [...mine.values()]
    .filter((w) => w.scheduled_date > me.today && w.category !== "rest")
    .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date))[0];
  const week = weekProgress(me.id, schedule, monday);
  const streak = currentStreak(me.id, schedule, me.today);
  const friends = members.filter((m) => m.id !== me.id);

  return (
    <>
      <PageHeader title={<>Hi, {me.name.split(" ")[0]}</>} description={formatDate(me.today, { weekday: "long", day: "numeric", month: "long" })} />

      {active && active.workoutId !== todays?.id && (
        <Link href={`/workout/${active.id}`} className="mb-4 flex items-center gap-4 rounded-card border border-lime/40 bg-lime-dim p-4">
          <span className="min-w-0 flex-1">
            <span className="block text-sm text-muted">Still in progress</span>
            <span className="block truncate font-semibold">{active.title}, {active.percent}% done</span>
          </span>
          <span className="flex items-center gap-1 text-sm font-semibold text-lime">Continue <ArrowRight className="size-4" aria-hidden /></span>
        </Link>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.6fr_1fr]">
        <Today workoutId={todays?.id} rest={todays?.category === "rest"} userId={me.id} today={me.today}
          activePercent={active && active.workoutId === todays?.id ? active.percent : null} next={next} />

        <Card className="flex flex-col">
          <h2 className="font-semibold">This week</h2>
          <Barbell planned={week.planned} done={week.done} className="my-4 max-w-72 self-center lg:my-auto" />
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="display text-2xl">{week.planned ? <>{week.done}<span className="text-muted">/{week.planned}</span></> : "–"}</p>
              <p className="mt-1 text-sm text-muted">{week.planned ? `workouts, ${week.percent}%` : "nothing planned"}</p>
            </div>
            <div>
              <p className="display flex items-center gap-1.5 text-2xl">
                {streak}{streak > 0 && <Flame className="size-5 text-lime" aria-hidden />}
              </p>
              <p className="mt-1 text-sm text-muted">{streak === 1 ? "workout" : "workouts"} in a row</p>
            </div>
          </div>
        </Card>
      </div>

      <section className="mt-8" aria-labelledby="group-title">
        <SectionTitle id="group-title" action={<Button asChild variant="ghost" size="sm"><Link href="/group">See group</Link></Button>}>Your group</SectionTitle>
        {friends.length === 0 ? (
          <EmptyState icon={Dumbbell} title="It's just you so far" action={me.role === "admin" && <Button asChild variant="secondary"><Link href="/members">Invite members</Link></Button>}>
            Your friends&apos; workouts will show up here.
          </EmptyState>
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {friends.map((f) => {
              const theirs = workoutsFor(f.id, schedule).get(me.today);
              const progress = weekProgress(f.id, schedule, monday);
              return (
                <li key={f.id}>
                  <Card className="flex items-center gap-3 p-4 sm:p-4">
                    <Avatar name={f.name} url={f.avatarUrl} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{f.name}</p>
                      <p className="truncate text-sm text-muted">
                        {theirs ? `Today: ${theirs.category === "rest" ? "rest day" : theirs.title}` : "Nothing planned today"}
                      </p>
                      <Progress className="mt-2" value={progress.percent} label={`${f.name}: ${progress.done} of ${progress.planned} workouts this week`} />
                    </div>
                    {theirs && theirs.category !== "rest" && <StatusBadge status={statusOf(theirs, f.id, me.today)} />}
                  </Card>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="mt-8" aria-labelledby="recent-title">
        <SectionTitle id="recent-title" action={recent.length > 0 && <Button asChild variant="ghost" size="sm"><Link href="/history">See all</Link></Button>}>Recently completed</SectionTitle>
        {recent.length ? <SessionList sessions={recent} today={me.today} unit={me.weightUnit} /> : (
          <EmptyState icon={History} title="No workouts yet">Finish your first workout and it will appear here.</EmptyState>
        )}
      </section>
    </>
  );
}

async function Today({ workoutId, rest, userId, today, activePercent, next }: {
  workoutId?: string; rest: boolean; userId: string; today: string; activePercent: number | null;
  next?: { id: string; title: string; scheduled_date: string };
}) {
  const workout = workoutId && !rest ? await getWorkout(workoutId) : null;

  if (!workout) {
    return (
      <Card className="flex min-h-64 flex-col justify-between p-6 sm:p-7">
        <div>
          <Moon className="size-7 text-lime" aria-hidden />
          <h2 className="display mt-4 text-3xl">Rest day</h2>
          <p className="mt-2 max-w-sm text-muted">
            {rest ? "Recovery is part of the plan. Sleep well and drink plenty of water." : "Nothing is scheduled for today. Enjoy the break."}
          </p>
          {workoutId && <div className="mt-5"><ShiftDay workoutId={workoutId} /></div>}
        </div>
        {next && (
          <Link href={`/schedule/workouts/${next.id}`} className="mt-6 flex items-center justify-between gap-3 rounded-xl bg-raised p-4 hover:bg-line">
            <span className="min-w-0">
              <span className="block text-sm text-muted">Next, {relativeDay(next.scheduled_date, today)}</span>
              <span className="block truncate font-semibold">{next.title}</span>
            </span>
            <ArrowRight className="size-5 shrink-0 text-muted" aria-hidden />
          </Link>
        )}
      </Card>
    );
  }

  const session = workout.workout_sessions.find((s) => s.user_id === userId);
  const done = session?.status === "completed";
  const percent = done ? 100 : activePercent ?? 0;
  return (
    <Card className="flex min-h-64 flex-col p-6 sm:p-7">
      <div className="flex items-center justify-between gap-3">
        <Badge tone="lime">{CATEGORY_LABELS[workout.category]}</Badge>
        {done && <span className="flex items-center gap-1.5 text-sm font-semibold text-lime"><CircleCheck className="size-4" aria-hidden /> Completed</span>}
      </div>
      <h2 className="mt-3">
        <Link href={`/schedule/workouts/${workout.id}`} className="display text-3xl hover:underline sm:text-4xl">{workout.title}</Link>
      </h2>
      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-muted">
        <span className="flex items-center gap-1.5"><ListChecks className="size-4" aria-hidden /> {plural(workout.workout_exercises.length, "exercise")}</span>
        <span className="flex items-center gap-1.5"><Clock className="size-4" aria-hidden /> about {estimateMinutes(workout.workout_exercises)} min</span>
      </p>
      <div className="mt-auto pt-6">
        <div className="mb-2 flex justify-between text-sm"><span className="text-muted">Progress</span><span className="font-semibold">{percent}%</span></div>
        <Progress value={percent} label="Today's workout progress" />
        <div className="mt-5">
          {!session && <StartWorkoutButton workoutId={workout.id} label="Start Today's Workout" className="w-full" />}
          {session && !done && <Button asChild size="lg" className="w-full"><Link href={`/workout/${session.id}`}>Continue workout</Link></Button>}
          {done && <Button asChild size="lg" variant="secondary" className="w-full"><Link href={`/history/${session.id}`}>See your summary</Link></Button>}
          {!session && <div className="mt-3"><ShiftDay workoutId={workout.id} /></div>}
        </div>
      </div>
    </Card>
  );
}
