// M3-T06: runs a JavaScript body inside the app's WebView over the DevTools port.
// usage: node cdpx.cjs <port> "<js body>"   (the body runs inside an async function)
async function evaluate(port, code) {
  const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const page = pages.find((p) => p.url.startsWith("https://localhost/"));
  const ws = new WebSocket(
    page.webSocketDebuggerUrl.replace(/^ws:\/\/[^/]+/, `ws://127.0.0.1:${port}`),
  );
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });
  return new Promise((resolve) => {
    ws.onmessage = ({ data }) => {
      const reply = JSON.parse(data);
      if (reply.id !== 1) return;
      ws.close();
      resolve(reply.result.result?.value ?? reply.result);
    };
    ws.send(
      JSON.stringify({
        id: 1,
        method: "Runtime.evaluate",
        params: { expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true },
      }),
    );
  });
}

module.exports = { evaluate };

if (require.main === module) {
  evaluate(process.argv[2], process.argv[3]).then((value) => {
    console.log(typeof value === "string" ? value : JSON.stringify(value));
  });
}
