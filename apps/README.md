# apps/

- [`reader/`](reader/README.md) is the PagePace reading app for Android
  (TypeScript UI with Vite and Capacitor, a native Kotlin PDF viewer and SQLite).
  It covers milestones M1 to M3: library, standard reading of the original PDF,
  dynamic reading, highlights and notes, and text correction. Its README shows
  how to build, install and test it.
- `spikes/` holds the M0 prototypes (S-A1 to S-A8) that measured the reader and
  the Android integrations on a real phone.

The plan lives in [`docs/app/`](../docs/app/): start with
[`docs/app/PROJECT.md`](../docs/app/PROJECT.md) and
[`docs/app/ROADMAP.md`](../docs/app/ROADMAP.md) (milestones M0–M6); the live
state is [`docs/app/STATE.md`](../docs/app/STATE.md). What works today and what
is still missing (M4 OCR, M5 Windows, M6 voice) is summarized in the
[root README](../README.md#-the-app).
