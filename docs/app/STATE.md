# STATE: app

- **Fase atual:** M4. M4-T01 medida (A-097 proposta) e `blocked` até o PO escolher o motor do lote (pergunta 17).
- **Próxima tarefa:** com a resposta do PO, ou o teste do Tesseract nativo num serviço Kotlin (opção B) ou a M4-T02 em WASM (opção A). O checklist manual do M2 segue com o PO.

## Handoff (atualizar a cada checkpoint; ≤ 15 linhas)
- **M4-T01 (2026-12-15):** livro escaneado inteiro no Redmi (spike S-A6 em `com.pagepace.sa6`, já removido; `src/batch.ts`, scripts `m4t01-*`): 111 min, 20,9 s/página, pico 594 MB; escala 1 reprovada; pular em branco ganha ~3 min; em segundo plano o WebView para mesmo com serviço `dataSync`. Relatório `spikes/M4-T01-ocr-lote.md`, A-097 proposta.
- **REV-X02 (2026-12-15):** sublinhado do Ver original pela linha de base sondada (`PdfMarks.onBaselines`, `PdfSelection.passageUnderlines`); nota com borda escura e bolinha na margem que abre a nota ou o menu das notas da linha (`PdfMarks.noteDots`, `showNoteChoices`); janela de título na hora com `fileTitle` e título/autor das primeiras páginas (`titlepage.ts` do extrator, `title.worker.ts`, ~0,35 s no Redmi, só texto via `readTitlePages`); arrasto de lado no Dinâmico pausado (`dragPosition`). A-096. Conferido no Redmi (`.revx02`, removida). Modo `show` no `PdfViewerTest`.
- **REV-X01 (2026-12-15):** Ver original usa os blocos de origem do trecho corrigido (`sourceBlocks` em `library/corrections.ts`), pega a primeira linha recuada (`PdfMarks.selectFromFirstLine`) e nivela linhas sem descendente; citação salva sem quebras (`PdfMarks.quote`); linha da nota cinza e fina abaixo da marca; falha da leitura padrão vira aviso (`card.standardFailed`). A-095. Conferido no Redmi em instalação separada (`.revx01`).
- **REV-X01, nota só com a linha:** esquema 1.5.0 com `style: "none"` (ADR-134); o diálogo da nota ganha "Só a nota" (`PdfMarks.NOTE_STYLES`), o PDF desenha só a linha pontilhada e o seletor de Destacar segue com três estilos. Conferido no Redmi (`.revx01`). Tag `schema-v1.5.0` após o merge.
- **REV-T06:** `reading/passages.ts` pula bloco com `role` (contagem e progresso também); `library/corrections.ts` ganha `roleOp` (`set_role`) e `remapWordId` que alinha com o paratexto; tela "Corrigir texto" com "Fora do Dinâmico" e "Tirar do Dinâmico" / "Ler no Dinâmico" (LACUNAS). Conferida no navegador com o Rebus extraído.
- **M3-T06:** medição no Redmi em instalação separada (`.m3t06`, já removida): rolagem sem travadas com ou sem extração; simultâneo reprovou (135/1.913 ms/página, 398/555 MB) e a extração agora só roda com a biblioteca visível (`library/foreground-work.ts`, 4 testes). Números em `spikes/M3-T06-concorrencia.md`; scripts em `apps/reader/scripts/concurrency/`. O PO trocou o teto de 300 MB por limite por parte (A-094); encerrar o `:pdf` ao fechar está no BACKLOG (P1).
- **M3-T05:** "Corrigir texto" no ⋮ do livro (`library/corrections-view.ts`): juntar, separar, marcar título/parágrafo, Desfazer e Ver original. Ops em `library/corrections.ts` (espaço na emenda, título nível 2, palavra do Dinâmico remapeada); `Overlay` na coluna `overlay` (migração 7). `reading-flow.ts` aplica as correções em todo `Book` do Dinâmico (`readDynamic` no card). Testes em `corrections.test.ts` e `storage.test.ts`; tela conferida no navegador; APK instalado no Redmi sem tocar na tela. Ajustes do PO (branch `m3-t05-fix-review`): trecho aberto mostra o texto inteiro; Ver original manda as caixas do bloco (`passage`), o leitor centraliza e desenha o sublinhado linha por linha, sem piscar (Android 15+; a última linha curta é achada por `PdfMarks.selectToLastLine`) enquanto aquela abertura durar (`PdfMarks.passageLines`); `PdfViewerTest` passa no Redmi.
- **M3-T04:** aba Notas (`notes/notes-view.ts`), Destaques do livro (`highlights-view.ts`, pelo ⋮ do livro), diálogo da nota com Excluir e Desfazer (`annotation-dialog.ts`, `toast` em `ui.ts`), `reading-flow.ts` liga biblioteca, leitor e Dinâmico. Leitor Kotlin: balão do trecho, ⋮ (Dinâmico daqui, Destaques), excluir com Desfazer 5 s, editar nota, posição salva (`pdfPosition`, migração 6) e "Ir para o trecho" centraliza e pisca. Dinâmico do trecho: `reading/selection.ts`, contagem nos Ajustes. `PdfViewerTest` passa no Redmi. Falta o PO conferir `tests/manual/m3-t04-notes-checklist.md`.
- **M3-T03:** esquema 1.3.0 com `Annotation` e leitura das versões 1.x anteriores (ADR-117). Leitor Kotlin: Destacar abre o seletor (`PdfMarkingViews.kt`, prévia na seleção), Nota abre o diálogo, `PdfMarks.kt` e `PdfPagesView` desenham as marcas; o leitor envia `annotationSaved` e `saveViewerAnnotations` grava em `library_annotations` (migração 5). Ao abrir, `openOriginal` manda as marcas no intent. `PdfViewerTest` passa no Redmi; o destaque real chegou ao banco com o leitor aberto. Falta o PO conferir `tests/manual/m3-t03-annotations-checklist.md` (fechar à força e reabrir). Ver nota/Editar/Excluir entram na M3-T04 (PO): tocar no trecho abre o balão com uma linha por destaque sobreposto e lixeira, Desfazer 5 s (BACKLOG). Tag `schema-v1.3.0` criada.
- **M2:** pausa com contexto e trilha interativa (A-050); **M3:** integrar visualizador Kotlin, revisar compatibilidade/isolamento e repetir extração com rolagem (A-042/A-043/A-045); **M4:** decidir OCR em lote após as medições (pergunta 17).
- **M5:** programa local no Windows, Tauri é o primeiro candidato (A-053); **M6:** voz padrão do Android (A-055).
- Evidências S-A1 a S-A8 ligadas na arquitetura. Checkpoints anteriores em [archive/handoff-2026-12.md](archive/handoff-2026-12.md).

