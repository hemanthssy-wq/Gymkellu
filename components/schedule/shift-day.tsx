import { getMember, getMembers } from "@/lib/data/member";
import { getShiftData } from "@/lib/data/workouts";
import { shiftOptions, shiftTargets } from "@/lib/shift-plan";
import { ShiftDayButton } from "./shift-day-button";

/** "Change this day" for a planned workout, or nothing when it can't be changed. */
export async function ShiftDay({ workoutId, redirectToSchedule }: { workoutId: string; redirectToSchedule?: boolean }) {
  const me = await getMember();
  const [members, data] = await Promise.all([getMembers(), getShiftData(workoutId)]);
  if (!data || data.workout.scheduled_date < me.today) return null;
  const { plan, workout, schedule } = data;

  const choices = shiftTargets(workout, schedule, me, members.map((m) => m.id)).map((person) => ({
    person,
    label: person === null ? "Everyone" : person === me.id ? "Just me" : `Just ${members.find((m) => m.id === person)!.name}`,
    note: person === null ? "Friends with a personal plan keep their own."
      : `Only ${person === me.id ? "your" : `${members.find((m) => m.id === person)!.name}'s`} schedule changes.`,
    options: shiftOptions(workout, plan, schedule, person).map(({ key, title, days }) => ({
      key, title, days: days.slice(0, 7).map((d) => ({ date: d.date, title: d.source && d.source.category !== "rest" ? d.source.title : "Rest Day" })),
    })),
  }));
  if (!choices[0]?.options.length) return null;
  return (
    <ShiftDayButton workoutId={workoutId} date={workout.scheduled_date} today={me.today} choices={choices}
      personal={workout.assigned_to !== null} redirectToSchedule={redirectToSchedule} />
  );
}
