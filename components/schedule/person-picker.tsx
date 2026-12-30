import Link from "next/link";
import { Avatar } from "@/components/ui/misc";
import { cn } from "@/lib/utils";
import type { MemberProfile } from "@/types";

/** Whose schedule to look at. */
export function PersonPicker({ members, selected, href }: { members: MemberProfile[]; selected: string; href: (id: string) => string }) {
  if (members.length < 2) return null;
  return (
    <nav aria-label="Whose schedule" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      {members.map((m, i) => (
        <Link
          key={m.id} href={href(m.id)} scroll={false} aria-current={m.id === selected ? "true" : undefined}
          className={cn(
            "flex min-h-11 items-center gap-2 rounded-full border py-1 pr-4 pl-1 text-sm font-semibold whitespace-nowrap transition-colors",
            m.id === selected ? "border-lime bg-lime-dim text-ink" : "border-line text-muted hover:text-ink",
          )}
        >
          <Avatar name={m.name} url={m.avatarUrl} size="sm" /> {i === 0 ? "You" : m.name}
        </Link>
      ))}
    </nav>
  );
}
