"use client";

import { CalendarDays, Dumbbell, House, User, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/utils";

const ITEMS = [
  { href: "/", label: "Home", icon: House, also: [] },
  { href: "/schedule", label: "Schedule", icon: CalendarDays, also: [] },
  { href: "/exercises", label: "Exercises", icon: Dumbbell, also: [] },
  { href: "/group", label: "Group", icon: Users, also: ["/members"] },
  { href: "/profile", label: "Profile", icon: User, also: ["/history"] },
];

function useActive() {
  const pathname = usePathname();
  return (item: (typeof ITEMS)[number]) =>
    item.href === "/" ? pathname === "/" : [item.href, ...item.also].some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export function Sidebar({ footer }: { footer: ReactNode }) {
  const isActive = useActive();
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-bg p-4 lg:flex">
      <Link href="/" className="px-2 py-3" aria-label="Gymkellu home"><Logo /></Link>
      <nav aria-label="Main" className="mt-6 flex flex-col gap-1">
        {ITEMS.map((item) => (
          <Link
            key={item.href} href={item.href} aria-current={isActive(item) ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold transition-colors",
              isActive(item) ? "bg-raised text-lime" : "text-muted hover:bg-surface hover:text-ink",
            )}
          >
            <item.icon className="size-5" aria-hidden /> {item.label}
          </Link>
        ))}
      </nav>
      <div className="mt-auto">{footer}</div>
    </aside>
  );
}

export function BottomNav() {
  const isActive = useActive();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/95 pb-safe backdrop-blur lg:hidden">
      <ul className="mx-auto flex h-(--nav-height) max-w-lg">
        {ITEMS.map((item) => (
          <li key={item.href} className="flex-1">
            <Link
              href={item.href} aria-current={isActive(item) ? "page" : undefined}
              className={cn(
                "flex h-full flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors",
                isActive(item) ? "text-lime" : "text-muted",
              )}
            >
              <item.icon className="size-[22px]" aria-hidden /> {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
