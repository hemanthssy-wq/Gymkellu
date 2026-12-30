import { ArrowLeft, History } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { SessionList } from "@/components/session-list";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { getMember } from "@/lib/data/member";
import { getCompletedSessions } from "@/lib/data/workouts";
import { formatDate } from "@/lib/dates";
import type { SessionSummary } from "@/types";

export const metadata: Metadata = { title: "Workout history" };

const PAGE_SIZE = 30;

export default async function HistoryPage({ searchParams }: PageProps<"/history">) {
  const [me, params] = await Promise.all([getMember(), searchParams]);
  const page = Math.max(1, Math.min(1000, Math.floor(Number(params.page)) || 1));
  // One extra row tells us whether there is a next page.
  const rows = await getCompletedSessions({ userId: me.id, limit: PAGE_SIZE + 1, offset: (page - 1) * PAGE_SIZE });
  const sessions = rows.slice(0, PAGE_SIZE);
  const months = Map.groupBy(sessions, (s: SessionSummary) => s.workout_date.slice(0, 7));

  return (
    <div className="mx-auto max-w-3xl">
      <Button asChild variant="ghost" className="mb-4 -ml-3"><Link href="/profile"><ArrowLeft aria-hidden /> Profile</Link></Button>
      <PageHeader title="Workout history" />
      {sessions.length === 0 && (
        <EmptyState icon={History} title={page > 1 ? "Nothing further back" : "No workouts yet"} action={<Button asChild variant="secondary"><Link href="/schedule">Open the schedule</Link></Button>}>
          Finished workouts are kept here, with every set you recorded.
        </EmptyState>
      )}
      {[...months].map(([month, items]) => (
        <section key={month} className="mb-8">
          <h2 className="mb-3 font-semibold">{formatDate(`${month}-01`, { month: "long", year: "numeric" })}</h2>
          <SessionList sessions={items} today={me.today} unit={me.weightUnit} />
        </section>
      ))}
      <div className="flex justify-between">
        {page > 1 ? <Button asChild variant="secondary"><Link href={`/history?page=${page - 1}`}>Newer</Link></Button> : <span />}
        {rows.length > PAGE_SIZE && <Button asChild variant="secondary"><Link href={`/history?page=${page + 1}`}>Older</Link></Button>}
      </div>
    </div>
  );
}
