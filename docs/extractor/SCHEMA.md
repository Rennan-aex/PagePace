# Esquema (contrato) v1.5.0

> **Status:** **`1.5.0`** — fechado em `1.0.0` pela E1-T01 (2026-10-05), ampliado pela E1-T03 (`source.ocrTextLayer`, 2026-10-05), pela E4-T04 (`source.title`/`author`/`lang`, 2026-10-15) e pela M3-T03 do app (`Annotation`, 2026-12-12) pela REV-T02 (`Block.role` e `set_role`, 2026-12-13) e pela REV-X01 (estilo `none` da nota, 2026-12-15, ver changelog). A fonte de verdade em código é `packages/schema` (tipos TypeScript + validadores de runtime com `zod` — `parseRawDocument`, `parseBook`, `parseOverlay`, `parseAnchor`); este documento explica a intenção. Qualquer mudança segue as regras de versionamento abaixo.

## Versionamento
`MAJOR.MINOR.PATCH` em `SCHEMA_VERSION`.
- **PATCH:** esclarecimento/doc, sem mudar tipos.
- **MINOR:** campo opcional novo ou tipo de bloco novo (consumidores antigos continuam funcionando). Documentos de uma MINOR anterior da mesma MAJOR continuam válidos (`isReadableSchemaVersion`, ADR-117).
- **MAJOR:** mudança incompatível; exige função de migração `migrate(vN → vN+1)` e teste.
Toda mudança: entrada no changelog abaixo, `DECISIONS.md`, tag `schema-vX.Y.Z`.

## 1. `RawDocument` (saída da ingestão)
Formato comum para PDF.js e para OCR.
```ts
interface RawDocument {
  schemaVersion: string;
  source: { fileName: string; sha256: string; pageCount: number; producer?: string; tagged: boolean;
            ocrTextLayer?: boolean;          // true = texto de OCR invisível (Tr 3, ADR-019)
            title?: string; author?: string; lang?: string };  // alegação do próprio PDF, sem validação (E4-T04)
  outline?: RawOutlineItem[];            // bookmarks do PDF
  tagHints?: TagHints;                   // pistas normalizadas da árvore de tags (nunca a árvore crua)
  pages: RawPage[];
  ingest: { adapter: "pdfjs" | "ocr"; adapterVersion: string };
}
interface RawPage {
  index: number;                         // 0-based
  width: number; height: number;         // em pontos PDF
  rotation: 0 | 90 | 180 | 270;
  items: RawTextItem[];
  nonText?: RawNonTextRegion[];          // imagens/vetores relevantes (bbox)
}
interface RawTextItem {
  text: string;
  x: number; y: number; width: number; height: number;   // bbox em coordenadas da página (origem no topo-esquerdo)
  fontName: string;                      // nome embutido, ex.: "Garamond-BoldItalic"
  fontSize: number;
  fontFlags?: { bold?: boolean; italic?: boolean; serif?: boolean; monospace?: boolean };
  hasEOL?: boolean;
  charWidths?: number[];                 // opcional; ajuda a inferir espaços
}
interface TagHints {
  reliable: boolean;                     // só true após a validação do S3 §4.3
  paragraphs: { page: number; bbox: BBox }[];      // nós `P` confirmados
  figures: { page: number; bbox: BBox; alt?: string }[];   // nós `Figure` (alt único)
}
```
**Árvore de tags (pedido do PO, 2026-10-04):** a árvore crua do PDF **nunca** entra no modelo. Só sobrevivem as pistas acima: confirmação de `P` e `bbox` de `Figure`, depois de descartar `Span`/`alt` repetido, `Art`/nós sem `role` e `Link`. `source.tagged` diz que o PDF *declara* `MarkInfo.Marked = true`; `tagHints.reliable` é a validação do S3 §4.3 (árvore não vazia em ≥ 90% das páginas com texto, sem hierarquia invertida, `P`/`Sect` majoritários). Validação: um input com `structTree` (ou qualquer chave extra) é **rejeitado** — objetos estritos.
**Camada de OCR (ADR-019, E1-T03):** `source.ocrTextLayer` é `true` quando a **maioria** dos caracteres do documento é desenhada com render mode invisível (`Tr 3`) — o texto de um scan que já veio reconhecido. A chave só aparece quando é `true` (documento digital não a tem). Um PDF **sem** camada de texto nenhum não chega a virar `RawDocument`: a ingestão interrompe com `ScannedPdfError` e a mensagem exata da ADR-018 (`PDF escaneado: leitura exige OCR, ainda não disponível`). Os dois estados e o que cada um vira no `Book` estão na tabela da §2.

