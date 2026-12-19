# STATE: app

- **Fase atual:** M5D (telas do PC e fidelidade do celular). M5D-T01 concluída (plano em `ux/TELAS-pc.md`, A-112 e A-113). Antes: M5 (A-106, A-107, A-110, A-111).
- **Próxima tarefa:** M5D-T03 (rodadas visuais do celular, `phases/M5D-telas-pc.md`), em andamento: grupos 1 (abertura e leitura dinâmica, com a pergunta 27, A-116) e PDF feitos; faltam os grupos notas, importação e revisão final. Pendente com o PO: checklist de saída do M4 e do M5, o checklist manual do M2 e a rodada "Biblioteca e leitores no Windows". Releases paradas por muito tempo, a pedido do PO.

## Handoff (atualizar a cada checkpoint; ≤ 15 linhas)
- **M5D-T03 · grupo PDF (2026-12-18):** leitor nativo (`PdfViewerActivity.kt`) ajustado aos quadros 21, 23, 24, 66 e 68 e conferido no Redmi nos quatro temas e em inglês (`RODADAS-VISUAIS.md`). App principal do Redmi atualizado; a pedido do PO, a instalação `.m5dt03`, os apps de teste e o PDF de `Download/` foram apagados (recriar com `rebuild-redmi.sh` e importar de novo). `PdfViewerTest` passou (instalação com sufixo: trocar `targetProcesses` só no build). Scripts: `rebuild-redmi.sh`, `pthemes.sh`, `crop.cjs`; quadros com `python -m http.server 8765` em `ux/prototipos` e Edge headless na porta 9411. Próximo: grupo notas, destaques e troca de modo.
- **M5D-T03 · pergunta 27 (2026-12-18, A-116):** o card abre pelo `flow.openBook` (`reading-flow.ts`): último modo, guardado no `mode` da leitura do livro (`book-reading.ts`: `lastReadingMode`, `changeBookReading`), ou "Como você quer ler?" com os dois cartões (`preparation-view.ts`, opção `standard`). Linhas e diálogos do ⋮ em `library/book-reading-menu.ts`. Conferido no Redmi (instalação `.m5dt03`, scripts `r*.sh` em `.pagepace-cache/m5dt03/`, topo do WebView em 0).
- **M5D-T03 (2026-12-18):** grupo 1 (quadros 9, 15–20, 79) no app: CSS em `style.css` (leitor, rótulos, segmentado, campo numérico, cartões de modo e foco) e ícones em `dynamic-view.ts`/`reading-settings-view.ts`. Comparado no emulador (Redmi desligado): `.pagepace-cache/m5dt03/` tem `cdp.cjs` (Edge headless, quadros do protótipo servido em `127.0.0.1:8765`), `e.cjs`/`tap.sh`/`shot.sh` (WebView do emulador, porta 9444), `rebuild.sh` (sync + APK `.m5dt03`, 16 s) e `grid.cjs`. O WebView 113 do emulador não roda o PDF.js: livro extraído no PC (`pnpm pagepace extract`) e copiado por `run-as` para `files/books/<id>.0.json`. Quadros 8 e 70–72 não existem no app: pergunta 27.
- **M5D-T02 (2026-12-18):** protótipo aprovado pelo PO (A-115) em `ux/prototipos/PagePace-pc.html` (fora do git, como o do celular): 49 quadros, seletor de tema, idioma, janela (640 × 480 a 1920 × 1080) e Reduzir efeitos; `?only=<id>&theme=&lang=&size=&noanim=1` abre um quadro só, para capturas (`.pagepace-cache/prints/pc/`). Textos `pc.*` em TEXTOS; escolhas na LACUNAS (M5D-T02). Dinâmico do PC: três formas de pausa (A-115), a implementar na M5D-T07.
- **M5D-T01 (2026-12-18):** `ux/TELAS-pc.md` tem o plano com as respostas do PO (A-113): interface do PC sempre no Windows, com regras visuais próprias em `DESIGN-pc.md` (A-114: cantos até 8 px, sem sombras, controles de 32 px), adaptada às faixas estreita (640 a 899), média e larga (≥ 1280), sem virar a do celular; barra lateral; uma página no PDF com "Duas páginas" no ⋮; painel do leitor e Notas lado a lado; grade de capas com informações que deslizam de trás da capa (§3.1). Menores: A-112. A M5D-T02 desenha cada tela também na faixa estreita.
- **M5-T04 (2026-12-18):** `src-tauri/src/backup.rs` faz a cópia (pasta escolhida, `VACUUM INTO`, `pdfs/`, `books/`, `settings.json` e `pagepace-backup.json` por último) e a restauração (confere, prepara em `.restore-incoming`, fecha o banco, troca; a de antes fica em `before-restore`). Página: `library/desktop-backup.ts` (linhas em Configurações › Aplicativo, só no Windows) e `backup-settings.ts` (partes puras, testadas). WebView2 com `--disable-background-networking --disable-component-update` (`prepare-shell.mjs`). `smoke` faz cópia, mudança, restauração e reabertura e lista as conexões TCP (nenhuma); `update-check` usa a identidade `PagePaceUpdateCheck` (nunca a biblioteca do PO): 15/15. Depois dele, `build` de novo antes do `smoke`.
- **M5-T03 (2026-12-18):** o plugin `PdfViewer` tem implementação web (`library/pdf-viewer-desktop.ts`, carregada só fora do Android, uma instância só): canvas do PDF.js perto da tela, camada de texto do PDF.js para a seleção, barra Destacar/Nota/Dinâmico, marcas, bolinha e balão da nota ao passar o ponteiro; manda os eventos do Kotlin, então `reading-flow.ts` não mudou. Partes puras em `desktop-viewer-geometry.ts` (cuidado: `DOMRect` não se espalha com `...`). Esc vira `pagepace-back` (`escapeAsBack`). Dinâmico: atalhos e "contexto abaixo" (`reading/desktop-reading.ts`, só no Windows). `smoke` ganhou a 3ª rodada `--probe-reader` (31 checagens; `localStorage pagepace.probeHoldMs` segura cada passo para capturas por CDP com `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9333`).
- **M2:** pausa com contexto e trilha interativa (A-050); **M3:** integrar visualizador Kotlin, revisar compatibilidade/isolamento e repetir extração com rolagem (A-042/A-043/A-045); **M4:** decidir OCR em lote após as medições (pergunta 17).
- **M5:** programa local no Windows, Tauri é o primeiro candidato (A-053); **M5D:** telas do PC (planejar e prototipar), depois rodadas visuais do celular e telas sem protótipo (A-109), depois implementar as do PC (A-108); **M6:** voz padrão do Android (A-055).
- Evidências S-A1 a S-A8 ligadas na arquitetura. Checkpoints anteriores em [archive/handoff-2026-12.md](archive/handoff-2026-12.md).

## Bloqueios / ações do humano (PO)
- Olhar no Redmi a abertura nova do livro e o leitor dinâmico (M5D-T03, grupo 1, A-116).
- Olhar no Redmi as barras e o menu ⋮ do PDF (M5D-T03, grupo PDF).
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
- Conferir o programa do Windows (`tests/manual/m5-t01-windows-shell-checklist.md`, `m5-t02-windows-library-checklist.md`, `m5-t03-windows-readers-checklist.md` e `m5-t04-windows-install-checklist.md`).

## Log

- **2026-12-18 · M5D-T03 Rodada visual: PDF original e seleção.** Barra de cima, barra de seleção, seletor, menu ⋮ e erro de página do leitor nativo ajustados aos quadros 21–24, 66 e 68; conferidos no Redmi nos quatro temas e em inglês. Busca, Sumário, Ajustes, Detalhes e alça ainda não existem.

- **2026-12-18 · M5D-T03 Abrir o livro como no protótipo (pergunta 27, A-116).** Card abre no último modo ou nos dois cartões; ⋮ com Modo, Velocidade e Trecho do livro; conferido no Redmi nos quatro temas e em inglês.
