#!/usr/bin/env node
// Mede o custo real do zoom no aparelho: quadros do 1º toque ate a repintagem terminar.
// Uso: node scripts/measure-zoom.mjs [alvos...]   (padrao: 2 3)
// Alvo com "z" mede pelo caminho do comando (setZoom), sem clamp de pinca: z4.
import { execFileSync } from "node:child_process";
import { evaluate } from "./cdp.mjs";

const specs = process.argv.slice(2).filter((a) => /^(z)?\d+(\.\d+)?$/.test(a));
const rounds = (specs.length > 0 ? specs : ["2", "3"]).map((a) => ({
  target: Number(a.replace(/^z/, "")),
  via: a.startsWith("z") ? "cmd" : "pinch",
}));

const expression = String.raw`
(async () => {
  const sa = window.__sa3;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const r2 = (x) => Math.round(x * 100) / 100;
  const stats = (ds) => {
    if (!ds.length) return { n: 0 };
    const s = [...ds].sort((a, b) => a - b);
    const at = (p) => s[Math.min(s.length - 1, Math.round(p * (s.length - 1)))];
    return {
      n: s.length,
      p50: r2(at(0.5)),
      p95: r2(at(0.95)),
      worst: r2(s[s.length - 1]),
      over50: ds.filter((d) => d > 50).length,
      over200: ds.filter((d) => d > 200).length,
    };
  };

  let raf = 0;
  let last = 0;
  let deltas = [];
  const tick = (t) => {
    if (last > 0) deltas.push(t - last);
    last = t;
    raf = requestAnimationFrame(tick);
  };
  const startRec = () => {
    if (raf) cancelAnimationFrame(raf);
    deltas = [];
    last = 0;
    raf = requestAnimationFrame(tick);
  };
  const stopRec = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    const out = deltas;
    deltas = [];
    last = 0;
    return out;
  };

  const levelsNow = async () => (await sa.run("status")).renderedLevels.join(",");
  // Espera a repintagem parar de mudar (mesmo criterio de "fim da trava" que o usuario sente).
  const waitIdle = async (maxMs = 6000) => {
    const t0 = performance.now();
    let prev = await levelsNow();
    let stable = 0;
    while (performance.now() - t0 < maxMs && stable < 3) {
      await sleep(150);
      const cur = await levelsNow();
      stable = cur === prev ? stable + 1 : 0;
      prev = cur;
    }
    await sleep(250);
    return performance.now() - t0;
  };

  const pinchTo = async (target, steps = 12, stepMs = 40) => {
    const sc = document.querySelector(".scroller");
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    const from = (await sa.run("status")).zoom;
    const k = target / from;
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
    for (let s = 1; s <= steps; s++) {
      const kk = 1 + (k - 1) * (s / steps);
      const dd = (d0 * kk) / 2;
      fire("touchmove", [mk(1, cx - dd, cy), mk(2, cx + dd, cy)], [
        mk(1, cx - dd, cy),
        mk(2, cx + dd, cy),
      ]);
      await sleep(stepMs);
    }
    fire("touchend", [], [mk(1, cx, cy), mk(2, cx, cy)]);
    return performance.now();
  };

  await sa.run("open", { file: "phobos", text: true });
  await sleep(1500);

  const rounds = ${JSON.stringify(rounds)};
  const out = [];
  for (const rd of rounds) {
    const target = rd.target;
    for (let i = 0; i < 3; i++) {
      await sa.run("reset");
      await sleep(1000);
      await waitIdle(4000);
      startRec();
      let tEnd;
      if (rd.via === "cmd") {
        const p = sa.run("zoom", { target });
        tEnd = performance.now();
        await p;
      } else {
        tEnd = await pinchTo(target);
      }
      const idleMs = await waitIdle(6000);
      await sleep(300);
      const frames = stopRec();
      const st = await sa.run("status");
      out.push({
        target,
        via: rd.via,
        round: i + 1,
        zoom: st.zoom,
        windowMs: r2(performance.now() - tEnd),
        idleMs: r2(idleMs),
        frames: stats(frames),
        lastRenders: st.lastRenders.map((r) => "p" + r.page + ":" + r.level + ":" + Math.round(r.ms)),
        errors: st.errors,
      });
    }
  }
  // volta para o estado inicial
  await sa.run("reset");
  await sleep(800);
  return { rounds: out };
})()
`;

const result = await evaluate(expression, 420000);

function memPss() {
  try {
    const out = execFileSync(
      "adb",
      ["shell", "dumpsys", "meminfo", "com.pagepace.sa3"],
      { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 },
    );
    const line = out.split("\n").find((l) => /\bTOTAL PSS\b/.test(l)) ?? "";
    const m = line.match(/TOTAL PSS:\s+(\d+)/);
    return m ? Number(m[1]) : null;
  } catch {
    return null;
  }
}

console.log(JSON.stringify({ ...result, memPssKb: memPss() }, null, 2));
let worstOver200 = 0;
let worstWindow = 0;
for (const r of result.rounds) {
  const over = r.frames.over200 ?? 0;
  worstOver200 = Math.max(worstOver200, over);
  worstWindow = Math.max(worstWindow, r.frames.worst ?? 0);
  console.log(
    `${r.via === "cmd" ? "comando" : "pinca"} ${r.target}x rodada ${r.round}: janela=${r.windowMs}ms p95=${r.frames.p95}ms pior=${r.frames.worst}ms >200ms=${over}`,
  );
}
console.log(
  worstOver200 === 0
    ? `RESUMO: nenhum quadro acima de 200 ms (pior quadro ${worstWindow} ms)`
    : `RESUMO: ${worstOver200} quadros acima de 200 ms no pior round (pior quadro ${worstWindow} ms)`,
);
process.exit(worstOver200 === 0 ? 0 : 1);
