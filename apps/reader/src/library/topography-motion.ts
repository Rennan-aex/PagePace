// A-120 (M5D-T05): the contour ornament of the PC, drawn live. One slowly evolving noise field
// (x, y and time) is cut at a few levels and only the borders between them are drawn, as thin
// lines (marching squares on a coarse grid). Every canvas samples the field in window
// coordinates, so the title band and the sidebar show one continuous relief.

const GRADIENTS = [
  1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0, 1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 0, 1, 1, 0, -1,
  1, 0, 1, -1, 0, -1, -1,
];
const perm = new Uint8Array(512);
const perm12 = new Uint8Array(512);
{
  const table = new Uint8Array(256);
  for (let i = 0; i < 256; i++) table[i] = i;
  // Fixed seed: the same relief every time the program opens.
  let seed = 20261219;
  for (let i = 255; i > 0; i--) {
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
    const j = seed % (i + 1);
    const swap = table[i] ?? 0;
    table[i] = table[j] ?? 0;
    table[j] = swap;
  }
  for (let i = 0; i < 512; i++) {
    perm[i] = table[i & 255] ?? 0;
    perm12[i] = (perm[i] ?? 0) % 12;
  }
}

function corner(gi: number, x: number, y: number, z: number) {
  let t = 0.6 - x * x - y * y - z * z;
  if (t <= 0) return 0;
  const g = gi * 3;
  t *= t;
  return (
    t *
    t *
    ((GRADIENTS[g] ?? 0) * x + (GRADIENTS[g + 1] ?? 0) * y + (GRADIENTS[g + 2] ?? 0) * z)
  );
}

/** 3D simplex noise (Gustavson), about −1 to 1. */
export function noise3(x: number, y: number, z: number): number {
  const F3 = 1 / 3;
  const G3 = 1 / 6;
  const s = (x + y + z) * F3;
  const i = Math.floor(x + s);
  const j = Math.floor(y + s);
  const k = Math.floor(z + s);
  const t = (i + j + k) * G3;
  const x0 = x - i + t;
  const y0 = y - j + t;
  const z0 = z - k + t;
  let i1: number, j1: number, k1: number, i2: number, j2: number, k2: number;
  if (x0 >= y0) {
    if (y0 >= z0) [i1, j1, k1, i2, j2, k2] = [1, 0, 0, 1, 1, 0];
    else if (x0 >= z0) [i1, j1, k1, i2, j2, k2] = [1, 0, 0, 1, 0, 1];
    else [i1, j1, k1, i2, j2, k2] = [0, 0, 1, 1, 0, 1];
  } else if (y0 < z0) [i1, j1, k1, i2, j2, k2] = [0, 0, 1, 0, 1, 1];
  else if (x0 < z0) [i1, j1, k1, i2, j2, k2] = [0, 1, 0, 0, 1, 1];
  else [i1, j1, k1, i2, j2, k2] = [0, 1, 0, 1, 1, 0];
  const ii = i & 255;
  const jj = j & 255;
  const kk = k & 255;
  const p = (index: number) => perm[index] ?? 0;
  const g = (index: number) => perm12[index] ?? 0;
  return (
    32 *
    (corner(g(ii + p(jj + p(kk))), x0, y0, z0) +
      corner(
        g(ii + i1 + p(jj + j1 + p(kk + k1))),
        x0 - i1 + G3,
        y0 - j1 + G3,
        z0 - k1 + G3,
      ) +
      corner(
        g(ii + i2 + p(jj + j2 + p(kk + k2))),
        x0 - i2 + 2 * G3,
        y0 - j2 + 2 * G3,
        z0 - k2 + 2 * G3,
      ) +
      corner(g(ii + 1 + p(jj + 1 + p(kk + 1))), x0 - 1 + 3 * G3, y0 - 1 + 3 * G3, z0 - 1 + 3 * G3))
  );
}

/** Size of the islands, in CSS px (the PO's choice in the prototype). */
export const TOPOGRAPHY_SCALE = 430;

/** Large islands with a little detail, so the borders are not perfectly round. */
export function relief(x: number, y: number, time: number, scale = TOPOGRAPHY_SCALE): number {
  const detail = scale * 0.38;
  return (
    0.8 * noise3(x / scale, y / scale, time) +
    0.2 * noise3(x / detail + 31.7, y / detail - 12.3, time * 1.6)
  );
}

/** The three levels chosen by the PO (A-120); the highest one is drawn in amber. */
export const TOPOGRAPHY_LEVELS = [-0.42, 0, 0.42] as const;

export interface PathSink {
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
}

/**
 * Marching squares: the border of `level` in a grid of `columns × rows` samples spaced `cell`
 * apart, written as separate segments. A saddle follows the value at the cell centre.
 */
