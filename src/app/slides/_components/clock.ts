/**
 * Presenter timer as a tiny external store, so only the timer readout
 * re-renders every tick (not the slides).
 */
export interface ClockSnapshot {
  secs: number;
  running: boolean;
}

export function createClock() {
  let acc = 0;
  let since: number | null = null;
  let timer: number | undefined;
  let snapshot: ClockSnapshot = { secs: 0, running: false };
  const subs = new Set<() => void>();

  const emit = () => {
    const secs = Math.floor((acc + (since !== null ? Date.now() - since : 0)) / 1000);
    const running = since !== null;
    if (secs !== snapshot.secs || running !== snapshot.running) {
      snapshot = { secs, running };
      subs.forEach((cb) => cb());
    }
  };

  return {
    start() {
      if (since === null) since = Date.now();
      if (timer === undefined) timer = window.setInterval(emit, 250);
      emit();
    },
    pause() {
      if (since !== null) {
        acc += Date.now() - since;
        since = null;
      }
      emit();
    },
    toggle() {
      if (since === null) this.start();
      else this.pause();
    },
    reset() {
      acc = 0;
      if (since !== null) since = Date.now();
      emit();
    },
    dispose() {
      window.clearInterval(timer);
      timer = undefined;
    },
    subscribe(cb: () => void) {
      subs.add(cb);
      return () => {
        subs.delete(cb);
      };
    },
    getSnapshot() {
      return snapshot;
    },
  };
}

export type Clock = ReturnType<typeof createClock>;

export function formatClock(total: number) {
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
