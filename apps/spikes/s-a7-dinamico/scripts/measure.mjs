process.env.SA2_PKG ??= "com.pagepace.sa7";
const { evaluate } = await import("../../s-a2-pdf/scripts/cdp.mjs");

const device = await evaluate(`(async () => {
  if (typeof sa7 !== "object" || document.hidden) throw new Error("Open the S-A7 app");
  await window.sa7WakeLock?.release();
  window.sa7WakeLock = await navigator.wakeLock.request("screen");
  return { viewport: [innerWidth, innerHeight], pixelRatio: devicePixelRatio, agent: navigator.userAgent };
})()`);

try {
  console.log(JSON.stringify({ device }));
  console.log(JSON.stringify({ center: await evaluate("sa7.center()") }));
  const requested = process.argv.slice(2);
  const rates = requested.length ? requested.map(Number) : [800, 300, 500, 1000];
  for (const rate of rates) {
    if (![300, 500, 800, 1000].includes(rate)) throw new Error(`Unsupported rate: ${rate}`);
    console.log(JSON.stringify(await evaluate(`sa7.timing(${rate})`, 150_000)));
  }
  console.log(JSON.stringify({ mounts: await evaluate("sa7.mounts()", 60_000) }));
} finally {
  await evaluate("window.sa7WakeLock.release()");
}
