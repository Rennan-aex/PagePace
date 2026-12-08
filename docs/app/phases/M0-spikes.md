# M0 · Spikes e arquitetura do app

**Objetivo:** reduzir as incertezas técnicas do app antes de construir. Cada spike produz um relatório curto em `docs/app/spikes/S-A<n>-<slug>.md` no formato do `docs/app/spikes/PROTOCOLO.md` e, se mudar algo, uma ADR em `docs/app/DECISIONS.md`. Código de spike é descartável (em `apps/spikes/s-aN-*/`, **sem nenhum PDF**), mas **os relatórios ficam**.
**Requisitos:** não há `REQUIREMENTS.md` do app ainda; os critérios vêm de A-017 a A-033 e das telas `docs/app/ux/TELAS-*.md`.
**Depende de:** E1 (extrator completo) — já concluído; aparelho Redmi conectado via adb (ação do PO, ver `docs/GUIA-DO-PO.md` § Preparar o Android).
**Critério de saída da fase:** relatórios S-A1 a S-A8 escritos; decisões M0-D1 (PC), M0-D2 (TTS) e M0-D3 (destino do PDF) tomadas; `M0-ARQ` fechado com ADRs, `ARCHITECTURE.md` atualizado e planos M1–M6 em `docs/app/phases/`.
**Regra:** cada tarefa cabe em **uma sessão** no máximo. Método de medição e regras de corpus/licença: `docs/app/spikes/PROTOCOLO.md`.

**Ordem de execução recomendada:** S-A1 → S-A2 → S-A3 → S-A6 → S-A3-K01 → S-A3-K02 → S-A5 → S-A4 → S-A7 → S-A8. M0-D1, M0-D2 e M0-ARQ fecham depois dos spikes. S-A3-K03 depende do app-base e usa o protótipo validado no M0.

## Tarefas

### S-A1 · Toolchain e casca · `done`
- **Depende de:** nada (primeira tarefa).
- **Quem faz:** agente (projeto e build) + PO (conectar o Redmi por USB e liberar a depuração USB).
- **O que é:** projeto mínimo **Vite + TypeScript, sem biblioteca de UI**, com Capacitor; gerar o APK debug, instalar no Redmi por `adb` e abrir uma página que carrega `docs/app/ux/tokens.css` (temas visíveis). Medir **abertura a frio** (3 rodadas, mediana) e **anotar a versão do WebView** (`adb shell dumpsys webviewupdate`).
- **Onde fica o código:** `apps/spikes/s-a1-casca/`; relatório em `docs/app/spikes/S-A1-casca.md`.
- **Aceite:** o APK instala e abre no Redmi; números de abertura e a versão do WebView registrados no relatório; **lista dos processos do app no aparelho (incluindo o do WebView)**, tirada com `adb shell ps -A | Select-String <pacote>` filtrando também por `webview`, **e o comando exato que soma a memória** (`PROTOCOLO.md` §2: um `dumpsys meminfo <pid>` por PID somados) **validado com um PDF aberto no app** — o relatório mostra os PIDs, o `TOTAL PSS` de cada um e a soma; `pnpm verify` continua verde (o spike não toca em `packages/`).

