const candidates = ["plain", "preact", "solid", "svelte"];
type MountResult = { medianMs: number; p95Ms: number; samples: number; structure: unknown };

export async function compareMounts() {
  const results = [];
  let reference = "";
  for (const candidate of candidates) {
    const frame = document.createElement("iframe");
    frame.style.cssText = "position:fixed;inset:0;width:100%;height:100%;border:0";
    frame.src = `./mounts/${candidate}/mount.html`;
    document.body.append(frame);
    try {
      await new Promise<void>((resolve) => frame.addEventListener("load", () => resolve(), { once: true }));
      const child = frame.contentWindow as (Window & { measureMounts: () => Promise<MountResult> }) | null;
      if (!child?.measureMounts) throw new Error(`Build failed to load: ${candidate}`);
      const { structure, ...result } = await child.measureMounts();
      const signature = JSON.stringify(structure);
      if (!reference) reference = signature;
      if (reference !== signature) throw new Error(`Different DOM: ${candidate}`);
      results.push({ candidate, ...result });
    } finally {
      frame.remove();
    }
  }
  return results;
}
