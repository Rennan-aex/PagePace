# Handoff arquivado (STATE: app)

Entradas já concluídas tiradas de `docs/app/STATE.md` em 2026-12-06 para caber no orçamento
de 8 KB. O histórico completo está no git (commits e PRs).

- **2026-12-10 · Filtros ativos.** Contagem, Limpar e ponto na lupa ajustados. Fechar conserva a lista, a seleção e a rolagem das etiquetas.
  Quadros 87–88 conferidos no Redmi, incluindo combinação de filtros. PR #68 integrado.
  Próximo passo: obter a referência da busca sem resultados. Restam 12 itens da rodada visual.

- **2026-12-10 · Busca aberta.** Campo e ordenação reunidos, etiquetas ajustadas e abertura comparada ao quadro 86 no Redmi.
  A configuração nativa de remover animações desativa o deslocamento. PR #67 integrado.
  Próximo passo: obter as referências dos filtros ativos antes de alterar esses estados.

- **2026-12-10 · Biblioteca preenchida.** Ajustados cabeçalho, cartões, trilha de progresso, etiquetas e navegação. PR #66 integrado.
  Comparação no Redmi com a coleção existente e uma cópia de teste para o processamento. Símbolo de capa e altura documentados em A-068.
  Próximo passo: solicitar referência da busca aberta e comparar o painel atual.

- **2026-12-10 · Biblioteca vazia e foco.** Símbolo, orientação, ornamento e navegação do quadro 4 ajustados. O foco de teclado passou para a linha da opção (A-067).
  Corrigida a reabertura da biblioteca após a troca de idioma. A comparação usou uma cópia de teste separada dos livros existentes.
  Próximo passo: obter as referências da biblioteca preenchida antes de alterar os cartões.

- **2026-12-09 · Rodada visual da M1.** Ajustados os diálogos de idioma e paleta no primeiro uso e em Configurações.
  Conferidos no Redmi os controles, a troca de tema e idioma e a persistência. `pnpm verify` e `pnpm eval --ci` passaram.
  Próximo passo: obter referências da biblioteca vazia antes de alterá-la.

- **2026-12-09 · M1-T06.** Inventário, reaproveitamento dos elementos e primeira rodada por tela publicados na documentação.
  Conferidos no navegador, via capturas, os diálogos de idioma e paleta.
  Próximo passo: colocar o app e as referências lado a lado no Redmi, começando por esses diálogos.

- **2026-12-09 · Planejamento visual.** Opção A registrada na A-065. A etapa M1-T06 indica quando entra cada rodada.
  A biblioteca vem primeiro. O protótipo é a referência para telas desenhadas e pode fornecer ícones e o SVG topográfico.
  Próximo passo: conferir o protótipo no navegador e detalhar a primeira rodada na M1-T06.

