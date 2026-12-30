import Link from "next/link";
import { BottomNav, Sidebar } from "@/components/layout/nav";
import { Avatar } from "@/components/ui/misc";
import { getMember } from "@/lib/data/member";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const me = await getMember();
  return (
    <>
      <Sidebar
        footer={
          <Link href="/profile" className="flex items-center gap-3 rounded-xl p-2 hover:bg-surface">
            <Avatar name={me.name} url={me.avatarUrl} size="sm" />
            <span className="min-w-0">
              <span className="block truncate text-sm font-semibold">{me.name}</span>
              <span className="block text-xs text-muted">{me.role === "admin" ? "Admin" : "Member"}</span>
            </span>
          </Link>
        }
      />
      <div className="lg:pl-60">
        <main className="mx-auto w-full max-w-5xl px-4 pt-[calc(1.5rem+var(--safe-top))] pb-[calc(var(--nav-height)+var(--safe-bottom)+2rem)] sm:px-6 lg:px-10 lg:pt-10 lg:pb-16">
          {children}
        </main>
      </div>
      <BottomNav />
    </>
  );
}
