import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const p = (rel: string) => fileURLToPath(new URL(rel, import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      // The app imports single extractor modules (its workers skip the Node-only barrel).
      {
        find: /^@pagepace\/extractor\/src\/(.*)$/,
        replacement: `${p("./packages/extractor/src/")}$1`,
      },
      { find: "@pagepace/schema", replacement: p("./packages/schema/src/index.ts") },
      { find: "@pagepace/extractor", replacement: p("./packages/extractor/src/index.ts") },
      { find: "@pagepace/segmenter", replacement: p("./packages/segmenter/src/index.ts") },
      { find: "@pagepace/eval", replacement: p("./packages/eval/src/index.ts") },
    ],
  },
  test: {
    include: [
      "apps/reader/src/**/*.test.ts",
      "packages/*/src/**/*.test.ts",
      "packages/*/test/**/*.test.ts",
    ],
    passWithNoTests: false,
  },
});
