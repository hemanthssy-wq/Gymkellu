import { CalendarClock, CircleCheck, CircleX, Moon, Play, Sun } from "lucide-react";
import type { WorkoutStatus } from "@/lib/workout-logic";
import { Badge } from "./ui/misc";

const STATUS = {
  completed: { label: "Completed", icon: CircleCheck, tone: "lime" },
  in_progress: { label: "In progress", icon: Play, tone: "lime" },
  today: { label: "Today", icon: Sun, tone: "neutral" },
  upcoming: { label: "Upcoming", icon: CalendarClock, tone: "neutral" },
  missed: { label: "Missed", icon: CircleX, tone: "coral" },
  rest: { label: "Rest", icon: Moon, tone: "neutral" },
} as const;

export function StatusBadge({ status }: { status: WorkoutStatus }) {
  const { label, icon: Icon, tone } = STATUS[status];
  return <Badge tone={tone}><Icon aria-hidden /> {label}</Badge>;
}

export function StatusIcon({ status, className }: { status: WorkoutStatus; className?: string }) {
  const { icon: Icon } = STATUS[status];
  const color = status === "missed" ? "text-coral" : status === "completed" || status === "in_progress" ? "text-lime" : "text-muted";
  return <Icon aria-hidden className={`${color} ${className ?? "size-4"}`} />;
}
