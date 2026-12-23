import { useEffect, useState } from 'react';

const COMBO_SLIDE_INTERVAL_MS = 5000;

let sharedTick = 0;
let sharedTimer: number | null = null;
const listeners = new Set<(tick: number) => void>();

function ensureTimerStarted() {
  if (sharedTimer !== null || typeof window === 'undefined') return;
  sharedTimer = window.setInterval(() => {
    sharedTick += 1;
    listeners.forEach((cb) => cb(sharedTick));
  }, COMBO_SLIDE_INTERVAL_MS);
}

function stopTimerIfUnused() {
  if (listeners.size === 0 && sharedTimer !== null && typeof window !== 'undefined') {
    window.clearInterval(sharedTimer);
    sharedTimer = null;
  }
}

export function useSyncedComboTick(): number {
  const [tick, setTick] = useState(sharedTick);

  useEffect(() => {
    const handler = (nextTick: number) => setTick(nextTick);
    listeners.add(handler);
    ensureTimerStarted();
    return () => {
      listeners.delete(handler);
      stopTimerIfUnused();
    };
  }, []);

  return tick;
}

