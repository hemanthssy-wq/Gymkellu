"use client";

import { useState, useTransition, type ComponentProps } from "react";
import { toast } from "sonner";
import { friendlyError } from "@/lib/errors";
import type { ActionResult } from "@/types";
import { Button } from "./button";
import { Dialog } from "./dialog";

/** A button that asks first, then runs an action and reports how it went. */
export function ConfirmButton({ title, description, confirmLabel, action, onDone, success, children, ...button }: {
  title: string;
  description: string;
  confirmLabel: string;
  action: () => Promise<ActionResult<unknown>>;
  onDone?: () => void;
  success?: string;
} & Omit<ComponentProps<typeof Button>, "title" | "action">) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  const run = () =>
    start(async () => {
      try {
        const result = await action();
        if (!result.ok) return void toast.error(result.error);
        setOpen(false);
        if (success) toast.success(success);
        onDone?.();
      } catch (error) {
        toast.error(friendlyError(error));
      }
    });

  return (
    <>
      <Button {...button} onClick={() => setOpen(true)}>{children}</Button>
      <Dialog open={open} onOpenChange={setOpen} title={title} description={description}>
        <div className="mt-2 grid grid-cols-2 gap-3">
          <Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="danger" loading={pending} onClick={run}>{confirmLabel}</Button>
        </div>
      </Dialog>
    </>
  );
}