## 2. `Book` (saída do extrator, entrada do app)
```ts
interface Book {
  schemaVersion: string;
  id: string;                            // = sha256 do PDF
  source: { fileName: string; pageCount: number };
  metadata: { title?: string; authors?: string[]; language: "pt" | "en" | "mixed" | "unknown" };
  toc: TocEntry[];                       // { title, blockId, level }
  blocks: Block[];                       // em ordem de leitura
  extraction: { tool: string; version: string; avgConfidence: number; warnings: string[] };
}

type BlockKind =
  | "heading" | "paragraph" | "blockquote" | "epigraph" | "list_item"
  | "footnote" | "reference" | "caption"
  | "figure" | "table" | "equation" | "code"
  | "margin_ref";                         // numeração marginal (Bekker/Stephanus), fora do fluxo

interface Block {
  id: string;                            // estável (ver ARCHITECTURE.md, decisão 4)
  kind: BlockKind;
  level?: number;                        // heading: 1..6
  runs: Run[];                           // texto com estilos; vazio para figure/table/equation
  origin: { pageFrom: number; pageTo: number; bbox?: BBox[]; originalPageLabel?: string };
  confidence: number;                    // 0..1
  flags: string[];                       // motivos de baixa confiança, ex.: "uncertain-paragraph-join"
  // footnote:
  anchor?: { blockId: string; runIndex: number; offset: number; label: string };
  // figure/table/equation:
  placeholder?: { description?: string; pageImageRef?: string };
  // paratexto, fora do modo Dinâmico (1.4.0, ADR-122); ausente = texto do livro:
  role?: BlockRole;
}

type BlockRole =
  | "credits"      // créditos, copyright, licença, ISBN, ficha catalográfica, colofão
  | "toc"          // sumário impresso
  | "index"        // índice remissivo
  | "figure_list"  // listas de figuras e de tabelas
  | "promo"        // elogios de contracapa, "outros livros do autor"
  | "paratext";    // outro trecho que o usuário tirou do Dinâmico

interface Run {
  text: string;
  bold?: boolean; italic?: boolean; sup?: boolean; sub?: boolean; smallCaps?: boolean;
  noteRef?: string;                      // id do bloco footnote que esta chamada referencia
  lang?: string;                         // ex.: "grc", "la" para trechos gregos/latinos
}
```
**Códigos de `extraction.warnings` (rascunho, ADR-019):**
- `"ocr-text-layer"` — o texto veio de uma **camada de OCR embutida em scan** (`Tr 3`, invisível). O `Book` é gerado normalmente, mas com **confiança reduzida**, runs **sem `bold`/`italic`** e o app exibindo "texto de OCR embutido: leitura com aviso" (o texto pode ter erros).

**Dois estados de um PDF escaneado (ADR-018 + ADR-019):**

| Situação | No modelo | No app |
|---|---|---|
| Sem camada de texto (scan puro) | **nenhum `Book`** — a ingestão interrompe com a mensagem da E1-T03 | "sem texto: aguardando OCR" (fica na biblioteca, não abre) |
| Texto de OCR embutido (`Tr 3`) | `Book` com `warnings` contendo `"ocr-text-layer"`, confiança baixa, sem estilo | "texto de OCR embutido: leitura com aviso" (abre e avisa) |
| Texto digital normal | `Book` sem esse warning | leitura normal |

