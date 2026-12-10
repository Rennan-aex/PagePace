import { cp } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
  worker: {
    format: "es",
    plugins: () => [
      {
        name: "headless-pdfjs",
        enforce: "pre",
        resolveId(source, importer) {
          if (
            source === "pdfjs-dist/legacy/build/pdf.mjs" &&
            importer?.endsWith("/packages/extractor/src/ingest/pdfjs.ts")
          ) {
            return fileURLToPath(new URL("./src/library/pdfjs-worker-adapter.ts", import.meta.url));
          }
        },
      },
    ],
  },
  plugins: [
    {
      name: "offline-pdfjs-assets",
      apply: "build",
      async writeBundle({ dir }) {
        await Promise.all(
          ["standard_fonts", "cmaps", "wasm"].map((directory) =>
            cp(
              new URL(`./node_modules/pdfjs-dist/${directory}`, import.meta.url),
              `${dir}/pdfjs/${directory}`,
              { recursive: true },
            ),
          ),
        );
      },
    },
  ],
  server: {
    fs: {
      allow: [fileURLToPath(new URL("../..", import.meta.url))],
    },
  },
});
