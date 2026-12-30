"use client";

import { LogOut } from "lucide-react";
import { useTransition, type ComponentProps } from "react";
import { toast } from "sonner";
import { signOut } from "@/lib/actions/auth";
import { STORAGE_PREFIX } from "@/lib/constants";
import { friendlyError } from "@/lib/errors";
import { Button } from "./ui/button";

export function SignOutButton(props: ComponentProps<typeof Button>) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant="secondary" loading={pending} {...props}
      onClick={() => start(async () => {
        try {
          await signOut();
        } catch (error) {
          if (typeof (error as { digest?: unknown })?.digest !== "string") return void toast.error(friendlyError(error));
          clearLocalData();
          throw error;
        }
        clearLocalData();
      })}
    >
      <LogOut aria-hidden /> Log out
    </Button>
  );
}

/** Leaves nothing personal behind for the next person who uses this device. */
function clearLocalData() {
  for (const storage of [localStorage, sessionStorage]) {
    Object.keys(storage).filter((k) => k.startsWith(STORAGE_PREFIX)).forEach((k) => storage.removeItem(k));
  }
}
