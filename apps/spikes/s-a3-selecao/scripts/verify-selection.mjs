#!/usr/bin/env node
// Verifica a leitura de selecao do spike S-A3 pelo DevTools remoto (CDP).
// Uso: node scripts/verify-selection.mjs
import { evaluate } from "./cdp.mjs";

const expression = String.raw`
(async () => {
  const sa = window.__sa3;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const r2 = (x) => Math.round(x * 100) / 100;
  const norm = (s) => String(s).replace(/\s+/g, " ").trim();
  const compact = (s) => String(s).replace(/\s+/g, "");
  const cases = [];
  const meta = {};
  const add = (name, pass, detail) => cases.push({ name, pass: !!pass, detail: detail ?? null });
  const pageEl = (n) => document.querySelectorAll(".pg")[n - 1];
  const spansOf = (n) => Array.from(pageEl(n).querySelectorAll(".textLayer span"));

  const textBetween = (fromEl, toEl) => {
    const tw = document.createTreeWalker(document.querySelector(".pages"), NodeFilter.SHOW_TEXT);
    const nodes = [];
    let nd;
    while ((nd = tw.nextNode())) nodes.push(nd);
    let start = -1;
    let end = -1;
    for (let i = 0; i < nodes.length; i++) {
      if (fromEl.contains(nodes[i])) {
        start = i;
        break;
      }
    }
    for (let i = nodes.length - 1; i >= 0; i--) {
      if (toEl.contains(nodes[i])) {
        end = i;
        break;
      }
    }
    if (start < 0 || end < start) return null;
    return nodes.slice(start, end + 1).map((n) => n.data).join("");
  };

  const boundsOk = (d) =>
    d.perPage.every((p) =>
      p.rects.every(
        (r) =>
          r.x >= -1 &&
          r.y >= -1 &&
          r.x + r.w <= p.pageW + 1 &&
          r.y + r.h <= p.pageH + 1,
      ),
    );

  await sa.run("open", { file: "phobos", text: true });
  await sleep(800);

  const els1 = spansOf(1);
  let first = -1;
  let last = -1;
  let lastTop = -1;
  els1.forEach((el, i) => {
    if ((el.textContent || "").trim()) {
      if (first < 0) first = i;
      if (el.offsetTop > lastTop) {
        lastTop = el.offsetTop;
        last = i;
      }
    }
  });
  const box1 = sa.pageBox(1);
  meta.spansPage1 = els1.length;
  meta.firstIndex = first;
  meta.lastIndex = last;
  meta.pageBox = box1;
  add("camada de texto na pagina 1", els1.length > 20 && first >= 0, { spans: els1.length });

  let d = sa.selectRange(1, first, 1, first);
  const exp1 = textBetween(els1[first], els1[first]);
  add(
    "selecao simples: texto identico ao DOM",
    d && d.text === exp1 && exp1 !== null,
    { textLen: d ? d.text.length : 0, expectedLen: exp1 ? exp1.length : 0 },
  );
  add("selecao simples: pagina 1", d && d.pages.length === 1 && d.pages[0] === 1, {
    pages: d ? d.pages : null,
  });
  add("selecao simples: ao menos 1 retangulo", d && d.rectCount >= 1, {
    rectCount: d ? d.rectCount : 0,
  });
  add("retangulos dentro da pagina (pontos PDF)", d && boundsOk(d), {
    firstRect: d && d.perPage[0] ? d.perPage[0].rects[0] : null,
  });
  const rFirst = d && d.perPage[0] ? d.perPage[0].rects[0] : null;
  add(
    "origem no topo-esquerdo: 1a linha com y pequeno",
    rFirst && rFirst.y < box1.h * 0.2,
    rFirst ? { y: rFirst.y, pageH: box1.h } : null,
  );
  add(
    "origem no topo-esquerdo: x a esquerda",
    rFirst && rFirst.x < box1.w * 0.4,
    rFirst ? { x: rFirst.x, pageW: box1.w } : null,
  );
  add("barra de baixo visivel com selecao", sa.bar().visible === true, sa.bar());
  add("barra com 88 dp", sa.bar().height === 88, { height: sa.bar().height });

  const items1 = await sa.items(1);
  const match = items1.find((it) => norm(it.str) === norm(d.text));
  meta.itemCheck = match
    ? {
        found: true,
        dx: r2(rFirst.x - match.transform[4]),
        dyTop: r2(rFirst.y - (box1.h - (match.transform[5] + match.height))),
        itemW: r2(match.width),
        rectW: rFirst.w,
      }
    : { found: false };

  const multiEnd = Math.min(first + 3, els1.length - 1);
  d = sa.selectRange(1, first, 1, multiEnd);
  const expMulti = textBetween(els1[first], els1[multiEnd]);
  add(
    "selecao de 4 trechos: texto identico ao DOM",
    d && expMulti !== null && norm(d.text) === norm(expMulti),
    { textLen: d ? d.text.length : 0, expectedLen: expMulti ? expMulti.length : 0 },
  );
  add("selecao de 4 trechos: 1 pagina", d && d.pages.length === 1, { pages: d.pages });

  d = sa.selectRange(1, first, 1, last);
  const expAll = textBetween(els1[first], els1[last]);
  add(
    "selecao multi-linha: mesmo texto (ignorando separadores de linha)",
    d && expAll !== null && compact(d.text) === compact(expAll),
    {
      textLen: d ? d.text.length : 0,
      expectedLen: expAll ? expAll.length : 0,
      separadores: d && expAll ? d.text.length - expAll.length : 0,
    },
  );
  add("selecao multi-linha: varios retangulos", d && d.rectCount >= 3, {
    rectCount: d.rectCount,
  });
  const statusNow = () => document.querySelector(".status").textContent ?? "";
  add(
    "painel mostra o texto inteiro da selecao (sem cortar)",
    d && statusNow().includes(d.text),
    {
      panelLen: statusNow().length,
      textLen: d ? d.text.length : 0,
      quebras: d ? (d.text.match(/\n/g) || []).length : 0,
    },
  );
  const ys = d.perPage[0].rects.map((r) => r.y + r.h);
  add(
    "ultima linha da pagina com y la embaixo (topo-esquerdo)",
    Math.max.apply(null, ys) > box1.h * 0.5,
    { maxY: r2(Math.max.apply(null, ys)), pageH: box1.h },
  );

  sa.clear();
  add(
    "limpar selecao esconde a barra",
    sa.read() === null && sa.bar().visible === false,
    sa.bar(),
  );

  sa.scrollToPage(1, 0.35);
  await sleep(2500);
  const els2 = spansOf(2);
  const expCross = textBetween(els1[first], els2[5]);
  d = sa.selectRange(1, first, 2, 5);
  meta.spansPage2 = els2.length;
  add(
    "selecao que atravessa pagina: 2 paginas",
    d && d.crossPage && d.pages.length === 2 && d.pages[0] === 1 && d.pages[1] === 2,
    { pages: d ? d.pages : null },
  );
  add(
    "selecao que atravessa pagina: mesmo texto das duas paginas",
    d && expCross !== null && compact(d.text) === compact(expCross),
    {
      textLen: d ? d.text.length : 0,
      expectedLen: expCross ? expCross.length : 0,
      separadores: d && expCross ? d.text.length - expCross.length : 0,
    },
  );
  add(
    "selecao que atravessa pagina: retangulos nas duas",
    d && d.perPage.length === 2 && d.perPage[0].rects.length > 0 && d.perPage[1].rects.length > 0,
    d
      ? { p1: d.perPage[0].rects.length, p2: d.perPage[1].rects.length }
      : null,
  );
  add("selecao que atravessa pagina: dentro dos limites", d && boundsOk(d), null);
  meta.crossPageCoveredByBar = d ? d.coveredByBar : null;

  const btn = document.querySelector(".selbar button");
  btn.dispatchEvent(new Event("touchstart", { cancelable: true, bubbles: true }));
  add(
    "botao da barra registra a acao e mantem a selecao",
    sa.lastAction() === "Destacar" && sa.bar().visible === true,
    { action: sa.lastAction(), visible: sa.bar().visible },
  );
  add(
    "painel mostra a acao do botao",
    /action: Destacar/.test(statusNow()),
    statusNow().split("\n")[0],
  );

  sa.scrollToPage(1, 0);
  await sleep(1500);
  d = sa.selectRange(1, first, 1, first);
  const w1 = d.perPage[0].rects[0].w;
  const y1 = d.perPage[0].rects[0].y;

  await sa.run("zoom", { target: 2 });
  await sleep(1500);
  const d2 = sa.selectRange(1, first, 1, first);
  const w2 = d2.perPage[0].rects[0].w;
  const box2 = sa.pageBox(1);
  add(
    "zoom 2x: escala do texto dobra (2x)",
    box2.textScale / box1.textScale > 1.8 && box2.textScale / box1.textScale < 2.2,
    {
      scale1: r2(box1.textScale),
      scale2: r2(box2.textScale),
      ratio: r2(box2.textScale / box1.textScale),
    },
  );
  add(
    "zoom 2x: largura em pontos PDF nao muda (mesma palavra)",
    Math.abs(w2 - w1) / w1 < 0.05,
    { w1: r2(w1), w2: r2(w2), deltaPct: r2((Math.abs(w2 - w1) / w1) * 100) },
  );
  add(
    "zoom 2x: tamanho da pagina em pontos nao muda",
    Math.abs(d2.perPage[0].pageW - box1.w) < 0.05 &&
      Math.abs(d2.perPage[0].pageH - box1.h) < 0.05,
    { pageW: d2.perPage[0].pageW, pageH: d2.perPage[0].pageH },
  );
  add("zoom 2x: retangulos dentro da pagina", boundsOk(d2), null);
  const viewportW = document.querySelector(".scroller").clientWidth;
  const pgW = document.querySelector(".pg").getBoundingClientRect().width;
  add(
    "zoom 2x: pagina proporcional (largura dobra junto)",
    Math.abs(pgW - viewportW * 2) <= 4,
    { viewportW, pgW },
  );
  const canvasEl = document.querySelector(".pg canvas");
  const cW = canvasEl ? canvasEl.clientWidth : 0;
  const cH = canvasEl ? canvasEl.clientHeight : 0;
  add(
    "zoom 2x: canvas sem distorcao (aspecto = aspecto da pagina)",
    cW > 0 && cH > 0 && Math.abs(cW / cH - box2.w / box2.h) < 0.02,
    { canvasW: cW, canvasH: cH, ratio: r2(cW / cH), pageRatio: r2(box2.w / box2.h) },
  );
  add("zoom 2x: barra continua visivel", sa.bar().visible === true, sa.bar());
  meta.zoom2 = {
    w1: r2(w1),
    w2: r2(w2),
    y1: r2(y1),
    y2: d2.perPage[0].rects[0].y,
    scale1: r2(box1.textScale),
    scale2: r2(box2.textScale),
  };

  await sa.run("reset");
  await sleep(1500);
  const d3 = sa.selectRange(1, first, 1, first);
  const w3 = d3.perPage[0].rects[0].w;
  add(
    "volta ao zoom 1: largura de volta ao original",
    w3 / w1 > 0.95 && w3 / w1 < 1.05,
    { w3: r2(w3), ratio: r2(w3 / w1) },
  );

  const sc = document.querySelector(".scroller");
  const cx = window.innerWidth / 2;
  const cy = window.innerHeight / 2;
  const base = 140;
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
  const scaleBefore = sa.pageBox(1).textScale;
  fire(
    "touchstart",
    [mk(1, cx - base / 2, cy), mk(2, cx + base / 2, cy)],
    [mk(1, cx - base / 2, cy), mk(2, cx + base / 2, cy)],
  );
  for (let s = 1; s <= 10; s++) {
    const k = 1 + 0.6 * (s / 10);
    const dd = (base * k) / 2;
    fire(
      "touchmove",
      [mk(1, cx - dd, cy), mk(2, cx + dd, cy)],
      [mk(1, cx - dd, cy), mk(2, cx + dd, cy)],
    );
    await sleep(40);
  }
  fire("touchend", [], [mk(1, cx, cy), mk(2, cx, cy)]);
  await sleep(3000);
  const scaleAfter = sa.pageBox(1).textScale;
  add(
    "pinca de verdade confirma o zoom no touchend",
    scaleAfter / scaleBefore > 1.45 && scaleAfter / scaleBefore < 1.75,
    {
      scaleBefore: r2(scaleBefore),
      scaleAfter: r2(scaleAfter),
      ratio: r2(scaleAfter / scaleBefore),
    },
  );
  await sa.run("reset");
  await sleep(1500);

  // --- zoom 4x e sincronia texto x imagem ---
  d = sa.selectRange(1, first, 1, first);
  const txtZ1 = d.text;
  const rectZ1 = d.perPage[0].rects[0];
  const boxZ1 = sa.pageBox(1);
  const itemsZ = await sa.items(1);
  const itemZ = itemsZ.find((it) => norm(it.str) === norm(txtZ1)) ?? null;
  const target4 = boxZ1.textScale * 4;

  const pZoom4 = sa.run("zoom", { target: 4 });
  await sleep(80);
  const mid = (() => {
    const p = pageEl(1);
    const tl = p.querySelector(".textLayer");
    const canvas = p.querySelector("canvas");
    const spans = spansOf(1);
    const cr = canvas ? canvas.getBoundingClientRect() : null;
    const k = cr && boxZ1.w > 0 ? cr.width / boxZ1.w : 0;
    const span = spans[first] ?? null;
    const sr = span ? span.getBoundingClientRect() : null;
    const expX = sr && itemZ && cr ? cr.left + itemZ.transform[4] * k : null;
    const expY =
      sr && itemZ && cr ? cr.top + (boxZ1.h - (itemZ.transform[5] + itemZ.height)) * k : null;
    const sel = window.getSelection();
    const range = sel && sel.rangeCount > 0 ? sel.getRangeAt(0) : null;
    return {
      spans: spans.length,
      sf: tl ? Number(getComputedStyle(tl).getPropertyValue("--scale-factor")) : NaN,
      textScale: sa.pageBox(1).textScale,
      dxPt: expX !== null && k > 0 ? r2((sr.left - expX) / k) : null,
      dyPt: expY !== null && k > 0 ? r2((sr.top - expY) / k) : null,
      wPt: sr && k > 0 ? r2(sr.width / k) : null,
      selAlive: !!(range && range.startContainer.isConnected),
      selText: sel ? norm(sel.toString()) : "",
      itemFound: itemZ !== null,
    };
  })();
  meta.midZoom4 = mid;
  add("zoom 4x em repintagem: camada de texto nao fica vazia", mid.spans > 0, {
    spans: mid.spans,
  });
  add(
    "zoom 4x em repintagem: escala do texto ja atual (+80 ms)",
    Math.abs(mid.textScale - target4) < 0.05 &&
      mid.wPt !== null &&
      Math.abs(mid.wPt - rectZ1.w) / rectZ1.w < 0.1,
    {
      sf: r2(mid.sf),
      textScale: r2(mid.textScale),
      esperado: r2(target4),
      w1: r2(rectZ1.w),
      wAgora: mid.wPt,
    },
  );
  add(
    "zoom 4x em repintagem: texto alinhado ao canvas",
    mid.dxPt !== null && Math.abs(mid.dxPt) < 2 && Math.abs(mid.dyPt) < 4,
    { dxPt: mid.dxPt, dyPt: mid.dyPt, itemFound: mid.itemFound },
  );
  add(
    "zoom 4x em repintagem: selecao feita antes do zoom sobrevive",
    mid.selAlive && mid.selText === norm(txtZ1),
    { alive: mid.selAlive, selText: mid.selText.slice(0, 40) },
  );
  await pZoom4;
  await sleep(2500);

  const d4sel = sa.read();
  add(
    "zoom 4x repousado: selecao continua viva com o mesmo texto",
    d4sel !== null && norm(d4sel.text) === norm(txtZ1),
    { text: d4sel ? norm(d4sel.text).slice(0, 40) : null },
  );
  if (d4sel) {
    const r4 = d4sel.perPage[0].rects[0];
    add(
      "zoom 4x repousado: retangulos em pontos PDF constantes",
      Math.abs(r4.w - rectZ1.w) / rectZ1.w < 0.05 && Math.abs(r4.y - rectZ1.y) < 1,
      { w1: r2(rectZ1.w), w4: r2(r4.w), y1: r2(rectZ1.y), y4: r2(r4.y) },
    );
  }
  const box4 = sa.pageBox(1);
  const d4 = sa.selectRange(1, first, 1, first);
  const w4 = d4.perPage[0].rects[0].w;
  add(
    "zoom 4x: escala do texto 4x",
    box4.textScale / boxZ1.textScale > 3.8 && box4.textScale / boxZ1.textScale < 4.2,
    { scale1: r2(boxZ1.textScale), scale4: r2(box4.textScale) },
  );
  add(
    "zoom 4x: largura em pontos PDF nao muda",
    Math.abs(w4 - rectZ1.w) / rectZ1.w < 0.05,
    { w1: r2(rectZ1.w), w4: r2(w4) },
  );
  add("zoom 4x: retangulos dentro da pagina", boundsOk(d4), null);
  const canvas4 = pageEl(1).querySelector("canvas");
  const cW4 = canvas4 ? canvas4.clientWidth : 0;
  const cH4 = canvas4 ? canvas4.clientHeight : 0;
  add(
    "zoom 4x: canvas sem distorcao (aspecto = aspecto da pagina)",
    cW4 > 0 && cH4 > 0 && Math.abs(cW4 / cH4 - box4.w / box4.h) < 0.02,
    { canvasW: cW4, canvasH: cH4, ratio: r2(cW4 / cH4), pageRatio: r2(box4.w / box4.h) },
  );
  const items4 = await sa.items(1);
  const item4 = items4.find((it) => norm(it.str) === norm(txtZ1)) ?? null;
  if (item4 && canvas4) {
    const cr4 = canvas4.getBoundingClientRect();
    const k4 = cr4.width / box4.w;
    const sr4 = spansOf(1)[first]?.getBoundingClientRect() ?? null;
    const dx4 = sr4 && k4 > 0 ? r2((sr4.left - (cr4.left + item4.transform[4] * k4)) / k4) : null;
    const dy4 =
      sr4 && k4 > 0
        ? r2((sr4.top - (cr4.top + (box4.h - (item4.transform[5] + item4.height)) * k4)) / k4)
        : null;
    add(
      "zoom 4x repousado: texto alinhado ao canvas",
      dx4 !== null && Math.abs(dx4) < 2 && Math.abs(dy4) < 4,
      { dxPt: dx4, dyPt: dy4 },
    );
  }

  await sa.run("reset");
  await sleep(2000);
  const boxBack = sa.pageBox(1);
  add(
    "volta ao zoom 1: escala de texto restaurada",
    Math.abs(boxBack.textScale - boxZ1.textScale) / boxZ1.textScale < 0.05,
    { antes: r2(boxZ1.textScale), depois: r2(boxBack.textScale) },
  );
  const dBack = sa.selectRange(1, first, 1, first);
  add(
    "volta ao zoom 1: largura em pontos PDF restaurada",
    Math.abs(dBack.perPage[0].rects[0].w - rectZ1.w) / rectZ1.w < 0.05,
    { w1: r2(rectZ1.w), wNow: r2(dBack.perPage[0].rects[0].w) },
  );

  // pinca com forca para chegar ao teto (hoje clampa em 3x)
  const fireEnd = () =>
    sc.dispatchEvent(
      new TouchEvent("touchend", {
        touches: [],
        targetTouches: [],
        changedTouches: [mk(1, cx, cy), mk(2, cx, cy)],
        bubbles: true,
        cancelable: true,
      }),
    );
  fire(
    "touchstart",
    [mk(1, cx - base / 2, cy), mk(2, cx + base / 2, cy)],
    [mk(1, cx - base / 2, cy), mk(2, cx + base / 2, cy)],
  );
  for (let s = 0; s <= 10; s++) {
    const k = 1 + 3 * (s / 10);
    const dd = (base * k) / 2;
    fire(
      "touchmove",
      [mk(1, cx - dd, cy), mk(2, cx + dd, cy)],
      [mk(1, cx - dd, cy), mk(2, cx + dd, cy)],
    );
    await sleep(40);
  }
  fireEnd();
  await sleep(3000);
  const zPinch = (await sa.run("status")).zoom;
  const boxPinch = sa.pageBox(1);
  add("pinca forte: teto do zoom agora e 4x", zPinch > 3.9 && zPinch < 4.1, { zoom: zPinch });
  add(
    "pinca forte: escala do texto acompanha o teto 4x",
    boxPinch.textScale / boxZ1.textScale > 3.8 && boxPinch.textScale / boxZ1.textScale < 4.2,
    { ratio: r2(boxPinch.textScale / boxZ1.textScale) },
  );
  await sa.run("reset");
  await sleep(1500);

  await sa.run("open", { file: "n5", text: true });
  await sleep(1200);
  const spansN5 = sa.spanTexts(1).length;
  add("PDF escaneado n5: sem camada de texto (nao selecionavel)", spansN5 === 0, {
    spans: spansN5,
  });

  await sa.run("open", { file: "phobos", text: true });
  await sleep(800);
  meta.finalOpen = true;

  return { cases, meta };
})()
`;

const result = await evaluate(expression, 300000);
console.log(JSON.stringify(result, null, 2));
const failed = result.cases.filter((c) => !c.pass);
console.log(
  failed.length === 0
    ? `TODAS AS ${result.cases.length} VERIFICACOES PASSARAM`
    : `${failed.length} FALHAS de ${result.cases.length}: ${failed.map((f) => f.name).join(" | ")}`,
);
process.exit(failed.length === 0 ? 0 : 1);
