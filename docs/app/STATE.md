# STATE: app

- **Fase atual:** M3. M3-T06 concluída na branch `m3-t06-concurrent-extraction` (A-093); com ela, todas as tarefas do M3.
- **Próxima tarefa:** o M4. A trilha REV do extrator fechou em 2026-12-15 (REV-T13, ADR-135 do extrator). O checklist manual do M2 segue com o PO.

## Handoff (atualizar a cada checkpoint; ≤ 15 linhas)
- **REV-X01 (2026-12-15):** Ver original usa os blocos de origem do trecho corrigido (`sourceBlocks` em `library/corrections.ts`), pega a primeira linha recuada (`PdfMarks.selectFromFirstLine`) e nivela linhas sem descendente; citação salva sem quebras (`PdfMarks.quote`); linha da nota cinza e fina abaixo da marca; falha da leitura padrão vira aviso (`card.standardFailed`). A-095. Conferido no Redmi em instalação separada (`.revx01`).
- **REV-X01, nota só com a linha:** esquema 1.5.0 com `style: "none"` (ADR-134); o diálogo da nota ganha "Só a nota" (`PdfMarks.NOTE_STYLES`), o PDF desenha só a linha pontilhada e o seletor de Destacar segue com três estilos. Conferido no Redmi (`.revx01`). Tag `schema-v1.5.0` após o merge.
- **REV-T06:** `reading/passages.ts` pula bloco com `role` (contagem e progresso também); `library/corrections.ts` ganha `roleOp` (`set_role`) e `remapWordId` que alinha com o paratexto; tela "Corrigir texto" com "Fora do Dinâmico" e "Tirar do Dinâmico" / "Ler no Dinâmico" (LACUNAS). Conferida no navegador com o Rebus extraído.
- **M3-T06:** medição no Redmi em instalação separada (`.m3t06`, já removida): rolagem sem travadas com ou sem extração; simultâneo reprovou (135/1.913 ms/página, 398/555 MB) e a extração agora só roda com a biblioteca visível (`library/foreground-work.ts`, 4 testes). Números em `spikes/M3-T06-concorrencia.md`; scripts em `apps/reader/scripts/concurrency/`. O PO trocou o teto de 300 MB por limite por parte (A-094); encerrar o `:pdf` ao fechar está no BACKLOG (P1).
- **M3-T05:** "Corrigir texto" no ⋮ do livro (`library/corrections-view.ts`): juntar, separar, marcar título/parágrafo, Desfazer e Ver original. Ops em `library/corrections.ts` (espaço na emenda, título nível 2, palavra do Dinâmico remapeada); `Overlay` na coluna `overlay` (migração 7). `reading-flow.ts` aplica as correções em todo `Book` do Dinâmico (`readDynamic` no card). Testes em `corrections.test.ts` e `storage.test.ts`; tela conferida no navegador; APK instalado no Redmi sem tocar na tela. Ajustes do PO (branch `m3-t05-fix-review`): trecho aberto mostra o texto inteiro; Ver original manda as caixas do bloco (`passage`), o leitor centraliza e desenha o sublinhado linha por linha, sem piscar (Android 15+; a última linha curta é achada por `PdfMarks.selectToLastLine`) enquanto aquela abertura durar (`PdfMarks.passageLines`); `PdfViewerTest` passa no Redmi.
- **M3-T04:** aba Notas (`notes/notes-view.ts`), Destaques do livro (`highlights-view.ts`, pelo ⋮ do livro), diálogo da nota com Excluir e Desfazer (`annotation-dialog.ts`, `toast` em `ui.ts`), `reading-flow.ts` liga biblioteca, leitor e Dinâmico. Leitor Kotlin: balão do trecho, ⋮ (Dinâmico daqui, Destaques), excluir com Desfazer 5 s, editar nota, posição salva (`pdfPosition`, migração 6) e "Ir para o trecho" centraliza e pisca. Dinâmico do trecho: `reading/selection.ts`, contagem nos Ajustes. `PdfViewerTest` passa no Redmi. Falta o PO conferir `tests/manual/m3-t04-notes-checklist.md`.
- **M3-T03:** esquema 1.3.0 com `Annotation` e leitura das versões 1.x anteriores (ADR-117). Leitor Kotlin: Destacar abre o seletor (`PdfMarkingViews.kt`, prévia na seleção), Nota abre o diálogo, `PdfMarks.kt` e `PdfPagesView` desenham as marcas; o leitor envia `annotationSaved` e `saveViewerAnnotations` grava em `library_annotations` (migração 5). Ao abrir, `openOriginal` manda as marcas no intent. `PdfViewerTest` passa no Redmi; o destaque real chegou ao banco com o leitor aberto. Falta o PO conferir `tests/manual/m3-t03-annotations-checklist.md` (fechar à força e reabrir). Ver nota/Editar/Excluir entram na M3-T04 (PO): tocar no trecho abre o balão com uma linha por destaque sobreposto e lixeira, Desfazer 5 s (BACKLOG). Tag `schema-v1.3.0` criada.
- **M3-T02:** `PdfSelection.kt` e seleção em `PdfPagesView` (Android 15+: pressão longa, alças, Copiar do sistema, destaque `--hl-blue`); barra de 88 dp em `PdfViewerActivity`; Voltar encerra a seleção. Os botões entregam ação, página e retângulos em pontos PDF pelo `ResultReceiver` do plugin, que emite `selectionAction`; TS: `onSelectionAction`, `parseSelectionAction` e `unrotatedRects` (`pdf-viewer-android.ts`, 5 testes). `PdfViewerTest` passa no Redmi, API 26 e 34 (sem seleção). Destacar, Nota e Dinâmico só entregam a seleção: o uso vem na M3-T03 e M3-T04. Checklist em `tests/manual/m3-t02-selection-checklist.md`.
- **M3-T01:** `PdfViewerActivity` (processo `:pdf`, só cópias de `files/pdfs`), `PdfPagesView`, `PdfCamera` e plugin `PdfViewer`; botão "Leitura padrão" na entrada expandida do livro. Teste `PdfViewerTest` no aparelho e testes JVM (`PdfCameraTest`, `PdfFilesTest`); passo a passo em `apps/reader/README.md`. Redmi: abertura 0,3–1,3 s, escaneado de 319 págs com pico 348 MB; emulador Android 8 e 14 passam. Busca, ⋮, Sumário, Ajustes de página e alça lateral no BACKLOG. PR #89 integrado; depois, a pedido do PO, as páginas ficaram coladas, sem faixa entre elas.
- **M2-T04:** `reading/book-reading.ts` (ajustes, páginas puladas, retomada e progresso; 10 testes), coluna `reading` no SQLite (migração 4), "Como você quer ler?" (`preparation-view.ts`) e ajustes completos. Configurações ganha Velocidade padrão e Tamanho do trecho. No Redmi: 6 páginas puladas, retomada por trecho e por palavra após fechar o app, Gigante com letra de foco e "Fim do livro" com 100%.
- **M2:** pausa com contexto e trilha interativa (A-050); **M3:** integrar visualizador Kotlin, revisar compatibilidade/isolamento e repetir extração com rolagem (A-042/A-043/A-045); **M4:** decidir OCR em lote após as medições (pergunta 17).
- **M5:** programa local no Windows, Tauri é o primeiro candidato (A-053); **M6:** voz padrão do Android (A-055).
- Evidências S-A1 a S-A8 ligadas na arquitetura. Checkpoints anteriores em [archive/handoff-2026-12.md](archive/handoff-2026-12.md).

