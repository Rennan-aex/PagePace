import { readFileSync, writeFileSync } from "node:fs";

const tokens = readFileSync(new URL("../../../docs/app/ux/tokens.css", import.meta.url), "utf8");
const catalog = readFileSync(new URL("../../../docs/app/ux/TEXTOS.md", import.meta.url), "utf8");
const colors = Object.entries({
  pagepace_launch: "brand-launch",
  pagepace_paper: "brand-paper",
  pagepace_hot_start: "hot-1",
  pagepace_hot_end: "hot-2",
});
const resources = colors.map(([name, token]) => {
  const value = tokens.match(new RegExp(`--${token}: (#[\\da-f]{6});`, "i"))?.[1];
  if (!value) throw new Error(`Missing Android color token: ${token}`);
  return `  <color name="${name}">${value}</color>`;
});

// The PDF pages are white paper in every theme (TELAS-leitor-pdf): the Dia background and ink.
const day = tokens.match(/\.t-dia\s*\{([^}]*)\}/)?.[1] ?? "";
for (const [name, token] of [
  ["pagepace_pdf_paper", "bg"],
  ["pagepace_pdf_ink", "ink"],
]) {
  const value = day.match(new RegExp(`--${token}: (#[\\da-f]{6});`, "i"))?.[1];
  if (!value) throw new Error(`Missing Android PDF color token: ${token}`);
  resources.push(`  <color name="${name}">${value}</color>`);
}

const appName = catalog.match(/^\| `app\.name` \| ([\w ]+) \| \1 \|/m)?.[1];
if (!appName) throw new Error("Missing shared app name");
resources.push(`  <string name="app_name">${appName}</string>`);

const output = new URL(
  "../android/app/src/main/res/values/pagepace-generated.xml",
  import.meta.url,
);
writeFileSync(
  output,
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n${resources.join("\n")}\n</resources>\n`,
);
