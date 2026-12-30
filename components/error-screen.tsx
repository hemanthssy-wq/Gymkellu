"use client";

import { CloudOff } from "lucide-react";
import { useEffect } from "react";
import { Button } from "./ui/button";

export function ErrorScreen({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => console.error(error), [error]);
  return (
    <div role="alert" className="mx-auto flex min-h-[60dvh] max-w-sm flex-col items-center justify-center px-5 text-center">
      <CloudOff className="size-8 text-muted" aria-hidden />
      <h1 className="mt-4 text-xl font-semibold">This page couldn&apos;t load</h1>
      <p className="mt-2 text-muted">Check your internet connection and try again. If you haven&apos;t used the app for a week, the free database may be paused: your admin can wake it up on supabase.com.</p>
      <Button className="mt-6" onClick={retry}>Try again</Button>
    </div>
  );
}
