# STATE: app

- **Fase atual:** M5D (telas do PC e fidelidade do celular). M5D-T01 concluída (plano em `ux/TELAS-pc.md`, A-112 e A-113). Antes: M5 (A-106, A-107, A-110, A-111).
- **Tarefa atual:** M5D-T02 (protótipos das telas do PC, `phases/M5D-telas-pc.md`), protótipo pronto e esperando a aprovação do PO. Depois: M5D-T03. Pendente com o PO: checklist de saída do M4 e do M5, o checklist manual do M2 e a rodada "Biblioteca e leitores no Windows". Releases paradas por muito tempo, a pedido do PO.

## Handoff (atualizar a cada checkpoint; ≤ 15 linhas)
- **M5D-T02 (2026-12-18, em andamento):** protótipo local `ux/prototipos/PagePace-pc.html` (fora do git, como o do celular): 47 quadros, seletor de tema, idioma, janela (640 × 480, 1024 × 700, 1280 × 800, 1920 × 1080) e Reduzir efeitos; `?only=<id>&theme=&lang=&size=` abre um quadro só, para capturas. Textos novos `pc.*` em TEXTOS; escolhas na LACUNAS (M5D-T02). Falta: o PO aprovar ou pedir ajustes; depois escrever o desenho aprovado em cada seção de `TELAS-pc.md` e fechar.
- **M5D-T01 (2026-12-18):** `ux/TELAS-pc.md` tem o plano com as respostas do PO (A-113): interface do PC sempre no Windows, com regras visuais próprias em `DESIGN-pc.md` (A-114: cantos até 8 px, sem sombras, controles de 32 px), adaptada às faixas estreita (640 a 899), média e larga (≥ 1280), sem virar a do celular; barra lateral; uma página no PDF com "Duas páginas" no ⋮; painel do leitor e Notas lado a lado; grade de capas com informações que deslizam de trás da capa (§3.1). Menores: A-112. A M5D-T02 desenha cada tela também na faixa estreita.
- **M5-T04 (2026-12-18):** `src-tauri/src/backup.rs` faz a cópia (pasta escolhida, `VACUUM INTO`, `pdfs/`, `books/`, `settings.json` e `pagepace-backup.json` por último) e a restauração (confere, prepara em `.restore-incoming`, fecha o banco, troca; a de antes fica em `before-restore`). Página: `library/desktop-backup.ts` (linhas em Configurações › Aplicativo, só no Windows) e `backup-settings.ts` (partes puras, testadas). WebView2 com `--disable-background-networking --disable-component-update` (`prepare-shell.mjs`). `smoke` faz cópia, mudança, restauração e reabertura e lista as conexões TCP (nenhuma); `update-check` usa a identidade `PagePaceUpdateCheck` (nunca a biblioteca do PO): 15/15. Depois dele, `build` de novo antes do `smoke`.
- **M5-T03 (2026-12-18):** o plugin `PdfViewer` tem implementação web (`library/pdf-viewer-desktop.ts`, carregada só fora do Android, uma instância só): canvas do PDF.js perto da tela, camada de texto do PDF.js para a seleção, barra Destacar/Nota/Dinâmico, marcas, bolinha e balão da nota ao passar o ponteiro; manda os eventos do Kotlin, então `reading-flow.ts` não mudou. Partes puras em `desktop-viewer-geometry.ts` (cuidado: `DOMRect` não se espalha com `...`). Esc vira `pagepace-back` (`escapeAsBack`). Dinâmico: atalhos e "contexto abaixo" (`reading/desktop-reading.ts`, só no Windows). `smoke` ganhou a 3ª rodada `--probe-reader` (31 checagens; `localStorage pagepace.probeHoldMs` segura cada passo para capturas por CDP com `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9333`).
- **M5-T02 (2026-12-17):** `library/desktop.ts` liga `storage.ts` e a importação aos comandos do Rust (`src-tauri/src/library.rs`: SQLite `rusqlite` bundled, cache atômico; `import.rs`: seletor do Windows, cópia com SHA-256, `NO_SPACE`/`CANCELLED`). PDF lido pelo protocolo `asset` (só `pdfs`). WebView2 não carrega worker dentro de worker: no Windows, extração e título rodam o PDF.js no próprio worker (`pdfjs-inline.ts`). `smoke` agora usa pasta descartável (`--probe-data`, perfil WebView2 próprio), importa um PDF gerado, apaga a fonte, reabre e mede 5.000 notas (busca 11 ms, filtro 10 ms). Testes: `cargo test` (11), `desktop.test.ts` (5). Leitores no Windows: M5-T03.
- **M5-T01 (2026-12-17):** `apps/desktop` (Tauri 2.13.1) mostra `apps/reader/dist` no WebView2; `scripts/prepare-shell.mjs` gera janela (cor `--brand-launch`, nome de TEXTOS) e ícone a partir dos tokens; `--probe` + `pnpm --filter @pagepace/desktop smoke` conferem abertura, versão do motor, CSP sem rede e escrita em `%APPDATA%`. Instalador NSIS por usuário (3,8 MB) instalado, aberto e desinstalado neste PC. Compilar exige Rust e Build Tools do VS (instalados no PC do PO nesta sessão). Limitações na A-106; checklist `tests/manual/m5-t01-windows-shell-checklist.md`.
- **REV-X04 (2026-12-17):** arrasto na tela da pausa com contexto também avança da direita para a esquerda (`dynamic-view.ts`); `androidColor` lê hex com alfa no fim (o Lightning CSS do build encurta o scrim do Meia-noite para 4 dígitos e o leitor não abria) e o aviso de falha traz o motivo. Versão `Beta 0.28.42` (A-105); APK assinado pelo PO com `apps/reader/scripts/build-beta.ps1` e publicado como pré-lançamento `v0.28.42-beta`. A beta 0.28.40 foi publicada antes (A-104). Regra 10 do AGENTS.md reforçada: nenhum crédito de IA.
- **M2:** pausa com contexto e trilha interativa (A-050); **M3:** integrar visualizador Kotlin, revisar compatibilidade/isolamento e repetir extração com rolagem (A-042/A-043/A-045); **M4:** decidir OCR em lote após as medições (pergunta 17).
- **M5:** programa local no Windows, Tauri é o primeiro candidato (A-053); **M5D:** telas do PC (planejar e prototipar), depois rodadas visuais do celular e telas sem protótipo (A-109), depois implementar as do PC (A-108); **M6:** voz padrão do Android (A-055).
- Evidências S-A1 a S-A8 ligadas na arquitetura. Checkpoints anteriores em [archive/handoff-2026-12.md](archive/handoff-2026-12.md).

## Bloqueios / ações do humano (PO)
- Aprovar os protótipos do PC (M5D-T02): abrir `docs/app/ux/prototipos/PagePace-pc.html` no navegador (clique duplo no arquivo), trocar tema, idioma e janela no topo e responder "aprovado" ou o número do quadro (PC 1 a PC 47) e o ajuste.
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

- **2026-12-18 · M5D-T02 Protótipos das telas do PC (em andamento).** Protótipo local com 47 quadros nos quatro temas, dois idiomas e quatro tamanhos de janela; capturas entregues ao PO para aprovar. Próximo: ajustes pedidos e `TELAS-pc.md` com o desenho aprovado.

- **2026-12-18 · M5D-T01 Planejar as telas do PC.** Plano em `ux/TELAS-pc.md` (larguras, navegação, inventário, teclado, clique direito, exclusivos do PC); o PO respondeu as perguntas 22 a 26 (A-113); menores na A-112.

