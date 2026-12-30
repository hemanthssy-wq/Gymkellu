"use client";

import { Copy, KeyRound, Share2, ShieldCheck, ShieldOff, UserMinus, UserPlus } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Dialog } from "@/components/ui/dialog";
import { Field, FormError, Input } from "@/components/ui/field";
import { Avatar, Badge } from "@/components/ui/misc";
import { changeRole, createSignInLink, inviteMember, removeMember } from "@/lib/actions/members";
import { friendlyError } from "@/lib/errors";
import type { MemberProfile } from "@/types";

type Link = { name: string; url: string };

export function MembersManager({ members, meId, maxMembers }: { members: MemberProfile[]; meId: string; maxMembers: number }) {
  const [link, setLink] = useState<Link | null>(null);
  const seats = maxMembers - members.length;
  return (
    <>
      <ul className="space-y-3">
        {members.map((m) => (
          <li key={m.id}>
            <Card>
              <div className="flex items-center gap-3">
                <Avatar name={m.name} url={m.avatarUrl} />
                <p className="min-w-0 flex-1 truncate font-semibold">{m.name}{m.id === meId && <span className="font-normal text-muted"> (you)</span>}</p>
                <Badge tone={m.role === "admin" ? "lime" : "neutral"}>{m.role === "admin" ? "Admin" : "Member"}</Badge>
              </div>
              {m.id !== meId && (
                <div className="mt-4 flex flex-wrap gap-2">
                  <LinkButton member={m} onLink={setLink} />
                  {m.role === "member"
                    ? <ConfirmButton variant="secondary" size="sm" title={`Make ${m.name} an admin?`} description="They will be able to change schedules, exercises and members, just like you."
                        confirmLabel="Make admin" success={`${m.name} is now an admin.`} action={() => changeRole(m.id, "admin")}><ShieldCheck aria-hidden /> Make admin</ConfirmButton>
                    : <ConfirmButton variant="secondary" size="sm" title={`Remove admin rights from ${m.name}?`} description="They stay in the group as a member."
                        confirmLabel="Remove rights" success={`${m.name} is now a member.`} action={() => changeRole(m.id, "member")}><ShieldOff aria-hidden /> Remove admin rights</ConfirmButton>}
                  <ConfirmButton variant="secondary" size="sm" title={`Remove ${m.name} from the group?`} description="They lose access right away. Their history is kept, and you can invite the same email again later."
                    confirmLabel="Remove" success={`${m.name} was removed.`} action={() => removeMember(m.id)}><UserMinus aria-hidden /> Remove</ConfirmButton>
                </div>
              )}
            </Card>
          </li>
        ))}
      </ul>

      <div className="mt-8">
        {seats > 0 ? <InviteForm seats={seats} onLink={setLink} /> : (
          <p className="rounded-card border border-line p-4 text-sm text-muted">All {maxMembers} places are taken. Remove someone before inviting a new person.</p>
        )}
      </div>
      <LinkDialog link={link} onClose={() => setLink(null)} />
    </>
  );
}

function InviteForm({ seats, onLink }: { seats: number; onLink: (link: Link) => void }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const name = String(data.get("name"));
    start(async () => {
      setError(null);
      try {
        const result = await inviteMember({ name, email: String(data.get("email")) });
        if (!result.ok) return setError(result.error);
        form.reset();
        onLink({ name, url: result.data.link });
      } catch (e) {
        setError(friendlyError(e));
      }
    });
  };

  return (
    <Card>
      <h2 className="text-lg font-semibold">Invite a friend</h2>
      <p className="mt-1 text-sm text-muted">You get a private link to send them, for example on WhatsApp. No email is sent. {seats === 1 ? "1 place" : `${seats} places`} left.</p>
      <form onSubmit={submit} className="mt-5 space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Name"><Input name="name" required maxLength={40} autoComplete="off" /></Field>
          <Field label="Email"><Input name="email" type="email" required autoComplete="off" autoCapitalize="none" /></Field>
        </div>
        <FormError>{error}</FormError>
        <Button type="submit" loading={pending}><UserPlus aria-hidden /> Create invite link</Button>
      </form>
    </Card>
  );
}

function LinkButton({ member, onLink }: { member: MemberProfile; onLink: (link: Link) => void }) {
  const [pending, start] = useTransition();
  return (
    <Button variant="secondary" size="sm" loading={pending} onClick={() => start(async () => {
      try {
        const result = await createSignInLink(member.id);
        if (result.ok) onLink({ name: member.name, url: result.data.link });
        else toast.error(result.error);
      } catch (error) {
        toast.error(friendlyError(error));
      }
    })}><KeyRound aria-hidden /> New sign-in link</Button>
  );
}

function LinkDialog({ link, onClose }: { link: Link | null; onClose: () => void }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link!.url);
      toast.success("Link copied.");
    } catch {
      toast.error("Copying isn't allowed here. Press and hold the link to copy it.");
    }
  };
  return (
    <Dialog open={link !== null} onOpenChange={(open) => !open && onClose()} title={`Link for ${link?.name ?? ""}`}
      description="Send this only to them. It works once, for about an hour, and lets them choose a password. If it expires, create a new sign-in link here.">
      <p className="rounded-xl bg-raised p-3 font-mono text-sm break-all select-all" data-testid="invite-link">{link?.url}</p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <Button onClick={copy}><Copy aria-hidden /> Copy link</Button>
        <Button variant="secondary" onClick={() => navigator.share ? navigator.share({ title: "Gymkellu", text: `Join me on Gymkellu, ${link!.name}:`, url: link!.url }).catch(() => {}) : copy()}><Share2 aria-hidden /> Share</Button>
      </div>
    </Dialog>
  );
}
