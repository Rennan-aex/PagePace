import type { PageInfo, Viewer } from "./viewer";

export type Rect = { x: number; y: number; w: number; h: number };

export type PageRects = {
  page: number;
  pageW: number;
  pageH: number;
  rects: Rect[];
};

export type SelectionData = {
  text: string;
  pages: number[];
  crossPage: boolean;
  rectCount: number;
  perPage: PageRects[];
  coveredByBar: boolean;
};

const r2 = (x: number): number => Math.round(x * 100) / 100;

function pageAtRect(rect: DOMRect, pages: readonly PageInfo[]): PageInfo | null {
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  for (const p of pages) {
    const b = p.el.getBoundingClientRect();
    if (cy >= b.top && cy <= b.bottom && cx >= b.left && cx <= b.right) {
      return p;
    }
  }
  let best: PageInfo | null = null;
  let bestDist = Number.POSITIVE_INFINITY;
  for (const p of pages) {
    const b = p.el.getBoundingClientRect();
    const dy = cy < b.top ? b.top - cy : cy > b.bottom ? cy - b.bottom : 0;
    const dx = cx < b.left ? b.left - cx : cx > b.right ? cx - b.right : 0;
    const d = Math.hypot(dx, dy);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

export function readSelection(viewer: Viewer, bar: HTMLElement): SelectionData | null {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
    return null;
  }
  const range = sel.getRangeAt(0);
  if (!viewer.pagesElement.contains(range.commonAncestorContainer)) {
    return null;
  }
  const pages = viewer.pagesInfo();
  const ordered: PageRects[] = [];
  const byPage = new Map<number, PageRects>();
  const clientRects = Array.from(range.getClientRects());
  for (const r of clientRects) {
    if (r.width <= 0 || r.height <= 0) {
      continue;
    }
    const page = pageAtRect(r, pages);
    if (!page || !page.pagePts || page.textScale <= 0) {
      continue;
    }
    const box = page.el.getBoundingClientRect();
    const s = page.textScale;
    let entry = byPage.get(page.index);
    if (!entry) {
      entry = {
        page: page.index + 1,
        pageW: r2(page.pagePts.w),
        pageH: r2(page.pagePts.h),
        rects: [],
      };
      byPage.set(page.index, entry);
      ordered.push(entry);
    }
    entry.rects.push({
      x: r2((r.left - box.left) / s),
      y: r2((r.top - box.top) / s),
      w: r2(r.width / s),
      h: r2(r.height / s),
    });
  }
  ordered.sort((a, b) => a.page - b.page);
  const touched = ordered.map((p) => p.page);
  const barTop = window.innerHeight - bar.offsetHeight;
  const coveredByBar = clientRects.some((r) => r.bottom > barTop && r.top < window.innerHeight);
  return {
    text: sel.toString(),
    pages: touched,
    crossPage: touched.length > 1,
    rectCount: ordered.reduce((n, p) => n + p.rects.length, 0),
    perPage: ordered,
    coveredByBar,
  };
}
