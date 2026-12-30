"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { STORAGE_PREFIX } from "@/lib/constants";

type Timer = { endsAt: number; total: number };
const KEY = `${STORAGE_PREFIX}timer`;

/**
 * A countdown based on the clock rather than on ticks, so it stays right when
 * the phone sleeps. With `persist` it also survives opening another page.
 */
export function useCountdown(onDone: () => void, { persist = false } = {}) {
  const [timer, setTimer] = useState<Timer | null>(null);
  const [now, setNow] = useState(0);
  const done = useRef(onDone);
  useEffect(() => { done.current = onDone; });

  const set = useCallback((next: Timer | null) => {
    setNow(Date.now());
    setTimer(next);
    if (!persist) return;
    if (next) sessionStorage.setItem(KEY, JSON.stringify(next));
    else sessionStorage.removeItem(KEY);
  }, [persist]);

  useEffect(() => {
    if (!persist) return;
    const saved = sessionStorage.getItem(KEY);
    const parsed = saved && (JSON.parse(saved) as Timer);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser storage is only readable after mounting
    if (parsed && parsed.endsAt > Date.now()) set(parsed);
  }, [persist, set]);

  useEffect(() => {
    if (!timer) return;
    const id = setInterval(() => {
      setNow(Date.now());
      if (Date.now() < timer.endsAt) return;
      set(null);
      // Stay quiet if the phone was asleep long past the end.
      if (Date.now() - timer.endsAt < 5000) alertDone();
      done.current();
    }, 250);
    return () => clearInterval(id);
  }, [timer, set]);

  const start = useCallback((seconds: number) => {
    unlockSound();
    set({ endsAt: Date.now() + seconds * 1000, total: seconds });
  }, [set]);
  const add = useCallback((seconds: number) => {
    if (timer) set({ endsAt: Math.max(Date.now(), timer.endsAt + seconds * 1000), total: Math.max(1, timer.total + seconds) });
  }, [timer, set]);
  const stop = useCallback(() => set(null), [set]);

  const remaining = timer ? Math.max(0, Math.ceil((timer.endsAt - now) / 1000)) : 0;
  return { running: timer !== null, remaining, total: timer?.total ?? 0, start, add, stop };
}

let audio: AudioContext | null = null;

/** Phones only allow sound after a tap, so this runs when a timer is started. */
function unlockSound() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch {
    // No sound support: the timer still works.
  }
}

function alertDone() {
  navigator.vibrate?.([200, 100, 200]);
  if (!audio) return;
  for (const [i, frequency] of [660, 880].entries()) {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const at = audio.currentTime + i * 0.18;
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.25, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 0.16);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(at);
    oscillator.stop(at + 0.17);
  }
}
