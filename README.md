<div align="center">

# 📖 PagePace

### PDF in, reflowable text out

*PagePace rebuilds a PDF as a structured, reflowable document — paragraphs, headings, notes and styles. The default reader shows the original PDF page; dynamic reading reads the extracted text back as reflow.*

[**Leia em português**](README.pt-BR.md)

<!-- hero image goes here -->

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-%3E%3D24-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-9.15.0-F69220?style=for-the-badge&logo=pnpm&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)
![Biome](https://img.shields.io/badge/Biome-60A5FA?style=for-the-badge&logo=biome&logoColor=white)
![pdf.js](https://img.shields.io/badge/pdf.js-6.4.299-FF6B6B?style=for-the-badge)
![Vite](https://img.shields.io/badge/Vite-8.4.1-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Capacitor](https://img.shields.io/badge/Capacitor-9.0.0-119EFF?style=for-the-badge&logo=capacitor&logoColor=white)
![Kotlin](https://img.shields.io/badge/Kotlin-7F52FF?style=for-the-badge&logo=kotlin&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white)
![tesseract.js](https://img.shields.io/badge/tesseract.js-7.0.0-4B8BBE?style=for-the-badge)

![CI](https://github.com/Rennan-aex/PagePace/actions/workflows/ci.yml/badge.svg?branch=main)
![License: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)
![extractor: complete](https://img.shields.io/badge/extractor-complete-brightgreen?style=flat-square)
![app: Android, M4 next](https://img.shields.io/badge/app-Android%20%C2%B7%20M4%20next-yellow?style=flat-square)

</div>

---

## 📑 Index

| | |
|---|---|
| [🎯 The problem](#-the-problem) | [📈 Quality](#-quality) |
| [🏗️ Architecture](#️-architecture) | [📁 Repository structure](#-repository-structure) |
| [⚡ Quick start](#-quick-start) | [🗺️ Roadmap](#️-roadmap) |
| [🖥️ The CLI](#️-the-cli) | [🛠️ How it is built](#️-how-it-is-built) |
| [📚 Documentation](#-documentation) | [🙏 Acknowledgments](#-acknowledgments) |
| [📱 The app](#-the-app) | |

---

## 🎯 The problem

PDFs are made for print, not for deep reading. On a phone they are worse: zoom, pan, lose your place. The table below lists what goes wrong with a PDF page and what the extractor does about it today.

| 🔴 The PDF as printed | ✅ What PagePace does |
|---|---|
| **Fixed pages** — every page is a canvas of a fixed size; on a phone the text is either tiny or cut off | Text becomes typed blocks in reading order; page geometry survives only as `origin` metadata, so the text can reflow to any screen (the app's dynamic reading uses it) |
| **Columns** — two or three columns read line by line across the gutter, in the wrong order | Up to three columns are detected per page and read in the correct reading order |
| **Notes at the bottom** — footnotes sit at the foot of the page, far from the call that points to them | `footnote` blocks are linked to their call (`anchor` and `noteRef`) |
| **Hyphenation** — words are broken by hyphens at line breaks, and paragraphs are cut by page turns | Cross-page joins rebuild hyphenated words and paragraphs; genuine hyphens of compound words are kept |
| **Repeated headers** — running heads, footers and page numbers repeat inside the text flow | Repeated regions are removed from the flow, and side regions stay out of the body |

> [!NOTE]
> **Current state.** The extractor and the segmenter are complete. The Android reader app (`apps/reader`) covers milestones M1 to M3: library, standard reading of the original PDF, dynamic reading, highlights and notes, and text correction. Next is M4, OCR on the device. See [📱 The app](#-the-app).

> [!IMPORTANT]
> **No copyrighted PDF in this repository.** Public test PDFs are downloaded by a script, never committed; the only committed PDFs are the two CC BY 4.0 SciELO articles in `corpus/vendored/`. Copyrighted books live **outside** the repository, in the folder named by `CORPUS_PRIVATE_DIR`. Never attach a copyrighted PDF or its text to a commit, issue or pull request.

---

## 📱 The app

The reader app lives in [`apps/reader`](apps/reader/README.md). Today it runs on **Android**, works offline and needs no account: books, notes and positions stay on the device.

| Area | What already works |
|---|---|
| **Library** | Add a PDF with the + button, "Open with" or "Share"; the app keeps a private copy of the file. On import, a title window suggests a title read from the first pages (or the file name), with optional author and tags. Cards show a cover, the reading progress and the extraction state. Search, tag and status filters, sorting, rename, details and delete. |
| **Standard reading** | The original PDF page, drawn by a native **Kotlin** viewer (Android `PdfRenderer`, in its own process): continuous scroll, pinch zoom up to 4×, double tap and a page field. Native text selection opens a bottom bar with Highlight, Note and Dynamic. |
| **Dynamic reading** | Word by word with adjustable speed and rhythm, optional focus letter, passages by sentence, paragraph or page, pause with context, an interactive progress track, resume by passage or word, skipped pages, and dynamic reading of a selected passage. |
| **Highlights and notes** | Marker, half mark, underline or note only, in several colors, saved at once and drawn on the page when it reopens. The Notes tab searches every note and jumps back to the passage; each book has its Highlights list; edit and delete with Undo. |
| **Text correction** | "Fix text" in the book menu: merge and split paragraphs, mark a heading or a paragraph, take a block out of dynamic reading, Undo, and "View original", which opens the PDF and underlines the lines of that passage. Corrections are stored apart from the extracted `Book`. |
| **Extractor on the device** | The extractor of this repository runs inside the app, in a Web Worker with pdf.js, only while the library is on screen. The resulting `Book` is cached locally, so reopening a book does not extract it again. |
| **Settings** | Four palettes (Day, Afternoon, Night, Midnight), Portuguese or English, reduce effects, default speed, countdown and "Ask for the title on import". |

What is still missing:

- **M4 · OCR on the device.** Today a scanned PDF (no text layer) is imported, but its card says it has no selectable text. M4 starts OCR on its own at import, in Portuguese and English, lets you read the pages that are already done, shows "Processing text · page X of Y" and makes the recognized text selectable. The engine and the background service are being measured now (M4-T01). The planned flow is in [docs/app/OCR-FLOW.md](docs/app/OCR-FLOW.md).
- **M5 · Windows.** A local program with the files and database on the computer; Tauri is the first candidate, Electron the alternative.
- **M6 · Voice and extras.** The Android default voice with word highlighting when the voice reports timing, pacer-fade, a Bionic evaluation, Markdown export of annotations and the sync decision.

How to build and install the Android app: [apps/reader/README.md](apps/reader/README.md).

---

## 🏗️ Architecture

The seven layers of the extractor — each one a pure function with explicit types, testable alone with small fixtures:

```mermaid
flowchart LR
    subgraph ENTRADA["📥 Input"]
        PDF["📄 PDF bytes"]
        OCR["🔍 OCR adapter<br/><i>optional</i>"]
        ING["1️⃣ Ingestion<br/>pdf.js"]
    end

    subgraph PIPELINE["⚙️ Pipeline"]
        NRM["2️⃣ Normalization<br/>Unicode, ligatures, spaces"]
        LAY["3️⃣ Layout<br/>lines, columns, reading order"]
        SEM["4️⃣ Semantics<br/>typed blocks"]
        STY["5️⃣ Inline styles<br/>runs"]
    end

    subgraph SAIDA["📤 Output"]
        JOIN["6️⃣ Cross-page join<br/>paragraphs, hyphens, notes"]
        OUT["7️⃣ Output<br/>Book model"]
        READ["📖 app · CLI · eval"]
    end

    PDF --> ING
    OCR -.-> ING
    ING --> NRM --> LAY --> SEM --> STY --> JOIN --> OUT --> READ

    classDef entrada fill:#1f6feb,color:#fff,stroke:#164a9c
    classDef pipeline fill:#8250df,color:#fff,stroke:#5a2ca0
    classDef saida fill:#2da44e,color:#fff,stroke:#1a7f37
    class PDF,OCR,ING entrada
    class NRM,LAY,SEM,STY pipeline
    class JOIN,OUT,READ saida
```

The `Book` is the contract between the extractor and everything else: typed blocks with stable IDs, inline styles, page origin, confidence and flags. Details: [docs/extractor/ARCHITECTURE.md](docs/extractor/ARCHITECTURE.md) and [docs/extractor/SCHEMA.md](docs/extractor/SCHEMA.md).

---

## ⚡ Quick start

Requirements: **Node >= 24** (the exact version is in [`.nvmrc`](.nvmrc)) and **pnpm 9.15.0** (pinned in the `packageManager` field of [`package.json`](package.json)).

```bash
pnpm install --frozen-lockfile
pnpm corpus:fetch   # the first run downloads the public test PDFs
pnpm verify         # typecheck, lint, format, tests, no-PDF check, docs budget
```

The public corpus is described in [corpus/README.md](corpus/README.md); the private folder is optional.

---

## 🖥️ The CLI

```bash
pnpm --silent pagepace inspect corpus/vendored/n3-pt-scielo-wittgenstein.pdf --pages 2-2
```

The report below is the first 12 lines of a real run:

```text
Arquivo: corpus/vendored/n3-pt-scielo-wittgenstein.pdf
Páginas medidas: 11 de 11
Itens de texto: 967
Páginas no relatório: 2
Corpo (moda ponderada): 12.00 pt
Entrelinha típica: 14.40 pt
Margens: topo 34.76 pt · direita 56.51 pt · base 37.21 pt · esquerda 56.69 pt
Largura de coluna: 482.19 pt

== Página 2 (7 bloco(s)) ==
[p1-b0-16717eaf] paragraph · páginas 2 · confiança 0.90 · flags: nenhuma
Descartes, instado por objetores, esclarecia a função metódica da dúvida através de uma analogia bastante eloquente: "Se vós tivésseis um cesto de maçãs dentre as quais várias estivessem podres, contaminando assim as restantes, o que fazer senão esvaziá-lo todo e, tomando cada maçã, uma a uma, recolocar as boas no cesto e jogar fora as más?" (Respostas às sétimas objeções, p. 324). Ou seja, a ideia é que o ceticismo epistemológico cumpre uma espécie de função profilática, funcionando como um filtro que é útil para separar o que é verdadeiro e certo do que é falso e duvidoso.
```

`extract` prints the whole `Book` as JSON. This excerpt is a real run, cut at 15 lines, showing the end of one block and the start of the next:

```bash
pnpm --silent pagepace extract corpus/vendored/n3-pt-scielo-wittgenstein.pdf > book.json
```

```json
        "originalPageLabel": "1"
      },
      "confidence": 0.9,
      "flags": []
    },
    {
      "id": "p0-b0-645288ef",
      "kind": "heading",
      "level": 1,
      "runs": [
        {
          "text": "Artigo",
          "bold": true,
          "sup": true
        }
```

The CLI output is in **Portuguese**. "Wittgenstein e o ceticismo" by Daniel Temp, *Filosofia Unisinos* 27(1) (2026), e27103, DOI [10.4013/fsu.2026.271.03](https://doi.org/10.4013/fsu.2026.271.03) — © the authors, licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The file is a byte-for-byte copy in `corpus/vendored/`; details in [THIRD_PARTY.md](THIRD_PARTY.md).

> [!TIP]
> Use `pnpm --silent` to hide the pnpm banner, so only the report or the JSON reaches the terminal.

> [!WARNING]
> A PDF with no text layer is refused by the default path (`ScannedPdfError`). OCR is optional: `pnpm pagepace extract file.pdf --ocr` uses the Tesseract adapter. Text coming from an embedded OCR layer is extracted with reduced confidence and a warning, because the characters may be wrong.

---

## 📈 Quality

`pnpm eval` measures the extractor against golden documents. This is the output of a real run with only the public corpus (no private folder configured) — exactly what a fresh clone reproduces:

```text
PagePace evaluation - 16 documents (16 public, 0 private), 12 with golden, 12 measured

By level (mean of the measured documents)
level  documents  measured  text_cer (mean)  style_f1 (mean)
-----  ---------  --------  ---------------  ---------------
N1             5         4           0.0000           1.0000
N2             6         5           0.0000           1.0000
N3             5         3           0.0000           0.9983
```

- **Golden tests** are expected-output JSON files (`corpus/golden/*.golden.json`) for documents whose specification *is* the truth — the 13 synthetic `syn-*` PDFs, generated by `pnpm corpus:synthetic`. Every metric compares the extraction against them.
- **Baseline and the no-regression rule:** [packages/eval/baseline.json](packages/eval/baseline.json) records the accepted value of every metric per document. `pnpm eval --ci` (run by CI on every pull request) **fails if any metric gets worse by more than 0.002**.
- A deliberate worsening needs an ADR in [docs/extractor/DECISIONS.md](docs/extractor/DECISIONS.md) and an explicit baseline update. Every other metric is `1.0000` on the 12 measured documents, except `style_f1` on `syn-n3-en-quotes` (`0.9950`), which sets the N3 mean at `0.9983`.

---

## 📁 Repository structure

```text
PagePace/
├── 📦 packages/            workspace packages
│   ├── schema/             the data contract: RawDocument, Book, Anchor, Overlay
│   ├── extractor/          the seven-layer pipeline, PDF to Book
│   ├── segmenter/          deterministic sentences and words, pt and en
│   ├── eval/               corpus runner, metrics and the baseline gate
│   └── cli/                pagepace extract · inspect · explain-page · eval
├── 📱 apps/
│   ├── reader/             the Android reader app: TypeScript UI, Capacitor, Kotlin PDF viewer
│   └── spikes/             M0 prototypes of the reader and the Android integrations
├── 📚 corpus/              manifest, goldens, sentences, vendored CC BY PDFs
├── 📖 docs/                planning, phases, ADRs and the workflow
├── 🧪 tests/manual/        visual checklists a human runs at milestone ends
├── 🤖 .opencode/           reusable skills (recipes) for the AI agents
├── ⚙️ scripts/             small repository utilities
└── 🔧 .github/             CI workflow, issue and pull-request templates
```

---

## 🗺️ Roadmap

- [x] **Extractor and segmenter.** Seven-stage extraction, structured text with styles, sentences and words in Portuguese and English.
- [x] **M0 · Prototypes and architecture.** Android experiments, decisions on storage, PDF, Windows and voice, and the plans for M1 to M6.
- [x] **M1 · Android base.** Library, palettes, local copy of the PDF, extraction in stages and the book cache.
- [x] **M2 · Dynamic reading.** Word by word with adjustable pace, passages by sentence, paragraph or page, pause with context, interactive track and resume.
- [x] **M3 · Original PDF and annotations.** Native Kotlin viewer, zoom and selection, highlights, notes and corrections of the extracted text. The owner's manual checklists on the phone are still open.
- [ ] **M4 · OCR on the device.** Automatic OCR at import, progress, cancel and selection in scanned PDFs. The batch engine is chosen after the M4 measurements.
- [ ] **M5 · Windows.** Installed program with local files and database, shortcuts and reading controls for the computer.
- [ ] **M6 · Voice and extras.** Android default voice with highlighting when timing is available, pacer-fade, Bionic evaluation, Markdown export and the sync decision.

Each app milestone has tasks and exit criteria in the [app roadmap](docs/app/ROADMAP.md).

---

## 🛠️ How it is built

| Where | Technologies |
|---|---|
| **Extractor and CLI** | TypeScript, Node.js and pnpm. pdf.js reads the PDF. tesseract.js gives optional OCR on the command line (`--ocr`). zod validates the data contract. Vitest and Biome for tests and code checks. |
| **Android app** | HTML, CSS and TypeScript with no UI library, built by Vite and wrapped by **Capacitor** 9. **Kotlin** draws the original PDF with the Android `PdfRenderer` and handles zoom, selection and the drawn marks. **SQLite** (`@capacitor-community/sqlite`) keeps the library, tags, annotations, positions and corrections; the `Book` and the PDF copy are local files. The extractor runs in a Web Worker with pdf.js. |
| **Still to be chosen** | M4: the batch OCR engine and background service. **tesseract.js** in WebAssembly was measured in the S-A6 prototype and is the current proposal; native Tesseract in Kotlin is the alternative. M5: Tauri first, Electron as the alternative. M6: the Android default voice through `TextToSpeech`. |

The boundaries between the extractor, the interface and the Android integrations are in the [app architecture](docs/app/ARCHITECTURE.md); the reasons are in the [app decisions](docs/app/DECISIONS.md).

| Pillar | In practice | Where |
|---|---|---|
| **ADRs** | Every choice between alternatives, dependency or accepted trade-off is written down, so the next contributor reads the *why*, not a guess | [docs/extractor/DECISIONS.md](docs/extractor/DECISIONS.md) |
| **CI gates** | Lint, format, typecheck, the full test suite, the no-PDF check, the docs budget, `pnpm eval --ci` (metric regression gate) and `pnpm bench --ci` (speed and memory alarm) | [.github/workflows/ci.yml](.github/workflows/ci.yml) |
| **Metrics** | Extraction changes are accepted only if the corpus evaluation does not regress beyond the 0.002 tolerance | [docs/extractor/EVALUATION.md](docs/extractor/EVALUATION.md) |

The process is in [docs/WORKFLOW.md](docs/WORKFLOW.md): small atomic tasks, test first when possible, `pnpm verify` green, pull request, squash merge. Contributing rules: [CONTRIBUTING.md](CONTRIBUTING.md).

---

## 📚 Documentation

Everything under `docs/` is written in Portuguese. The table below points to each map.

<details>
<summary><b>📖 Documentation map</b></summary>

| I want to… | Read |
|---|---|
| Understand the project | [docs/extractor/PROJECT.md](docs/extractor/PROJECT.md) |
| Understand the extractor | [docs/extractor/ARCHITECTURE.md](docs/extractor/ARCHITECTURE.md), [docs/extractor/SCHEMA.md](docs/extractor/SCHEMA.md) |
| See the plan | [docs/extractor/ROADMAP.md](docs/extractor/ROADMAP.md), phases in `docs/extractor/phases/` |
| See how quality is measured | [docs/extractor/EVALUATION.md](docs/extractor/EVALUATION.md), [corpus/README.md](corpus/README.md) |
| See why decisions were taken | [docs/extractor/DECISIONS.md](docs/extractor/DECISIONS.md) (ADR log) |
| Understand the working process | [docs/WORKFLOW.md](docs/WORKFLOW.md), [AGENTS.md](AGENTS.md) |
| Understand the app plan | [docs/app/PROJECT.md](docs/app/PROJECT.md), [docs/app/ROADMAP.md](docs/app/ROADMAP.md), [docs/app/STATE.md](docs/app/STATE.md) |
| Build the Android app | [apps/reader/README.md](apps/reader/README.md) |
| Contribute | [CONTRIBUTING.md](CONTRIBUTING.md) |

Start at [docs/README.md](docs/README.md).

</details>

<details>
<summary><b>⚠️ Known limits</b></summary>

- `figure`, `table` and `equation` blocks are detected and carried as **placeholders** (no runs) — their content is not reconstructed yet.
- A PDF with **no text layer** fails the default path (`ScannedPdfError`); OCR is an opt-in ingestion adapter (`ingestOcrFlow`, `pagepace extract --ocr`).
- Text coming from an **embedded OCR layer** is extracted with reduced confidence and a warning.
- The **reader app** runs on Android only for now (Windows is M5). Text selection in the original PDF needs Android 15 or newer.
- The app has **no OCR yet**: a scanned PDF is imported but cannot be read as text until M4.

</details>

<details>
<summary><b>🗂️ Repository map</b></summary>

| Path | What it is |
|---|---|
| `packages/` | `schema` (the contract), `extractor`, `segmenter`, `eval`, `cli` |
| `apps/` | `reader/`, the Android reader app ([how to build](apps/reader/README.md)), and `spikes/`, the M0 prototypes |
| `corpus/` | test documents: manifest, goldens, vendored CC BY PDFs (public PDFs are downloaded, never committed) |
| `docs/` | planning and process documentation, in Portuguese |
| `scripts/` | small repository utilities (docs budget, e-mail policy, pdf.js assets) |
| `tests/manual/` | visual checklists a human runs at the end of each milestone |
| `.opencode/` | skills (reusable recipes) for the AI agents working here |
| `.github/` | CI workflow, issue and pull-request templates |

</details>

---

## 🙏 Acknowledgments

- [pdf.js](https://mozilla.github.io/pdf.js/) (Apache-2.0) — PDF ingestion, runs in the browser and in Node.
- [tesseract.js](https://github.com/naptha/tesseract.js) (Apache-2.0) — OCR engine adapter.
- [Capacitor](https://capacitorjs.com/) (MIT) — runs the app's web interface on Android.
- [@capacitor-community/sqlite](https://github.com/capacitor-community/sqlite) (MIT) — the app's local database.
- [zod](https://zod.dev/) (MIT) — runtime validation of the data contract.
- [Source Serif 4](https://adobe-fonts.github.io/source-serif/) (SIL OFL 1.1) — test fonts used by the test suite.
- Daniel Temp and Milene Consenso Tonetto, authors of the two CC BY 4.0 SciELO articles used as test fixtures.

Licenses and attributions for everything that lives in or ships with this repository: [THIRD_PARTY.md](THIRD_PARTY.md).

---

**PagePace** · [MIT License](LICENSE) · 2026
