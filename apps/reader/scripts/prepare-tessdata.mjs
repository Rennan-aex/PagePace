// Copies the OCR models (por + eng, best_int) into the Android assets for the native batch
// OCR (M4-T02, A-098). They come from the @tesseract.js-data packages already used by the
// extractor CLI, so the app and the CLI read the same models; the folder is ignored by git.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { gunzipSync } from "node:zlib";

const require = createRequire(new URL("../../../package.json", import.meta.url));
const out = new URL("../android/app/src/main/assets/tessdata/", import.meta.url);
mkdirSync(out, { recursive: true });
for (const language of ["por", "eng"]) {
  const source = require.resolve(
    `@tesseract.js-data/${language}/4.0.0_best_int/${language}.traineddata.gz`,
  );
  // AGP would unpack a .gz asset and drop the extension (S-A6): ship the plain file.
  const bytes = gunzipSync(readFileSync(source));
  writeFileSync(new URL(`${language}.traineddata`, out), bytes);
  console.log(`tessdata/${language}.traineddata ${bytes.length} B`);
}
