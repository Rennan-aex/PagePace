# STATE: app

- **Fase atual:** M4. M4-T01 a M4-T04 concluídas (A-097 a A-101). Rodadas REV-X03 e REV-X04 do PO concluídas (A-102 a A-105); betas 0.28.40 e 0.28.42 publicadas.
- **Próxima tarefa:** checklist de saída do M4 com o PO e M5-T01. O PO disse que as releases ficam paradas por muito tempo. O checklist manual do M2 segue com o PO.

## Handoff (atualizar a cada checkpoint; ≤ 15 linhas)
- **REV-X04 (2026-12-17):** arrasto na tela da pausa com contexto também avança da direita para a esquerda (`dynamic-view.ts`); `androidColor` lê hex com alfa no fim (o Lightning CSS do build encurta o scrim do Meia-noite para 4 dígitos e o leitor não abria) e o aviso de falha traz o motivo. Versão `Beta 0.28.42` (A-105); APK assinado pelo PO com `apps/reader/scripts/build-beta.ps1` e publicado como pré-lançamento `v0.28.42-beta`. A beta 0.28.40 foi publicada antes (A-104). Regra 10 do AGENTS.md reforçada: nenhum crédito de IA.
- **REV-X03 (2026-12-16):** PRs 132 a 136. Dinâmico: pausa antes do próximo trecho (`chunkGapSeconds`, 0 a 60 s, só com Continuar), toque solta-e-pula na palavra (`isTap`, `wordAtPoint`: < 400 ms e dentro da folga do toque) e arrasto invertido na pausa simples. Ver original depois de separar: `sourcePassage` manda as 8 primeiras/últimas palavras e o Kotlin acha as bordas com `searchText` (`passageShares`), 64 casos no Redmi. Excluir durante a extração ou o OCR cancela o trabalho (`catalog.cancel`, `BookRemovedError`). Carrossel elástico das Notas (`elastic-strip.ts`). Piscada 250 ms de subida + 1 s de saída (`flashOpacity`). Release: regras `-dontwarn` do Tink para o R8; APK minificado conferido no Redmi (pacote de teste, removido). Nota: #132 e #133 entraram na main com título `wip:` (squash de PR com 1 commit usa o commit); use `--subject` no merge.
- **M4-T04 (2026-12-16):** `pdf/OcrLayer.kt` leva as caixas de `files/ocr/<id>/page-NNNN.json` aos pontos da página (ordem do arquivo; palavra sem texto ou caixa fica de fora); `readOcrLayer`/`OcrLayer.selectText` em `PdfSelection.kt` devolvem o mesmo `PdfSelection` (com `ocr = true`), então Destacar, Nota, Dinâmico e Copiar não mudaram. `PdfPagesView.ocrDir` (posto pelo leitor) e cache por página; página sem JSON é procurada de novo a cada pressão. `OcrLayerTest` (7) passa. Redmi (`.m4t04`, removida; o `targetProcesses` do manifesto de teste trocado só no disco para o sufixo): `PdfViewerTest -e ocr true` passa (seleção e Copiar, nada na página sem JSON até ela ser salva, destaque salvo e reaberto a 4x) e o modo padrão também. A-101, LACUNAS, checklist `tests/manual/m4-t04-ocr-selection-checklist.md`.
- **M4-T03 (2026-12-16):** Parar grava `files/ocr/<id>/cancelled` (`OcrPages.setCancelled`); `OcrPages.recognizeRemaining` olha o marcador antes de cada página e antes de salvar (página em andamento descartada). `OcrService` emite `cancelled`/`paused` (o `onTimeout` pausa sem marcador; a biblioteca retoma ao abrir) e `OcrPlugin.cancel`/`start({resume})`. Card: `card.ocrStopped` + Continuar; ⋮ do livro com Parar/Continuar processamento (`ocrAction`, `ocr-state.ts`). Leitor: `PdfOcrStrip.kt` lê a pasta a cada 1,5 s, com Parar/Continuar. Redmi (`.m4t03`, removida), `n5-pt`: Parar no ⋮ deixou 18 de 319 com 18 arquivos; fechar à força e reabrir seguiu parado; Continuar seguiu da 19; Parar e Continuar na faixa do leitor valeram também no card. A-100, LACUNAS, checklist `tests/manual/m4-t03-ocr-controls-checklist.md`.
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
- Conferir a rodada REV-X02 (checklist entregue ao PO fora do repositório, a pedido dele).
- Conferir o fechamento da REV nos 3 livros (`tests/manual/rev-t13-closing-checklist.md`).
- Conferir Parar e Continuar do OCR no card e no leitor (`tests/manual/m4-t03-ocr-controls-checklist.md`).
- Conferir a seleção no PDF escaneado (`tests/manual/m4-t04-ocr-selection-checklist.md`).
- Conferir a rodada REV-X03 (`tests/manual/rev-x03-debug-round-checklist.md`).
- Confirmar a conta da versão beta e criar a chave de assinatura do APK (passo a passo na mensagem final da sessão).

## Log

- **2026-12-17 · REV-X04 Correção do Meia-noite e nova beta.** Leitura padrão volta a abrir no tema Meia-noite, arrasto para a esquerda avança nas duas pausas, versão Beta 0.28.42. A-105.

- **2026-12-16 · REV-X03 Rodada de debug do PO.** Pausa entre trechos e toque na palavra no Dinâmico, Ver original certo depois de separar trechos, excluir livro durante o OCR, carrossel elástico, piscada nova e build de release corrigido. A-102, A-103.
