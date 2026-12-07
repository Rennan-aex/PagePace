#!/usr/bin/env node
// Verifica se a camada de texto e a imagem ficam na mesma escala em cada momento do zoom.
// Uso: node scripts/probe-text-sync.mjs
import { evaluate } from "./cdp.mjs";

const expression = String.raw`
(async () => {
  const sa = window.__sa3;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const r2 = (x) => Math.round(x * 100) / 100;
  const norm = (s) => String(s).replace(/\s+/g, " ").trim();
  const page = (n) => document.querySelectorAll(".pg")[n - 1];

  const spansOf = (n) => Array.from(page(n).querySelectorAll(".textLayer span"));

  // Rect esperado vindo direto do pdf.js (getTextContent) + tamanho do canvas:
  // nao usa textScale nem --scale-factor, entao serve de referencia independente.
  const expectedFor = async (idx) => {
    const items = await sa.items(1);
    const txt = norm(sa.spanTexts(1)[idx] ?? "");
    const item = items.find((it) => norm(it.str) === txt) ?? null;
    if (!item) return { found: false, txt };
    const canvas = page(1).querySelector("canvas");
    const cr = canvas.getBoundingClientRect();
    const box = sa.pageBox(1);
    const k = box.w > 0 ? cr.width / box.w : 0;
    return {
      found: true,
      txt,
      k: r2(k * 1000) / 1000,
      x: cr.left + item.transform[4] * k,
      y: cr.top + (box.h - (item.transform[5] + item.height)) * k,
      w: item.width * k,
      h: item.height * k,
      canvasRect: { l: r2(cr.left), t: r2(cr.top), w: r2(cr.width), h: r2(cr.height) },
    };
  };

  const snapshot = async (label, idx) => {
    const p = page(1);
    const canvas = p.querySelector("canvas");
    const tl = p.querySelector(".textLayer");
    const span = spansOf(1)[idx] ?? null;
    const pr = p.getBoundingClientRect();
    const cr = canvas ? canvas.getBoundingClientRect() : null;
    const tr = tl ? tl.getBoundingClientRect() : null;
    const sr = span ? span.getBoundingClientRect() : null;
    const exp = await expectedFor(idx);
    // mede o que o navegador desenha (Range = o que vira destaque)
    let selRect = null;
    const selText = (() => {
      const s = window.getSelection();
      if (!s || s.rangeCount === 0) return "";
      const r = s.getRangeAt(0).getBoundingClientRect();
      selRect = { l: r2(r.left), t: r2(r.top), w: r2(r.width), h: r2(r.height) };
      return norm(s.toString()).slice(0, 30);
    })();
    const st = await sa.run("status");
    return {
      label,
      zoom: st.zoom,
      textScale: sa.pageBox(1).textScale,
      box: { w: r2(pr.width), h: r2(pr.height) },
      canvasCss: cr ? { w: r2(cr.width), h: r2(cr.height), l: r2(cr.left), t: r2(cr.top) } : null,
      canvasPx: canvas ? { w: canvas.width, h: canvas.height } : null,
      canvasStyle: canvas ? { w: canvas.style.width, h: canvas.style.height } : null,
      tlBox: tr ? { w: r2(tr.width), h: r2(tr.height), l: r2(tr.left), t: r2(tr.top) } : null,
      scaleFactor: tl ? getComputedStyle(tl).getPropertyValue("--scale-factor").trim() : null,
      totalScale: tl ? getComputedStyle(tl).getPropertyValue("--total-scale-factor").trim() : null,
      fontPx: span ? getComputedStyle(span).fontSize : null,
      spanText: span ? (span.textContent ?? "").slice(0, 30) : null,
      spanStyle: span ? { left: span.style.left, top: span.style.top } : null,
      spanRect: sr ? { l: r2(sr.left), t: r2(sr.top), w: r2(sr.width), h: r2(sr.height) } : null,
      selText,
      selRect,
      exp: exp.found
        ? { x: r2(exp.x), y: r2(exp.y), w: r2(exp.w), h: r2(exp.h), canvasRect: exp.canvasRect }
        : exp,
      deltaSpanX: exp.found && sr ? r2(sr.left - exp.x) : null,
      deltaSpanY: exp.found && sr ? r2(sr.top - exp.y) : null,
      deltaSelX: exp.found && selRect ? r2(selRect.l - exp.x) : null,
      deltaSelY: exp.found && selRect ? r2(selRect.t - exp.y) : null,
      spanCount: spansOf(1).length,
      errors: st.errors.slice(-3),
    };
  };

  await sa.run("open", { file: "phobos", text: true });
  await sleep(1500);

  const spans = sa.spanTexts(1);
  let idx = spans.findIndex((s) => norm(s).length > 3);
  if (idx < 0) idx = 0;
  sa.selectRange(1, idx, 1, idx);
  await sleep(300);
  const out = [];
  out.push(await snapshot("zoom1 repousado", idx));

  // 1) caminho do botao/comando (setZoom)
  const p4 = sa.run("zoom", { target: 4 });
  await sleep(80);
  out.push(await snapshot("zoom4 +80ms (em repintagem)", idx));
  await sleep(400);
  out.push(await snapshot("zoom4 +480ms (em repintagem)", idx));
  await p4;
  await sleep(1800);
  sa.selectRange(1, idx, 1, idx);
  await sleep(200);
  out.push(await snapshot("zoom4 repousado", idx));

  await sa.run("reset");
  await sleep(1800);
  sa.selectRange(1, idx, 1, idx);
  await sleep(200);
  out.push(await snapshot("volta p/ zoom1 repousado", idx));

  // 2) caminho da pinca (o do usuario)
  const sc = document.querySelector(".scroller");
  const cx = window.innerWidth / 2;
  const cy = window.innerHeight / 2;
  const mk = (id, x, y) => new Touch({ identifier: id, target: sc, clientX: x, clientY: y });
  const fire = (type, touches, changed) =>
    sc.dispatchEvent(
      new TouchEvent(type, {
        touches,
        targetTouches: touches,
        changedTouches: changed,
        bubbles: true,
        cancelable: true,
      }),
    );
  const d0 = 140;
  fire("touchstart", [mk(1, cx - d0 / 2, cy), mk(2, cx + d0 / 2, cy)], [
    mk(1, cx - d0 / 2, cy),
    mk(2, cx + d0 / 2, cy),
  ]);
  for (let s = 1; s <= 10; s++) {
    const k = 1 + (2 - 1) * (s / 10);
    const dd = (d0 * k) / 2;
    fire("touchmove", [mk(1, cx - dd, cy), mk(2, cx + dd, cy)], [
      mk(1, cx - dd, cy),
      mk(2, cx + dd, cy),
    ]);
    await sleep(40);
  }
  fire("touchend", [], [mk(1, cx, cy), mk(2, cx, cy)]);
  await sleep(80);
  out.push(await snapshot("pinca 2x +80ms (em repintagem)", idx));
  await sleep(2000);
  sa.selectRange(1, idx, 1, idx);
  await sleep(200);
  out.push(await snapshot("pinca 2x repousado", idx));

  await sa.run("reset");
  await sleep(1200);
  return { snapshots: out };
})()
`;

const result = await evaluate(expression, 300000);
console.log(JSON.stringify(result, null, 2));
const bad = result.snapshots.filter(
  (s) => s.deltaSelX !== null && Math.abs(s.deltaSelX) > 1.5,
);
console.log(
  bad.length === 0
    ? "ALINHAMENTO OK em todos os momentos (|delta x| <= 1,5 px)"
    : `DEALINHAMENTO em ${bad.length} momento(s): ${bad.map((b) => `${b.label} dx=${b.deltaSelX}px dy=${b.deltaSelY}px`).join(" | ")}`,
);
process.exit(bad.length === 0 ? 0 : 1);