### S-A2 · Render do PDF no WebView · `done`
- **Depende de:** S-A1.
- **Quem faz:** agente (build e medição) + PO (copiar o PDF privado de imagens ao aparelho, pelo id do manifest, e confirmar os critérios).
- **O que é:** PDF.js **na versão pinada do extrator** (`pdfjs-dist` 6.4.299, ADR-015/027) em **Web Worker** (ADR-021); rolagem vertical contínua com **só a página visível e as vizinhas renderizadas**, teto de pixels, versão em **baixa resolução primeiro**.
- **PDFs:** o público mais pesado (`n2-en-arxiv-phobos`) e um livro longo público (`n1-en-rebus`); para a **rolagem de 100 páginas** usar o privado **`n5-pt-astrofisica` (319 páginas, escaneado)** — **escolhido pelo PO em 2026-12-02** (alternativa era `n1-en-lostworld`, 228); **`n2-en-astrofisica` (14 páginas)** entra **só no pior caso de uma página** (é o PDF que estoura memória, S4).
- **Entrega do PDF ao worker — comparar as duas formas:** (1) **arquivo inteiro lido pela ponte do Capacitor** (um `ArrayBuffer` só) contra (2) **URL local via `Capacitor.convertFileSrc`** com o PDF.js lendo **em partes** (`rangeChunkSize`), verificando antes se o servidor local aceita **Range** (cabeçalho `Accept-Ranges` na resposta). Registrar, das duas: 1ª página, pico de memória e se o Range funcionou.
- **Medir:** **1ª página**, **ms por página**, **quadros lentos na rolagem**, **pico de memória rolando 100 páginas** (PROTOCOLO §2), **zoom com pinça** e a **1ª página com a camada de texto ligada** — consumo de memória e quadros também nos dois últimos casos.
- **Critérios — CONFIRMADOS pelo PO em 2026-12-02:** 1ª página até **2 s**; pico até **450 MB** no PDF de imagens; **LIMITE: 95% dos quadros abaixo de 50 ms — não atingir reprova o spike**; **META: 95% dos quadros abaixo de 34 ms — só registrar, não reprova**; se o pico passar de **600 MB** ou houver travadas acima de **200 ms** recorrentes → acionar o **plano B** da A-033 (só o visualizador vira componente nativo).
- **Onde fica o código:** `apps/spikes/s-a2-pdf/`; relatório em `docs/app/spikes/S-A2-render-pdf.md`.
- **Aceite:** relatório com os 4 números (mediana e pior das 3 — PROTOCOLO §3) contra cada critério; veredito passou/não passou em que o **LIMITE reprova** e a **META só é registrada**; comparação das duas formas de entrega do PDF com o veredito do Range; decisão proposta.

### S-A3 · Seleção de texto nativa · `done`
- **Depende de:** S-A2.
- **Quem faz:** agente + PO (20 seleções de teste manuais no aparelho).
- **O que é:** sobre o S-A2, ligar a **camada de texto** do PDF.js; seleção por **pressão longa**; confirmar **alças e menu nativo** do Android; ler **texto, página e retângulos** da seleção (normalizados: **pontos PDF, origem no topo-esquerdo**) via `Range` e eventos de seleção; a **barra de baixo** (A-018) aparece e some com a seleção. Testar com **zoom** e com **seleção que atravessa página** (só registrar o comportamento — decisão fica em OPEN-QUESTIONS).
- **Onde fica o código:** `apps/spikes/s-a3-selecao/`; relatório em `docs/app/spikes/S-A3-selecao.md`.
- **Aceite:** página, retângulos e texto corretos em **20 seleções de teste** (checklist do PO); a barra não compete com o menu do sistema; comportamento do zoom e da página cruzada registrado.

### S-A3-K01 · Desenho e zoom do PDF em Kotlin · `done`
- **Depende de:** S-A3, A-036 e A-042. Segue a visualização de `ux/TELAS-leitor-pdf.md`.
- **Objetivo:** protótipo Android isolado, sem WebView, para comparar com o S-A3.
- **Passos:** abrir pelo seletor do Android; desenhar páginas visíveis e vizinhas fora da interface; limitar imagens e memória; rolar e aplicar pinça ancorada com teto de 4×; medir no Redmi.
- **Aceite:** APK instala e abre PDF local; páginas proporcionais e rolagem contínua; pinça rápida iniciada em 1× e 2× estabiliza em 4× ao ultrapassar o limite; voltar a 1× funciona; registrar quadros, memória e tamanho do APK com método reproduzível.
- **Fora de escopo:** seleção, painel, integração ao app e OCR. Testes de gesto no aparelho; S-A3 original disponível para comparação.
- [x] Protótipo instalado, arquivo aberto pelo seletor, pinça e rolagem verificadas nos dois PDFs e métricas registradas no relatório S-A3.

### S-A3-K02 · Seleção no visualizador Kotlin · `done`
- **Depende de:** S-A3-K01. Medir a API de seleção do Android e definir a compatibilidade de versões.
- **Aceite:** pressão longa, alças e Copiar; página, texto e retângulos na convenção do S-A3; no Redmi, destaque e texto permanecem corretos ao pinçar, soltar e rolar. Incluir PDF escaneado sem camada de texto.
- **Fora de escopo:** integrar o painel ou mudar OCR.
- [x] Seleção e cópia verificadas no Redmi com PDF público e PDF de imagem. Compatibilidade registrada na A-043.

