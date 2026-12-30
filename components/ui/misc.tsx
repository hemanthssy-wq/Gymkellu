import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Badge({ children, tone = "neutral", className }: {
  children: ReactNode; tone?: "neutral" | "lime" | "coral"; className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-semibold whitespace-nowrap [&_svg]:size-3.5",
        tone === "neutral" && "bg-raised text-muted",
        tone === "lime" && "bg-lime-dim text-lime",
        tone === "coral" && "bg-coral-dim text-coral",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Progress({ value, label, className }: { value: number; label: string; className?: string }) {
  return (
    <div
      role="progressbar" aria-label={label} aria-valuenow={value} aria-valuemin={0} aria-valuemax={100}
      className={cn("h-2 overflow-hidden rounded-full bg-raised", className)}
    >
      <div className="h-full rounded-full bg-lime transition-[width] duration-300" style={{ width: `${value}%` }} />
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children, action }: {
  icon: LucideIcon; title: string; children?: ReactNode; action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center rounded-card border border-dashed border-line px-6 py-10 text-center">
      <Icon className="size-7 text-muted" aria-hidden />
      <p className="mt-3 font-semibold">{title}</p>
      {children && <p className="mt-1 max-w-sm text-sm text-muted">{children}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-card bg-surface", className)} />;
}

export function PageHeader({ title, description, action }: { title: ReactNode; description?: ReactNode; action?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div className="min-w-0">
        <h1 className="display text-3xl sm:text-4xl">{title}</h1>
        {description && <p className="mt-2 text-muted">{description}</p>}
      </div>
      {action}
    </header>
  );
}

const SIZES = { sm: "size-9 text-sm", md: "size-12 text-base", lg: "size-20 text-2xl" };

export function Avatar({ name, url, size = "md" }: { name: string; url: string | null; size?: keyof typeof SIZES }) {
  const base = cn("shrink-0 rounded-full", SIZES[size]);
  // eslint-disable-next-line @next/next/no-img-element -- private photo behind a sign-in check
  if (url) return <img src={url} alt="" className={cn(base, "bg-raised object-cover")} />;
  return (
    <span aria-hidden className={cn(base, "grid place-items-center bg-raised font-semibold text-ink ring-1 ring-line ring-inset")}>
      {[...name.trim()][0]?.toUpperCase() ?? "?"}
    </span>
  );
}
