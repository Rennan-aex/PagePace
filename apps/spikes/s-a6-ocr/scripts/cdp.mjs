#!/usr/bin/env node
// Conecta ao WebView do spike S-A6 pelo DevTools remoto (chrome://inspect) e avalia JS.
// Uso: node scripts/cdp.mjs "<expressao JS>" [timeoutMs]
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const PKG = process.env.SA6_PKG ?? "com.pagepace.sa6";
const PORT = Number(process.env.SA6_PORT ?? 9222);

function adb(args) {
  return execFileSync("adb", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

export function mainPid() {
  const out = adb(["shell", "pidof", PKG]).trim();
  if (!out) {
    throw new Error(`app ${PKG} nao esta rodando`);
  }
  return out.split(/\s+/)[0];
}

async function target() {
  const pid = mainPid();
  try {
    adb(["forward", "--remove", `tcp:${PORT}`]);
  } catch {
    /* sem forward anterior */
  }
  adb(["forward", `tcp:${PORT}`, `localabstract:webview_devtools_remote_${pid}`]);
  const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
  const list = await res.json();
  const pages = list.filter((t) => t.type === "page" && !t.url.startsWith("devtools://"));
  const mine = pages.find((t) => t.url.includes("localhost") || t.url.includes("capacitor")) ?? pages[0];
  if (!mine?.webSocketDebuggerUrl) {
    throw new Error(`nenhuma pagina alvo em :${PORT}/json/list (${JSON.stringify(list.map((t) => t.url))})`);
  }
  return mine;
}

export async function evaluate(expression, timeoutMs = 180000) {
  const t = await target();
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", () => reject(new Error("websocket falhou")), { once: true });
  });
  const reply = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`cdp timeout apos ${timeoutMs} ms`)), timeoutMs);
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id === 1) {
        clearTimeout(timer);
        resolve(msg);
      }
    });
    ws.send(
      JSON.stringify({
        id: 1,
        method: "Runtime.evaluate",
        params: { expression, awaitPromise: true, returnByValue: true },
      }),
    );
  });
  ws.close();
  if (reply.result?.exceptionDetails) {
    const d = reply.result.exceptionDetails;
    throw new Error(d.exception?.description ?? JSON.stringify(d));
  }
  return reply.result?.result?.value;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const expr = process.argv[2];
  const timeout = Number(process.argv[3] ?? 180000);
  if (!expr) {
    console.error("uso: node scripts/cdp.mjs \"<expressao>\" [timeoutMs]");
    process.exit(2);
  }
  evaluate(expr, timeout)
    .then((value) => {
      console.log(JSON.stringify(value, null, 2));
    })
    .catch((err) => {
      console.error(String(err));
      process.exit(1);
    });
}
