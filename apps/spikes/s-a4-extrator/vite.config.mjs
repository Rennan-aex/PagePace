import { cp, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
  resolve: { dedupe: ["pdfjs-dist", "@capacitor/core", "@capacitor/filesystem"] },
  worker: {
    format: "es",
    plugins: () => [
      {
        name: "sa4-headless-pdfjs",
        enforce: "pre",
        resolveId(source, importer) {
          if (source === "pdfjs-dist/legacy/build/pdf.mjs" &&
              importer?.endsWith("/packages/extractor/src/ingest/pdfjs.ts")) {
            return fileURLToPath(new URL("./src/pdfjs-worker-adapter.ts", import.meta.url));
          }
        },
      },
    ],
  },
  plugins: [
    {
      name: "sa4-assets",
      async transformIndexHtml(html) {
        const catalog = await readFile(new URL("../../../docs/app/ux/TEXTOS.md", import.meta.url), "utf8");
        const label = /^\| `lib\.add` \| (.*?) \|/m.exec(catalog)?.[1];
        if (!label) throw new Error("Missing lib.add label");
        return html.replace("%ADD_PDF%", label);
      },
      async closeBundle() {
        for (const directory of ["standard_fonts", "cmaps", "wasm"]) {
          await cp(`node_modules/pdfjs-dist/${directory}`, `dist/pdfjs/${directory}`, { recursive: true });
        }
      },
    },
  ],
});
