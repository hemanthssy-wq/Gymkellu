import type { Metadata } from "next";
import { PlanBuilder } from "@/components/schedule/plan-builder";
import { PageHeader } from "@/components/ui/misc";
import { getExercises } from "@/lib/data/exercises";
import { getMembers, requireAdminPage } from "@/lib/data/member";
import { startOfWeek } from "@/lib/dates";

export const metadata: Metadata = { title: "New plan" };

export default async function NewPlanPage() {
  const me = await requireAdminPage();
  const [exercises, members] = await Promise.all([getExercises(), getMembers()]);
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="New weekly plan" description="Set up one week, then repeat it for as many weeks as you like." />
      <PlanBuilder exercises={exercises} members={members.map(({ id, name }) => ({ id, name }))} thisMonday={startOfWeek(me.today)} />
    </div>
  );
}