## Bloqueios / ações do humano (PO)
- Conferir a M2-T04 no Redmi e o checklist manual do M2 (passo a passo na mensagem final da sessão).
- Conferir a seleção da M3-T02 no Redmi (`tests/manual/m3-t02-selection-checklist.md`).
- Conferir destaques e notas da M3-T03 no Redmi (`tests/manual/m3-t03-annotations-checklist.md`).
- Conferir notas, balão e troca de modo da M3-T04 no Redmi (`tests/manual/m3-t04-notes-checklist.md`).
- Conferir as correções do texto da M3-T05 no Redmi (`tests/manual/m3-t05-corrections-checklist.md`).
- Conferir a leitura logo depois de importar (`tests/manual/m3-t06-concurrent-extraction-checklist.md`).
- Conferir o Dinâmico sem paratexto da REV-T06 (`tests/manual/rev-t06-dynamic-paratext-checklist.md`).
- Conferir a rodada REV-X01 (`tests/manual/rev-x01-debug-round-checklist.md`).
- Conferir o fechamento da REV nos 3 livros (`tests/manual/rev-t13-closing-checklist.md`).

## Log

- **2026-12-15 · REV-X01 Rodada extra de depuração.** Ver original certo depois de juntar e separar e na primeira linha com travessão; linha da nota mais leve; falha da leitura padrão não parece mais erro de importação (A-095).

- **2026-12-13 · REV-T06 Dinâmico sem paratexto.** O Dinâmico pula créditos, sumário, índice e elogios marcados pelo extrator; em "Corrigir texto" o usuário tira ou devolve um trecho, com Desfazer.

- **2026-12-13 · M3-T06 Rolagem com extração.** Medido no Redmi: a rolagem do PDF fica lisa, mas a extração fica 4–5× mais lenta e passa de 300 MB; agora ela espera o PDF fechar (A-093).
  Testes automáticos e 24 rodadas no Redmi. Próximo passo: trilha REV (REV-T00).

- **2026-12-13 · M3-T05 Correções do texto.** Tela "Corrigir texto" pelo ⋮ do livro: juntar, separar e marcar título ficam salvos e o Dinâmico lê o texto corrigido (A-092).
  Testes automáticos e tela conferida no navegador. Próximo passo: M3-T06.
