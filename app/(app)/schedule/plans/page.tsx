import { ClipboardList, Plus, Trash2 } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { DeletePlanButton } from "@/components/schedule/delete-buttons";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { getMembers, requireAdminPage } from "@/lib/data/member";
import { getPlans } from "@/lib/data/workouts";
import { addDays, formatDate } from "@/lib/dates";
import { plural } from "@/lib/utils";

export const metadata: Metadata = { title: "Plans" };

export default async function PlansPage() {
  await requireAdminPage();
  const [plans, members] = await Promise.all([getPlans(), getMembers()]);
  return (
    <>
      <PageHeader title="Plans" action={<Button asChild><Link href="/schedule/plans/new"><Plus aria-hidden /> New plan</Link></Button>} />
      {plans.length === 0 ? (
        <EmptyState icon={ClipboardList} title="No plans yet" action={<Button asChild><Link href="/schedule/plans/new">Create a plan</Link></Button>}>
          A plan fills several weeks of the schedule at once, for everyone or for one person.
        </EmptyState>
      ) : (
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {plans.map((p) => (
            <li key={p.id}>
              <Card className="flex h-full items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate font-semibold">{p.name}</h2>
                  <p className="mt-1 text-sm text-muted">For {p.assigned_to ? members.find((m) => m.id === p.assigned_to)?.name ?? "a former member" : "everyone"}</p>
                  <p className="text-sm text-muted">{formatDate(p.start_date, { day: "numeric", month: "short" })} to {formatDate(addDays(p.start_date, p.weeks * 7 - 1), { day: "numeric", month: "short", year: "numeric" })}</p>
                  <p className="text-sm text-muted">{plural(p.scheduled_workouts.filter((w) => w.category !== "rest").length, "workout")}</p>
                  <Button asChild variant="secondary" size="sm" className="mt-3"><Link href={`/schedule?date=${p.start_date}${p.assigned_to ? `&member=${p.assigned_to}` : ""}`}>View in schedule</Link></Button>
                </div>
                <DeletePlanButton id={p.id} name={p.name}><Trash2 aria-hidden /></DeletePlanButton>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-6 text-sm text-muted">To change a planned day, open it from the schedule. You can apply the change to the later weeks too.</p>
    </>
  );
}
