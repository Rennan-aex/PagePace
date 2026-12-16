#!/usr/bin/env node
// M4-T01: uma rodada de OCR de livro inteiro (ou de uma janela de tempo) no
// spike S-A6, com memoria somada do app + renderer do WebView a cada ~5 s.
// Uso:
//   node scripts/m4t01-book.mjs <nome> <arquivo> <de> <ate> <escala> <pularAbaixo|none> <modo> [segundos]
//   modo: front (app visivel), home (HOME sem servico), fgs (servico dataSync + HOME)
//   segundos: para a rodada depois desse tempo (janela); sem ele, vai ate o fim.
// Saida: $M4T01_OUT/<nome>.json (padrao: pasta temporaria). Sem texto de livro.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { evaluate } from "./cdp.mjs";

const PKG = process.env.SA6_PKG ?? "com.pagepace.sa6";
const OUT = process.env.M4T01_OUT ?? join(tmpdir(), "pagepace-m4t01");
const [, , name, file, from, to, scale, skip, mode, secondsArg] = process.argv;
if (!name || !mode) {
  console.error("uso: node scripts/m4t01-book.mjs <nome> <arquivo> <de> <ate> <escala> <pularAbaixo|none> <front|home|fgs> [segundos]");
  process.exit(2);
}
const limitMs = secondsArg ? Number(secondsArg) * 1000 : Infinity;
const adb = (args) => execFileSync("adb", args, { encoding: "utf8", maxBuffer: 64 << 20 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function appUid() {
  const m = adb(["shell", "dumpsys", "package", PKG]).match(/(?:userId|appId)=(\d+)/);
  return `u0a${Number(m[1]) - 10000}`;
}
const uid = appUid();
function pids() {
  const oom = adb(["shell", "dumpsys", "activity", "oom"]);
  const rx = new RegExp(`\\b(\\d+):[^\\s]+/${uid}(i\\d+)?\\b`, "g");
  return [...new Set([...oom.matchAll(rx)].map((m) => Number(m[1])))];
}
function pss(pid) {
  const m = adb(["shell", "dumpsys", "meminfo", String(pid)]).match(/TOTAL PSS:\s+(\d+)/);
  return m ? Number(m[1]) : null;
}
function top() {
  return (adb(["shell", "dumpsys", "activity", "activities"]).match(/topResumedActivity=.*/) ?? [""])[0];
}
async function call(expr, timeoutMs = 20000) {
  try {
    return await evaluate(expr, timeoutMs);
  } catch (err) {
    return { cdpError: String(err) };
  }
}

// pdf.js agenda o desenho da pagina por requestAnimationFrame, que nao dispara
// com a pagina escondida (app em segundo plano): o lote ficava parado no render
// (medido na M4-T01, 3 paginas em 45 min com o servico ligado). O lote real deve
// desenhar sem rAF (intent "print" ou OffscreenCanvas num worker); aqui a troca
// e feita por fora, com MessageChannel, que o WebView nao estrangula.
const NO_RAF = `(() => { if (window.__m4NoRaf) return "already"; const ch = new MessageChannel(); const q = [];
  ch.port1.onmessage = () => { const cb = q.shift(); if (cb) cb(performance.now()); };
  window.requestAnimationFrame = (cb) => { q.push(cb); ch.port2.postMessage(0); return q.length; };
  window.__m4NoRaf = true; return "patched"; })()`;
console.log("noRaf", JSON.stringify(await call(NO_RAF)));
const skipBelow = skip === "none" ? null : Number(skip);
const args = { file };
await call(`window.__sa6.run("open", ${JSON.stringify(args)}).then(r => ({pages: r.pages}))`, 120000).then((r) => console.log("open", JSON.stringify(r)));
const startArgs = { from: Number(from), to: Number(to), scale: Number(scale), skipBelow, label: name };
console.log("start", JSON.stringify(await call(`window.__sa6.run("bookStart", ${JSON.stringify(startArgs)})`)));
const t0 = Date.now();
if (mode === "fgs") adb(["shell", "am", "start-foreground-service", "-n", `${PKG}/.OcrService`]);
if (mode === "home" || mode === "fgs") {
  await sleep(1500);
  adb(["shell", "input", "keyevent", "KEYCODE_HOME"]);
}

const mem = [];
const polls = [];
let last = null;
let nextPoll = 0;
while (true) {
  const ps = pids();
  const parts = ps.map((p) => [p, pss(p)]).filter(([, kb]) => kb !== null);
  mem.push({ t: Date.now() - t0, kb: parts.reduce((a, [, kb]) => a + kb, 0), pids: parts.map(([p]) => p).join(",") });
  if (Date.now() >= nextPoll) {
    nextPoll = Date.now() + 30000;
    const st = await call(`window.__sa6.run("bookState", {})`, 8000);
    polls.push({ t: Date.now() - t0, done: st.pagesDone, hidden: st.hiddenDone, cdpError: st.cdpError });
    if (!st.cdpError) last = st;
    console.log(`${Math.round((Date.now() - t0) / 1000)}s done=${st.pagesDone ?? "?"} mem=${Math.round(mem.at(-1).kb / 1000)}MB ${st.cdpError ? "cdp-busy" : ""}`);
    if (last && !last.running) break;
  }
  if (Date.now() - t0 > limitMs) break;
  await sleep(4000);
}
const topAtEnd = top();
if (mode !== "front") {
  // traz o app de volta so se a tela inicial ainda estiver na frente (celular do PO)
  if (/Launcher/.test(topAtEnd)) adb(["shell", "am", "start", "-n", `${PKG}/.MainActivity`]);
  await sleep(3000);
}
let final = await call(`window.__sa6.run("bookState", {full: true})`, 60000);
if (final.running) {
  await call(`window.__sa6.run("bookStop", {})`);
  await sleep(1000);
  final = await call(`window.__sa6.run("bookState", {full: true})`, 60000);
}
if (mode === "fgs") adb(["shell", "am", "stopservice", "-n", `${PKG}/.OcrService`]);
mkdirSync(OUT, { recursive: true });
const path = join(OUT, `${name}.json`);
writeFileSync(path, JSON.stringify({ name, file, mode, scale: Number(scale), skipBelow, limitMs: Number.isFinite(limitMs) ? limitMs : null, wallMs: Date.now() - t0, topAtEnd, polls, mem, final }, null, 1));
console.log("saved", path, "pagesDone", final.pagesDone, "peakMB", Math.round(Math.max(...mem.map((m) => m.kb)) / 1000));
