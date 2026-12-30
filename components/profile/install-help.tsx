"use client";

import { CircleCheck, Download } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

/** Chrome's own install prompt, which TypeScript doesn't know about yet. */
type InstallPrompt = Event & { prompt: () => Promise<unknown> };

const standalone = () => window.matchMedia("(display-mode: standalone)");
const subscribe = (change: () => void) => {
  const query = standalone();
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
};

export function InstallHelp() {
  const installed = useSyncExternalStore(subscribe, () => standalone().matches, () => false);
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);

  useEffect(() => {
    const keep = (event: Event) => {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    };
    window.addEventListener("beforeinstallprompt", keep);
    return () => window.removeEventListener("beforeinstallprompt", keep);
  }, []);

  if (installed) {
    return <Card className="flex items-center gap-3"><CircleCheck className="size-5 text-lime" aria-hidden /> Gymkellu is installed on this device.</Card>;
  }
  return (
    <Card className="space-y-4">
      {prompt && <Button onClick={() => prompt.prompt().then(() => setPrompt(null))}><Download aria-hidden /> Install app</Button>}
      <p><span className="font-semibold">iPhone or iPad:</span> <span className="text-muted">open this website in Safari, tap Share, then Add to Home Screen.</span></p>
      <p><span className="font-semibold">Android:</span> <span className="text-muted">open this website in Chrome, open the menu, then tap Install app or Add to Home screen.</span></p>
    </Card>
  );
}
