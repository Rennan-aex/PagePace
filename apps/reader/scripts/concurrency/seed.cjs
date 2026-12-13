// M3-T06: adds Rebus and Phobos to the test install's library, still without text.
// usage: node seed.cjs <port>
const { evaluate } = require("./cdpx.cjs");

const seed = `
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
for (let i = 0; i < 3; i++) {
  const b = document.querySelector("dialog[open] .primary");
  if (b) { b.click(); await wait(400); }
}
const db = window.Capacitor.Plugins.CapacitorSQLite;
const rows = [
  ["6160c11d7f12e829c3f41680567e1796d639a59e9d3538a06faace596bc407a5", "Rebus"],
  ["68ae9ee63a091a8c5ec7f169cde1ab16bcf3b2d11b692d58fcd2b79f2f56d11b", "Phobos"],
];
for (const [i, [id, title]] of rows.entries()) {
  await db.run({
    database: "pagepace_library",
    statement: "INSERT OR REPLACE INTO library_books (id,title,pageCount,pdfPath,addedAt,tagIds,progress,fileName) VALUES (?,?,?,?,?,?,?,?);",
    values: [id, title, 0, "pdfs/" + id + ".pdf", 2 - i, "[]", 0, title + ".pdf"],
    transaction: true,
    readonly: false,
  });
}
localStorage.setItem("pagepace.language", "pt-BR");
location.reload();
return "ok";
`;

evaluate(process.argv[2], seed).then(console.log);
