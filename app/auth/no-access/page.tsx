import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { SignOutButton } from "@/components/sign-out-button";

export const metadata: Metadata = { title: "No access" };

export default function NoAccessPage() {
  return (
    <AuthShell title="You're not in the group" description="This account isn't a member of the group. Ask your admin to invite you, then log in again.">
      <SignOutButton size="lg" className="w-full" />
    </AuthShell>
  );
}