**`role` (1.4.0, REV-T02, ADR-122):** diz que o bloco é paratexto. O modo Dinâmico pula todo bloco com `role` (`isOutOfDynamic`), além dos tipos que já pula; o **texto nunca some**: o bloco continua no `Book`, na página original, na busca e nas correções. `role` é independente de `kind` (um sumário pode ser `list_item` com `role: "toc"`). Sem `role` = texto do livro. Dedicatória, epígrafe, prefácio, agradecimentos e "sobre o autor" ficam sem `role` (ADR-120); o usuário pode tirá-los com `set_role` → `"paratext"`.
**Texto de um bloco** = concatenação de `runs[].text`. Offsets de âncora sempre referem a esse texto.
**`origin.bbox` (E7-T04, ADR-074):** uma caixa **por página** que o bloco ocupa — a união das linhas do bloco naquela página, coordenadas top-left em pontos; `bbox[0]` corresponde a `origin.pageFrom`, a última a `origin.pageTo`. O extrator preenche em todo bloco (o `margin_ref` da ADR-065 mantém a caixa da própria linha). É o dado que a tela de correção enquadra no "ver original" (`docs/app/VIEW-ORIGINAL.md`).
**Hifenização:** o texto do bloco já vem com palavras unidas; hifens genuínos de palavras compostas são preservados.
**`metadata` (E4-T04):** `language` sai da detecção léxica (stopwords pt/en sobre o texto dos blocos) somada à dica `source.lang` do PDF; `title`/`authors` vêm dos campos `Title`/`Author` do PDF depois da saneação (vazio e nome de arquivo descartados). PDF sem sinal → `language: "unknown"`, campos de título/autores ausentes.
**Palavras:** não estão no modelo; ver `@pagepace/segmenter`.

## 3. `Anchor` (para o app ancorar posição, marcações e anotações)
```ts
interface Anchor {
  blockId: string;
  start: number; end: number;            // offsets no texto do bloco
  quote: string; prefix: string; suffix: string;   // reancoragem se a extração mudar
}
```
(O armazenamento de anotações é do app; o tipo vive aqui para o contrato ser único.)

## 4. `Overlay` (correções do usuário)
```ts
interface Overlay {
  schemaVersion: string;
  bookId: string;
  ops: CorrectionOp[];                   // aplicadas em ordem
}
type CorrectionOp = { id: string; createdAt: string; target: Anchor } & (
  | { op: "merge_with_next" }
  | { op: "split_at"; offset: number }
  | { op: "set_kind"; kind: BlockKind; level?: number }
  | { op: "delete_block" }
  | { op: "edit_text"; replacement: string }
  | { op: "set_style"; start: number; end: number; style: Partial<Pick<Run, "bold" | "italic" | "sup" | "sub">> }
  | { op: "set_role"; role: BlockRole | null }   // 1.4.0: null devolve o bloco ao Dinâmico
);
```
`applyOverlay(book, overlay) → { book, unapplied: CorrectionOp[] }`: operações que não reancoram vão para `unapplied` (mostradas ao usuário, nunca descartadas em silêncio). **Implementado na E7-T02** (`packages/schema/src/apply.ts`, ADR-072): reancoragem por id + citação nos offsets gravados e, se o id sumir ou o texto mudar, busca **única** da citação com prefixo/suffix em todo o livro (zero ou vários achados = `unapplied`); offsets internos das operações deslocam pelo delta da reancoragem; `split_at` cria id `<id>#<n>` determinístico; `merge_with_next` mantém o id/tipo do primeiro bloco e retargeta toc/noteRef/âncora; `edit_text` substiti a faixa com texto simples e marca o bloco como confiança 1 sem flags (verdade do usuário); `delete_block` nunca remove o último bloco e limpa ponteiros órfãos; `set_style` liga/desliga flags por faixa; `set_role` (1.4.0) põe o `role` no bloco ou, com `null`, tira (o texto não muda; a última op vence; `merge_with_next` fica com o `role` do primeiro bloco e `split_at` dá o mesmo `role` às duas metades); overlay de outro `bookId` inteiro vai para `unapplied`.

## 5. `Annotation` (destaque ou nota no PDF original, A-019)
```ts
interface Annotation {
  id: string; bookId: string;              // bookId = sha256 do PDF
  page: number;                            // base 0
  rects: { left: number; top: number; right: number; bottom: number }[]; // frações 0..1 da página, topo-esquerdo
  quote: string;                           // texto selecionado
  style: "underline" | "half" | "marker" | "none"; // none (1.5.0): só a linha da nota, exige note
  color: "yellow" | "orange" | "green" | "blue" | "pink";   // --hl-*
  note?: string;                           // presente = nota (destaque + linha pontilhada)
  anchor?: Anchor;                         // posição no texto extraído, quando conhecida
  createdAt: string; updatedAt: string;    // ISO-8601 com fuso, edição ≥ criação
}
```
Guardada pelo app (SQLite, A-031); `parseAnnotation` valida. A seleção é de uma página só (TELAS-leitor-pdf §2).

