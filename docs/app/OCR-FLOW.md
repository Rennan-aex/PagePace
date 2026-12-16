# Fluxo do PDF escaneado: detectar → OCR automático → ler as páginas prontas

> Decisão do app: **A-020** (OCR automático e essencial na importação). Telas: [TELAS-biblioteca.md](ux/TELAS-biblioteca.md) §2.1 e §4, [TELAS-leitor-pdf.md](ux/TELAS-leitor-pdf.md) §4. Tarefas: [M4](phases/M4-ocr.md). Peças do extrator: E9-T04 (REQ-EXT-22, ADR-018/ADR-098 do extrator); a CLI (`pnpm pagepace extract --ocr`) é a implementação de referência.
>
> **Fora deste documento:** o motor do OCR em lote no aparelho (tesseract.js em WebAssembly, proposta A-039, ou Tesseract nativo) e o serviço em segundo plano são decididos na **M4-T01**. Este fluxo vale para qualquer um deles, e o contrato do extrator (`@pagepace/extractor`, `@pagepace/schema`) não muda aqui.

## 1. Detectar

Na importação, depois da cópia local do PDF (A-056), o app testa se o PDF tem camada de texto:

```ts
import { isScannedPdf } from "@pagepace/extractor";

const scanned = await isScannedPdf(bytes);          // true = sem texto, é scan
```

- Probe barato: abre o PDF com pdf.js, conta caracteres de texto (`documentHasText`) e fecha. Dá o mesmo veredito do `ScannedPdfError` que a ingestão lançaria depois (ADR-018).
- `RangeError` em bytes vazios. Com `assets` opcional (wasm/cmaps) o veredito também vale para páginas JBIG2/JPX.
- Sem o probe, o app descobre o scan na ingestão (`ScannedPdfError`). É o que acontece hoje: o card mostra "Este PDF não tem texto selecionável" (`import.noText`) até o M4.
- PDF escaneado **com** camada OCR embutida (`isScannedPdf` = false) não entra neste fluxo: segue a extração normal, com o aviso `ocr-text-layer` e confiança reduzida (ADR-019/ADR-096).

## 2. Começar sozinho, sem perguntar

A-020 substitui a escolha "Reconhecer agora / Deixar para depois" e o selo "sem texto: aguardando OCR" que não abria (o estado de espera da A-016):

- PDF sem texto **inicia o OCR sozinho** na importação, em português e inglês. Não há pergunta nem botão "Reconhecer texto".
- O livro entra na biblioteca na hora, com o card em estado de processamento (§4). A janela de título (A-021) aparece como em qualquer importação; o processamento começa junto (TELAS-biblioteca §4).
- A CLI não tem interface e mantém o comportamento do extrator: sem `--ocr` ela sai com código 3 e a dica `SCANNED_OCR_HINT`; com `--ocr` ela processa. Isso não muda.

## 3. Reconhecer página por página

O trabalho pesado roda **fora da tela** e reporta página a página. O orquestrador é o `ingestOcrFlow` (núcleo portável, ADR-098), que recebe o motor e a função de desenho da página por injeção:

```ts
import { ingestOcrFlow } from "@pagepace/extractor";

const raw = await ingestOcrFlow({
  fileName, sha256, pageCount,
  pages,                                          // opcional: só estas páginas (base 0)
  engine,                                         // OcrEngine escolhido na M4-T01
  renderPage,                                     // desenha uma página a OCR_RENDER_SCALE
  onProgress: ({ page, total }) => setCounter(page, total), // 1 página pronta = 1 evento
});
// raw tem ingest.adapter = "ocr" e source.ocrTextLayer = true (ADR-096)
```

| Peça | Responsabilidade |
|---|---|
| App | Cria o motor e o fecha no fim (ADR-095). `renderPage(pageIndex)` desenha a página a `OCR_RENDER_SCALE` (2; a escala 1 está em medição na M4-T01) e devolve a imagem, as dimensões e, se quiser estilo estimado, o raster de luminância (E9-T03/ADR-097). Grava cada página pronta e as caixas por palavra (A-020, A-031). |
| `ingestOcrFlow` | Sequencia desenhar → reconhecer → coletar, na ordem das páginas pedidas; chama `onProgress({ page, total })` **depois** de cada página pronta; monta o `RawDocument` validado. |
| `OcrEngine` | Interface do extrator para o motor. `createTesseractOcrEngine` (`por+eng`, `best_int`, `langPath` obrigatório, modelos locais, nunca CDN) é a implementação usada pela CLI e pelo protótipo S-A6. |
| `buildBook(document)` | Pipeline inalterado: confiança 0,5, aviso `ocr-text-layer`, estilo estimado habilitado (ADR-096/097). |

