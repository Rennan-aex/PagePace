// M3-T06: summarises the round logs (one JSON line per round, then median / worst per scenario).
// node analyze.cjs <dir>  -> one line per round + medians/worst per (pdf,scenario)
const fs = require("node:fs"),
  path = require("node:path");
const dir = process.argv[2];
const rows = [];
for (const f of fs
  .readdirSync(dir)
  .filter((f) => f.endsWith(".txt"))
  .sort()) {
  const [pdf, sc, r] = f.replace(".txt", "").split("-");
  const L = fs.readFileSync(path.join(dir, f), "utf8").split("\n");
  const num = (re) => {
    const l = L.find((x) => re.test(x));
    return l;
  };
  const mem = L.filter((l) => l.startsWith("mem ")).map((l) => +l.split(" ")[1] / 1000);
  const idle = L.filter((l) => l.startsWith("idle ")).map((l) => +l.split(" ")[1] / 1000);
  const vidle = L.filter((l) => l.startsWith("viewidle ")).map((l) => +l.split(" ")[1] / 1000);
  const ed = num(/^ext_done/);
  let ms = null,
    pages = null;
  if (ed) {
    const p = ed.trim().split(" ");
    ms = +p[2];
    pages = +p[3];
  }
  const g = {};
  const gf = path.join(dir, f.replace(".txt", ".gfx"));
  if (fs.existsSync(gf)) {
    const G = fs.readFileSync(gf, "utf8");
    const m = (re) => {
      const x = G.match(re);
      return x ? +x[1] : null;
    };
    g.frames = m(/Total frames rendered: (\d+)/);
    g.janky = m(/Janky frames: (\d+)/);
    g.p50 = m(/\n50th percentile: (\d+)/);
    g.p95 = m(/\n95th percentile: (\d+)/);
    g.p99 = m(/\n99th percentile: (\d+)/);
    const h = G.match(/HISTOGRAM: (.*)/)[1]
      .trim()
      .split(" ")
      .map((x) => x.split("="))
      .filter(([_b, c]) => +c > 0);
    g.worst = h.length ? parseInt(h[h.length - 1][0], 10) : null;
    g.over50 = h.filter(([b]) => parseInt(b, 10) > 50).reduce((a, [, c]) => a + +c, 0);
  }
  const ss = num(/^scroll_start/),
    se = num(/^scroll_end/),
    es = num(/^ext_start/);
  let overlap = null;
  if (ss && se && es && ed) {
    const a = Math.max(+ss.split(" ")[1], +es.split(" ")[1]),
      b = Math.min(+se.split(" ")[1], +es.split(" ")[1] + ms);
    overlap = Math.max(0, b - a);
  }
  let scrollPeak = "",
    afterPeak = "",
    status = "";
  if (ss && se) {
    const t0 = +ss.split(" ")[1],
      t1 = +se.split(" ")[1];
    const ms_ = L.filter((l) => l.startsWith("mem "))
      .map((l) => l.split(" "))
      .filter((p) => +p[2] >= t0 && +p[2] <= t1)
      .map((p) => +p[1] / 1000);
    scrollPeak = ms_.length ? Math.max(...ms_).toFixed(1) : "";
  }
  const vc = num(/^viewer_closed/);
  if (vc) {
    const t = +vc.split(" ")[1];
    const a = L.filter((l) => l.startsWith("mem "))
      .map((l) => l.split(" "))
      .filter((p) => +p[2] >= t)
      .map((p) => +p[1] / 1000);
    afterPeak = a.length ? Math.max(...a).toFixed(1) : "";
    if (ed) {
      ms = +ed.trim().split(" ")[2];
    }
  }
  const st = num(/^status_hidden/);
  if (st) status = st.slice(14);
  rows.push({
    scrollPeak,
    afterPeak,
    status,
    pdf,
    sc,
    r,
    idle: Math.max(...idle).toFixed(1),
    viewidle: vidle.length ? Math.max(...vidle).toFixed(1) : "",
    peak: Math.max(...mem).toFixed(1),
    ms,
    pages,
    msPage: ms ? (ms / pages).toFixed(1) : "",
    overlap,
    ...g,
  });
}
for (const r of rows) console.log(JSON.stringify(r));
const med = (a) => {
  a = a
    .filter((x) => x != null && x !== "")
    .map(Number)
    .sort((x, y) => x - y);
  return a.length ? a[Math.floor(a.length / 2)] : "";
};
const max = (a) => {
  a = a.filter((x) => x != null && x !== "").map(Number);
  return a.length ? Math.max(...a) : "";
};
console.log("--- summary (median / worst of rounds)");
for (const pdf of ["rebus", "phobos"])
  for (const sc of ["E", "S", "C", "Z"]) {
    const R = rows.filter((x) => x.pdf === pdf && x.sc === sc);
    if (!R.length) continue;
    const k = (n) => `${n} ${med(R.map((x) => x[n]))}/${max(R.map((x) => x[n]))}`;
    console.log(
      pdf,
      sc,
      `n=${R.length}`,
      k("peak"),
      k("idle"),
      k("viewidle"),
      k("msPage"),
      k("frames"),
      k("janky"),
      k("p95"),
      k("worst"),
      k("over50"),
      k("overlap"),
      k("scrollPeak"),
      k("afterPeak"),
    );
  }
