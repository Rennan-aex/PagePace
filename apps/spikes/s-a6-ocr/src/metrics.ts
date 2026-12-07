export type FrameStats = {
  count: number;
  median: number;
  p95: number | null;
  worst: number;
  over34: number;
  over50: number;
  over200: number;
};

const r2 = (x: number): number => Math.round(x * 100) / 100;

export function summarize(deltas: readonly number[]): FrameStats {
  const n = deltas.length;
  if (n === 0) {
    return { count: 0, median: 0, p95: null, worst: 0, over34: 0, over50: 0, over200: 0 };
  }
  const s = [...deltas].sort((a, b) => a - b);
  const at = (p: number): number => s[Math.min(n - 1, Math.round(p * (n - 1)))];
  const over = (ms: number): number => deltas.filter((d) => d > ms).length;
  return {
    count: n,
    median: r2(at(0.5)),
    p95: n >= 100 ? r2(at(0.95)) : null,
    worst: r2(s[n - 1]),
    over34: over(34),
    over50: over(50),
    over200: over(200),
  };
}

export class FrameRecorder {
  private raf = 0;
  private last = 0;
  private deltas: number[] = [];

  start(): void {
    this.stop();
    this.deltas = [];
    this.last = 0;
    const tick = (t: number): void => {
      if (this.last > 0) {
        this.deltas.push(t - this.last);
      }
      this.last = t;
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop(): FrameStats {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    const stats = summarize(this.deltas);
    this.deltas = [];
    return stats;
  }
}

export type RenderSample = { page: number; ms: number; level: string };

export function renderSummary(samples: readonly RenderSample[]): {
  count: number;
  median: number;
  worst: number;
  totalMs: number;
} {
  if (samples.length === 0) {
    return { count: 0, median: 0, worst: 0, totalMs: 0 };
  }
  const ms = samples.map((s) => s.ms).sort((a, b) => a - b);
  const total = samples.reduce((acc, s) => acc + s.ms, 0);
  return {
    count: samples.length,
    median: r2(ms[Math.floor(ms.length / 2)]),
    worst: r2(ms[ms.length - 1]),
    totalMs: r2(total),
  };
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

export function nextFrame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => resolve());
  });
}
