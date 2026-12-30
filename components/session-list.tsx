import { ChevronRight, CircleCheck } from "lucide-react";
import Link from "next/link";
import { relativeDay } from "@/lib/dates";
import { formatVolume } from "@/lib/units";
import { formatDuration, plural } from "@/lib/utils";
import type { SessionSummary, WeightUnit } from "@/types";

/** The caller's own finished workouts, each opening its summary. */
export function SessionList({ sessions, today, unit }: { sessions: SessionSummary[]; today: string; unit: WeightUnit }) {
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-surface">
      {sessions.map((s) => (
        <li key={s.id}>
          <Link href={`/history/${s.id}`} className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-raised">
            <CircleCheck className="size-5 shrink-0 text-lime" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{s.title}</span>
              <span className="block truncate text-sm text-muted">
                {[relativeDay(s.workout_date, today), formatDuration(s.duration_seconds), plural(s.sets_completed, "set"),
                  s.total_volume_kg > 0 && formatVolume(s.total_volume_kg, unit)].filter(Boolean).join(" · ")}
              </span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}
