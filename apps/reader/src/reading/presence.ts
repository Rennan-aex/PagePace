// M2-T02: what the dynamic reader asks of the device while it plays. During the
// countdown and the reading the Android bars hide (A-048) and the screen stays
// on (A-051); pausing, finishing or leaving gives both back.
import { Capacitor, SystemBars } from "@capacitor/core";

export interface ReadingPresence {
  setActive(active: boolean): Promise<void>;
}

export function devicePresence(): ReadingPresence {
  let active = false;
  let bars: Promise<void> = Promise.resolve();
  let lock: WakeLockSentinel | undefined;
  let lockRequest = 0;

  async function keepScreenOn(request: number) {
    if (!navigator.wakeLock) return;
    try {
      const sentinel = await navigator.wakeLock.request("screen");
      // Paused while the request was pending: give it back at once.
      if (active && request === lockRequest && !document.hidden) lock = sentinel;
      else await sentinel.release();
    } catch (error) {
      console.warn("Could not keep the screen awake", error);
    }
  }

  return {
    setActive(next: boolean) {
      if (next === active) return bars;
      active = next;
      lockRequest += 1;
      if (next) void keepScreenOn(lockRequest);
      else {
        void lock?.release();
        lock = undefined;
      }
      if (Capacitor.getPlatform() === "android") {
        bars = bars
          .then(() => (next ? SystemBars.hide() : SystemBars.show()))
          .catch((error: unknown) => console.error("Could not update Android system bars", error));
      }
      return bars;
    },
  };
}