## Changelog
- `0.0.0`: placeholder do pacote.
- `0.1.0-draft`: rascunho inicial (E1-T01 o transforma em `1.0.0`).
- `0.1.0-draft` (doc, 2026-10-04): códigos de `extraction.warnings` documentados (`"ocr-text-layer"`) e a tabela dos dois estados de PDF escaneado — só documentação, **nenhum tipo mudou** (ADR-019).
- `1.0.0` (2026-10-05, E1-T01): contrato fechado em código. `structTree?: unknown` → **`tagHints?: TagHints`** (a árvore crua não é persistida — ADR-025). Validação de runtime com `zod` (ADR-024): objetos estritos (chaves desconhecidas rejeitadas), `confidence`/`avgConfidence` em 0..1, `blocks` e `runs` não vazios, `heading` exige `level`, `origin.pageTo >= pageFrom`, `Anchor.end >= start`, `CorrectionOp` como união discriminada por `op`, `createdAt` ISO-8601 com fuso. Fixtures válidas e inválidas em `packages/schema/src/fixtures.ts`.
- `1.1.0` (2026-10-05, E1-T03): **MINOR** — campo opcional `source.ocrTextLayer?: boolean` no `RawDocument`, marcado quando a maioria dos caracteres vem de uma camada de OCR invisível (`Tr 3`, ADR-019/ADR-029); é ele que o construtor do `Book` transforma em `extraction.warnings: ["ocr-text-layer"]`, confiança reduzida e runs sem negrito/itálico. Sem migração (nada foi removido); como `schemaVersion` é literal, JSON gravado como `1.0.0` deixa de validar — hoje não existe nenhum artefato gravado. Detector A (ADR-018) não acrescenta campo: PDF sem camada de texto não gera `RawDocument` (`ScannedPdfError`).
- `1.2.0` (2026-10-15, E4-T04): **MINOR** — três campos opcionais em `RawDocument.source`: `title?`, `author?` e `lang?`, a cópia cruza do que o próprio PDF declara (`Info.Title`, `Info.Author` e o `/Lang` do catálogo, lidos pelo PDF.js na ingestão). São alegação do produtor, não verdade: o extrator saneia antes de virar `Book.metadata` (ADR-057). Sem migração; os campos são ausentes quando o PDF não os declara (mesmo padrão do `producer`).
- `1.3.0` (2026-12-12, M3-T03 do app): **MINOR** — tipo novo `Annotation` (§5) com `parseAnnotation`/`safeParseAnnotation`, `HIGHLIGHT_STYLES` e `HIGHLIGHT_COLORS`. `schemaVersion` deixa de ser literal: aceita a versão atual e toda 1.x anterior (ADR-117), então `Book`, `RawDocument` e `Overlay` 1.0–1.2 já gravados continuam válidos. Sem migração.
- `1.5.0` (2026-12-15, REV-X01): **MINOR** — `HIGHLIGHT_STYLES` ganha `none`: nota mostrada só pela linha pontilhada, sem cor no texto (pedido do PO). `none` sem `note` é inválido (nada seria desenhado). Anotações 1.3–1.4 seguem válidas; sem migração (ADR-134).
- `1.4.0` (2026-12-13, REV-T02): **MINOR** — campo opcional `Block.role` (`BLOCK_ROLES`: `credits`, `toc`, `index`, `figure_list`, `promo`, `paratext`) e op de overlay `set_role` (`role` ou `null`), com `isOutOfDynamic` (ADR-122). Bloco com `role` fica fora do Dinâmico sem perder o texto. Documentos 1.0–1.3 seguem válidos (ADR-117): sem `role`, todo bloco é texto do livro. Sem migração. A chave do cache do extrator muda com a versão (reextrai uma vez).