### S-A3-K03 · Integrar o visualizador de PDF ao app · `todo` após M0
- **Depende de:** S-A3-K02 e da arquitetura do app. Reusar painel, notas e ações existentes pela ponte de seleção; definir tratamento seguro de arquivos externos.
- **Aceite:** comparar os mesmos PDFs e gestos no Redmi com S-A3; painel recebe a mesma seleção; modos de leitura e recursos fora do visualizador seguem pelo caminho atual.
- **Fora de escopo:** decidir OCR em lote, reescrever outras telas ou alterar o esquema.

### S-A4 · Extrator no aparelho · `done`
- **Depende de:** S-A1 (worker e toolchain do S-A2 ajudam, mas o extrator é separado).
- **Quem faz:** agente.
- **O que é:** rodar o **extrator completo** (`@pagepace/extractor`, leitura de `packages/` sem modificá-lo) no WebView em Web Worker, com **PDFs públicos**, importando pelo **seletor de arquivos do Capacitor**. Medir **ms por página** e **pico de memória** (adb) do pipeline inteiro, do **streaming**, do **cache** e do **tamanho do `Book`**.
- **Onde fica o código:** `apps/spikes/s-a4-extrator/`; relatório em `docs/app/spikes/S-A4-extrator.md`.
- **Aceite:** dentro dos orçamentos do extrator (**150 ms/página** e **300 MB**, ARCHITECTURE decisão 8 + ADR-092) **ou desvio registrado** com número e causa; **teste combinado** — PDF rolando (S-A2) **com a extração rodando ao fundo** — medido com o **pico somado dos processos** (PROTOCOLO §2), comparado aos mesmos 300 MB.

- [x] **Resultado (2026-12-07):** Rebus 32,3 ms/página e 328,2 MB por etapas. Phobos 373,7 ms/página e 512,4 MB em WebView recém-aberto. Com Phobos rolando e extraindo, pico somado de 633,8 MB durante a sobreposição. Desvios e causas em `spikes/S-A4-extrator.md` e A-045.

### S-A5 · Armazenamento · `done`
- **Depende de:** S-A1.
- **Quem faz:** agente (bench) + PO (escolher entre as opções após o relatório).
- **O que é:** **SQLite** (plugin Capacitor **mantido** e de **licença permitida** — ADR-006) contra **IndexedDB**, com dados realistas: **200 livros** (`Book` de 1 MB e de 5 MB), **5.000 anotações** e **300.000 caixas de OCR**; medir **escrita**, **leitura**, **busca no texto das notas** (com e sem **FTS5**, se o plugin tiver) e **filtro por tags**.
- **Onde fica o código:** `apps/spikes/s-a5-banco/`; relatório em `docs/app/spikes/S-A5-armazenamento.md`.
- **Aceite:** busca e filtro **abaixo de 100 ms** com 5.000 anotações; **o relatório diz se o plugin tem FTS5 e traz o tempo da busca textual nas notas com e sem FTS5**; escolha registrada com **licença**, **versão exata** e **estado de manutenção** do plugin (ou do caminho IndexedDB); atualiza A-031.

- **Resultado (2026-12-07):** SQLite passou no Redmi e foi escolhido pelo PO (opção 1A, A-031). O conteúdo completo dos livros fica em cache local.

### S-A6 · OCR no aparelho · `done`
- **Depende de:** S-A1.
- **Quem faz:** agente (medição) + PO (levar o scan ao aparelho, pelo id do manifest).
- **O que é:** **tesseract.js** no WebView, **por página**, idiomas `por`+`eng`, modelo `best_int` (decisão ADR-094); medir **tempo por página**, **memória** (adb), **comportamento com a tela apagada e o app em segundo plano**, **tamanho e empacotamento dos `.traineddata`** (sem CDN). Estimar — **só pesquisa, sem construir** — o **Tesseract nativo via Kotlin** (licença Apache-2.0, tamanho, integração).
- **Onde fica o código:** `apps/spikes/s-a6-ocr/`; relatório em `docs/app/spikes/S-A6-ocr.md`.
- **Aceite:** tempo medido em **3 páginas de um scan** (mediana e pior das 3 — PROTOCOLO §3), nas **duas configurações de bateria do HyperOS** (padrão e "sem restrições", com o que o PO precisou configurar anotado — PROTOLO §3); **teste combinado** — PDF rolando (S-A2) **com o OCR rodando ao fundo** — com **pico somado dos processos** (PROTOCOLO §2); e **decisão explícita** se o WASM no WebView basta ou se o plano B nativo entra no plano.

