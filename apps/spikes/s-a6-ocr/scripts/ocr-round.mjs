#!/usr/bin/env node
// Rodada de medicao do S-A6 sem JSON no shell (o PowerShell 5.1 quebra as
// aspas embutidas). Monta os argumentos aqui e chama scripts/round.mjs.
// Uso:
//   node scripts/ocr-round.mjs <nome> ocrRun <p1,p2,p3> <rodadas> [segundos]
//   node scripts/ocr-round.mjs <nome> ocrCombo <segundos> <paginasScroll> <msScroll> [segundosDeAmostra]
//   node scripts/ocr-round.mjs <nome> <outraAcao> [segundosDeAmostra]
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const [, , name, action, a, b, c, d] = process.argv;
if (!name || !action) {
  console.error("uso: node scripts/ocr-round.mjs <nome> <acao> [args] [segundos]");
  process.exit(2);
}

let args = {};
let seconds = 60;
if (action === "ocrRun") {
  args = { pages: String(a ?? "6,7,8").split(",").map(Number), rounds: Number(b ?? 3) };
  seconds = Number(c ?? 240);
} else if (action === "ocrCombo") {
  args = { seconds: Number(a ?? 40), scrollPages: Number(b ?? 100), scrollMs: Number(c ?? 20000) };
  seconds = Number(d ?? 60);
} else {
  seconds = Number(a ?? 60);
}

const round = fileURLToPath(new URL("./round.mjs", import.meta.url));
const res = spawnSync(process.execPath, [round, name, action, JSON.stringify(args), String(seconds)], {
  stdio: "inherit",
});
process.exit(res.status ?? 1);
