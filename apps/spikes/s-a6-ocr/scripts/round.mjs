#!/usr/bin/env node
// Uma rodada de medicao do spike S-A6: zera o gfxinfo, amostra a memoria via adb,
// dispara a acao na pagina pelo DevTools e guarda o framestats.
// Uso: node scripts/round.mjs <nome> <acao> [argsJson] [segundosDeAmostra]
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { evaluate, mainPid } from "./cdp.mjs";

const PKG = process.env.SA6_PKG ?? "com.pagepace.sa6";
const OUT = process.env.SA6_OUT ?? join(tmpdir(), "pagepace-sa6");
const here = dirname(fileURLToPath(import.meta.url));

const [, , name, action, argsJson = "{}", secondsArg = "40"] = process.argv;
if (!name || !action) {
  console.error('uso: node scripts/round.mjs <nome> <acao> [argsJson] [segundos]');
  process.exit(2);
}
const args = JSON.parse(argsJson);
const seconds = Number(secondsArg);

function adbLines(cmdArgs) {
  return execFileSync("adb", cmdArgs, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

function r2(x) {
  return Math.round(x * 100) / 100;
}

function summarize(deltas) {
  if (deltas.length === 0) {
    return { count: 0, median: 0, p95: null, worst: 0, over34: 0, over50: 0, over200: 0 };
  }
  const s = [...deltas].sort((a, b) => a - b);
  const at = (p) => s[Math.min(s.length - 1, Math.round(p * (s.length - 1)))];
  const over = (ms) => deltas.filter((d) => d > ms).length;
  return {
    count: s.length,
    median: r2(at(0.5)),
    p95: s.length >= 100 ? r2(at(0.95)) : null,
    worst: r2(s[s.length - 1]),
    over34: over(34),
    over50: over(50),
    over200: over(200),
  };
}

function parseFramestats(text) {
  const durs = [];
  let cols = null;
  for (const line of text.split(/\r?\n/)) {
    if (line.includes("IntendedVsync") && line.includes("FrameCompleted")) {
      cols = line.split(",").map((s) => s.trim());
      continue;
    }
    if (!cols || !/^\d+,/.test(line)) {
      continue;
    }
    const parts = line.split(",");
    const iI = cols.indexOf("IntendedVsync");
    const iC = cols.indexOf("FrameCompleted");
    if (iI < 0 || iC < 0 || parts.length <= Math.max(iI, iC)) {
      continue;
    }
    const d = (Number(parts[iC]) - Number(parts[iI])) / 1e6;
    if (d >= 0 && d < 100000) {
      durs.push(r2(d));
    }
  }
  const totalMatch = text.match(/Total frames rendered:\s*(\d+)/);
  return { ...summarize(durs), totalFramesReported: totalMatch ? Number(totalMatch[1]) : null };
}

function parseMem(file) {
  const lines = readFileSync(file, "utf8").split(/\r?\n/).filter((l) => l.length > 0);
  const header = lines[0] ?? "";
  const samples = lines
    .slice(1)
    .map((l) => {
      const [ms, sum, parts] = l.split("\t");
      return { ms: Number(ms), sumKb: Number(sum), parts: parts ?? "" };
    })
    .filter((s) => Number.isFinite(s.sumKb));
  let peak = { ms: 0, sumKb: 0, parts: "" };
  for (const s of samples) {
    if (s.sumKb > peak.sumKb) {
      peak = s;
    }
  }
  const first = samples.slice(0, 3).map((s) => s.sumKb);
  return { header, sampleCount: samples.length, peakKb: peak.sumKb, peakMb: r2(peak.sumKb / 1024), peakAtMs: peak.ms, peakParts: peak.parts, firstSamplesKb: first };
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  mainPid();

  adbLines(["shell", "dumpsys", "gfxinfo", PKG, "reset"]);

  const memFile = join(OUT, `${name}.mem.txt`);
  const gfxFile = join(OUT, `${name}.gfx.txt`);
  const jsonFile = join(OUT, `${name}.json`);

  const sampler = spawn(
    "powershell",
    [
      "-NoProfile",
      "-ExecutionPolicy",
      "Bypass",
      "-File",
      join(here, "mem-sample.ps1"),
      "-Package",
      PKG,
      "-Seconds",
      String(seconds),
      "-Out",
      memFile,
    ],
    { stdio: ["ignore", "ignore", "inherit"] },
  );

  await new Promise((r) => setTimeout(r, 1500));

  const expression = `window.__sa6.run(${JSON.stringify(action)}, ${JSON.stringify(args)})`;
  const started = Date.now();
  const result = await evaluate(expression, Math.max(120000, seconds * 1000 + 120000));
  const actionMs = Date.now() - started;

  const gfx = adbLines(["shell", "dumpsys", "gfxinfo", PKG, "framestats"]);
  writeFileSync(gfxFile, gfx, "utf8");

  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error("amostrador nao terminou")), (seconds + 60) * 1000);
    sampler.on("exit", (code) => {
      clearTimeout(timer);
      if (code !== 0 && code !== null) {
        console.error(`amostrador terminou com codigo ${code}`);
      }
      resolve(undefined);
    });
    sampler.on("error", reject);
  });

  const mem = parseMem(memFile);
  const gfxStats = parseFramestats(gfx);
  const out = { name, action, args, actionMs, result, mem, gfx: gfxStats };
  writeFileSync(jsonFile, JSON.stringify(out, null, 2), "utf8");

  console.log(
    JSON.stringify(
      {
        name,
        actionMs,
        memPeakMb: mem.peakMb,
        memSamples: mem.sampleCount,
        memPids: mem.header,
        gfxFrames: gfxStats.count,
        gfxMedian: gfxStats.median,
        gfxP95: gfxStats.p95,
        gfxWorst: gfxStats.worst,
        result,
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error(String(err?.stack ?? err));
  process.exit(1);
});
