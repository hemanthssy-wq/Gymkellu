"use client";

import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { Field, Textarea } from "@/components/ui/field";
import { deleteSession, saveSessionNote } from "@/lib/actions/sessions";
import { friendlyError } from "@/lib/errors";

export function SessionNote({ sessionId, initial }: { sessionId: string; initial: string }) {
  const [saved, setSaved] = useState(initial);
  const [note, setNote] = useState(initial);
  const [pending, start] = useTransition();
  const save = () => start(async () => {
    try {
      const result = await saveSessionNote(sessionId, note);
      if (!result.ok) return void toast.error(result.error);
      setSaved(note);
      toast.success("Note saved.");
    } catch (error) {
      toast.error(friendlyError(error));
    }
  });
  return (
    <div className="space-y-3">
      <Field label="Your notes" hint="Only you can see these."><Textarea value={note} maxLength={2000} onChange={(e) => setNote(e.target.value)} /></Field>
      {note !== saved && <Button variant="secondary" loading={pending} onClick={save}>Save note</Button>}
    </div>
  );
}

export function DeleteSessionButton({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  return (
    <ConfirmButton variant="ghost" title="Delete this workout from your history?" description="Its sets and notes are deleted, and your streak and totals change. This can't be undone."
      confirmLabel="Delete" success="Workout deleted." action={() => deleteSession(sessionId)} onDone={() => router.push("/history")}><Trash2 aria-hidden /> Delete from history</ConfirmButton>
  );
}
