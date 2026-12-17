// Opening test for M5-T01: runs the release build with --probe and checks what the
// shell reports (engine version, reader painted, local storage and app data access).
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const exe =
  process.argv[2] ??
  fileURLToPath(new URL("../src-tauri/target/release/pagepace-desktop.exe", import.meta.url));
const out = join(mkdtempSync(join(tmpdir(), "pagepace-smoke-")), "report.json");
const started = performance.now();
try {
  execFileSync(exe, ["--probe", out], { timeout: 60_000 });
} catch (error) {
  console.error(`The shell exited with an error: ${error.message}`);
}
const seconds = ((performance.now() - started) / 1000).toFixed(1);
const report = JSON.parse(readFileSync(out, "utf8"));
const checks = {
  "WebView2 version": Boolean(report.webviewVersion),
  "reader painted": report.page?.mainChildren > 0,
  "local storage": report.page?.localStorage === true,
  "app data writable": report.appDataWritable === true,
  "served from the app": report.page?.origin === "http://tauri.localhost",
  "remote requests blocked": report.page?.remoteBlocked === true,
};
console.log(JSON.stringify({ ...report, seconds }, null, 2));
for (const [name, ok] of Object.entries(checks)) console.log(`${ok ? "OK  " : "FAIL"} ${name}`);
if (Object.values(checks).some((ok) => !ok)) process.exit(1);
