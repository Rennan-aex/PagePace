# STATE: app

- **Fase atual:** M5D (telas do PC e fidelidade do celular). M5D-T01 concluída (plano em `ux/TELAS-pc.md`, A-112 e A-113). Antes: M5 (A-106, A-107, A-110, A-111).
- **Próxima tarefa:** M6-T01 (ponte da voz padrão, `phases/M6-voz-extras.md`), depois que o PO conferir o checklist de saída da M5D. M5D-T09 (última da M5D) concluída em 2026-12-20. Pendente com o PO: checklist de saída do M4 e do M5, o checklist manual do M2 e a rodada "Biblioteca e leitores no Windows". Releases paradas por muito tempo, a pedido do PO.

## Handoff (atualizar a cada checkpoint; ≤ 15 linhas)
- **M5D-T09 · rodada visual do PC (2026-12-20, branch `m5d-t09-pc-visual-round`):** 40 pares quadro × app em `.pagepace-cache/prints/pc/m5dt09/` (harness `.pagepace-cache/m5dt09`, porta 5214; `node run.mjs <grupo>`). Ajustes: primeiro uso do PC (antes era o do celular), ⋮ do card com Ler, ícones e atalhos (e nunca fora da janela), "Gerenciar tags", sem resultado centrado, aviso de repetido sem Ctrl+Z, texto do PC no diálogo Título, cartões maiores em "Como você quer ler?", painel do dinâmico 336 px, índice e paleta das Configurações. Checklist em RODADAS-VISUAIS.
- **M5D-T08 · notas e destaques no PC (2026-12-20, branch `m5d-t08-pc-notes-highlights`):** feito com os quadros PC 42 a 45: tela própria `notes/notes-view-pc.ts` (livros, notas, nota aberta; média com lista suspensa; estreita com painel por cima), Destaques do ⋮ na mesma tela (`useHighlightsScreen` em `reading-flow.ts`), índice pré-dobrado `createNoteIndex` (busca ≤16 ms com 5.005 notas no harness), Delete com Desfazer e Ctrl+Z (`undoToast` em `ui.ts`). Harness `.pagepace-cache/m5dt08` (porta 5204), capturas em `.pagepace-cache/prints/pc/m5dt08/`. Lacunas em LACUNAS (M5D-T08).
- **M5D-T07 · leitor dinâmico no PC (2026-12-20, branch `m5d-t07-pc-dynamic-reader`):** feito com os quadros PC 21, 22 e 35 a 41: barra de cima com título e Voltar ao PDF (`toPdf` em `reading-flow.ts`), faixa de controles tipo tocador com velocidade e trecho, três pausas (A-115, `desktop-reading.ts`), Ajustes de leitura em painel que aplica na hora (refaz a sessão na mesma palavra), fim do livro do PC e "Como você quer ler?" com os cartões lado a lado. Conferido no harness `.pagepace-cache/m5dt07` (porta 5194). Lacunas em LACUNAS (M5D-T07).
- **M5D-T06 · leitor PDF no PC (2026-12-20, branch `m5d-t06-pc-pdf-reader`):** feito com os quadros PC 23 a 34: barra fixa de 48 px (página, zoom, Uma/Duas páginas lembrado por livro, painel, tela cheia, ⋮), painel `pdf-viewer-desktop-panel.ts` (Sumário do PDF, Destaques, Notas com nota nova salva sozinha, largura por arrasto), barra de seleção acima do trecho com Copiar, clique direito e Shift+F10, F11 (comando `window_fullscreen` em `main.rs`). Conferido no harness `.pagepace-cache/m5dt06` (porta 5184). Lacunas em LACUNAS (M5D-T06).
- **M5D-T05 · biblioteca, importação e configurações no PC (2026-12-19, branch `m5d-t05-pc-library`, A-120):** PO aprovou a topografia B (3 linhas, suave, lateral mais borrada) e pediu o painel do card sem empurrar a grade. Feito: `pc.css` (só sob `:root.pc`), barra lateral e atalhos (`main.ts`), grade, painel por cima e menus (`catalog-view.ts`), faixas de largura (`pc-layout.ts`), Configurações em duas colunas, diálogo Título com capa, arrastar PDF (`import.rs`: `drag_drop` + `import_take_dropped`, chamada por `eval`, sem permissão nova). Conferido no harness local `.pagepace-cache/m5dt05` (ponte Node no lugar do Tauri) e smoke do Windows verde.
- **M2:** pausa com contexto e trilha interativa (A-050); **M3:** integrar visualizador Kotlin, revisar compatibilidade/isolamento e repetir extração com rolagem (A-042/A-043/A-045); **M4:** decidir OCR em lote após as medições (pergunta 17).
- **M5:** programa local no Windows, Tauri é o primeiro candidato (A-053); **M5D:** telas do PC (planejar e prototipar), depois rodadas visuais do celular e telas sem protótipo (A-109), depois implementar as do PC (A-108); **M6:** voz padrão do Android (A-055).
- Evidências S-A1 a S-A8 ligadas na arquitetura. Checkpoints anteriores em [archive/handoff-2026-12.md](archive/handoff-2026-12.md).

## Bloqueios / ações do humano (PO)
- Abrir o atalho "PagePace" da área de trabalho e seguir o "PagePace - checklist de teste.txt" (M5D-T09: rodada visual; antes, M5D-T08: notas e destaques; antes, M5D-T07: leitor dinâmico; antes, M5D-T06: leitor PDF, e M5D-T05: biblioteca). A versão principal é atualizada no fim de cada tarefa (`end-session`, passo 8).
- Olhar no Redmi as telas novas da M5D-T04 no app principal (A-119).
- Olhar no Redmi as letras novas (Inter e Playfair) em todo o app (A-118).
- Olhar no Redmi o primeiro uso, a biblioteca e a Contagem nas Configurações (M5D-T03, revisão final).
- Olhar no Redmi a abertura nova do livro e o leitor dinâmico (M5D-T03, grupo 1, A-116).
- Olhar no Redmi as barras e o menu ⋮ do PDF (M5D-T03, grupo PDF).
- Olhar no Redmi a aba Notas e a tela de Destaques (M5D-T03, grupo notas).
- Olhar no Redmi o Abrir do aviso de livro repetido e a Espessura da letra nos Ajustes do Dinâmico.
- Olhar no Redmi os cards de PDF com senha e danificado, os avisos de importação e a faixa do OCR (M5D-T03, grupo importação).
- Olhar no Redmi os três bugs corrigidos: voltar aos Destaques, livro em processamento e gradiente dos botões (A-117).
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

- **2026-12-20 · M5D-T09 Rodada visual do PC.** Telas do PC comparadas lado a lado com o protótipo; primeiro uso do PC, menu ⋮, filtros, importação, escolha do modo, ajustes do dinâmico e Configurações acertados. M5D concluída.

- **2026-12-20 · M5D-T08 Notas e destaques no PC.** Três colunas, lista suspensa na média, painel por cima na estreita, Destaques do livro na mesma tela, excluir com Desfazer e Ctrl+Z, busca rápida com 5.000 notas. M5D-T08 concluída.