export function contour(
  values: ArrayLike<number>,
  columns: number,
  rows: number,
  cell: number,
  level: number,
  sink: PathSink,
) {
  const at = (index: number) => values[index] ?? 0;
  for (let j = 0; j < rows - 1; j++) {
    const top = j * columns;
    const bottom = top + columns;
    const y = j * cell;
    for (let i = 0; i < columns - 1; i++) {
      const a = at(top + i);
      const b = at(top + i + 1);
      const c = at(bottom + i + 1);
      const d = at(bottom + i);
      const index = (a > level ? 8 : 0) | (b > level ? 4 : 0) | (c > level ? 2 : 0) | (d > level ? 1 : 0);
      if (index === 0 || index === 15) continue;
      const x = i * cell;
      const T = (): [number, number] => [x + (cell * (level - a)) / (b - a), y];
      const R = (): [number, number] => [x + cell, y + (cell * (level - b)) / (c - b)];
      const B = (): [number, number] => [x + (cell * (level - d)) / (c - d), y + cell];
      const L = (): [number, number] => [x, y + (cell * (level - a)) / (d - a)];
      const segment = (from: [number, number], to: [number, number]) => {
        sink.moveTo(from[0], from[1]);
        sink.lineTo(to[0], to[1]);
      };
      const high = (a + b + c + d) / 4 > level;
      switch (index) {
        case 1:
        case 14:
          segment(L(), B());
          break;
        case 2:
        case 13:
          segment(B(), R());
          break;
        case 3:
        case 12:
          segment(L(), R());
          break;
        case 4:
        case 11:
          segment(T(), R());
          break;
        case 6:
        case 9:
          segment(T(), B());
          break;
        case 7:
        case 8:
          segment(L(), T());
          break;
        case 5:
          if (high) {
            segment(L(), T());
            segment(B(), R());
          } else {
            segment(T(), R());
            segment(L(), B());
          }
          break;
        case 10:
          if (high) {
            segment(T(), R());
            segment(L(), B());
          } else {
            segment(L(), T());
            segment(B(), R());
          }
          break;
      }
    }
  }
}

interface Surface {
  host: HTMLElement;
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  lineWidth: number;
  strong: boolean;
  values: Float32Array;
  visible: boolean;
}

const CELL = 7;
const FRAME_MS = 1000 / 24;
/** Distance travelled along the time axis per second: a slow "evolution". */
const SPEED = 0.055;
const surfaces = new Set<Surface>();
let time = 3.7;
let last = 0;
let frame = 0;
let colours: { line: string; accent: string; strongLine: string; strongAccent: string } | null =
  null;
const reducedMotion =
  typeof matchMedia === "function" ? matchMedia("(prefers-reduced-motion: reduce)") : null;

const watcher =
  typeof IntersectionObserver === "function"
    ? new IntersectionObserver((entries) => {
        for (const entry of entries) {
          for (const surface of surfaces) {
            if (surface.host === entry.target) surface.visible = entry.isIntersecting;
          }
        }
        schedule();
      })
    : null;

function readColours() {
  const style = getComputedStyle(document.documentElement);
  colours = {
    line: style.getPropertyValue("--orn").trim(),
    accent: style.getPropertyValue("--ornA").trim(),
    strongLine: style.getPropertyValue("--line").trim(),
    strongAccent: style.getPropertyValue("--amber").trim(),
  };
}

if (typeof MutationObserver === "function" && typeof document !== "undefined") {
  // A theme change swaps the colours (Meia-noite has none: the CSS hides the ornament).
  new MutationObserver(() => {
    colours = null;
    schedule(true);
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  document.addEventListener("visibilitychange", () => schedule(true));
}

function draw(surface: Surface) {
  const { host, canvas, context } = surface;
  const width = host.clientWidth;
  const height = host.clientHeight;
  if (!width || !height || !colours?.line) return;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const pixelWidth = Math.ceil(width * ratio);
  const pixelHeight = Math.ceil(height * ratio);
  if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
  if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
  const bounds = host.getBoundingClientRect();
  const columns = Math.ceil(width / CELL) + 1;
  const rows = Math.ceil(height / CELL) + 1;
  if (surface.values.length !== columns * rows) surface.values = new Float32Array(columns * rows);
  const values = surface.values;
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < columns; i++) {
      values[j * columns + i] = relief(bounds.left + i * CELL, bounds.top + j * CELL, time);
    }
  }
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  context.lineWidth = surface.lineWidth;
  context.lineJoin = "round";
  context.lineCap = "round";
  const line = (surface.strong ? colours.strongLine : colours.line) || colours.line;
  const accent = (surface.strong ? colours.strongAccent : colours.accent) || line;
  TOPOGRAPHY_LEVELS.forEach((level, index) => {
    context.beginPath();
    contour(values, columns, rows, CELL, level, context);
    context.strokeStyle = index === TOPOGRAPHY_LEVELS.length - 1 ? accent : line;
    context.stroke();
  });
}

function tick(now: number) {
  frame = 0;
  if (document.hidden) return;
  const moving = !reducedMotion?.matches;
  if (now - last < FRAME_MS && moving) {
    frame = requestAnimationFrame(tick);
    return;
  }
  if (moving && last) time += (Math.min(now - last, 100) / 1000) * SPEED;
  last = now;
  if (!colours) readColours();
  let any = false;
  for (const surface of surfaces) {
    if (!surface.host.isConnected) continue;
    if (!surface.visible) continue;
    any = true;
    draw(surface);
  }
  // With reduced motion one still frame is enough; it is drawn again only on changes.
  if (any && moving) frame = requestAnimationFrame(tick);
}

function schedule(redraw = false) {
  if (redraw) last = 0;
  if (!frame && typeof requestAnimationFrame === "function") frame = requestAnimationFrame(tick);
}

/**
 * Fills `host` (positioned by the caller's CSS) with the live ornament. Returns a function that
 * stops it. `lineWidth` is in CSS px; `strong` uses `--line` and `--amber`, for the sidebar,
 * where the lines are thicker and blurred by the CSS (A-120).
 */
export function mountTopography(host: HTMLElement, { lineWidth = 1, strong = false } = {}) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  const context = canvas.getContext("2d");
  host.append(canvas);
  if (!context) return () => canvas.remove();
  const surface: Surface = {
    host,
    canvas,
    context,
    lineWidth,
    strong,
    values: new Float32Array(0),
    visible: !watcher,
  };
  surfaces.add(surface);
  watcher?.observe(host);
  const resized =
    typeof ResizeObserver === "function" ? new ResizeObserver(() => schedule(true)) : null;
  resized?.observe(host);
  schedule(true);
  return () => {
    surfaces.delete(surface);
    watcher?.unobserve(host);
    resized?.disconnect();
    canvas.remove();
  };
}
