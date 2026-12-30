import type { Metadata } from "next";
import { MembersManager } from "@/components/group/members-manager";
import { PageHeader } from "@/components/ui/misc";
import { getMembers, requireAdminPage } from "@/lib/data/member";
import { hasSecretKey } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Members" };

export default async function MembersPage() {
  const me = await requireAdminPage();
  const members = await getMembers();
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Members" description={`${members.length} of ${me.maxMembers} places used`} />
      {!hasSecretKey() && (
        <p className="mb-6 rounded-xl bg-coral-dim p-4 text-sm text-coral">
          Invites are switched off because SUPABASE_SECRET_KEY is missing. The README explains where to add it.
        </p>
      )}
      <MembersManager members={members} meId={me.id} maxMembers={me.maxMembers} />
    </div>
  );
}
