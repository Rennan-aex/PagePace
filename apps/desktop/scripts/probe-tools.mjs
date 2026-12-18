// Shared by smoke.mjs and update-check.mjs (M5-T04): a small PDF made here (no PDF in git)
// and a probe run that watches the network activity of the shell and its WebView2.
import { execFile, spawn } from "node:child_process";
import { readFileSync } from "node:fs";

/** A small PDF with a text layer, written byte by byte with its cross-reference table. */
export function samplePdf() {
  const lines = [
    "Capitulo 1",
    "O PagePace guarda uma copia deste livro na pasta do programa.",
    "Depois de mover o arquivo original, o livro continua na biblioteca.",
    "Este texto existe so para o teste de abertura no Windows.",
  ];
  const text = lines
    .map((line, index) => `BT /F1 ${index ? 12 : 18} Tf 72 ${720 - index * 28} Td (${line}) Tj ET`)
    .join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    "<< /Title (Livro de teste do Windows) /Author (PagePace) >>",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = objects.map((body, index) => {
    const offset = pdf.length;
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
    return offset;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 6 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return pdf;
}

/** Remote TCP endpoints of a process and its children (the WebView2 processes). */
const CONNECTIONS = `
$root = [int]$args[0]
$all = Get-CimInstance Win32_Process | Select-Object ProcessId, ParentProcessId
$ids = @($root)
do {
  $count = $ids.Count
  $ids = @($ids + ($all | Where-Object { $ids -contains $_.ParentProcessId -and $ids -notcontains $_.ProcessId } | ForEach-Object ProcessId))
} while ($ids.Count -gt $count)
Get-NetTCPConnection -ErrorAction SilentlyContinue |
  Where-Object { $ids -contains $_.OwningProcess -and @('0.0.0.0', '::', '127.0.0.1', '::1') -notcontains $_.RemoteAddress } |
  ForEach-Object { "$($_.RemoteAddress):$($_.RemotePort)" }
`;
export function connectionsOf(pid) {
  return new Promise((resolve) => {
    execFile(
      "powershell.exe",
      ["-NoProfile", "-NonInteractive", "-Command", `& {${CONNECTIONS}} ${pid}`],
      { timeout: 20_000 },
      (_error, stdout) =>
        resolve(
          String(stdout ?? "")
            .split(/\r?\n/)
            .filter(Boolean),
        ),
    );
  });
}

/**
 * Runs the shell with `--probe <out> ...args`, notes every remote TCP endpoint of its process
 * tree in `network` while it runs, prints and returns the report.
 */
export async function runProbe(exe, out, args, name, network) {
  const started = performance.now();
  const child = spawn(exe, ["--probe", out, ...args], { stdio: "ignore" });
  const exited = new Promise((resolve) => child.on("exit", resolve));
  const killer = setTimeout(() => child.kill(), 280_000);
  let running = true;
  void exited.then(() => {
    running = false;
  });
  while (running) {
    for (const endpoint of await connectionsOf(child.pid)) network.add(`${name} ${endpoint}`);
    await Promise.race([exited, new Promise((resolve) => setTimeout(resolve, 1000))]);
  }
  clearTimeout(killer);
  const code = await exited;
  if (code !== 0) console.error(`The shell exited with code ${code}`);
  const seconds = ((performance.now() - started) / 1000).toFixed(1);
  const report = JSON.parse(readFileSync(out, "utf8"));
  console.log(`--- ${name} (${seconds} s)`);
  console.log(JSON.stringify(report, null, 2));
  return report;
}
