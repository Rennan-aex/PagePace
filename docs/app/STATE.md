# STATE: app

- **Fase atual:** M3. M3-T02 concluída na branch `m3-t02-selection-bottom-bar` (A-089).
- **Próxima tarefa:** M3-T03 · Contrato e salvamento de anotações. O checklist manual do M2 segue com o PO.

## Handoff (atualizar a cada checkpoint; ≤ 15 linhas)
- **M3-T02:** `PdfSelection.kt` e seleção em `PdfPagesView` (Android 15+: pressão longa, alças, Copiar do sistema, destaque `--hl-blue`); barra de 88 dp em `PdfViewerActivity`; Voltar encerra a seleção. Os botões entregam ação, página e retângulos em pontos PDF pelo `ResultReceiver` do plugin, que emite `selectionAction`; TS: `onSelectionAction`, `parseSelectionAction` e `unrotatedRects` (`pdf-viewer-android.ts`, 5 testes). `PdfViewerTest` passa no Redmi, API 26 e 34 (sem seleção). Destacar, Nota e Dinâmico só entregam a seleção: o uso vem na M3-T03 e M3-T04. Checklist em `tests/manual/m3-t02-selection-checklist.md`.
- **M3-T01:** `PdfViewerActivity` (processo `:pdf`, só cópias de `files/pdfs`), `PdfPagesView`, `PdfCamera` e plugin `PdfViewer`; botão "Leitura padrão" na entrada expandida do livro. Teste `PdfViewerTest` no aparelho e testes JVM (`PdfCameraTest`, `PdfFilesTest`); passo a passo em `apps/reader/README.md`. Redmi: abertura 0,3–1,3 s, escaneado de 319 págs com pico 348 MB; emulador Android 8 e 14 passam. Busca, ⋮, Sumário, Ajustes de página e alça lateral no BACKLOG. PR #89 integrado; depois, a pedido do PO, as páginas ficaram coladas, sem faixa entre elas.
- **M2-T04:** `reading/book-reading.ts` (ajustes, páginas puladas, retomada e progresso; 10 testes), coluna `reading` no SQLite (migração 4), "Como você quer ler?" (`preparation-view.ts`) e ajustes completos. Configurações ganha Velocidade padrão e Tamanho do trecho. No Redmi: 6 páginas puladas, retomada por trecho e por palavra após fechar o app, Gigante com letra de foco e "Fim do livro" com 100%.
- **M2:** pausa com contexto e trilha interativa (A-050); **M3:** integrar visualizador Kotlin, revisar compatibilidade/isolamento e repetir extração com rolagem (A-042/A-043/A-045); **M4:** decidir OCR em lote após as medições (pergunta 17).
- **M5:** programa local no Windows, Tauri é o primeiro candidato (A-053); **M6:** voz padrão do Android (A-055).
- Evidências S-A1 a S-A8 ligadas na arquitetura. Checkpoints anteriores em [archive/handoff-2026-12.md](archive/handoff-2026-12.md).

## Bloqueios / ações do humano (PO)
- Conferir a M2-T04 no Redmi e o checklist manual do M2 (passo a passo na mensagem final da sessão).
- Conferir a seleção da M3-T02 no Redmi (`tests/manual/m3-t02-selection-checklist.md`).

## Log

- **2026-12-12 · M3-T02 Seleção e barra de baixo.** Pressão longa seleciona texto no leitor Kotlin; barra Destacar, Nota e Dinâmico entrega a seleção ao TypeScript (A-089).
  Teste no Redmi e nos emuladores Android 8 e 14. Próximo passo: M3-T03.

- **2026-12-12 · M3-T01 Visualizador Kotlin no app.** Leitura padrão abre o PDF original pela biblioteca, em processo próprio, com pinça até 4× e imagem nítida em repouso (A-088).
  Ensaio no Redmi (3 rodadas) e no emulador Android 8 e 14. Próximo passo: M3-T02.
