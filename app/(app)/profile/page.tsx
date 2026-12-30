import { History, KeyRound, Users } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { BarChart } from "@/components/bar-chart";
import { AvatarUploader } from "@/components/profile/avatar-uploader";
import { InstallHelp } from "@/components/profile/install-help";
import { ProfileForm } from "@/components/profile/profile-form";
import { SignOutButton } from "@/components/sign-out-button";
import { Button } from "@/components/ui/button";
import { Card, SectionTitle, Stat } from "@/components/ui/card";
import { Badge } from "@/components/ui/misc";
import { getMember } from "@/lib/data/member";
import { getCompletedSessions, getSchedule, getTotals, HISTORY_DAYS } from "@/lib/data/workouts";
import { addDays, formatDate, startOfWeek } from "@/lib/dates";
import { formatVolume, fromKg } from "@/lib/units";
import { formatDuration, plural } from "@/lib/utils";
import { currentStreak, weeklyTotals } from "@/lib/workout-logic";

export const metadata: Metadata = { title: "Profile" };

const WEEKS = 8;

export default async function ProfilePage() {
  const me = await getMember();
  const monday = startOfWeek(me.today);
  const [totals, sessions, schedule] = await Promise.all([
    getTotals(),
    getCompletedSessions({ userId: me.id, since: addDays(monday, -(WEEKS - 1) * 7), limit: 200 }),
    getSchedule(addDays(me.today, -HISTORY_DAYS), addDays(me.today, 14)),
  ]);
  const mine = totals.get(me.id) ?? { workouts: 0, seconds: 0, sets: 0, volumeKg: 0 };
  const bars = (value: (s: (typeof sessions)[number]) => number, display: (n: number) => string) =>
    weeklyTotals(sessions, monday, WEEKS, value).map((w, i) => ({
      label: formatDate(w.monday, { day: "numeric", month: "short" }), value: w.total, display: display(w.total),
      detail: i === WEEKS - 1 ? "this week" : `week of ${formatDate(w.monday, { day: "numeric", month: "short" })}`,
    }));

  return (
    <div className="mx-auto max-w-3xl">
      <header className="flex items-center gap-4">
        <AvatarUploader userId={me.id} name={me.name} url={me.avatarUrl} />
        <div className="min-w-0">
          <h1 className="display truncate text-3xl">{me.name}</h1>
          <Badge className="mt-2" tone={me.role === "admin" ? "lime" : "neutral"}>{me.role === "admin" ? "Admin" : "Member"}</Badge>
        </div>
      </header>

      <section className="mt-8">
        <SectionTitle action={<Button asChild variant="ghost" size="sm"><Link href="/history"><History aria-hidden /> History</Link></Button>}>Your numbers</SectionTitle>
        <Card className="grid grid-cols-2 gap-5 sm:grid-cols-4">
          <Stat label="Workouts" value={mine.workouts} />
          <Stat label="In a row" value={currentStreak(me.id, schedule, me.today)} />
          <Stat label="Time trained" value={mine.seconds ? formatDuration(mine.seconds) : "–"} />
          <Stat label="Total volume" value={mine.volumeKg ? formatVolume(mine.volumeKg, me.weightUnit) : "–"} />
        </Card>
        {sessions.length > 0 && (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Card><BarChart title="Workouts" bars={bars(() => 1, (n) => plural(n, "workout"))} /></Card>
            <Card><BarChart title="Volume" bars={bars((s) => s.total_volume_kg, (n) => `${Math.round(fromKg(n, me.weightUnit)).toLocaleString("en-GB")} ${me.weightUnit}`)} /></Card>
          </div>
        )}
      </section>

      <section className="mt-8">
        <SectionTitle>Settings</SectionTitle>
        <Card><ProfileForm name={me.name} unit={me.weightUnit} rest={me.defaultRest} /></Card>
      </section>

      <section className="mt-8">
        <SectionTitle>Put Gymkellu on your phone</SectionTitle>
        <InstallHelp />
      </section>

      <section className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {me.role === "admin" && <Button asChild variant="secondary"><Link href="/members"><Users aria-hidden /> Manage members</Link></Button>}
        <Button asChild variant="secondary"><Link href="/auth/set-password"><KeyRound aria-hidden /> Change password</Link></Button>
        <SignOutButton />
      </section>

      <p className="mt-10 text-center text-sm text-muted">
        Starter exercise pictures: Exercise data by <a href="https://repdb.co" target="_blank" rel="noreferrer" className="underline underline-offset-4 hover:text-ink">RepDB (repdb.co)</a>.
        This app gives general information, not medical advice.
      </p>
    </div>
  );
}
