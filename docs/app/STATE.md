# STATE: app

- **Fase atual:** M5. M4-T01 a M4-T04 concluídas (A-097 a A-101); rodadas REV-X03 e REV-X04 (A-102 a A-105). M5-T01 (casca Tauri 2, A-106) e M5-T02 (biblioteca local no Windows, A-107) concluídas.
- **Próxima tarefa:** M5-T03 (leitores e controles de desktop). Pendente com o PO: checklist de saída do M4 e o checklist manual do M2. Releases paradas por muito tempo, a pedido do PO.

## Handoff (atualizar a cada checkpoint; ≤ 15 linhas)
- **M5-T02 (2026-12-17):** `library/desktop.ts` liga `storage.ts` e a importação aos comandos do Rust (`src-tauri/src/library.rs`: SQLite `rusqlite` bundled, cache atômico; `import.rs`: seletor do Windows, cópia com SHA-256, `NO_SPACE`/`CANCELLED`). PDF lido pelo protocolo `asset` (só `pdfs`). WebView2 não carrega worker dentro de worker: no Windows, extração e título rodam o PDF.js no próprio worker (`pdfjs-inline.ts`). `smoke` agora usa pasta descartável (`--probe-data`, perfil WebView2 próprio), importa um PDF gerado, apaga a fonte, reabre e mede 5.000 notas (busca 11 ms, filtro 10 ms). Testes: `cargo test` (11), `desktop.test.ts` (5). Leitores no Windows: M5-T03.
- **M5-T01 (2026-12-17):** `apps/desktop` (Tauri 2.13.1) mostra `apps/reader/dist` no WebView2; `scripts/prepare-shell.mjs` gera janela (cor `--brand-launch`, nome de TEXTOS) e ícone a partir dos tokens; `--probe` + `pnpm --filter @pagepace/desktop smoke` conferem abertura, versão do motor, CSP sem rede e escrita em `%APPDATA%`. Instalador NSIS por usuário (3,8 MB) instalado, aberto e desinstalado neste PC. Compilar exige Rust e Build Tools do VS (instalados no PC do PO nesta sessão). Limitações na A-106; checklist `tests/manual/m5-t01-windows-shell-checklist.md`.
- **REV-X04 (2026-12-17):** arrasto na tela da pausa com contexto também avança da direita para a esquerda (`dynamic-view.ts`); `androidColor` lê hex com alfa no fim (o Lightning CSS do build encurta o scrim do Meia-noite para 4 dígitos e o leitor não abria) e o aviso de falha traz o motivo. Versão `Beta 0.28.42` (A-105); APK assinado pelo PO com `apps/reader/scripts/build-beta.ps1` e publicado como pré-lançamento `v0.28.42-beta`. A beta 0.28.40 foi publicada antes (A-104). Regra 10 do AGENTS.md reforçada: nenhum crédito de IA.
- **REV-X03 (2026-12-16):** PRs 132 a 136. Dinâmico: pausa antes do próximo trecho (`chunkGapSeconds`, 0 a 60 s, só com Continuar), toque solta-e-pula na palavra (`isTap`, `wordAtPoint`: < 400 ms e dentro da folga do toque) e arrasto invertido na pausa simples. Ver original depois de separar: `sourcePassage` manda as 8 primeiras/últimas palavras e o Kotlin acha as bordas com `searchText` (`passageShares`), 64 casos no Redmi. Excluir durante a extração ou o OCR cancela o trabalho (`catalog.cancel`, `BookRemovedError`). Carrossel elástico das Notas (`elastic-strip.ts`). Piscada 250 ms de subida + 1 s de saída (`flashOpacity`). Release: regras `-dontwarn` do Tink para o R8; APK minificado conferido no Redmi (pacote de teste, removido). Nota: #132 e #133 entraram na main com título `wip:` (squash de PR com 1 commit usa o commit); use `--subject` no merge.
- **M4-T04 (2026-12-16):** `pdf/OcrLayer.kt` leva as caixas de `files/ocr/<id>/page-NNNN.json` aos pontos da página (ordem do arquivo; palavra sem texto ou caixa fica de fora); `readOcrLayer`/`OcrLayer.selectText` em `PdfSelection.kt` devolvem o mesmo `PdfSelection` (com `ocr = true`), então Destacar, Nota, Dinâmico e Copiar não mudaram. `PdfPagesView.ocrDir` (posto pelo leitor) e cache por página; página sem JSON é procurada de novo a cada pressão. `OcrLayerTest` (7) passa. Redmi (`.m4t04`, removida; o `targetProcesses` do manifesto de teste trocado só no disco para o sufixo): `PdfViewerTest -e ocr true` passa (seleção e Copiar, nada na página sem JSON até ela ser salva, destaque salvo e reaberto a 4x) e o modo padrão também. A-101, LACUNAS, checklist `tests/manual/m4-t04-ocr-selection-checklist.md`.
- **M2:** pausa com contexto e trilha interativa (A-050); **M3:** integrar visualizador Kotlin, revisar compatibilidade/isolamento e repetir extração com rolagem (A-042/A-043/A-045); **M4:** decidir OCR em lote após as medições (pergunta 17).
- **M5:** programa local no Windows, Tauri é o primeiro candidato (A-053); **M5D:** telas do PC (planejar e prototipar), depois rodadas visuais do celular e telas sem protótipo (A-109), depois implementar as do PC (A-108); **M6:** voz padrão do Android (A-055).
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
- Conferir as rodadas REV-X03 e REV-X04 (`tests/manual/rev-x03-debug-round-checklist.md`).
- Conferir o programa do Windows (`tests/manual/m5-t01-windows-shell-checklist.md` e `m5-t02-windows-library-checklist.md`).

## Log

- **2026-12-17 · M5-T02 Biblioteca no Windows.** Importar, guardar e reabrir livros e notas no PC sem internet; 5.000 notas buscadas em 11 ms. A-107.

- **2026-12-17 · M5-T01 Casca do Windows.** Tauri 2 aprovado: instalador de 3,8 MB, abre sem internet no WebView2 159, grava na pasta do app. Electron não precisou ser medido. A-106.
