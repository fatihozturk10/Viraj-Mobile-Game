import { useSyncExternalStore } from 'react';
import { HudStats } from '../types/game';

export type HudStatsListener = (stats: HudStats) => void;

/**
 * Lightweight pub/sub store for high-frequency driving telemetry (`HudStats`).
 * Lets small in-game HUD gauges and canvas/DOM overlays subscribe directly
 * without triggering root `<App />` or full `<GameHud />` tree re-renders.
 */
export class HudStatsStore {
  private current: HudStats;
  private listeners = new Set<HudStatsListener>();

  constructor(initialStats: HudStats) {
    this.current = initialStats;
  }

  getSnapshot = (): HudStats => this.current;

  publish(next: HudStats): void {
    this.current = next;
    for (const listener of this.listeners) {
      listener(next);
    }
  }

  subscribe = (listener: HudStatsListener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
}

export function useHudStats(store: HudStatsStore): HudStats {
  return useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    store.getSnapshot,
  );
}

export function useHudSelector<T>(
  store: HudStatsStore,
  selector: (stats: HudStats) => T,
): T {
  return useSyncExternalStore(
    store.subscribe,
    () => selector(store.getSnapshot()),
    () => selector(store.getSnapshot()),
  );
}