No Android o lote não passa pelo `ingestOcrFlow` (A-098, A-099): o serviço Kotlin `ocr/OcrService` desenha e reconhece cada página e grava o `OcrPageInput` dela em `files/ocr/<sha256>/page-NNNN.json`; no fim, o worker `ocr.worker.ts` do app lê as páginas e chama `ingestOcr` + `buildBook`, as mesmas peças. Controles da fila e caixas no leitor são da M4-T03 e da M4-T04.

## 4. Ler enquanto processa: estados da tela

| Momento | Biblioteca (card) | Ao abrir o livro |
|---|---|---|
| OCR em andamento | "Processando texto · página X de Y" (`card.processing`) com barra; o card não muda de altura | Sem nenhuma página pronta: aviso "Aguarde um momento" (`toast.wait`). Com pelo menos uma pronta: abre. |
| Leitor de PDF durante o OCR | — | As páginas aparecem como imagem. Faixa no pé: "Processando texto" (`pdf.ocr.title`) e "Página X de Y · você já pode ler as páginas prontas." (`pdf.ocr.body`) com barra. Páginas prontas permitem seleção, notas e Dinâmico; as outras, não. |
| OCR concluído | O card volta a "Progresso de leitura · N%" (`card.progress`) | Livro completo, com o aviso de que o texto pode ter erros (é OCR). |

- **Contador:** `onProgress` emite `{ page, total }` por página reconhecida, nunca uma porcentagem estimada (o custo por página varia). O número mostrado deve bater com as páginas gravadas (aceite da M4-T03).
- **Cancelar:** pelo ⋮ do livro (TELAS-leitor-pdf §4). Interrompe a fila, guarda as páginas prontas e permite retomar depois, também após reiniciar o app (M4-T03). Onde mais ficam os controles é decidido na M4-T03.
- **Falha** (modelos ausentes, memória): vale o critério da fase, não perder páginas prontas; nada é gravado pela metade dentro de uma página.
- **Seleção no escaneado:** só nas páginas já reconhecidas, por uma camada de texto invisível feita das caixas por palavra (A-020, M4-T04).

Textos: só os do [TEXTOS.md](ux/TEXTOS.md). Se faltar algum (por exemplo, para cancelar ou retomar), a tarefa da tela registra a lacuna em `ux/LACUNAS.md`.

## 5. Cache: OCR paga uma vez

O resultado entra no mesmo cache de extração do PDF digital (ADR-089, `--cache-dir` na CLI): a chave é `(sha256, versão do extrator, versão do schema)`. A segunda abertura do mesmo arquivo **não refaz o OCR**: é servida do cache, idêntica byte a byte. Trocar heurística ou esquema invalida sozinho (muda a chave).

## 6. Referência funcional (CLI)

```powershell
# sem --ocr: recusa com código 3 + dica (comportamento da ADR-018, intacto)
pnpm pagepace extract livro.pdf

# com --ocr: detecta, desenha na escala 2, reconhece página a página,
# imprime "OCR: página N de M reconhecida" no stderr e o Book no stdout
pnpm pagepace extract livro.pdf --ocr

# modelos de uma pasta própria (opcional; padrão: @tesseract.js-data → .pagepace-cache/ocr-lang/)
pnpm pagepace extract livro.pdf --ocr --tessdata "C:\modelos\tessdata"
```

Arquivos da implementação: `packages/cli/src/ocr.ts` (desenho + modelos), `packages/cli/src/index.ts` (`runOcrFlow`), `packages/extractor/src/ingest/ocr-flow.ts` (orquestrador), `packages/extractor/src/ingest/pdfjs.ts` (`isScannedPdf`). Decisão do extrator: **ADR-098**.

## Limites conhecidos

- O app precisa levar os `.traineddata` como arquivos locais do APK (sem CDN; a A-038 mostra como o S-A6 fez). No PC, as devDependencies já trazem os modelos.
- `ocrTextLayer = true` faz o pipeline tratar tudo como OCR (confiança 0,5, sem negrito/itálico embutido); o estilo do scan vem da heurística E9-T03, não do PDF.
- Páginas em branco continuam sendo reconhecidas como brancas. Pular páginas sem texto automaticamente está em medição na M4-T01.
- Com o app em segundo plano (HOME), o Android congelou o OCR no S-A6; com a tela apagada ele continuou (A-039). O serviço em segundo plano é decisão da M4-T01.
