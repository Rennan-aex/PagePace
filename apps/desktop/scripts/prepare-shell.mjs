// Builds the Windows shell inputs from the design sources (M5-T01): the window
// (launch color and name) and the app icon. Colors only come from tokens.css and
// the name only from TEXTOS.md, so the outputs are generated and not versioned.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const docs = new URL("../../../docs/app/ux/", import.meta.url);
const tokens = readFileSync(new URL("tokens.css", docs), "utf8");
const catalog = readFileSync(new URL("TEXTOS.md", docs), "utf8");

function token(name) {
  const value = tokens.match(new RegExp(`--${name}: (#[\\da-f]{6});`, "i"))?.[1];
  if (!value) throw new Error(`Missing color token: ${name}`);
  return value;
}

const appName = catalog.match(/^\| `app\.name` \| ([\w ]+) \| \1 \|/m)?.[1];
if (!appName) throw new Error("Missing shared app name");

const generated = new URL("../src-tauri/generated/", import.meta.url);
mkdirSync(generated, { recursive: true });

// TELAS-notas-config §6: the window opens on the flat launch color until the reader paints.
const config = {
  productName: appName,
  app: {
    windows: [
      {
        label: "main",
        title: appName,
        width: 1100,
        height: 760,
        minWidth: 360,
        minHeight: 560,
        center: true,
        backgroundColor: token("brand-launch"),
        // M5-T04 (A-111): Tauri's own flags plus no background networking, so WebView2
        // makes no connection of its own (update checks, field trials) while reading.
        additionalBrowserArgs: [
          "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection",
          "--disable-background-networking",
          "--disable-component-update",
        ].join(" "),
      },
    ],
  },
};
writeFileSync(new URL("tauri.generated.json", generated), `${JSON.stringify(config, null, 2)}\n`);

// The Android icon (A-030) drawn once more: hot gradient and three rows of paper bars.
// Windows does not mask the icon, so the bars fill 80% instead of the adaptive 55% (A-121).
const paper = token("brand-paper");
const rows = [
  ["M16,16 L32,16 M51,16 L92,16 M16,92 L45,92 M64,92 L92,92", 0.4],
  ["M16,35 L54,35 M73,35 L92,35 M16,73 L28,73 M47,73 L92,73", 0.6],
  ["M16,54 L92,54", 1],
];
const icon = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 108 108">
<title>${appName}</title>
<defs><linearGradient id="hot" x1="0" y1="0" x2="1" y2="1">
<stop offset="0" stop-color="${token("hot-1")}"/><stop offset="1" stop-color="${token("hot-2")}"/>
</linearGradient></defs>
<rect width="108" height="108" rx="24" fill="url(#hot)"/>
<g transform="translate(54 54) scale(0.8) translate(-54 -54)" fill="none" stroke="${paper}" stroke-width="14" stroke-linecap="round">
${rows.map(([d, alpha]) => `<path d="${d}" stroke-opacity="${alpha}"/>`).join("\n")}
</g>
</svg>
`;
const iconPath = new URL("icon.svg", generated);
writeFileSync(iconPath, icon);
const cli = fileURLToPath(new URL("../node_modules/@tauri-apps/cli/tauri.js", import.meta.url));
execFileSync(
  process.execPath,
  [cli, "icon", fileURLToPath(iconPath), "--output", "src-tauri/icons"],
  {
    cwd: fileURLToPath(new URL("..", import.meta.url)),
    stdio: "inherit",
  },
);
