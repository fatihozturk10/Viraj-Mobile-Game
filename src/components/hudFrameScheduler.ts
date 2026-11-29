export const IS_COARSE_MOBILE =
  typeof window !== 'undefined' &&
  (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') ||
    Boolean(window.matchMedia?.('(pointer: coarse)').matches));

export interface HudFrameSubscription {
  wake: () => void;
  unsubscribe: () => void;
}

export type HudFrameCallback = (now: number, dt: number) => boolean;

interface SubscriberRecord {
  cb: HudFrameCallback;
  active: boolean;
}

const awakeSubscribers = new Set<SubscriberRecord>();
let rafId = 0;
let lastTime = 0;

function tickHudFrame(now: number): void {
  rafId = 0;
  if (awakeSubscribers.size === 0) return;

  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;

  // Iterate over a static snapshot array or directly handle removals safely
  // Set iteration in JS handles deletions during iteration cleanly, and any newly added items won't be missed
  for (const sub of awakeSubscribers) {
    if (!sub.active) {
      awakeSubscribers.delete(sub);
      continue;
    }
    const keepAwake = sub.cb(now, dt);
    if (!keepAwake) {
      awakeSubscribers.delete(sub);
    }
  }

  if (awakeSubscribers.size > 0) {
    rafId = requestAnimationFrame(tickHudFrame);
  }
}

function ensureRunning(): void {
  if (rafId === 0 && awakeSubscribers.size > 0) {
    lastTime = performance.now();
    rafId = requestAnimationFrame(tickHudFrame);
  }
}

export function subscribeHudFrame(cb: HudFrameCallback): HudFrameSubscription {
  const record: SubscriberRecord = { cb, active: true };
  awakeSubscribers.add(record);
  ensureRunning();

  return {
    wake: () => {
      if (!record.active) return;
      if (!awakeSubscribers.has(record)) {
        awakeSubscribers.add(record);
        ensureRunning();
      }
    },
    unsubscribe: () => {
      record.active = false;
      awakeSubscribers.delete(record);
      if (awakeSubscribers.size === 0 && rafId !== 0) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    },
  };
}