### S-A7 · Jitter do leitor dinâmico e biblioteca de UI · `done`
- **Depende de:** S-A1.
- **Quem faz:** agente (implementa e mede) + PO (escolhe a biblioteca após o relatório).
- **O que é:** o layout de `docs/app/ux/TELAS-leitor-dinamico.md` em **HTML, CSS e TypeScript puros**; palavra por palavra a **300, 500, 800 e 1000 ppm por 2 minutos**; medir o **desvio do temporizador** (média e p95), **quadros perdidos** e se a **palavra atual fica no centro** (DESIGN §8). Medir também **bundle** e **tempo de montagem** com cada candidata de biblioteca de UI — **nenhuma, Preact, Solid, Svelte** — e **propor a escolha** (A-033 deixou em aberto; decisão por medição).
- **Onde fica o código:** `apps/spikes/s-a7-dinamico/`; relatório em `docs/app/spikes/S-A7-jitter.md`.
- **Aceite:** **desvio acumulado menor que 1%** em 2 minutos a **800 ppm**; **p95 do desvio por palavra de no máximo 1 quadro** da taxa de atualização medida (o relatório explica a conta: **a 60 Hz um quadro vale 16,7 ms ≈ 22% dos 75 ms** do intervalo de uma palavra a 800 ppm); **nenhum quadro acima de 50 ms**; tabela (máx. 4 colunas) de bundle/montagem das 4 candidatas e escolha proposta.
- **[x] Resultado (2026-12-07):** no Redmi, a 800 palavras/min, 0,0037% de desvio acumulado, p95 de 8,6 ms para quadros de 16,7 ms e pior quadro de 33,4 ms. As quatro velocidades e montagens estão no relatório. O PO escolheu começar sem biblioteca (1A, A-047).

### S-A8 · Integração Android · `done`
- **Depende de:** S-A2, S-A3, S-A6 (cada item usa o que aquele spike deixou pronto).
- **Quem faz:** agente (testa e classifica) + PO (testes manuais de "Abrir com", compartilhar e TTS no aparelho).
- **O que é:** (a) **excluir a borda direita do gesto de voltar** para a alça do PDF (CSS/JS; se não der, plugin Kotlin mínimo com `setSystemGestureExclusionRects`); (b) **botão voltar**; (c) **barra de status e tela cheia**; (d) **"Abrir com"** e **compartilhar PDF** importando para a biblioteca; (e) **seletor de arquivos com permissão persistente**, testando também as duas formas de ter o arquivo — **copiar para o armazenamento do app ou só referenciar o original** (custo de espaço para bibliotecas grandes; OPEN-QUESTIONS 13, decisão registrada na **M0-D3**); (f) **TTS: eventos por palavra** (Web Speech API **contra** plugin de TTS do Android); (g) **serviço em segundo plano para o OCR**.
- **Onde fica o código:** `apps/spikes/s-a8-android/`; relatório em `docs/app/spikes/S-A8-integracao.md`.
- **Aceite:** **lista objetiva** do que **exige Kotlin** (com **estimativa de linhas** por item, para a A-033) e do que **não exige**; itens (a)–(g) todos testados ou explicitamente marcados como não testados.
- [x] Relatório com os sete itens, as estimativas para A-033 e os resultados dos testes manuais no Redmi em [S-A8 — Integração no Android](../spikes/S-A8-integracao.md).

### M0-D1 · Decisão do PC · `done`
- **Depende de:** S-A4, S-A5, S-A6 (o que o app realmente usa: SQLite, arquivos, OCR).
- **Quem faz:** agente (analisa e propõe com critérios) + PO (decide).
- **O que é:** decidir **site (PWA) contra programa local** (por exemplo Tauri ou Electron) — **só a decisão e os critérios**, sem implementar.
- **Onde fica:** entrada em `docs/app/DECISIONS.md` (nova ADR) + nota no relatório `docs/app/spikes/M0-D1-pc.md`.
- **Aceite:** ADR escrita com alternativas, critérios e consequências; OPEN-QUESTIONS 1 respondida.
- [x] **Resultado (2026-12-08):** o PO escolheu 1B, programa local para Windows (A-053). Tauri é o primeiro candidato para avaliação no M5.

