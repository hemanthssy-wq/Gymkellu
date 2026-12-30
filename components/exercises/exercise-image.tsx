"use client";

import { Dumbbell } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

/** An exercise picture that falls back to a drawn placeholder, never a broken image. */
export function ExerciseImage({ src, alt, className, eager, compact }: {
  src: string | null; alt: string; className?: string; eager?: boolean; compact?: boolean;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  if (!src || failed === src) {
    return (
      <div role="img" aria-label={`${alt} (no picture yet)`}
        className={cn("grid aspect-square place-items-center bg-raised text-muted", className)}>
        <span className="flex flex-col items-center gap-2 text-center">
          <Dumbbell className={compact ? "size-5" : "size-9"} aria-hidden />
          {!compact && <span className="px-3 text-sm">No picture yet</span>}
        </span>
      </div>
    );
  }
  return (
    // Already a small JPEG, so Vercel's image optimiser (which has a monthly limit) isn't needed.
    // crossOrigin lets the service worker keep a proper copy for offline use.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} crossOrigin="anonymous" decoding="async" loading={eager ? "eager" : "lazy"}
      width={512} height={512} onError={() => setFailed(src)}
      className={cn("aspect-square bg-[#dff3fc] object-contain", className)} />
  );
}
