"use client";

import { useActionState, type ReactNode } from "react";
import type { ActionResult } from "@/types";
import { friendlyError } from "@/lib/errors";
import { Button } from "./ui/button";
import { FormError } from "./ui/field";

/** A form that runs a server action and shows its error, or `done` when it worked. */
export function ActionForm({ action, submitLabel, done, children }: {
  action: (state: unknown, form: FormData) => Promise<ActionResult>;
  submitLabel: string;
  done?: ReactNode;
  children?: ReactNode;
}) {
  const [state, submit, pending] = useActionState<ActionResult | null, FormData>(async (previous, form) => {
    try {
      return await action(previous, form);
    } catch (error) {
      // Redirects travel as errors too, and must be passed on.
      if (typeof (error as { digest?: unknown })?.digest === "string") throw error;
      return { ok: false, error: friendlyError(error) };
    }
  }, null);

  if (state?.ok && done) return done;
  return (
    <form action={submit} className="space-y-5">
      {children}
      <FormError>{state && !state.ok ? state.error : null}</FormError>
      <Button type="submit" size="lg" className="w-full" loading={pending}>{submitLabel}</Button>
    </form>
  );
}