### M0-D2 · Decisão de TTS · `done`
- **Depende de:** S-A8(f).
- **Quem faz:** agente (propõe) + PO (decide).
- **O que é:** decidir o motor de voz a partir do comparativo Web Speech × plugin de TTS do Android medido no S-A8(f) (padrão, timing por palavra, voz offline).
- **Onde fica:** ADR em `docs/app/DECISIONS.md` + nota em `docs/app/spikes/M0-D2-tts.md`.
- **Aceite:** ADR com a escolha e o porquê; OPEN-QUESTIONS 3 respondida.
- [x] **Resultado (2026-12-08):** voz padrão do Android (A-055) pela condição da opção 2B. As variantes testadas do Kokoro reduziram o custo, mas ainda ficaram abaixo da velocidade de reprodução no Redmi. Pergunta 3 respondida.

### M0-D3 · Destino do PDF importado (copiar × referenciar) · `done`
- **Depende de:** S-A5 (custo de espaço do armazenamento), S-A8(e) (permissão persistente de leitura).
- **Quem faz:** agente (propõe com números) + PO (decide).
- **O que é:** decidir **copiar o PDF para o armazenamento do app ou só referenciar o arquivo de origem**, com o **custo de espaço para bibliotecas grandes** (uma biblioteca de 1.000 livros de 10 MB: 10 GB copiando × 0 GB referenciando) e as consequências de cada caminho (arquivo que some do original, permissão que o Android pode revogar, espaço livre no aparelho).
- **Onde fica:** entrada em `docs/app/DECISIONS.md` (nova ADR) + nota em `docs/app/spikes/M0-D3-pdf-destino.md`.
- **Aceite:** ADR com alternativas, custo de espaço e consequências; OPEN-QUESTIONS 13 respondida.
- [x] **Resultado:** o PO escolheu 1A, guardar uma cópia no PagePace. Comparação em A-056 e no relatório. Pergunta 13 respondida.

### M0-ARQ · Arquitetura final e planos M1–M6 · `done`
- **Depende de:** S-A1 a S-A8, M0-D1, M0-D2, M0-D3.
- **Quem faz:** agente + PO (revisão).
- **O que é:** consolidar — **ADRs finais** do M0 em `docs/app/DECISIONS.md`; **`docs/app/ARCHITECTURE.md` atualizado** (camadas, linguagens e fronteiras, plano B, armazenamento escolhido); **planos de fase M1 a M6** em `docs/app/phases/` no formato de `docs/templates/PHASE.md`/`TASK.md`, com tarefas atômicas que **citam `DESIGN.md` e `TELAS-*.md`**.
- **Onde fica:** os arquivos acima; ROADMAP.md só muda se a decisão mudar o marco.
- **Aceite:** `pnpm verify` verde; todo relatório S-A* existe; nenhuma OPEN-QUESTIONS do M0 (1, 2, 3, 11, 12, 13) aberta; cada fase M1–M6 tem critério de saída mensurável.
- [x] A-057/A-058, arquitetura, planos M1–M6 com critérios mensuráveis e README da raiz atualizados. Relatórios S-A1 a S-A8 presentes e perguntas do M0 fechadas.

## Checklist manual do PO ao fim da fase
- [ ] Li os relatórios S-A1 a S-A8 e concordo com as decisões propostas.
- [x] Os critérios do S-A2 (2 s / 450 MB / LIMITE 95% < 50 ms / META 95% < 34 ms / plano B 600 MB) estão confirmados — **confirmados pelo PO em 2026-12-02**.
- [x] Escolhi o armazenamento (S-A5, A-031).
- [x] Escolhi a biblioteca de UI (S-A7, opção 1A: começar sem biblioteca).
- [x] O repositório passou em `pnpm check:no-pdf`.

## Riscos
- S-A2 reprova no Redmi → plano B da A-033 (só o visualizador nativo); o resto do plano segue.
- Plugin de SQLite sem manutenção ou com licença proibida → S-A5 cai para IndexedDB com o mesmo bench.
- WebView do aparelho velha demais para alguma API → registrar a versão no S-A1 e ajustar escopo, não inventar fallback.