## Bloqueios / ações do humano (PO)
- Escolher o motor do OCR em lote (pergunta 17, A-097): app aberto em WASM ou teste do Tesseract nativo.
- Conferir a M2-T04 no Redmi e o checklist manual do M2 (passo a passo na mensagem final da sessão).
- Conferir a seleção da M3-T02 no Redmi (`tests/manual/m3-t02-selection-checklist.md`).
- Conferir destaques e notas da M3-T03 no Redmi (`tests/manual/m3-t03-annotations-checklist.md`).
- Conferir notas, balão e troca de modo da M3-T04 no Redmi (`tests/manual/m3-t04-notes-checklist.md`).
- Conferir as correções do texto da M3-T05 no Redmi (`tests/manual/m3-t05-corrections-checklist.md`).
- Conferir a leitura logo depois de importar (`tests/manual/m3-t06-concurrent-extraction-checklist.md`).
- Conferir o Dinâmico sem paratexto da REV-T06 (`tests/manual/rev-t06-dynamic-paratext-checklist.md`).
- Conferir a rodada REV-X01 (`tests/manual/rev-x01-debug-round-checklist.md`).
- Conferir a rodada REV-X02 (checklist entregue ao PO fora do repositório, a pedido dele).
- Conferir o fechamento da REV nos 3 livros (`tests/manual/rev-t13-closing-checklist.md`).

## Log

- **2026-12-15 · M4-T01 Medir o OCR em lote.** Livro de 319 páginas em 111 min com o app visível; escala 1 perde texto; em segundo plano o WebView para mesmo com serviço. Motor do lote com o PO (A-097).

- **2026-12-15 · REV-X02 Rodada extra de depuração.** Sublinhado do Ver original à mesma distância em todas as linhas; nota com borda escura e bolinha na margem; janela de título na hora com o título da capa; arrastar no Dinâmico pausado (A-096).


