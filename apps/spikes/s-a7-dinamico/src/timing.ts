export function percentile(values: number[], fraction: number) {
  const ordered = [...values].sort((a, b) => a - b);
  return ordered[Math.ceil(ordered.length * fraction) - 1];
}

export function nextFrame() {
  return new Promise<DOMHighResTimeStamp>((resolve) => requestAnimationFrame(resolve));
}

export async function measureFramePeriod(sampleCount: number) {
  const samples = [];
  let previous = await nextFrame();
  for (let i = 0; i < sampleCount; i++) {
    const now = await nextFrame();
    samples.push(now - previous);
    previous = now;
  }
  return percentile(samples, 0.5);
}

export async function playReading(
  rate: number,
  wordCount: number,
  framePeriod: number,
  showWord: (index: number) => void,
  isPlaying = () => true,
) {
  const interval = 60_000 / rate;
  const start = await nextFrame();
  if (!isPlaying()) return;
  const changes = [start];
  const frames = [];
  let previous = start;
  let end = start;
  let lostFrames = 0;
  showWord(0);
  for (let index = 1; index <= wordCount;) {
    end = await nextFrame();
    if (!isPlaying()) return;
    if (document.hidden) throw new Error("The WebView went to the background");
    const gap = end - previous;
    frames.push(gap);
    lostFrames += Math.max(0, Math.round(gap / framePeriod) - 1);
    previous = end;
    // Choose the nearest refresh to an absolute deadline. Never advance twice in one frame.
    if (end + framePeriod / 2 >= start + index * interval) {
      if (index < wordCount) {
        showWord(index);
        changes.push(end);
      }
      index++;
    }
  }
  return { changes, frames, lostFrames, elapsedMs: end - start };
}

export async function measureReading(rate: number, durationMs: number, showWord: (index: number) => void) {
  const interval = 60_000 / rate;
  const wordCount = Math.round(durationMs / interval);
  if (!Number.isFinite(wordCount) || !Number.isFinite(rate) || rate <= 0 || wordCount < 2) {
    throw new Error("Invalid reading sample");
  }
  const framePeriod = await measureFramePeriod(90);
  const run = await playReading(rate, wordCount, framePeriod, showWord);
  if (!run) throw new Error("Measurement stopped early");
  const { changes, frames, lostFrames, elapsedMs } = run;
  const errors = changes.slice(1).map((time, i) => Math.abs(time - changes[i] - interval));
  return {
    rate,
    words: changes.length,
    elapsedMs,
    accumulatedDriftPct: (100 * Math.abs(elapsedMs - wordCount * interval)) / (wordCount * interval),
    meanWordErrorMs: errors.reduce((sum, value) => sum + value, 0) / errors.length,
    p95WordErrorMs: percentile(errors, 0.95),
    framePeriodMs: framePeriod,
    frames: frames.length,
    lostFrames,
    worstFrameMs: Math.max(...frames),
    framesOver50Ms: frames.filter((gap) => gap > 50).length,
  };
}
