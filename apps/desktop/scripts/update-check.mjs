// Install and update check for M5-T04 (A-111). Builds two installers of the program under a
// test identity of its own (other name, other data folder: the user's library is never
// touched), installs the older one on a clean slate, fills its library (a PDF, 50 notes, a
// PDF position, a setting and a backup), installs the newer one over it and checks that
// everything is still there. Then restores the backup made by the older version, uninstalls
// and checks that the data folder stays. The network of every run is watched.
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { runProbe, samplePdf } from "./probe-tools.mjs";

const NAME = "PagePaceUpdateCheck";
const ID = "com.pagepace.desktop.updatecheck";
const OLD = "0.0.1";
const desktop = fileURLToPath(new URL("..", import.meta.url));
const NEW = JSON.parse(readFileSync(join(desktop, "src-tauri", "tauri.conf.json"), "utf8")).version;
const NOTES = 50;
const appData = join(process.env.APPDATA, ID);
const uninstallKey = `HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\${NAME}`;
const work = mkdtempSync(join(tmpdir(), "pagepace-update-"));
const network = new Set();

function build(version) {
  const config = join(work, `identity-${version}.json`);
  writeFileSync(config, JSON.stringify({ identifier: ID, productName: NAME, version }));
  console.log(`--- building ${NAME} ${version}`);
  execFileSync("pnpm", ["prepare:shell"], { cwd: desktop, stdio: "ignore", shell: true });
  execFileSync(
    "pnpm",
    [
      "exec",
      "tauri",
      "build",
      "--config",
      "src-tauri/generated/tauri.generated.json",
      "--config",
      `"${config}"`,
    ],
    { cwd: desktop, stdio: "ignore", shell: true },
  );
  const setup = join(work, `${NAME}_${version}_x64-setup.exe`);
  copyFileSync(
    join(
      desktop,
      "src-tauri",
      "target",
      "release",
      "bundle",
      "nsis",
      `${NAME}_${version}_x64-setup.exe`,
    ),
    setup,
  );
  return setup;
}

function registry(value) {
  try {
    const out = execFileSync("reg", ["query", uninstallKey, "/v", value], { encoding: "utf8" });
    return out.match(new RegExp(`${value}\\s+REG_\\w+\\s+(.*)`))?.[1].trim() ?? null;
  } catch {
    return null;
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitFor(check, ms = 90_000) {
  const started = Date.now();
  while (!check()) {
    if (Date.now() - started > ms) return false;
    await sleep(500);
  }
  return true;
}

/** Closes a test program the installer may have opened (only that file, never PagePace). */
function stopTestProgram(exe) {
  const script = `Get-Process | Where-Object { $_.Path -eq $args[0] } | Stop-Process -Force`;
  execFileSync(
    "powershell.exe",
    ["-NoProfile", "-NonInteractive", "-Command", `& {${script}} '${exe}'`],
    {
      stdio: "ignore",
    },
  );
}

async function install(setup, version) {
  console.log(`--- installing ${version}`);
  execFileSync(setup, ["/S"]);
  await waitFor(() => registry("DisplayVersion") === version);
  const folder = registry("InstallLocation")?.replace(/^"|"$/g, "");
  const binary = registry("MainBinaryName");
  if (!folder || !binary) return null;
  const exe = join(folder, binary);
  stopTestProgram(exe);
  return exe;
}

function run(exe, name, ...args) {
  return runProbe(
    exe,
    join(work, `${name}.json`),
    ["--probe-data", appData, ...args],
    name,
    network,
  );
}

// A clean slate for the test identity (never the user's own PagePace).
if (registry("UninstallString"))
  throw new Error(`${NAME} is already installed; uninstall it first.`);
rmSync(appData, { recursive: true, force: true });

const oldSetup = build(OLD);
const newSetup = build(NEW);
const source = join(work, "Livro de teste.pdf");
writeFileSync(source, samplePdf(), "latin1");
const backups = join(work, "Backups");
mkdirSync(backups);

const oldExe = await install(oldSetup, OLD);
const filled = await run(
  oldExe,
  "old-import",
  "--probe-import",
  source,
  "--probe-notes",
  String(NOTES),
);
const backedUp = await run(oldExe, "old-backup", "--probe-backup", backups);
const backup = backedUp.page?.library?.backup ?? {};

const newExe = await install(newSetup, NEW);
const versionAfterUpdate = registry("DisplayVersion");
const updated = await run(newExe, "new-open");
const restoring = await run(
  newExe,
  "new-restore",
  "--probe-restore",
  backup.saved?.path ?? join(backups, "missing"),
);
const restored = await run(newExe, "new-restored");

console.log("--- uninstalling");
const uninstaller = registry("UninstallString")?.replace(/^"|"$/g, "");
if (uninstaller) execFileSync(uninstaller, ["/S"]);
const uninstalled = await waitFor(() => registry("UninstallString") === null);

const after = updated.page?.library ?? {};
const back = restored.page?.library ?? {};
const checks = {
  "clean install of the older version": Boolean(oldExe) && filled.shellVersion === OLD,
  "library filled before the update":
    filled.page?.library?.books === 1 && filled.page.library.notes?.notes === NOTES,
  "backup written by the older version":
    backup.saved?.books === 1 && backup.saved.annotations === NOTES,
  "newer version installed over it": updated.shellVersion === NEW && versionAfterUpdate === NEW,
  "same library folder after the update": updated.libraryDir === appData,
  "metadata kept by the update": after.title === "Changed after the backup" && after.books === 1,
  "notes kept by the update": after.annotations === NOTES - 1,
  "PDF position kept by the update": after.pdfPosition?.offset === 0.9,
  "settings kept by the update": after.defaultSpeed === "500",
  "PDF and Book kept by the update": after.pdfMatches === true && after.bookBlocks > 0,
  "backup of the older version restored": restoring.page?.library?.restore?.restored === true,
  "restored metadata, notes, position and settings":
    back.title === "Livro de teste do Windows" &&
    back.annotations === NOTES &&
    back.pdfPosition?.offset === 0.42 &&
    back.defaultSpeed === "321",
  uninstalled: uninstalled,
  "data folder kept by the uninstaller": existsSync(join(appData, "pagepace_library.db")),
  "no network connection in any run": network.size === 0,
};
for (const [name, ok] of Object.entries(checks)) console.log(`${ok ? "OK  " : "FAIL"} ${name}`);
if (network.size) console.log(`Connections: ${[...network].join(", ")}`);
const failed = Object.values(checks).some((ok) => !ok);
if (failed) console.log(`Reports were kept in ${work}`);
// The test identity leaves nothing behind (its data and its WebView2 folder).
await sleep(1000);
rmSync(appData, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
rmSync(join(process.env.LOCALAPPDATA, ID), {
  recursive: true,
  force: true,
  maxRetries: 10,
  retryDelay: 500,
});
if (!failed) rmSync(work, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 });
console.log(
  "Build the normal program again before the smoke: pnpm --filter @pagepace/desktop build",
);
process.exit(failed ? 1 : 0);
