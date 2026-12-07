import { execFile } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { setTimeout } from "node:timers/promises";
import { promisify } from "node:util";

const packageName = "com.pagepace.sa4";
process.env.SA2_PKG = packageName;
const { evaluate } = await import("../../s-a2-pdf/scripts/cdp.mjs");
const runFile = promisify(execFile);

async function adb(...args) {
  const { stdout } = await runFile("adb", args, { maxBuffer: 2 * 1024 * 1024 });
  return stdout;
}

async function appProcesses() {
  const info = await adb("shell", "dumpsys", "package", packageName);
  const appId = /(?:userId|appId)=(\d+)/.exec(info)?.[1];
  if (!appId) throw new Error(`App ID unavailable for ${packageName}`);
  const uid = Number(appId) - 10000;
  const oom = await adb("shell", "dumpsys", "activity", "oom");
  const processIds = new Set(
    Array.from(oom.matchAll(new RegExp(`\\b(\\d+):[^\\s]+/u0a${uid}(?:i\\d+)?\\b`, "g")),
      (match) => match[1]),
  );
  const ps = await adb("shell", "ps", "-A", "-o", "PID,NAME");
  const processes = ps.trim().split(/\r?\n/).slice(1).map((line) => {
    const [pid, name] = line.trim().split(/\s+/);
    return { pid, name };
  }).filter(({ pid, name }) => processIds.has(pid) || name === packageName || name.startsWith(`${packageName}:`));
  if (!processes.some(({ name }) => name === packageName) ||
      !processes.some(({ name }) => name.includes("webview") || name.includes("sandboxed_process"))) {
    throw new Error(`Missing app or renderer in ${JSON.stringify(processes)}`);
  }
  return processes;
}

async function sample(processes, deviceOffsetMs) {
  const started = Date.now();
  const output = await adb("shell", processes.map(({ pid }) => `dumpsys meminfo ${pid}`).join("; "));
  const ended = Date.now();
  const parts = Array.from(output.matchAll(/TOTAL PSS:\s+(\d+)/g), (match) => Number(match[1]));
  if (parts.length !== processes.length) throw new Error("Missing process memory sample");
  return {
    at: (started + ended) / 2 + deviceOffsetMs,
    durationMs: ended - started,
    pssKiB: parts.reduce((sum, pss) => sum + pss, 0),
    byPid: Object.fromEntries(processes.map(({ pid }, index) => [pid, parts[index]])),
  };
}

const [mode, output] = process.argv.slice(2);
if (!["batch", "stream", "cache", "combined"].includes(mode) || !output) {
  throw new Error("Usage: node scripts/measure.mjs batch|stream|cache|combined <output.json>");
}

const processes = await appProcesses();
const hostBeforeClock = Date.now();
const clock = await evaluate("({ at: Date.now(), file: sa4.selected() })");
const offsetMs = clock.at - (hostBeforeClock + Date.now()) / 2;
if (!clock.file) throw new Error("Select a public PDF in the Android file picker first");
const idle = [];
for (let i = 0; i < 3; i++) {
  idle.push(await sample(processes, offsetMs));
  await setTimeout(1000);
}

let done = false;
const samples = [];
const sampling = (async () => {
  while (!done) {
    const started = Date.now();
    samples.push(await sample(processes, offsetMs));
    if (!done) await setTimeout(Math.max(0, 1000 - (Date.now() - started)));
  }
})();
const expression = mode === "combined" ? "sa4.combined(12, 12000)" : `sa4.run(${JSON.stringify(mode)})`;
const measurement = evaluate(expression).finally(() => { done = true; });
const [result] = await Promise.all([measurement, sampling]);
samples.push(await sample(processes, offsetMs));
await writeFile(output, JSON.stringify({ mode, processes, offsetMs, idle, samples, result }, null, 2));
