// M5D-T05 (A-112, TELAS-pc §1): the Windows window is always the PC interface. Its width picks
// one of three bands, and the layout reorganises at once when the window is resized.

export type PcBand = "narrow" | "medium" | "wide";

const BANDS: PcBand[] = ["narrow", "medium", "wide"];

/** Narrow 640–899, medium 900–1279, wide from 1280 CSS px. */
export function pcBand(width: number): PcBand {
  if (width < 900) return "narrow";
  if (width < 1280) return "medium";
  return "wide";
}

/** Keeps `pc-narrow`, `pc-medium` or `pc-wide` on the root while the window changes. */
export function watchPcBand(root: HTMLElement, target: Window = window) {
  const apply = () => {
    const band = pcBand(target.innerWidth);
    for (const name of BANDS) root.classList.toggle(`pc-${name}`, name === band);
  };
  apply();
  target.addEventListener("resize", apply);
  return apply;
}

/** Ctrl+1/2/3, Ctrl+O and Ctrl+F of TELAS-pc §10, while no reader or dialog is open. */
export function pcShortcut(
  event: KeyboardEvent,
): "home" | "notes" | "settings" | "add" | "search" | null {
  if (!event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return null;
  switch (event.key.toLowerCase()) {
    case "1":
      return "home";
    case "2":
      return "notes";
    case "3":
      return "settings";
    case "o":
      return "add";
    case "f":
      return "search";
    default:
      return null;
  }
}

/**
 * Where the card's information panel opens (feedback of the PO on the prototype): beside the
 * cover, over the next cards, never pushing them to another row; to the left when the right
 * side has no room.
 */
export function infoPanelSide(
  coverLeft: number,
  coverRight: number,
  panelWidth: number,
  gridRight: number,
) {
  if (coverRight + panelWidth <= gridRight) return "right";
  return coverLeft - panelWidth >= 0 ? "left" : "right";
}
