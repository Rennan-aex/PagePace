#!/usr/bin/env node
// Native OCR spike: one batch run on the Redmi with the app closed.
// Usage: node scripts/run.mjs <omp|single> <run> <from> <to> <skipBelow|-1> [file]
// Starts the service from the activity, drops the task (like closing the app),
// samples the process PSS and state every 30 s, waits for the end and pulls
// <run>.jsonl, <run>.txt and <run>-samples.jsonl to $M4NATIVE_OUT (default: temp).
// Book text stays outside the repository.
import { execFileSync } from "node:child_process";
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [, , engine, run, from, to, skip, fileArg] = process.argv;
if (!engine || !run) {
  console.error("usage: node scripts/run.mjs <omp|single> <run> <from> <to> <skipBelow|-1> [file]");
  process.exit(2);
}
const PKG = `com.pagepace.m4native.${engine}`;
const FILE = fileArg ?? "/sdcard/Documents/PagePace/n5-pt-astrofisica.pdf";
const OUT = process.env.M4NATIVE_OUT ?? join(tmpdir(), "pagepace-m4native");
const REMOTE = `/sdcard/Android/data/${PKG}/files`;
mkdirSync(OUT, { recursive: true });
const adb = (args) => {
  try {
    return execFileSync("adb", args, { encoding: "utf8", maxBuffer: 64 << 20 });
  } catch {
    return "";
  }
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

adb(["shell", "am", "start", "-n", `${PKG}/com.pagepace.m4native.StartActivity`, "--es", "file", FILE,
  "--ei", "from", from, "--ei", "to", to, "--ef", "skipBelow", skip, "--es", "run", run, "--ez", "close", "true"]);
const samples = join(OUT, `${run}-samples.jsonl`);
writeFileSync(samples, "");
const t0 = Date.now();
for (;;) {
  await sleep(30_000);
  const pid = adb(["shell", "pidof", PKG]).trim();
  const mem = adb(["shell", "dumpsys", "meminfo", PKG]);
  const pss = /TOTAL PSS:\s+(\d+)/.exec(mem)?.[1] ?? /TOTAL\s+(\d+)/.exec(mem)?.[1];
  const proc = adb(["shell", "dumpsys", "activity", "processes", PKG]);
  const state = /procState=(\S+)/.exec(proc)?.[1] ?? null;
  const frozen = pid ? adb(["shell", "cat", `/proc/${pid}/cgroup`]).includes("frozen") : null;
  const screen = /mWakefulness=(\w+)/.exec(adb(["shell", "dumpsys", "power"]))?.[1] ?? null;
  const last = adb(["shell", "tail", "-1", `${REMOTE}/${run}.jsonl`]).trim();
  const row = { s: Math.round((Date.now() - t0) / 1000), pid: pid || null, pssMb: pss ? Math.round(pss / 1024) : null, state, frozen, screen, last: last.slice(0, 40) };
  appendFileSync(samples, `${JSON.stringify(row)}\n`);
  console.log(JSON.stringify(row));
  if (last.includes('"end"') || last.includes('"error"') || !pid) break;
}
for (const ext of ["jsonl", "txt"]) writeFileSync(join(OUT, `${run}.${ext}`), adb(["shell", "cat", `${REMOTE}/${run}.${ext}`]));
const rows = readFileSync(join(OUT, `${run}.jsonl`), "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
const pages = rows.filter((r) => r.event === "page");
const ocr = pages.filter((r) => !r.skipped);
const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
console.log(JSON.stringify({
  out: OUT,
  end: rows.at(-1),
  pages: pages.length,
  skipped: pages.length - ocr.length,
  chars: ocr.reduce((s, r) => s + r.chars, 0),
  ocrMedMs: med(ocr.map((r) => r.ocrMs)),
  ocrMaxMs: Math.max(...ocr.map((r) => r.ocrMs)),
  pssMaxMb: Math.max(...pages.map((r) => r.pssMb)),
  confMed: med(ocr.filter((r) => r.chars > 50).map((r) => r.conf)),
  screenOffPages: pages.filter((r) => !r.screenOn).length,
  battery: [pages[0]?.battery, pages.at(-1)?.battery],
  tempC: Math.max(...pages.map((r) => r.tempC)),
}));