- **S-A2 (2026-12-03, branch `m0-sa2-render`, PR #36 squash `01b7f52`, CONCLUÍDA):** spike `apps/spikes/s-a2-pdf/` (pdfjs-dist 6.4.299 + `@capacitor/filesystem` 9.0.0 MIT auditado → A-035, lockfile próprio, raiz intacta), APK debug no Redmi, viewer com janela de páginas + prévia + pinça + texto, scripts de medição (`scripts/round.mjs`, `mem-sample.ps1`, `cdp.mjs`). 3 rodadas limpas por medição (mediana/pior): 1ª página **646/791 ms ✓**, quadros **p95 16,8 ms ✓** (LIMITE e META), **pico da rolagem 472/480 MB ✗ acima dos 450** (plano B não acionado: pior 589 MB < 600, sem travadas ≥ 200 ms), **Range vence a ponte** (646 ms e 323 MB × 4483 ms e 564 MB; Range 206 + `Accept-Ranges` 3/3). Relatório: `docs/app/spikes/S-A2-render-pdf.md`. **OQ 15 respondida em 2026-12-03 (3A): teto de 500 MB → A-036**; **OQ 16 respondida em 2026-12-03 (A): só o Range → A-037**.
- **S-A1 (2026-12-02, branch `m0-sa1-casca`, CONCLUÍDA):** spike `apps/spikes/s-a1-casca/` (Capacitor 9.0.0 + Vite 8.4.1 + TS 5.9.3 + **pdfjs-dist 6.4.299** pinados, A-034; lockfile próprio, raiz intacta), APK debug instalado no Redmi (`778416db`), página importa `tokens.css` e mostra os 4 temas; **Meia-noite em `--bg` #000000** (pixel verificado). **OQ 14 → 1A (PO):** pdf.js renderizou o PDF de amostra no aparelho. Medições com PDF aberto: abertura frio **1405/1206/1209 ms (mediana 1209)**, WebView **157.0.8103.50**, processos **15766 (app) + 16103 (WebView, dono confirmado no oom)**, soma 3 amostras **232428–232512 kB (227 MB)**; sem PDF (referência): até 198,6 MB. Relatório: `docs/app/spikes/S-A1-casca.md` (PR #34).
- **M0-T01 (2026-12-02, PR #31 squash `90618a5`):** `PROTOCOLO.md` §2 — memória oficial **soma o `TOTAL PSS` de todos os processos do app** (um `dumpsys meminfo <pid>` por PID, amostragem de 1 s, `chrome://inspect` complementa); §3 — quadros com `gfxinfo reset` + `framestats`, deltas de `requestAnimationFrame`, **mediana e pior das 3** (p95 só com ≥ 100 amostras) e OCR do S-A6 nas duas baterias do HyperOS.
- Repo: `.gitignore` ganhou `android/`, `*.apk`, `*.aab`, `*.jks`, `*.keystore`, `local.properties`, `.gradle/`, `dist/` e `node_modules/` dentro de `apps/spikes`; `biome.json` e `tsconfig.json` de fora `apps/spikes`; PROTOCOLO §5 regras 5–6 (spikes com `package.json`/lockfile próprios, fora do workspace do pnpm; nunca commitar chave de assinatura).
- **Respostas do PO (2026-12-02):** critérios do S-A2 **confirmados** (OPEN-QUESTIONS 11) e PDF da rolagem escolhido: **`n5-pt-astrofisica`** (2A); decisão **copiar × referenciar** virou tarefa própria **M0-D3** (depende de S-A5 e S-A8e; OPEN-QUESTIONS 13 aponta para lá) e saiu da M0-D1.

Bloqueios já resolvidos, retirados de `docs/app/STATE.md` na mesma data:

- **OQ 14 respondida em 2026-12-02 (opção 1A, pdf.js no spike)** — sem bloqueio no S-A1.
- Conectar o Redmi com depuração USB **antes do S-A1** (passo a passo: `docs/GUIA-DO-PO.md` § Preparar o Android) — **feito em 2026-12-02**.
- **Copiar `n5-pt-astrofisica` ao Redmi pelo id do manifest antes do S-A2** — **feito em 2026-12-02 pela IA** (sha conferido com o manifest; arquivo em `/sdcard/Documents/PagePace/n5-pt-astrofisica.pdf`, 18938430 bytes).


## Entradas arquivadas em 2026-12-07

- **Sessão 2026-12-05 — tarefa S-A6 (OCR no aparelho), branch `m0-sa6-ocr`, CONCLUÍDA:** spike `apps/spikes/s-a6-ocr/` (cópia do S-A3 + `src/ocr.ts`: tesseract.js 7, worker + core WASM + modelos `best_int` **por+eng** servidos do próprio APK, sem CDN). **Armadilha medida:** o AGP descompacta `.gz` em `assets/` e tira a extensão → o build descompacta e usa `gzip: false` (antes: 404 em `/ocr/eng.traineddata.gz`). **Mediana 19.007 ms/página (pior 29.952)** na configuração padrão e **18.384 / 28.430** em "sem restrições" (as duas completas, 0 erros, texto idêntico); escala 1 → 14.040 ms; boot frio 796 ms. Memória: ocioso 329 MB sem OCR / 404 MB com worker, pico **449 / 477 MB**, combinado **587,6 MB** (< 600, A-036). Teste combinado (100 páginas em 20 s com OCR): mediana **16,7 ms**, pior 83,5 ms, 0 quadros > 200 ms. **Tela apagada: OCR continua; HOME (segundo plano): o Android congela o renderer** e o laço retoma ao voltar. Relatório: `docs/app/spikes/S-A6-ocr.md`; decisões: `DECISIONS.md` **A-038** (dependências) e **A-039** (WASM basta, nativo não entra — proposta ao PO).
- **S-A3 (2026-12-03, branch `m0-sa3-selecao`, PR #37 squash `1e2f3cd`, CONCLUÍDA):** spike `apps/spikes/s-a3-selecao/` (cópia do S-A2 + `src/selection.ts`: texto/página/retângulos em **pontos PDF, topo-esquerdo** via `Range`/`selectionchange`; barra de 88 dp da A-018 com Destacar/Nota/Dinâmico). **28/28 verificações** (`scripts/verify-selection.mjs`), conferência independente com o pdf.js em **−0,01 pt (x)** e **1,35 pt (y)**, pressão longa real com **alças + menu nativo** confirmados por captura, toque real limpa e esconde a barra. Pinça agora **confirma o zoom no `touchend`** (gap herdado do S-A2) e `n5` escaneado segue sem seleção. Relatório: `docs/app/spikes/S-A3-selecao.md`; checklist: `tests/manual/sa3-selection-checklist.md`. **Permissão `MANAGE_EXTERNAL_STORAGE` no manifest** (o S-A2 já usava sem registro): sem ela o Range do Capacitor responde **404**.
- **S-A3 retorno do PO + correções (2026-12-03, PR #39 squash `656ec9f`):** respostas **1C** (página cruzada → OQ 9), **2B** (seleção atrás da barra → LACUNAS) e **3A** (teto 500 MB → **A-036**). Checklist: 16 ok; itens **9/10/11** (botões sem feedback) e **13** (zoom esticava na vertical) **corrigidos** — painel mostra `action:`, largura da página escala com o zoom (2×: 786 = 2 × 393, aspecto 0,71 = 0,71). Texto do painel conferido com toque real: **idêntico** (5487 chars); a diferença que o PO viu vinha do JSON (corte em 4000 chars, `\n` escapado como 2 caracteres). **32/32 verificações**, APK reinstalado. O spike **S-A2** tem o mesmo bug de zoom (medidas não mudam).

- **2026-12-07 · S-A4.** Extração medida sozinha e durante a rolagem no Redmi.
  Resultados acima dos limites para Phobos registrados em A-045. S-A4 enviada no PR #51.
  S-A7 ficou como próxima tarefa. A decisão sobre OCR em lote ficou para M4.

- **2026-12-07 · S-A7.** PR #51 mesclado e leitor testado no Redmi.
  Quatro velocidades e quatro montagens registradas no relatório. Critérios da S-A7 cumpridos.
  Biblioteca confirmada (1A). Adendo validou pausa simples, contagem curta e tela acesa. Contexto e trilha ficam no M2.

- **2026-12-07 · S-A8.** PR #54 mesclado. Medições Android e estimativas registradas em A-052 e no relatório da sonda.
  PO confirmou os testes manuais de Abrir com, Compartilhar e voz no Redmi.
  Próxima tarefa M0-D1. A decisão sobre OCR em lote segue em M4.

- **2026-12-08 · M0-D1.** PO escolheu o programa local para Windows (1B).
  A escolha e os critérios para o M5 ficaram em A-053 e no relatório.
  Próximo: M0-D2, comparar e decidir o motor de voz.

## Checkpoints anteriores à consolidação M0-ARQ (2026-12-08)

- **M0-D2 concluída (2026-12-08, PR #56):** só a voz padrão do Android (A-055). O Kokoro quantizado mais rápido levou cerca de 7 s para gerar cerca de 2 s de áudio. Pergunta 3 respondida.
- **M0-D1 concluída (2026-12-08, PR #55, `0bb3286`):** PO escolheu o programa local para Windows (1B, A-053). Tauri é o primeiro candidato para o M5. Pausa com contexto e trilha interativa seguem no M2. Decisão sobre OCR em lote segue no M4.
- **S-A8 concluída (2026-12-07, PR #54):** integração incorporada à main (`46386b0`). No Redmi, o PO confirmou Abrir com, Compartilhar, voz Web indisponível e voz padrão do Android audível. O gesto Voltar ainda capturou a alça. Em ~32 s, 2 imagens de OCR em segundo plano sem serviço e 4 com ele. Relatório `spikes/S-A8-integracao.md` e estimativas A-052. A-050 segue em M2 e a decisão sobre OCR em lote segue em M4.
- **Adendo da S-A7 concluído (2026-12-07):** pausa configurável e trilha com palavra fixa no centro registradas para M2 (A-050). No Redmi passaram linha única, engrenagem, contagem de 1,5 s/0,5 s e tela acesa com limite temporário de 10 s (A-051). A 800 palavras/min, 0,0036% de desvio acumulado, p95 de 8,6 ms e pior quadro de 33,3 ms. Próxima tarefa S-A8.
- **S-A7 concluída (2026-12-07, PR #52):** PO escolheu começar sem biblioteca (1A, A-047). A-049 validada no Redmi, incluindo os limites do trecho. A rodada final a 800 palavras/min passou (0,0036% de desvio, p95 de 8,6 ms, pior quadro de 33,5 ms), com quatro montagens. A trilha interativa entra no M2. Próxima tarefa S-A8. OCR em lote segue em M4.
- **S-A4 concluída (2026-12-07, PR #51 mesclado, `5b6093e`):** Redmi, dois PDFs públicos. Por etapas: Rebus 32,3 ms/página e 328,2 MB, Phobos 373,7 ms/página e 512,4 MB em WebView novo. Rolagem + extração: 633,8 MB (limite 300 MB), cache persistido 245 MB. Desvios em A-045 e `spikes/S-A4-extrator.md`. OCR em lote segue em M4.
- **S-A5 concluída (2026-12-07):** PR #50 mesclado (`99431e7`). Escolha 1A em A-031 e na OQ 18: SQLite para os dados da biblioteca e `Book` completo em cache local. No Redmi, busca <14 ms e filtro ≤8,2 ms. Relatório em `spikes/S-A5-armazenamento.md`.
- **S-A3-K02 concluída (2026-12-07):** PR #48 mesclado. Seleção do PDF Kotlin no Android 15 ou superior (A-043). No Redmi, página 1 e texto “Phobos” fixos e destaque alinhado antes, durante e depois da pinça e após rolar. Copiar devolveu o mesmo texto. Alça ajustada e página de imagem sem seleção. Próximo: ler S-A5 em `phases/M0-spikes.md` e iniciar a comparação de armazenamento. OCR em lote segue em M4.
- **S-A3-K01 concluída (2026-12-06, PR #48 squash `28945af`):** opção C (A-042). PDF público e escaneado (319 páginas) no Redmi: 15/15 verificações de zoom cada, pior quadro de 20,9/23,3 ms e memória ~179 MiB em repouso. Método em `spikes/S-A3-selecao.md`.
- **S-A3 2ª correção (2026-12-06, PR #45 squash `448454e`):** PO relatou (1) o zoom ainda travando, (2) o destaque desalinhado (print: cobria parte de "This" e metade de "behavior") e (3) OCR ~110 min em 350 páginas. **Base medida antes do fix:** pinça 2×/3× e comando 4× com pior quadro **200–217 ms (1–2 acima de 200)** e, durante a repintagem, a camada de texto ficava **vazia ~1 s** (impossível selecionar). **Correção:** caixa da `.textLayer` **congelada** na escala da construção e zoom só num `scale()` (posições em % e fonte acompanham o canvas **sem** re-layout → seleção sobrevive), guarda de geração em `renderText`, clamp da pinça **3→4**; a tentativa de só sincronizar a escala foi descartada por piorar o jank (medido: 220 ms de restyle em 1681 spans num quadro só). **Depois:** 0 quadros > 200 ms nos 3 cenários, p95 50–67 ms, pior 134 ms, PSS 389 MB, `verify-selection` **47/47** (7 novos já vermelhos antes do fix), sonda `probe-text-sync` OK nos 3 momentos e conferência visual no aparelho (destaque exato em 2×; seleção sobrevive a 2→3×). Decisões **A-041**, **OQ 17** e teto 4× em `ux/LACUNAS.md`; relatório na 4ª rodada de `spikes/S-A3-selecao.md`.
- **S-A3 1ª correção (2026-12-06, PR #43 squash `c6bf694`):** âncora da pinça no ponto sob os dedos, canvas pintado em camada oculta (0 quadros em branco em 242 amostras), `cancel()` único que não apaga a imagem e `updateWindow` fora do gesto. Verificado: âncora 1,52×, deslocamento texto×canvas ≤ 0,03 pt, commit mediana 16,7 ms / 0 quadros > 200 ms, 32/32 verificações. Decisão **A-040**; lacuna da âncora em `ux/LACUNAS.md`. Detalhes no PR #43 e em `spikes/S-A3-selecao.md`.
- **OQ 16 respondida (2026-12-03, opção A — só o Range):** registrada em `OPEN-QUESTIONS.md` item 16 e `DECISIONS.md` **A-037**; commitada e mesclada em 2026-12-05 (PR #41 squash `5572adb`).
- `OPEN-QUESTIONS.md`: **item 17 aberto para OCR em lote (2A); escolha C do visualizador registrada na A-042**; **item 15 respondido (3A → A-036)**; **item 9 respondido (1C)**; **item 16 respondido (A → A-037)**. `ux/LACUNAS.md`: 4 entradas do S-A3 (ícones da barra; seleção atrás da barra — esta **decidida 2B**; âncora da pinça — **decidida 2026-12-06**; **teto do zoom — decidido 4× (1A)**).

- **2026-12-08 · M0-D2.** A opção 2B manteve só a voz do Android após a otimização do Kokoro (A-055).
  A decisão e os resultados ficaram no relatório. A pergunta 3 foi respondida.
  Próxima tarefa é decidir o destino do PDF importado (M0-D3).

- **2026-12-08 · M0-D3.** PO escolheu guardar uma cópia local do PDF (1A).
  A-056 e o relatório registram espaço, riscos de acesso e tratamento de falhas. Pergunta 13 respondida.
  PR #57 integrado em `425eadc`. A etapa seguinte foi M0-ARQ.

- **2026-12-08 · M0-ARQ.** Arquitetura A-057/A-058, fases M1–M6 e README concluídos.
  O PO aprovou os planos M1–M6 no PR #58.
  Próxima tarefa M1-T01, depois da integração de M0-ARQ.

- **2026-12-08 · M1-T01.** Base em `apps/reader` com Vite, Capacitor, catálogo e tokens (A-059).
  Abertura do Android sem segunda tela (A-060), quatro temas e preferência persistida no Redmi, em modo avião.
  Verificação local e avaliação sem regressão. Próxima tarefa M1-T02.

- **2026-12-09 · M1-T02.** Registro SQLite e cache privado do livro implementados (A-061).
  Reabertura e falha de atualização validadas no Redmi. `pnpm verify` e `pnpm eval --ci` passaram.
  Próxima tarefa M1-T03, receber e guardar a cópia permanente do PDF.

- **2026-12-09 · M1-T03.** Três origens Android, cópia privada em blocos e registro após gravação.
  No Redmi, as cópias e registros sobreviveram ao reinício e à remoção das origens. Testes de falha e cancelamento passaram.
  Próxima tarefa M1-T04, extrair em etapas e listar capítulos.

- **2026-12-09 · M1-T04.** Extração em etapas no Android, progresso e erros, sumário persistido no Book.
  Sete testes de armazenamento passaram, incluindo o N1. Redmi confirmou sumário offline. Verificação e avaliação do corpus verdes.
  Próxima tarefa M1-T05, organizar e encontrar livros na biblioteca.

- **2026-12-09 · M1-T05.** Catálogo, primeiro uso, busca e tags chegaram à biblioteca Android.
  Redmi confirmou a revisão do título após reabrir, a combinação de tags e a exclusão das cópias e dos caches.
  Próximo passo: revisar o PR da biblioteca antes de M2-T01.

- **2026-12-10 · Excluir.** Quadro 11: janela mais estreita, corpo em `--ink2`, botões lado a lado e foco em Cancelar (A-079).
  Conferido no Redmi em quatro temas, inglês e efeitos reduzidos; Cancelar preserva, Excluir remove. Próximo passo: lista de Configurações.

- **2026-12-10 · Configurações.** Quadros 10, 43, 49, 55 e 61: cabeçalho, grupos em cartão, interruptores e barra inferior (A-080).
  Conferido no Redmi em quatro temas, inglês e efeitos reduzidos; o interruptor do título funciona nos dois estados. Próximo passo: Reduzir efeitos.

## Handoff arquivado em 2026-12-11 (M2-T04)
- **Rodada visual · Abertura do sistema:** branch `claude/launch-screen-visual`. Quadro 83: ícone próprio da abertura, círculo inteiro no MIUI (A-082). Abertura a frio no Redmi: uma única abertura, fundo escuro por um instante (A-060) e a Biblioteca. Rodada completa (20 de 20).
- **Rodada visual · Gerenciar tags:** PR #81 integrado (`40cdb9e`). Quadro 92 conferido no Redmi (A-081).
- **Rodada visual · Reduzir efeitos:** PR #80 integrado (`a7f4689`). Quadro 12 conferido no Redmi sem mudança de código.
- **Rodada visual · Configurações:** PR #79 integrado (`463c460`). Quadros 10, 43, 49, 55 e 61 conferidos no Redmi (A-080).
- **Rodada visual · Excluir:** PR #78 integrado (`aa67c2e`). Quadro 11 conferido no Redmi (A-079).
- **Rodada visual · Tags do livro:** PR #77 integrado (`01eeb59`). Quadro 91 conferido no Redmi (A-078).
- **Rodada visual · Detalhes:** PR #76 integrado (`dd65276`). Quadro 13: linhas de 38 dp na ordem do quadro, valor à direita, Tamanho novo e marquee no valor longo (A-077). Conferido no Redmi em quatro temas, inglês e efeitos reduzidos; tocar numa tag filtra.
- **Rodada visual · Renomear:** PR #75 integrado (`b0afd58`). Quadro 73 conferido no Redmi (A-076).
- **Rodada visual · menu do livro:** PR #74 integrado (`9d79c92`). Quadro 7 conferido no Redmi (A-075).
- **Rodada visual · título ao importar:** PR #73 integrado (`b6fba88`). Quadro 80 conferido no Redmi (A-074).
- **Ajuste · busca da Biblioteca:** PR #72 integrado (`48ad3ad`). Gradiente do botão de busca e centro dos filtros (A-073).
- **Rodada visual · menu Ordenar:** PR #71 integrado. Quadro 90 conferido no Redmi nos quatro temas e recapturado após reinstalar o APK do commit. O visto acompanha a escolha, e as três ordens reorganizam a lista e fecham o menu (A-072). Faltam 10 de 20 itens.
- **Rodada visual · sem resultados:** PR #70 integrado (`b441151`). Quadro 89 verificado no Redmi em quatro temas e dois idiomas. Limpar filtros recupera a lista com o painel aberto ou fechado (A-071). Faltam 11 de 20 itens.
- **Rodada visual · filtros ativos:** PR #69 integrado (`3330c1f`). Quadros 87–88 comparados no Redmi. Contagem abaixo do título, Limpar e ponto da lupa validados. Texto, status e duas etiquetas conferidos em instalação de teste (A-070). Faltam 12 de 20 itens da rodada.
- **Rodada visual · busca aberta:** PR #68 integrado (`93c3a56`). Quadro 86 ajustado e conferido no Redmi nos quatro temas. Campo e ordenar compartilham o contorno. Painel e lista respeitam a opção de remover animações (A-069).
- **Rodada visual · biblioteca preenchida:** PR #67 integrado (`44eff22`). Cabeçalho e cartões do quadro 3 conferidos no Redmi, quatro temas e efeitos reduzidos. Capa provisória, tag e progresso documentados em A-068. Capturas locais em `.pagepace-cache/redmi/`.
- **Rodada visual · biblioteca vazia:** quadro 4 comparado em instalação isolada no Redmi. Conferidos quatro temas, efeitos reduzidos, dois idiomas, botão + e foco na linha dos diálogos. Ao trocar idioma, a tela reabre a conexão SQLite. Evidências em `.pagepace-cache/redmi/`.
- **Rodada visual · diálogos:** quadros 5, 6, 74 e 75 conferidos no Redmi com os quatro temas, dois idiomas e efeitos reduzidos. A-066 mantém Pronto. Evidências locais em `.pagepace-cache/redmi/`.
- **Correção M1-T01:** retirada a segunda tela de abertura no PR #59 (A-060). Atualização instalada no Redmi, abertura única confirmada a frio em modo avião e quatro temas conferidos novamente.
- **M1-T01 concluída:** APK de depuração instalado no Redmi. Abertura a frio em modo avião e quatro temas validados. Meia-noite preservada ao reabrir. `pnpm verify` e `pnpm eval --ci` verdes.
- **M0-ARQ:** PR #58 confirmado na main em `a29b6f6`.
- **M1-T02 concluída:** migração SQLite, cache privado do `Book` e publicação após escrita completa (A-061). Quatro testes passaram. No Redmi, o registro e o conteúdo sobreviveram à falha de atualização e ao encerramento do processo.
- **M1-T03 concluída:** M1-T02 integrada no PR #60 (`445c89f`). Seletor, Abrir com e Compartilhar gravam o PDF em `pdfs/<sha256>.pdf` (A-062). Cópias e registros conferidos no Redmi após apagar as origens e reabrir. Limpeza em testes Android e integração SQLite.
- **M1-T04 concluída:** PR #61 integrado em `0ccfdf9`. O worker abre a cópia privada por URL e grava o Book no registro existente (A-063). No Redmi, Rebus (99 páginas) mostrou 23 entradas e reabriu offline sem extrair de novo. 36,0 ms/página e 319,4 MB de pico amostrado, acima de 300 MB (A-045).
- **M1-T04 integrada:** verificação obrigatória do PR #62 aprovada e integração em `3ab2710`.
- **M1-T05 concluída:** `codex/m1-t05-library-catalog`, A-064. Primeiro uso, edição, filtros e exclusão conferidos no Redmi com PDFs sintéticos. PR #63 integrado em `2c6e2a6` após a verificação obrigatória.
- **Revisão M1-T05:** opção 1A confirmada. Manter as tags Livro e Artigo no Redmi.
- **M1-T06 concluída:** 92 quadros inventariados, 20 itens para a primeira rodada e quatro capturas conferidas. Próximo passo: comparar primeiro uso e Configurações no Redmi. O HTML e os prints são locais.

- **2026-12-11 · M2-T02 Ritmo e reprodução.** Palavra a palavra com ritmo proporcional, contagem curta, tela cheia e tela acesa (A-084).
  Ensaio S-A7 a 800 ppm aprovado no Redmi. Próximo passo: M2-T03.

- **M2-T02:** PR #84 integrado. `reading/rhythm.ts` (pesos provisórios), `playback.ts` (relógio e estados), `focus.ts`, `presence.ts` (barras e tela acesa) e `dynamic-view.ts` (tela). Entrada provisória: botão "Leitura dinâmica" na entrada expandida do livro. No Redmi: contagem 1.504 ms e retomada 498 ms; barras e tela acesa voltam ao pausar e ao sair; 1.600 palavras a 800 ppm com desvio 0,0006%, p95 14,2 ms e zero quadros > 50 ms. Sonda pelo DevTools: `pagepaceDynamic.reopen()` e `lastRun()`.
- **M2-T01:** PR #83 integrado (`ff40b73`). `apps/reader/src/reading/passages.ts` monta palavras, frases, parágrafos e páginas de 250 palavras a partir do `Book` (A-083). Oito testes. No Redmi, três livros deram o mesmo hash do PC, em ordem. Redmi limpo: só `com.pagepace.reader` instalado.

- **2026-12-11 · M2-T03 Pausa com contexto e trilha.** Duas pausas, trilha de tocar e arrastar e o diálogo de ajustes só com Pausa (A-085).
  Conferido no Redmi com palavra longa. Próximo passo: M2-T04.
- **M2-T03:** `reading/pause.ts` (vizinhas, página de contexto, centro e trilha; 11 testes). Engrenagem abre "Ajustes de leitura" com Pausa: Simples (padrão provisório, pergunta 20) ou Com contexto. No Redmi: tocar e arrastar a trilha, palavra no centro com diferença < 1 px, contexto some na leitura e volta ao pausar, endereço longo nas duas pausas. Sonda nova: `pagepaceDynamic.seekWord("texto")`.
- **M3-T02:** `PdfSelection.kt` e seleção em `PdfPagesView` (Android 15+: pressão longa, alças, Copiar do sistema, destaque `--hl-blue`); barra de 88 dp em `PdfViewerActivity`; Voltar encerra a seleção. Os botões entregam ação, página e retângulos em pontos PDF pelo `ResultReceiver` do plugin, que emite `selectionAction`; TS: `onSelectionAction`, `parseSelectionAction` e `unrotatedRects` (`pdf-viewer-android.ts`, 5 testes). `PdfViewerTest` passa no Redmi, API 26 e 34 (sem seleção). Destacar, Nota e Dinâmico só entregam a seleção: o uso vem na M3-T03 e M3-T04. Checklist em `tests/manual/m3-t02-selection-checklist.md`.
- **M3-T01:** `PdfViewerActivity` (processo `:pdf`, só cópias de `files/pdfs`), `PdfPagesView`, `PdfCamera` e plugin `PdfViewer`; botão "Leitura padrão" na entrada expandida do livro. Teste `PdfViewerTest` no aparelho e testes JVM (`PdfCameraTest`, `PdfFilesTest`); passo a passo em `apps/reader/README.md`. Redmi: abertura 0,3–1,3 s, escaneado de 319 págs com pico 348 MB; emulador Android 8 e 14 passam. Busca, ⋮, Sumário, Ajustes de página e alça lateral no BACKLOG. PR #89 integrado; depois, a pedido do PO, as páginas ficaram coladas, sem faixa entre elas.
- **2026-12-13 · REV-T06 Dinâmico sem paratexto.** O Dinâmico pula créditos, sumário, índice e elogios marcados pelo extrator; em "Corrigir texto" o usuário tira ou devolve um trecho, com Desfazer.
- **2026-12-13 · M3-T06 Rolagem com extração.** Medido no Redmi: a rolagem do PDF fica lisa, mas a extração fica 4–5× mais lenta e passa de 300 MB; agora ela espera o PDF fechar (A-093).
  Testes automáticos e 24 rodadas no Redmi. Próximo passo: trilha REV (REV-T00).
- **2026-12-13 · M3-T05 Correções do texto.** Tela "Corrigir texto" pelo ⋮ do livro: juntar, separar e marcar título ficam salvos e o Dinâmico lê o texto corrigido (A-092).
  Testes automáticos e tela conferida no navegador. Próximo passo: M3-T06.
- **M4-T01b (2026-12-15):** spike `apps/spikes/m4-native-ocr/` (Kotlin, Tesseract4Android 4.9.0 OpenMP, serviço `dataSync` + wake lock, `PdfRenderer` escala 2). Livro `n5` com o app fechado e tela apagada: 24 min, pico 158 MB, texto 95–99,7% igual ao WASM. Relatório `spikes/M4-T01b-ocr-nativo.md`, A-098. PO fechou nos recentes (HyperOS) e bloqueou: 319 páginas em 22 min, pico 143 MB. Instalação de teste removida.
- **M4-T01 (2026-12-15):** livro escaneado inteiro no Redmi (spike S-A6 em `com.pagepace.sa6`, já removido; `src/batch.ts`, scripts `m4t01-*`): 111 min, 20,9 s/página, pico 594 MB; escala 1 reprovada; pular em branco ganha ~3 min; em segundo plano o WebView para mesmo com serviço `dataSync`. Relatório `spikes/M4-T01-ocr-lote.md`, A-097 proposta.
- **M3-T03:** esquema 1.3.0 com `Annotation` e leitura das versões 1.x anteriores (ADR-117). Leitor Kotlin: Destacar abre o seletor (`PdfMarkingViews.kt`, prévia na seleção), Nota abre o diálogo, `PdfMarks.kt` e `PdfPagesView` desenham as marcas; o leitor envia `annotationSaved` e `saveViewerAnnotations` grava em `library_annotations` (migração 5). Ao abrir, `openOriginal` manda as marcas no intent. `PdfViewerTest` passa no Redmi; o destaque real chegou ao banco com o leitor aberto. Falta o PO conferir `tests/manual/m3-t03-annotations-checklist.md` (fechar à força e reabrir). Ver nota/Editar/Excluir entram na M3-T04 (PO): tocar no trecho abre o balão com uma linha por destaque sobreposto e lixeira, Desfazer 5 s (BACKLOG). Tag `schema-v1.3.0` criada.
- **M3-T04:** aba Notas (`notes/notes-view.ts`), Destaques do livro (`highlights-view.ts`, pelo ⋮ do livro), diálogo da nota com Excluir e Desfazer (`annotation-dialog.ts`, `toast` em `ui.ts`), `reading-flow.ts` liga biblioteca, leitor e Dinâmico. Leitor Kotlin: balão do trecho, ⋮ (Dinâmico daqui, Destaques), excluir com Desfazer 5 s, editar nota, posição salva (`pdfPosition`, migração 6) e "Ir para o trecho" centraliza e pisca. Dinâmico do trecho: `reading/selection.ts`, contagem nos Ajustes. `PdfViewerTest` passa no Redmi. Falta o PO conferir `tests/manual/m3-t04-notes-checklist.md`.
- **M4-T02 (2026-12-15):** `ocr/OcrService.kt` (Tesseract4Android, `dataSync`, wake lock) grava cada página em `files/ocr/<id>/page-NNNN.json` (`OcrPages.kt`, temporário + renomear); `OcrPlugin.kt` inicia, diz o status e descarta. O card (`books-android.ts`) manda o escaneado ao OCR, retoma ao abrir a biblioteca e monta o `Book` com `ingestOcr` + `buildBook` em `ocr.worker.ts`. Modelos pelo `scripts/prepare-tessdata.mjs` no `android:sync`. Redmi (`.m4t02`, removida): `n5-pt` 22 min, 97,0% igual à CLI; `n5-en` 97,1%; matar e reabrir retomou. Em 2026-12-16, a pedido do PO, importei o `n5-en` no app principal em modo avião pelo seletor do Android: OCR e livro prontos em ~20 s. A-099.
- **REV-X02 (2026-12-15):** sublinhado do Ver original pela linha de base sondada (`PdfMarks.onBaselines`, `PdfSelection.passageUnderlines`); nota com borda escura e bolinha na margem que abre a nota ou o menu das notas da linha (`PdfMarks.noteDots`, `showNoteChoices`); janela de título na hora com `fileTitle` e título/autor das primeiras páginas (`titlepage.ts` do extrator, `title.worker.ts`, ~0,35 s no Redmi, só texto via `readTitlePages`); arrasto de lado no Dinâmico pausado (`dragPosition`). A-096. Conferido no Redmi (`.revx02`, removida). Modo `show` no `PdfViewerTest`.
- **REV-X01 (2026-12-15):** Ver original usa os blocos de origem do trecho corrigido (`sourceBlocks` em `library/corrections.ts`), pega a primeira linha recuada (`PdfMarks.selectFromFirstLine`) e nivela linhas sem descendente; citação salva sem quebras (`PdfMarks.quote`); linha da nota cinza e fina abaixo da marca; falha da leitura padrão vira aviso (`card.standardFailed`). A-095. Conferido no Redmi em instalação separada (`.revx01`).
- **REV-X01, nota só com a linha:** esquema 1.5.0 com `style: "none"` (ADR-134); o diálogo da nota ganha "Só a nota" (`PdfMarks.NOTE_STYLES`), o PDF desenha só a linha pontilhada e o seletor de Destacar segue com três estilos. Conferido no Redmi (`.revx01`). Tag `schema-v1.5.0` após o merge.
- **REV-T06:** `reading/passages.ts` pula bloco com `role` (contagem e progresso também); `library/corrections.ts` ganha `roleOp` (`set_role`) e `remapWordId` que alinha com o paratexto; tela "Corrigir texto" com "Fora do Dinâmico" e "Tirar do Dinâmico" / "Ler no Dinâmico" (LACUNAS). Conferida no navegador com o Rebus extraído.
- **M3-T06:** medição no Redmi em instalação separada (`.m3t06`, já removida): rolagem sem travadas com ou sem extração; simultâneo reprovou (135/1.913 ms/página, 398/555 MB) e a extração agora só roda com a biblioteca visível (`library/foreground-work.ts`, 4 testes). Números em `spikes/M3-T06-concorrencia.md`; scripts em `apps/reader/scripts/concurrency/`. O PO trocou o teto de 300 MB por limite por parte (A-094); encerrar o `:pdf` ao fechar está no BACKLOG (P1).
- **M3-T05:** "Corrigir texto" no ⋮ do livro (`library/corrections-view.ts`): juntar, separar, marcar título/parágrafo, Desfazer e Ver original. Ops em `library/corrections.ts` (espaço na emenda, título nível 2, palavra do Dinâmico remapeada); `Overlay` na coluna `overlay` (migração 7). `reading-flow.ts` aplica as correções em todo `Book` do Dinâmico (`readDynamic` no card). Testes em `corrections.test.ts` e `storage.test.ts`; tela conferida no navegador; APK instalado no Redmi sem tocar na tela. Ajustes do PO (branch `m3-t05-fix-review`): trecho aberto mostra o texto inteiro; Ver original manda as caixas do bloco (`passage`), o leitor centraliza e desenha o sublinhado linha por linha, sem piscar (Android 15+; a última linha curta é achada por `PdfMarks.selectToLastLine`) enquanto aquela abertura durar (`PdfMarks.passageLines`); `PdfViewerTest` passa no Redmi.
- **M4-T03 (2026-12-16):** Parar grava `files/ocr/<id>/cancelled` (`OcrPages.setCancelled`); `OcrPages.recognizeRemaining` olha o marcador antes de cada página e antes de salvar (página em andamento descartada). `OcrService` emite `cancelled`/`paused` (o `onTimeout` pausa sem marcador; a biblioteca retoma ao abrir) e `OcrPlugin.cancel`/`start({resume})`. Card: `card.ocrStopped` + Continuar; ⋮ do livro com Parar/Continuar processamento (`ocrAction`, `ocr-state.ts`). Leitor: `PdfOcrStrip.kt` lê a pasta a cada 1,5 s, com Parar/Continuar. Redmi (`.m4t03`, removida), `n5-pt`: Parar no ⋮ deixou 18 de 319 com 18 arquivos; fechar à força e reabrir seguiu parado; Continuar seguiu da 19; Parar e Continuar na faixa do leitor valeram também no card. A-100, LACUNAS, checklist `tests/manual/m4-t03-ocr-controls-checklist.md`.
- **M4-T04 (2026-12-16):** `pdf/OcrLayer.kt` leva as caixas de `files/ocr/<id>/page-NNNN.json` aos pontos da página (ordem do arquivo; palavra sem texto ou caixa fica de fora); `readOcrLayer`/`OcrLayer.selectText` em `PdfSelection.kt` devolvem o mesmo `PdfSelection` (com `ocr = true`), então Destacar, Nota, Dinâmico e Copiar não mudaram. `PdfPagesView.ocrDir` (posto pelo leitor) e cache por página; página sem JSON é procurada de novo a cada pressão. `OcrLayerTest` (7) passa. Redmi (`.m4t04`, removida; o `targetProcesses` do manifesto de teste trocado só no disco para o sufixo): `PdfViewerTest -e ocr true` passa (seleção e Copiar, nada na página sem JSON até ela ser salva, destaque salvo e reaberto a 4x) e o modo padrão também. A-101, LACUNAS, checklist `tests/manual/m4-t04-ocr-selection-checklist.md`.
- **REV-X03 (2026-12-16):** PRs 132 a 136. Dinâmico: pausa antes do próximo trecho (`chunkGapSeconds`, 0 a 60 s, só com Continuar), toque solta-e-pula na palavra (`isTap`, `wordAtPoint`: < 400 ms e dentro da folga do toque) e arrasto invertido na pausa simples. Ver original depois de separar: `sourcePassage` manda as 8 primeiras/últimas palavras e o Kotlin acha as bordas com `searchText` (`passageShares`), 64 casos no Redmi. Excluir durante a extração ou o OCR cancela o trabalho (`catalog.cancel`, `BookRemovedError`). Carrossel elástico das Notas (`elastic-strip.ts`). Piscada 250 ms de subida + 1 s de saída (`flashOpacity`). Release: regras `-dontwarn` do Tink para o R8; APK minificado conferido no Redmi (pacote de teste, removido). Nota: #132 e #133 entraram na main com título `wip:` (squash de PR com 1 commit usa o commit); use `--subject` no merge.

## Log arquivado em 2026-12-18 (M5D-T02)

- **2026-12-18 · M5-T04 Instalar, atualizar e restaurar.** Cópia de segurança e restauração em Configurações no Windows; instalação limpa, atualização por cima e desinstalação conferidas por script com identidade de teste; nenhuma conexão de rede. A-111.

## Arquivado em 2026-12-18 (M5D-T03)

- **REV-X04 (2026-12-17):** arrasto na tela da pausa com contexto também avança da direita para a esquerda (`dynamic-view.ts`); `androidColor` lê hex com alfa no fim (o Lightning CSS do build encurta o scrim do Meia-noite para 4 dígitos e o leitor não abria) e o aviso de falha traz o motivo. Versão `Beta 0.28.42` (A-105); APK assinado pelo PO com `apps/reader/scripts/build-beta.ps1` e publicado como pré-lançamento `v0.28.42-beta`. A beta 0.28.40 foi publicada antes (A-104). Regra 10 do AGENTS.md reforçada: nenhum crédito de IA.
- **M5-T01 (2026-12-17):** `apps/desktop` (Tauri 2.13.1) mostra `apps/reader/dist` no WebView2; `scripts/prepare-shell.mjs` gera janela (cor `--brand-launch`, nome de TEXTOS) e ícone a partir dos tokens; `--probe` + `pnpm --filter @pagepace/desktop smoke` conferem abertura, versão do motor, CSP sem rede e escrita em `%APPDATA%`. Instalador NSIS por usuário (3,8 MB) instalado, aberto e desinstalado neste PC. Compilar exige Rust e Build Tools do VS (instalados no PC do PO nesta sessão). Limitações na A-106; checklist `tests/manual/m5-t01-windows-shell-checklist.md`.
- **M5-T02 (2026-12-17):** `library/desktop.ts` liga `storage.ts` e a importação aos comandos do Rust (`src-tauri/src/library.rs`: SQLite `rusqlite` bundled, cache atômico; `import.rs`: seletor do Windows, cópia com SHA-256, `NO_SPACE`/`CANCELLED`). PDF lido pelo protocolo `asset` (só `pdfs`). WebView2 não carrega worker dentro de worker: no Windows, extração e título rodam o PDF.js no próprio worker (`pdfjs-inline.ts`). `smoke` agora usa pasta descartável (`--probe-data`, perfil WebView2 próprio), importa um PDF gerado, apaga a fonte, reabre e mede 5.000 notas (busca 11 ms, filtro 10 ms). Testes: `cargo test` (11), `desktop.test.ts` (5). Leitores no Windows: M5-T03.
- **2026-12-18 · M5D-T01 Planejar as telas do PC.** Plano em `ux/TELAS-pc.md` (larguras, navegação, inventário, teclado, clique direito, exclusivos do PC); o PO respondeu as perguntas 22 a 26 (A-113); menores na A-112.
- **M5-T03 (2026-12-18):** o plugin `PdfViewer` tem implementação web (`library/pdf-viewer-desktop.ts`, carregada só fora do Android, uma instância só): canvas do PDF.js perto da tela, camada de texto do PDF.js para a seleção, barra Destacar/Nota/Dinâmico, marcas, bolinha e balão da nota ao passar o ponteiro; manda os eventos do Kotlin, então `reading-flow.ts` não mudou. Partes puras em `desktop-viewer-geometry.ts` (cuidado: `DOMRect` não se espalha com `...`). Esc vira `pagepace-back` (`escapeAsBack`). Dinâmico: atalhos e "contexto abaixo" (`reading/desktop-reading.ts`, só no Windows). `smoke` ganhou a 3ª rodada `--probe-reader` (31 checagens; `localStorage pagepace.probeHoldMs` segura cada passo para capturas por CDP com `WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS=--remote-debugging-port=9333`).
- **M5-T04 (2026-12-18):** `src-tauri/src/backup.rs` faz a cópia (pasta escolhida, `VACUUM INTO`, `pdfs/`, `books/`, `settings.json` e `pagepace-backup.json` por último) e a restauração (confere, prepara em `.restore-incoming`, fecha o banco, troca; a de antes fica em `before-restore`). Página: `library/desktop-backup.ts` (linhas em Configurações › Aplicativo, só no Windows) e `backup-settings.ts` (partes puras, testadas). WebView2 com `--disable-background-networking --disable-component-update` (`prepare-shell.mjs`). `smoke` faz cópia, mudança, restauração e reabertura e lista as conexões TCP (nenhuma); `update-check` usa a identidade `PagePaceUpdateCheck` (nunca a biblioteca do PO): 15/15. Depois dele, `build` de novo antes do `smoke`.
- **M5D-T03 (2026-12-18):** grupo 1 (quadros 9, 15–20, 79) no app: CSS em `style.css` (leitor, rótulos, segmentado, campo numérico, cartões de modo e foco) e ícones em `dynamic-view.ts`/`reading-settings-view.ts`. Comparado no emulador (Redmi desligado): `.pagepace-cache/m5dt03/` tem `cdp.cjs` (Edge headless, quadros do protótipo servido em `127.0.0.1:8765`), `e.cjs`/`tap.sh`/`shot.sh` (WebView do emulador, porta 9444), `rebuild.sh` (sync + APK `.m5dt03`, 16 s) e `grid.cjs`. O WebView 113 do emulador não roda o PDF.js: livro extraído no PC (`pnpm pagepace extract`) e copiado por `run-as` para `files/books/<id>.0.json`. Quadros 8 e 70–72 não existem no app: pergunta 27.
- **M5D-T02 (2026-12-18):** protótipo aprovado pelo PO (A-115) em `ux/prototipos/PagePace-pc.html` (fora do git, como o do celular): 49 quadros, seletor de tema, idioma, janela (640 × 480 a 1920 × 1080) e Reduzir efeitos; `?only=<id>&theme=&lang=&size=&noanim=1` abre um quadro só, para capturas (`.pagepace-cache/prints/pc/`). Textos `pc.*` em TEXTOS; escolhas na LACUNAS (M5D-T02). Dinâmico do PC: três formas de pausa (A-115), a implementar na M5D-T07.
- **M5D-T03 · pergunta 27 (2026-12-18, A-116):** o card abre pelo `flow.openBook` (`reading-flow.ts`): último modo, guardado no `mode` da leitura do livro (`book-reading.ts`: `lastReadingMode`, `changeBookReading`), ou "Como você quer ler?" com os dois cartões (`preparation-view.ts`, opção `standard`). Linhas e diálogos do ⋮ em `library/book-reading-menu.ts`. Conferido no Redmi (instalação `.m5dt03`, scripts `r*.sh` em `.pagepace-cache/m5dt03/`, topo do WebView em 0).
- **M5D-T03 · grupo PDF (2026-12-18):** leitor nativo (`PdfViewerActivity.kt`) ajustado aos quadros 21, 23, 24, 66 e 68 e conferido no Redmi nos quatro temas e em inglês (`RODADAS-VISUAIS.md`). App principal do Redmi atualizado; a pedido do PO, a instalação `.m5dt03`, os apps de teste e o PDF de `Download/` foram apagados (recriar com `rebuild-redmi.sh` e importar de novo). `PdfViewerTest` passou (instalação com sufixo: trocar `targetProcesses` só no build). Scripts: `rebuild-redmi.sh`, `pthemes.sh`, `crop.cjs`; quadros com `python -m http.server 8765` em `ux/prototipos` e Edge headless na porta 9411. Próximo: grupo notas, destaques e troca de modo.

## Log arquivado em 2026-12-20 (M5D-T08)

- **2026-12-20 · M5D-T06 Leitor PDF no PC.** Barra fixa, uma ou duas páginas, painel com Sumário, Destaques e Notas, nota salva sozinha no painel, barra de seleção acima do trecho, clique direito e tela cheia. M5D-T06 concluída.
