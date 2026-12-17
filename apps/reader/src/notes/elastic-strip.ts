// REV-X03 (PO): the book carousel of the Notes tab follows the finger sideways even when it
// has nothing more to show (few books, or only "Todas"). Past its ends it stretches like a
// rubber band, harder and harder, up to a limit, and springs back when the finger lifts.

/** The farthest the strip goes past its end, in CSS pixels. */
export const PULL_LIMIT_PX = 72;
/** Stiffness of the band (the usual 0.55 of the platform rubber band). */
const STIFFNESS = 0.55;
/** Sideways movement before a touch becomes a drag (a tap still opens a book). */
const DRAG_SLOP_PX = 8;
/** Time of the way back to rest, and of a fling's slow down. */
export const SETTLE_MS = 320;
/** Share of the speed a fling keeps per millisecond. */
const FLING_DECAY = 0.996;

/**
 * How far the strip moves for a pull of `distance` past its end: about the finger at first,
 * then less and less, never past `limit` (the rubber band).
 */
export function rubber(distance: number, limit = PULL_LIMIT_PX): number {
  if (!Number.isFinite(distance) || distance === 0 || limit <= 0) return 0;
  const reach = Math.abs(distance);
  return Math.sign(distance) * limit * (1 - 1 / ((reach * STIFFNESS) / limit + 1));
}

/**
 * Where a drag puts the strip: the scroll it asks for, held between 0 and `max`, and what is
 * left over past either end as the pull (positive past the start, negative past the end).
 */
export function dragTarget(
  startScroll: number,
  dx: number,
  max: number,
): { scroll: number; pull: number } {
  const wanted = startScroll - dx;
  const limit = Math.max(0, max);
  if (wanted < 0) return { scroll: 0, pull: -wanted };
  if (wanted > limit) return { scroll: limit, pull: limit - wanted };
  return { scroll: wanted, pull: 0 };
}

/** The speed of a fling after `elapsed` milliseconds, in pixels per millisecond. */
export function flingSpeed(speed: number, elapsed: number): number {
  return speed * FLING_DECAY ** elapsed;
}

/**
 * Puts the rubber band on a horizontal strip of buttons. The strip scrolls by the finger
 * (with a fling), stretches past its ends and springs back; a tap still reaches its button.
 * `reduced` turns the way back into a jump (Reduzir efeitos). Returns the clean-up.
 */
export function elasticStrip(strip: HTMLElement, reduced: () => boolean): () => void {
  let drag: {
    id: number;
    x: number;
    y: number;
    scroll: number;
    moving: boolean;
    samples: { x: number; t: number }[];
  } | null = null;
  let frame = 0;
  let swallowClick = false;

  const setPull = (pull: number, animate: boolean) => {
    strip.style.setProperty("--strip-pull", `${rubber(pull).toFixed(2)}px`);
    strip.classList.toggle("strip-settling", animate && !reduced());
  };
  const stopFling = () => {
    cancelAnimationFrame(frame);
    frame = 0;
  };

  const down = (event: PointerEvent) => {
    if (!event.isPrimary || event.pointerType === "mouse") return;
    stopFling();
    drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      scroll: strip.scrollLeft,
      moving: false,
      samples: [{ x: event.clientX, t: event.timeStamp }],
    };
  };
  const move = (event: PointerEvent) => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x;
    if (!drag.moving) {
      const dy = event.clientY - drag.y;
      // A vertical move belongs to the page.
      if (Math.abs(dy) > DRAG_SLOP_PX && Math.abs(dy) > Math.abs(dx)) {
        drag = null;
        return;
      }
      if (Math.abs(dx) < DRAG_SLOP_PX) return;
      drag.moving = true;
      strip.setPointerCapture(event.pointerId);
    }
    drag.samples.push({ x: event.clientX, t: event.timeStamp });
    if (drag.samples.length > 6) drag.samples.shift();
    const target = dragTarget(drag.scroll, dx, strip.scrollWidth - strip.clientWidth);
    strip.scrollLeft = target.scroll;
    setPull(target.pull, false);
  };
  const up = (event: PointerEvent) => {
    if (!drag || event.pointerId !== drag.id) return;
    const ended = drag;
    drag = null;
    if (!ended.moving) return;
    // The lift after a drag is not a tap on the book under the finger.
    swallowClick = event.type === "pointerup";
    setPull(0, true);
    const first = ended.samples[0] as { x: number; t: number };
    const last = ended.samples.at(-1) as { x: number; t: number };
    const elapsed = last.t - first.t;
    let speed = elapsed > 0 ? -(last.x - first.x) / elapsed : 0;
    if (event.type !== "pointerup" || Math.abs(speed) < 0.1) return;
    let previous = performance.now();
    const step = (now: number) => {
      const dt = now - previous;
      previous = now;
      const before = strip.scrollLeft;
      strip.scrollLeft = before + speed * dt;
      speed = flingSpeed(speed, dt);
      // Stops when it slows down or meets an end.
      frame =
        Math.abs(speed) > 0.02 && strip.scrollLeft !== before ? requestAnimationFrame(step) : 0;
    };
    frame = requestAnimationFrame(step);
  };
  const click = (event: MouseEvent) => {
    if (!swallowClick) return;
    swallowClick = false;
    event.preventDefault();
    event.stopPropagation();
  };
  const settled = () => strip.classList.remove("strip-settling");

  strip.addEventListener("pointerdown", down);
  strip.addEventListener("pointermove", move);
  strip.addEventListener("pointerup", up);
  strip.addEventListener("pointercancel", up);
  strip.addEventListener("click", click, true);
  strip.addEventListener("transitionend", settled);
  return () => {
    stopFling();
    strip.removeEventListener("pointerdown", down);
    strip.removeEventListener("pointermove", move);
    strip.removeEventListener("pointerup", up);
    strip.removeEventListener("pointercancel", up);
    strip.removeEventListener("click", click, true);
    strip.removeEventListener("transitionend", settled);
  };
}
