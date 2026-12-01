// Portão de design do PagePace (sem dependências).
// 1) Contraste de cada par de cores em cada tema (docs/app/ux/tokens.css).
// 2) Proíbe cor escrita fora de tokens.css no código do app.
// Uso: node scripts/check-design.mjs [--tokens docs/app/ux/tokens.css] [--src apps/reader/src]
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, resolve } from "node:path";

const arg = (n, d) => {
  const i = process.argv.indexOf(n);
  return i > -1 ? process.argv[i + 1] : d;
};
const tokensPath = arg("--tokens", "docs/app/ux/tokens.css");
const srcDir = arg("--src", "apps/reader/src");
let fails = 0;
const fail = (m) => {
  fails++;
  console.error(`FALHA: ${m}`);
};

// --- parse dos temas ---
const css = readFileSync(tokensPath, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const blocks = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({
  sel: m[1].replace(/\s+/g, " ").trim(),
  body: m[2],
}));
const vars = (b) =>
  Object.fromEntries([...b.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const constants = Object.assign(
  {},
  ...blocks.filter((b) => b.sel === ":root").map((b) => vars(b.body)),
);
const themeSel = {
  Tarde: ":root, .t-tarde",
  Dia: ".t-dia",
  Noite: ".t-noite",
  "Meia-noite": ".t-meia",
};
const themes = {};
for (const [name, sel] of Object.entries(themeSel)) {
  const b = blocks.find((x) => x.sel === sel);
  if (!b) {
    fail(`tema ${name} não encontrado em ${tokensPath}`);
    continue;
  }
  themes[name] = { ...constants, ...vars(b.body) };
}

// --- contraste WCAG ---
const hex = (h) => {
  h = h.trim();
  if (!/^#[0-9a-f]{6}$/i.test(h)) return null;
  return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
};
const lum = (c) => {
  const v = c.map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
};
const ratio = (a, b) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
const TEXT = [
  ["ink", "bg"],
  ["ink", "card"],
  ["ink2", "bg"],
  ["ink2", "card"],
  ["amber-ink", "bg"],
  ["danger", "bg"],
  ["danger", "card"],
  ["tfg", "tbg"],
  ["hot-1", "tbg"],
  ["on-amber", "hot-1"],
  ["on-amber", "hot-2"],
  ["on-danger", "danger-solid"],
];
for (const [theme, t] of Object.entries(themes)) {
  for (const [fg, bg] of TEXT) {
    const a = hex(t[fg] ?? ""),
      b = hex(t[bg] ?? "");
    if (!a || !b) {
      fail(`${theme}: par ${fg}/${bg} sem cor hex válida`);
      continue;
    }
    const r = ratio(a, b);
    if (r < 4.5) fail(`${theme}: ${fg} sobre ${bg} = ${r.toFixed(2)}:1 (mínimo 4,5:1)`);
  }
  if (theme === "Meia-noite") {
    if (t.orn || t.ornA) fail("Meia-noite não pode ter ornamento (--orn/--ornA)");
  } else {
    const o = hex(t.orn ?? ""),
      b = hex(t.bg);
    if (!o) fail(`${theme}: --orn ausente`);
    else if (ratio(o, b) > 1.25)
      fail(`${theme}: ornamento forte demais (${ratio(o, b).toFixed(2)}:1, máximo 1,25:1)`);
  }
}
console.log(`contraste: ${Object.keys(themes).length} temas x ${TEXT.length} pares verificados`);

// --- cor solta no código ---
const EXT = new Set([".css", ".ts", ".tsx", ".js", ".jsx", ".html", ".svg"]);
const COLOR = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/g;
let scanned = 0;
const walk = (d) => {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    const s = statSync(p);
    if (s.isDirectory()) {
      if (n !== "node_modules") walk(p);
    } else if (EXT.has(extname(n)) && resolve(p) !== resolve(tokensPath)) {
      scanned++;
      readFileSync(p, "utf8")
        .split("\n")
        .forEach((ln, i) => {
          if (/design-allow/.test(ln)) return;
          const m = ln.match(COLOR);
          if (m) fail(`${p}:${i + 1} cor solta (${m[0]}). Use um token de tokens.css.`);
        });
    }
  }
};
if (existsSync(srcDir)) walk(srcDir);
else console.log(`aviso: ${srcDir} não existe ainda; varredura de cor solta pulada`);
if (scanned) console.log(`varredura: ${scanned} arquivos sem cor solta`);
if (fails) {
  console.error(`${fails} problema(s) de design.`);
  process.exit(1);
}
console.log("OK: check:design");
