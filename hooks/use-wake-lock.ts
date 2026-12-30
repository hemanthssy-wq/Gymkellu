"use client";

import { useEffect } from "react";

/** Keeps the screen on during a workout, where the phone supports it. */
export function useWakeLock() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    let active = true;
    const request = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const next = await navigator.wakeLock?.request("screen");
        if (active) lock = next ?? null;
        else void next?.release();
      } catch {
        // Refused, for example on low battery. Nothing to do.
      }
    };
    void request();
    // The phone drops the lock whenever the app goes to the background.
    document.addEventListener("visibilitychange", request);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", request);
      void lock?.release();
    };
  }, []);
}
