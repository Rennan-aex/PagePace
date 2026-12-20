# Decisões do app

## Tomadas
| # | Decisão |
|---|---|
| A-001 | Nome: **PagePace** (verificar disponibilidade em Play Store/domínio/marca antes do lançamento) |
| A-002 | Stack: TypeScript e Capacitor no Android, com núcleo independente de UI. A-053 define o formato para PC. |
| A-003 | Reflow em todas as telas; PDF nunca exibido (exceto "ver original" na correção) — **revogada em parte por A-017** (a leitura padrão exibe o PDF) |
| A-004 | Leitura dinâmica: trechos frase/parágrafo/página; padrão parágrafo (**trocado para Frase pela A-084 e de volta para Parágrafo pela A-086**); 400 ppm; pausa ao fim do trecho |
| A-005 | Fim de parágrafo vem da estrutura; fim de frase do segmentador; "página" é a do PagePace |
| A-006 | Ritmo proporcional ao tamanho da palavra e à pontuação; pontuação junto da palavra |
| A-007 | ORP no palavra-por-palavra; Bionic só no pacer/normal e opcional — **Bionic revogado por A-032** |
| A-008 | Chunking multi-palavra descartado |
| A-009 | Ao voltar: recomeça o trecho (padrão); palavra exata é opção |
| A-010 | Temas: sistema, claro, escuro, midnight |
| A-011 | Aba de anotações com navegação ao trecho; exportação em Markdown |
| A-012 | PC com 2 páginas reconstruídas (configurável para 1); celular com subpáginas e indicador página/subpágina — **revogada em parte por A-017** (a leitura padrão exibe o PDF original) |
| A-013 | TTS padrão do dispositivo. A-055 confirma a voz padrão no Android após comparar com Kokoro. |
| A-014 | Anotações/marcações salvas imediatamente |
| A-015 | Modo dinâmico pula não textual e notas; acessíveis no modo normal |
| A-016 | Dois estados na biblioteca (ADR-018/019 do extrator, 2026-10-04): **"sem texto: aguardando OCR"** (não abre) × **"texto de OCR embutido: leitura com aviso"** (abre, com aviso de que o texto pode ter erros) — o estado de espera mudou em **A-020** (o OCR começa sozinho na importação e dá para ler as páginas prontas) |
| A-017 | **Leitura padrão é o PDF original.** Decisão: a leitura padrão renderiza o PDF original (PDF.js, Web Worker), rolagem vertical contínua. Revoga A-003 (PDF nunca exibido) e A-012 (páginas reconstruídas) para a leitura padrão; no extrator, revoga em parte o ADR-003. Motivo: livros de RPG e de layout pesado perdem tudo na recriação; centraliza toda a leitura no app. Consequência: renderização só das páginas visíveis, teto de resolução, liberar páginas fora da tela (memória medida no Redmi). O extrator segue servindo leitura dinâmica, Dinâmico por trecho e Notas. |
| A-018 | **Seleção nativa + barra inferior própria.** Decisão: a seleção de texto é a nativa do Android (alças e Copiar do sistema). Ao haver seleção, uma barra própria sobe de baixo com Destacar, Nota e Dinâmico e some ao terminar. Motivo: não competir com o menu do sistema e deixar claro o que é nosso. Destacar sempre abre o seletor de estilo e cor (nunca aplica direto). |
| A-019 | **Anotações ancoradas no PDF.** Decisão: destaque e nota guardam página, retângulos normalizados (pontos PDF, origem no topo-esquerdo, página sem rotação), texto citado, estilo, cor, texto da nota, criação e edição. Novo tipo `Annotation` no `@pagepace/schema` (versão menor 1.3.0), com `Anchor` opcional para o leitor dinâmico. Nota tem destaque mais sublinhado pontilhado. "Ir para o trecho" abre a página, centraliza o trecho e o destaque pisca uma vez. |
| A-020 | **OCR automático e essencial.** Decisão: PDF sem texto inicia OCR sozinho na importação (português e inglês). Pode-se ler enquanto processa; sem nenhuma página pronta, aviso "Aguarde um momento". OCR sobe de "extra" (M6) para marco próprio (M4). Card mostra "Processando texto · página X de Y"; quando termina vira "Progresso de leitura". Seleção em PDF escaneado só depois do OCR (camada de texto invisível a partir das caixas por palavra, que precisam ser persistidas). |
| A-021 | **Título e autor definidos pela pessoa.** Decisão: ao importar, diálogo "Título" com sugestão (metadados do PDF se parecerem um título; senão o nome do arquivo limpo), autor opcional e tags. Cancelar na importação remove o livro da biblioteca (o arquivo no aparelho continua). Renomear reabre o mesmo diálogo. Vários arquivos: importa todos com a sugestão e avisa. Título e autor vivem no registro da biblioteca, fora do `Book`. Configuração "Perguntar o título ao importar" (ligada). |
| A-022 | **Tags, busca, filtros e ordenação.** Decisão: várias tags por livro, criadas pela pessoa (sugestões na primeira importação: Livro, Artigo, Documento). Filtro: tags combinam (todas as selecionadas), status (Lendo, Não iniciados, Concluídos) é um por vez, busca em título, autor e tag; ordenar por Recentes, Título ou Progresso. Tudo atrás de uma lupa; o painel desce de trás do cabeçalho. Com o painel fechado, o filtro vale e a linha do topo mostra "N de M · Limpar". Etiqueta de tag (primeira) no canto da capa. |
| A-023 | **Temas Dia, Tarde, Noite e Meia-noite.** Decisão: quatro paletas (nomes traduzíveis), valores em `tokens.css`, cores só por token. Meia-noite é preto puro (OLED). "Reduzir efeitos" volta ao visual simples sem desligar blur nem prévias animadas. Contraste mínimo 4,5:1, verificado no CI. |
| A-024 | **Regra do ornamento.** Decisão: curvas de nível (SVG gerado de um relevo suave) só em cabeçalho, telas vazias e primeiro uso, tom sobre tom (até 1,25:1) com uma camada âmbar suave. Nunca atrás de texto de leitura, nunca em tela de leitura, nunca na Meia-noite. Proibidos halftone, sombras, estrelas e ondas. |
| A-025 | **Menus, diálogos e texto que não cabe.** Decisão: menus sempre estilizados. Diálogos centrais; popover ancorado só para o ⋮ do livro, o ⋮ do PDF e ordenar. Botão cujo texto não cabe vira botões empilhados na largura toda; valor longo em Detalhes usa marquee; listas usam reticências. Textos vêm do catálogo i18n. |
| A-026 | **Leitor dinâmico.** Decisão: palavra atual no centro, vizinhas esmaecidas (30% e 10%), topo (voltar, ajustes) e base (trilha com ⏮ e ⏭ de trecho, controles de 5 e 1 palavra, play). Play inicia contagem de 3 s na primeira vez da sessão, 1 s depois; barras deslizam para fora. Um toque pausa. Fim do trecho: padrão Parar (▶ vira próximo); opção Continuar. A barra de progresso é navegável (tocar ou arrastar muda de trecho). |
| A-027 | **Letra de foco.** Decisão: letra de foco desligada por padrão. Menu único na primeira leitura dinâmica (Palavra inteira ou Letra de foco, com prévia); depois só em Configurações. Global, vale para todos os livros. Velocidade, modo e tamanho do trecho são por livro (com padrão nas Configurações). |
| A-028 | **Dinâmico por trecho.** Decisão: o botão Dinâmico lê só o texto selecionado (limpo: junta hífen, normaliza aspas e espaços), sem depender do `Book`. Contagem configurável (0 a 3 s, padrão 1 s). Ao fim fica na última palavra; ▶ vira "Voltar ao PDF" (só a seta); ⏭ continua daqui no modo dinâmico (usa a precisão de bloco do `Book`). Não altera a posição salva. |
| A-029 | **Posição única.** Decisão: o progresso mostrado é página atual dividida pelo total, nos dois modos. Posição de retomada: página mais posição na página (PDF) ou trecho (dinâmico). Trocar de modo preserva o ponto. |
| A-030 | **Ícone e abertura.** Decisão: ícone em grade (108): 5 linhas de barras, altura 14, espaço 5, margem 9, larguras por linha 30/55, 52/33, 90, 26/59, 43/42, opacidade 40/60/100/60/40, creme sobre o gradiente; versão adaptativa com o bloco a 55%. Abertura do sistema: cor chapada e ícone no círculo. **Revogada em parte pela A-060:** a abertura própria foi removida. |
| A-031 | **Armazenamento (aceita em 2026-12-07, opção 1A).** SQLite para metadados da biblioteca, tags, anotações, posições e caixas de OCR. O `Book` completo fica em cache local. No Redmi, pior busca de 13,3 ms sem FTS5 e 6,5 ms com FTS5. Filtro de até 8,2 ms. IndexedDB chegou a 160,4 ms na busca. SQLite via `@capacitor-community/sqlite` 8.1.1 (MIT, versão publicada em 2026-08-06, A-044). Sem conta e sem nuvem. |
| A-032 | **O que sai do modo normal.** Decisão: régua de foco e Bionic saem do modo normal (não há linha reconstruída). Voz (TTS) fica atrelada à leitura dinâmica. A tela de correção do texto continua, depois do leitor, acessada pelo ⋮ do livro. |
| A-033 | **Linguagens do app.** Decisão: TypeScript para quase tudo (UI, leitor dinâmico, biblioteca, notas, banco e ponte com o extrator); HTML e CSS com `docs/app/ux/tokens.css` como fonte única de cores; SQL (SQLite); XML do Android (ícone, abertura, intents). Kotlin **só** em plugins Capacitor pequenos e **só** se um spike provar que precisa — candidatos: excluir a borda direita do gesto de voltar do Android, serviço de OCR em segundo plano, Tesseract nativo se o WASM do S-A6 for lento demais. Fora do plano: Flutter, React Native, app inteiro em Kotlin/Java, Swift e Rust (reavaliar só com medição). Plano B: se o leitor de PDF reprovar no S-A2, trocar **só o visualizador** por um componente nativo em Kotlin; o resto segue em TypeScript. |
| A-034 | **Dependências do spike S-A1 (auditoria PROTOCOLO §5.3).** Decisão: `apps/spikes/s-a1-casca/` instala `@capacitor/core` 9.0.0, `@capacitor/android` 9.0.0 e `@capacitor/cli` 9.0.0 (MIT; 368 KB / 436 KB / 1,0 MB), `vite` 8.4.1 (MIT; 2,5 MB) e `typescript` 5.9.3 (Apache-2.0; 23,6 MB) — todas pinadas em versão exata, auditadas **antes** de instalar, lockfile próprio dentro do spike (o `pnpm-lock.yaml` da raiz não muda); 117 pacotes no total. Build Android traz Gradle 9.8.2 e AGP (Apache-2.0, baixados pelo wrapper). Nenhuma biblioteca de UI. **2026-12-02 (OQ 14, opção 1A):** entra também `pdfjs-dist` 6.4.299 (Apache-2.0, ~33 MB descompactado — mesma versão pinada do extrator, ADR-015/027) para renderizar o PDF de amostra no spike e validar a soma de memória com o PDF aberto; worker do pdf.js carregado por Vite (`workerPort`). |
| A-035 | **Dependências do spike S-A2 (auditoria PROTOCOLO §5.3).** Decisão: `apps/spikes/s-a2-pdf/` instala `@capacitor/filesystem` **9.0.0** (MIT; 436 KB) para ler o PDF inteiro pela ponte na comparação com o Range — pinada em versão exata, auditada **antes** de instalar, lockfile próprio dentro do spike (o `pnpm-lock.yaml` da raiz não muda). Também no spike: `@capacitor/core` 9.0.0, `@capacitor/android` 9.0.0, `@capacitor/cli` 9.0.0 (MIT, A-034), `pdfjs-dist` 6.4.299 (Apache-2.0, A-034), `vite` 8.4.1 e `typescript` 5.9.3 (A-034); o projeto Android sai do `cap add android` com Gradle 9.8.2 e AGP (Apache-2.0). O relatório **S-A2** mediu as duas formas e propõe **Range como caminho único** (a ponte reprovou em tempo e memória); se o PO aceitar, vira ADR própria. |
| A-036 | **Teto de memória do leitor de PDF.** Decisão do PO em 2026-12-03 (OQ 15, opção 3A): aceitar **500 MB** como teto do leitor com PDF escaneado. Números do S-A2: rolagem de 100 páginas 472 MB (mediana) / 480 MB (pior), pior caso geral 589 MB; plano B da A-033 **não** acionado (nada acima de 600 MB, sem travadas ≥ 200 ms). Se uma medição futura passar de 500 MB, mitigar o cache de páginas/imagens do PDF.js e repetir a medição com os scripts do S-A2. |
| A-037 | **Range como caminho único para abrir o PDF.** Decisão do PO em 2026-12-03 (OQ 16, opção A): o app entrega o PDF ao worker **só** pelo caminho Range (URL local com `Capacitor.convertFileSrc` + `rangeChunkSize` do PDF.js); a ponte do Capacitor (ler o arquivo inteiro) **sai do app** e fica só como reserva documentada no spike `s-a2-pdf` (o `@capacitor/filesystem` continua no spike para a comparação). Números do S-A2: Range 646 ms / 323 MB × ponte 4483 ms / 564 MB. Fecha a proposta que a A-035 deixou em aberto. |
| A-038 | **Dependências do spike S-A6 (auditoria PROTOCOLO §5.3).** Decisão: `apps/spikes/s-a6-ocr/` instala `tesseract.js` **7.0.0** (Apache-2.0; 1,4 MB), `tesseract.js-core` **7.0.0** (Apache-2.0; 45,3 MB descompactado — só o `tesseract-core-simd-lstm.wasm.js` sai no APK), `@tesseract.js-data/eng` **1.0.0** e `@tesseract.js-data/por` **1.0.0** (MIT; 13,9 MB e 8,1 MB instalados — só os `4.0.0_best_int` saem no APK) e os transitivos `idb-keyval` 6.3.0 (Apache-2.0; 56 KB) e `wasm-feature-detect` 1.10.1 (Apache-2.0) — todas pinadas em versão exata, auditadas **antes** de instalar, lockfile próprio dentro do spike (o `pnpm-lock.yaml` da raiz não muda). Nada de CDN em runtime (ADR-094): worker, core e modelos entram como assets locais do APK; os `.traineddata.gz` do npm são **descompactados no build** porque o AGP descompacta `.gz` dentro de `assets/` e remove a extensão (medido no S-A6: hash igual ao do `gunzip`). |
| A-039 | **OCR no aparelho (proposta do spike S-A6).** Decisão proposta: manter o **tesseract.js em WASM** no WebView para o OCR em lote da importação (A-020); **Tesseract nativo em Kotlin não entra** — o gatilho da A-033 continua fechado. Números do Redmi: mediana **19.007 ms/página** (pior 29.952) na configuração padrão × **18.384** (pior 28.430) em "sem restrições" (duas rodadas completas, 0 erros), ~**60–80 min** por livro de 319 páginas (estimativa a partir das páginas medidas); memória ociosa **329 MB** sem OCR e **404 MB** com o worker residente, pico **477 MB** e combinado com rolagem **587,6 MB** (abaixo dos 600 da A-036); APK **+5,93 MB** (5,91 MB de assets do OCR). Reabrir o nativo (`Tesseract4Android`, Apache-2.0, AAR ~12,2 MB) só se o PO rejeitar o tempo de importação, se precisar rodar **de verdade** em segundo plano (aí junto com o serviço do S-A8) ou se passar de 600 MB. Antes de qualquer código nativo: escala 1 do OCR (−26% de tempo, mesmo texto) e pular páginas sem texto. Com o app em **segundo plano (HOME)** o Android congela o OCR; com a **tela apagada** ele continua. |
| A-040 | **Zoom do leitor sem piscar e com âncora na pinça (correção do S-A3, 2026-12-06).** Relato do PO: a página piscava e refazia o texto aos pedaços na troca de zoom, a pinça ampliava a partir do topo-centro da página (a tela pulava) e o destaque da seleção ficava deslocado depois do zoom. **Alternativas:** A) continuar limpando o canvas no início de cada render (1 canvas por página, quadro vazio + repintura progressiva — era isso que piscava); B) pintar numa camada oculta e só trocar quando o render termina (mais 1 canvas oculto por página, liberado logo depois da troca). **Decisão:** B, somada a cancelar de uma vez todos os renders e o texto do slot no commit (novo `cancel()`, que **não** apaga o canvas visível) e a ancorar a pinça no ponto sob os dedos (origem do `transform` no ponto inicial do gesto; `scroll' = âncora × (z1/z0 − 1) + scroll`; o botão `zoom 2` segue ancorando no centro da tela). **Consequências:** texto e destaque ficam sempre na mesma escala (deslocamento medido ≤ 0,03 pt), 0 quadros em branco (242 amostras em `n5`), commit com mediana 16,7 ms / pior 83,5 ms / 0 quadros > 200 ms, e `verify-selection.mjs` 32/32 no Redmi. Revisar se a memória passar de 500 MB (A-036); o spike **S-A2** tem os mesmos 4 bugs e não foi tocado. |
| A-041 | **Zoom até 4× e camada de texto que acompanha o zoom sem recriar (2ª correção do S-A3, 2026-12-06).** Relato do PO: o zoom ainda travava, a seleção saía desalinhada depois do zoom (o destaque cobria parte de outra palavra) e o OCR de 19 s/página (~110 min em 350 páginas) parece inviável. **Respostas do PO:** **1A** — o teto do zoom sobe de 3× para **4×**; **2A** — a viabilidade do OCR em lote fica para o **M4**, medindo antes escala 1 (−26%) e pular páginas sem texto (a A-039 segue aberta); **3A** — TypeScript×Kotlin só depois dessas medições. **Alternativas técnicas:** A) recriar a camada no zoom e só sincronizar a escala (medido: ~220 ms num único quadro, pelo re-layout de 1681 spans); B) congelar a caixa da `.textLayer` na escala da construção e aplicar o zoom num `scale()` (posições em % e fonte acompanham o canvas **sem** re-layout, e a seleção sobrevive). **Decisão:** B, com guarda de geração no `renderText` (render cancelado no meio não reescreve a camada) e clamp da pinça em 4 (`viewer.ts`). **Números no Redmi (3 rodadas por cenário):** **0 quadros > 200 ms** em pinça 2×, 3× e comando 4× (baseline reprovava: pior 200–217 ms), p95 50–67 ms, pior quadro 134 ms, PSS 389 MB; `verify-selection.mjs` **47/47** (7 testes novos já vermelhos antes do fix) e a sonda `probe-text-sync.mjs` OK nos 3 momentos (dentro da repintagem e em repouso). Revisar se a memória passar de 500 MB (A-036). |

> A-017 a A-032: formato curto (até 12 linhas cada), estado *accepted* (salvo indicação), data 2026-11; origem `docs/app/ux/ADRS-UX.md`. A-003 e A-012 trazem a marca de revogação em parte (A-017) e A-007 a do Bionic (A-032), sempre depois do texto original. A-033 (2026-12, linguagens do app) segue o mesmo formato. A-034 (2026-12, dependências do spike S-A1) é auditoria exigida pelo PROTOCOLO §5.3. A-035 (2026-12, dependências do spike S-A2) idem. A-036 (2026-12, teto de memória do leitor) fecha a OQ 15 com resposta do PO. A-037 (2026-12, Range como caminho único) fecha a OQ 16 com resposta do PO. A-038 (2026-12, dependências do spike S-A6) é auditoria exigida pelo PROTOCOLO §5.3. A-039 (2026-12, OCR no aparelho) é a proposta do S-A6, aguardando o PO. A-040 (2026-12, zoom do leitor sem piscar e com âncora na pinça) é a correção do S-A3. A-041 (2026-12, zoom até 4× e camada de texto por `transform`) é a 2ª correção do S-A3 e traz as respostas 1A, 2A e 3A do PO.

### A-042 · Visualizador do PDF em Kotlin · aceita · 2026-12-06

**Contexto:** após rodadas de correção no Redmi, a pinça rápida ainda trava, pode parar abaixo de 4× e deixa destaque e texto do painel fora de sincronia.
**Alternativas:** A) manter o visualizador em TypeScript; B) reescrever o leitor inteiro; C) substituir somente o visualizador do PDF.
**Decisão (PO, C):** acionar o plano de A-033 só para o PDF padrão no Android (revisa a implementação de A-017 e a condição de A-041). Isolar o protótipo e preservar o S-A3 em TypeScript para comparação.
**Escopo:** Kotlin desenha o PDF e é responsável pelo zoom e pela futura seleção. Modos de leitura, painel, notas, biblioteca, extrator e contrato permanecem em TypeScript. A-039 continua proposta; OCR em lote fica para M4.
**Primeira etapa:** usar o PdfRenderer do Android em vez de adicionar uma biblioteca de PDF. Reutilizar o AGP 9.4.1 e Gradle 9.8.2 já usados no S-A3; Kotlin embutido no AGP (stdlib Apache-2.0), somente para Android. Medir APK, memória e quadros no Redmi.
**Limite:** a troca no app exige equivalência de seleção (página, texto e retângulos), pinça rápida validada e medição comparável. Definir compatibilidade da seleção e isolamento de PDFs não confiáveis antes da integração.

### A-043 · Seleção Kotlin em coordenadas da página · aceita · 2026-12-07

**Contexto** A seleção precisa acompanhar a página durante zoom e rolagem e servir à futura integração.
**Alternativas** Usar a seleção do `PdfRenderer` do Android 15 ou ampliar a cobertura do protótipo com `PdfRendererPreV` (extensão 13) e validar em outros aparelhos.
**Decisão** Usar `PdfRenderer.Page.selectContent` a partir do Android 15 (API 35). Guardar página de base 1, texto e retângulos em pontos PDF com origem no topo esquerdo. Calcular a posição do destaque e das alças com a mesma escala aplicada à página.
**Consequências** O Android 8 a 14 segue com visualização. S-A3-K03 deve revisar a compatibilidade antes da integração. No Redmi (Android 15), a seleção por ponto devolveu extremidades sem índice, então as alças usam o ponto devolvido quando o índice não está disponível.

### A-044 · Dependências do comparativo de armazenamento · aceita · 2026-12-07

**Contexto** S-A5 compara bancos locais no WebView e no Android.
**Decisão** Usar IndexedDB sem biblioteca e `@capacitor-community/sqlite` 8.1.1 (MIT, 2,03 MB descompactado, versão de 2026-08-06) com SQLCipher Android 4.17.0 (licença do tipo BSD). O plugin liga o WebView ao banco nativo.
**Consequências** Versões fixas e dependências isoladas no protótipo. Capacitor 9.0.0 e Vite 8.4.1 (MIT) seguem A-034. A escolha do banco do app fica em A-031.

### A-045 · Medição concorrente do extrator no Android · aceita · 2026-12-07

**Contexto** A S-A4 mede a extração completa no WebView, com orçamento de 150 ms/página e 300 MB de memória somada.
**Decisão** Usar o seletor do Capacitor e um adaptador sem DOM do PDF.js no worker do spike. Reusar o visualizador do S-A2 com o arquivo escolhido e usar IndexedDB como armazenamento do cache de teste. As versões do S-A2 seguem A-034 e A-035.
**Resultado** Phobos por etapas: 373,7 ms/página e 512,4 MB sozinho, 422,4 ms/página e 633,8 MB junto da rolagem. Rebus por etapas: 32,3 ms/página e 328,2 MB. O cache persistido de Phobos teve pico de 245 MB.
**Consequências** Tratar a concorrência como pendente de nova medição na integração com o visualizador Kotlin da A-042. O resultado mede a combinação com PDF.js e mantém o teto de 300 MB. OCR em lote segue para M4.

### A-046 · Comparativo de interface da S-A7 · aceita para o protótipo · 2026-12-07

**Contexto** Medir o custo de montar a mesma interface no WebView do Android.
**Decisão** Isolar no protótipo Preact 10.29.4 (1,56 MB), Solid 1.9.20 (1,08 MB) e Svelte 5.56.4 (2,87 MB), todos MIT e com tamanhos descompactados do registro npm. Preact e Solid têm saída para navegador. Svelte compila a interface para JavaScript de navegador. Vite 8.4.1 (MIT, 2,58 MB) segue A-034.
**Consequências** Versões fixas e lockfile próprio. O pacote de teste Android reutiliza a casca Capacitor 9.0.0 (MIT, A-034). A montagem sem biblioteca serve de referência. A escolha da biblioteca do app fica com o PO após a medição.

### A-047 · Biblioteca de interface do app · aceita · 2026-12-07

**Contexto** No Redmi, a S-A7 passou a 800 palavras/min. Na rodada que embasou a escolha, as quatro montagens da tela parada tiveram medianas de 5,1 a 5,8 ms e p95 de 11,2 a 13,6 ms.
**Decisão** O PO escolheu 1A na pergunta 12. O app começa com HTML, CSS e TypeScript sem biblioteca de interface. A referência empatou com Solid na mediana da montagem e teve o menor pacote compactado.
**Consequências** Preact, Solid e Svelte ficam só no comparativo do protótipo. O teste cobre uma tela estática. Resultados e limites em `spikes/S-A7-jitter.md`.

### A-048 · Tela cheia durante a leitura dinâmica no Android · aceita · 2026-12-07

**Contexto** O PO pediu que só a palavra apareça durante a leitura.
**Decisão** Usar `SystemBars`, disponível no Capacitor já instalado, para ocultar as barras do Android durante a contagem, antes da primeira palavra. A pausa e a saída da tela restauram as barras. Os controles respeitam as áreas reservadas nas bordas quando as barras estão visíveis.
**Consequências** O protótipo preserva o centro com a tela inteira disponível. O Android ainda permite revelar as barras por gestos do sistema. [Capacitor](https://capacitorjs.com/docs/v8/apis/system-bars) · [Android](https://developer.android.com/develop/ui/views/layout/immersive).

### A-049 · Contexto e controles do leitor dinâmico pausado · aceita · 2026-12-07

**Contexto** O PO pediu palavras do mesmo tamanho com o esmaecimento partindo do centro, ícones alinhados nos botões e mais espaço abaixo dos controles.
**Decisão** Usar 40 px em todas as palavras no tamanho padrão. As vizinhas imediatas nas quatro direções ficam a 30% de opacidade e as demais a 10%. Usar ícones centrados, botão de reprodução circular de 52 dp e margem inferior de 20 dp além da área reservada pelo Android (token `--s5`).
**Limites do trecho** Mostrar apenas as palavras que pertencem ao trecho atual. No início e no fim, as posições vazias preservam a posição da palavra atual.
**Consequências** A primeira contagem visível é de 3 a 1. Se for interrompida antes de começar a leitura, pode ser vista ao tentar de novo. A-050 substitui as linhas verticais e A-051 atualiza os tempos da contagem.

### A-050 · Pausa configurável com contexto da página · aceita · 2026-12-07

**Contexto** O PO quer localizar a palavra no texto ao pausar. Frases, parágrafos e páginas podem começar em posições diferentes dentro do texto.
**Decisão** O protótipo usa pausa simples, com vizinhas só na mesma linha. No M2, oferecer pausa simples e pausa com contexto. Na segunda, o texto mantém margens e quebras de linha, e se desloca para manter a palavra atual no mesmo ponto central ao pausar. Ao tocar ou arrastar a trilha, centralizar a palavra correspondente e exibir o texto ao redor dela.
**Consequências** A divisão em trechos define as unidades de leitura. A diagramação da página determina o contexto. O padrão da configuração fica para M2.

### A-051 · Contagem curta e tela acesa na leitura dinâmica · aceita · 2026-12-07

**Decisão** Exibir 3, 2 e 1 por 0,5 s cada na primeira reprodução. Usar 0,5 s sem número ao retomar. Manter a tela acesa da contagem ao fim da leitura ativa e liberar ao pausar, terminar ou sair da tela. Ampliar a engrenagem de ajustes com o token `--s6`.
**Consequências** O protótipo usa a API de tela acesa do WebView sem dependência nova. O sistema pode recusar o pedido em condições como bateria baixa. [Screen Wake Lock](https://developer.mozilla.org/en-US/docs/Web/API/Screen_Wake_Lock_API).

### A-052 · Pontes Android medidas na S-A8 · provisória · 2026-12-07

**Contexto** A-033 prevê Kotlin pontual e A-042 já atribui o visualizador padrão ao Android nativo.
**Decisão** Classificar voltar e barras como integração pelos recursos do Capacitor. Reservar pontes Android para a exclusão da borda quando necessária, os PDFs recebidos, a permissão persistente e, conforme o marco responsável, os eventos de voz e o serviço de OCR.
**Limites** O comparativo curto usa um Redmi. Motor de voz em M0-D2, cópia ou referência em M0-D3, pausa com contexto e trilha interativa no M2, OCR em lote no M4. Estado dos testes e estimativas em [S-A8](spikes/S-A8-integracao.md).

### A-053 · Programa local para PC · aceita · 2026-12-08

**Contexto** A biblioteca usa SQLite e cache local (A-031). As medições de arquivos, extração e OCR vieram do Android (S-A4 a S-A6).
**Alternativas** 1A, site instalável com acesso por link e armazenamento gerido pelo navegador. 1B, programa que guarda banco e arquivos na pasta de dados do app, com instalador e atualizações próprios.
**Decisão** O PO escolheu 1B. Começar pelo Windows e manter a biblioteca local. Avaliar Tauri primeiro no M5, com Electron como alternativa se houver limitação do motor web ou da integração local.
**Consequências** Reaproveitar interface e núcleo TypeScript e adaptar banco e arquivos à plataforma. No M5, medir busca, leitura e importação concorrentes, e testar uso sem internet, recuperação dos dados e atualização. Reavaliar o site instalável se acesso por link se tornar prioritário. [Critérios e comparação](spikes/M0-D1-pc.md)

### A-054 · Comparação antes da escolha da voz no Android · aceita · 2026-12-08

**Contexto** Na S-A8(f), a voz padrão falou em português e emitiu cinco intervalos por palavra no Redmi. O Web Speech estava indisponível. Faltou testar em modo avião.
**Alternativas** 1A, começar com a voz padrão. 1B, comparar com um motor local e decidir depois dos testes.
**Decisão** O PO escolheu 1B. Comparar com Kokoro via MediaPipe, que documenta português do Brasil, tempos por palavra e licença Apache 2.0. A versão mantida do Piper usa GPL.
**Consequências** A escolha do motor segue aberta. Medir voz sem rede, sincronia, tempo até o primeiro áudio, memória e armazenamento antes da decisão. [Comparação e roteiro](spikes/M0-D2-tts.md)

### A-055 · Voz padrão do Android · aceita · 2026-12-08

**Contexto** O PO autorizou duas vozes se o Kokoro alcançasse tempo de resposta e memória razoáveis no Redmi. Em modo avião, a voz padrão iniciou em mediana de 2,11 s.
**Alternativas** Manter só a voz padrão ou oferecer Kokoro como opção local. Geração em blocos, motor já carregado e modelo ONNX quantizado foram avaliados.
**Decisão** Usar só a voz padrão do Android, via `TextToSpeech`. O Kokoro mais rápido na rodada levou cerca de 7 s para gerar cerca de 2 s de áudio, após carregar o motor. Isso prejudica o início e a continuidade da leitura.
**Consequências** Usar os intervalos de `onRangeStart` quando o motor os informar, inclusive grupos de palavras. Quando faltarem, reproduzir sem destaque sincronizado. O teste sem rede vale para a voz local instalada no Redmi. [Medições e limites](spikes/M0-D2-tts.md)

### A-056 · Cópia local do PDF importado · aceita · 2026-12-08

**Contexto** M0-D3 decide como reabrir o PDF original. S-A5 separou os dados da biblioteca do conteúdo extraído. S-A8(e) estimou a integração da permissão persistente.
**Alternativas** 1A guarda uma cópia, com 10 GB extras para 1.000 PDFs de 10 MB. 1B mantém o vínculo com 0 GB extras em cópias permanentes. Ambas usam espaço para os dados do livro.
**Decisão** O PO escolheu 1A na pergunta 13. Guardar uma cópia na pasta permanente do PagePace para reabrir o PDF mesmo quando o original fica inacessível.
**Consequências** Falta de espaço pode impedir a importação. Avisar e descartar a cópia parcial antes de registrar o livro. Limpar os dados ou desinstalar o app remove a cópia interna. Com 1B, perder o acesso à origem poderia interromper a leitura e exigir nova seleção. [Comparação e recuperação](spikes/M0-D3-pdf-destino.md)

### A-057 · Arquitetura de implementação do app · aceita · 2026-12-08

**Contexto** Os protótipos S-A1 a S-A8 mediram desempenho, integração e persistência no Redmi.
**Alternativas avaliadas** Visualizador web ou nativo (A-042), SQLite ou IndexedDB (A-031), referência à origem ou cópia local (A-056).
**Decisão** Capacitor no Android, TypeScript/HTML/CSS sem biblioteca de UI, visualizador Kotlin isolado e extração em worker por meio de `@pagepace/extractor`. A interface recebe o `Book` de `@pagepace/schema` e eventos de seleção. Usar SQLite para dados estruturados, cache local para `Book` e cópia permanente do PDF.
**Consequências** Verificar compatibilidade e isolamento do leitor nativo, medir rolagem com extração em M3 (A-045) e manter as operações pesadas separadas se excederem o orçamento. [Arquitetura e evidências](ARCHITECTURE.md)

### A-058 · Integrações por marco após o M0 · aceita · 2026-12-08

**Contexto** Os protótipos e as decisões M0-D1 a M0-D3 definem caminhos de implementação e pontos de reavaliação.
**Alternativas avaliadas** Programa instalado ou site no PC (A-053), voz padrão ou voz adicional (A-055), OCR em WASM ou alternativa nativa (A-039/A-041).
**Decisão** M2 inclui pausa com contexto e trilha interativa. M4 mede lote antes de decidir o motor e o serviço em segundo plano. M5 entrega programa local para Windows, avaliando Tauri primeiro e Electron se preciso. M6 usa só a voz padrão do Android.
**Consequências** As [fases](ROADMAP.md) registram tarefas e critérios separados. A pergunta 17 sobre OCR em lote continua aberta até os ensaios do M4.

## A decidir
Ver `OPEN-QUESTIONS.md`.

### A-059 · Base Android oficial no workspace · aceita · 2026-12-08

**Contexto** M1-T01 promove a casca Android testada no S-A1 a app do repositório.
**Alternativas** Manter a instalação isolada do protótipo ou integrar o app ao workspace.
**Decisão** Usar `apps/reader`, com Capacitor core, Android e CLI 9.0.0 (MIT, 368 KB / 436 KB / 1,0 MB) e Vite 8.4.1 (MIT, 2,5 MB), versões auditadas na A-034. O core roda no WebView, Android é nativo e CLI e Vite são ferramentas de build.
**Consequências** TypeScript vem do workspace. O projeto nativo fica versionado e a saída do Vite é empacotada no APK. O app usa HTML, CSS e TypeScript (A-047).

### A-060 · Abertura exclusiva do Android · aceita · 2026-12-08

**Contexto** No Redmi, a tela própria da A-030 piscava depois da abertura do Android.
**Alternativas** Prolongar a segunda abertura ou exibir a primeira tela assim que estiver pronta.
**Decisão** Manter a abertura do Android e retirar a tela própria, conforme orientação do PO.
**Consequências** O fundo do sistema pode aparecer brevemente na transição. A-030 continua valendo para o ícone e a abertura do Android.

### A-061 · Publicação local do conteúdo do livro · aceita · 2026-12-09

**Contexto** M1-T02 aplica A-031 e A-056. O S-A5 mediu custo alto ao ler o `Book` pela ponte do SQLite.
**Alternativas** Guardar o conteúdo no banco ou usar arquivos privados e publicar no banco só a referência ao arquivo concluído.
**Decisão** Usar SQLite 8.1.1 conforme A-044, `@pagepace/schema` do workspace (MIT, roda no WebView) e `@capacitor/filesystem` 9.0.0 ([MIT e compatível com Capacitor 9](https://github.com/ionic-team/capacitor-filesystem/releases/tag/v9.0.0), 436.184 bytes no npm descompactado), via ponte do WebView no Android.
**Consequências** A escrita alterna entre dois arquivos privados por livro. Só um fica visível pelo registro, que é atualizado após a escrita voltar com sucesso. A fila do armazenamento protege leituras simultâneas. Arquivos da versão anterior ou incompleta podem ocupar o segundo espaço até a próxima escrita. O app desativa o backup automático da biblioteca no Android.

### A-062 · Cópia Android em blocos e publicação por hash · aceita · 2026-12-09

**Contexto** M1-T03 aplica A-052 e A-056 para receber permissões temporárias do seletor e dos comandos de outros apps.
**Alternativas** Transportar todos os bytes pela ponte do WebView ou copiar em blocos no Android e transportar só o resultado.
**Decisão** Um plugin Capacitor copia na pasta privada, calcula SHA-256 durante a escrita e renomeia a cópia temporária ao concluir. O TypeScript registra o caminho relativo no SQLite depois da cópia. O mesmo hash preserva o registro existente.
**Consequências** Falha e cancelamento descartam os dados parciais. Uma parada entre a renomeação e o registro pode deixar uma cópia inteira que será reaproveitada na próxima importação do mesmo PDF. A etapa seguinte completa autor e páginas no mesmo registro.

### A-063 · Extração Android da cópia privada · aceita · 2026-12-09

**Contexto** M1-T04 aplica A-031/A-037/A-045/A-062. A interface precisa encaminhar progresso e reabrir os capítulos offline.
**Alternativas** Transferir o PDF inteiro da interface ao worker ou abrir a URL privada diretamente no extrator.
**Decisão** O worker recebe a URL local e o hash da cópia. PDF.js lê por URL com suporte a intervalos de 64 KiB. Uma extração por vez emite progresso e grava o Book no armazenamento da A-061. A tela reabre pelo cache salvo.
**Dependências** `@pagepace/extractor` do workspace (MIT) e `pdfjs-dist` 6.4.299 (Apache-2.0, ~33 MB descompactado, A-034). Reuso confirmado no WebView do Redmi. O build inclui ~1,9 MB de código dos workers e ~3,5 MB de fontes, mapas e WASM para uso offline.
**Consequências** Rebus reabriu offline com 23 entradas. A extração mediu 36,0 ms/página e 319,4 MB de pico amostrado; o pico ficou acima de 300 MB. Medir junto à rolagem em M3.

### A-064 · Catálogo e exclusão recuperável · aceita · 2026-12-09

**Contexto** M1-T05 aplica A-021/A-022. A extração pode terminar depois de uma edição e cada livro tem um PDF e até dois arquivos de cache.
**Alternativas** Gravar preferências no Book do extrator ou persistir metadados editáveis e tags no catálogo. Excluir arquivos diretamente ou guardar a exclusão em andamento por livro.
**Decisão** O SQLite registra edições locais, associações de tags e exclusões pendentes. A extração completa páginas e cache preservando título e autor confirmados. Importar e excluir compartilham uma fila para proteger cópias de mesmo hash.
**Consequências** A exclusão interrompida sai da lista e retoma a limpeza antes da próxima cópia. O PDF de origem fica fora da operação. O contrato do Book continua o mesmo.

### A-065 · Rodadas de fidelidade visual por grupo · aceita · 2026-12-09

**Contexto** O protótipo local consolida as escolhas visuais das telas já desenhadas. Ajustes de aparência durante mudanças de fluxo geram retrabalho.
**Alternativas** Ajustar cada tela enquanto o fluxo muda, concentrar toda a revisão no fim ou revisar cada grupo assim que ficar estável.
**Decisão** PO escolheu a opção A: priorizar funcionamento e corrigir problemas que dificultam uso ou acessibilidade. Revisar a fidelidade de cada grupo no marco previsto em M1-T06, começando pelas telas da M1.
**Referências** Comparar a aparência com `ux/prototipos/PagePace.html` nas telas que ele cobre. Reutilizar ícones e o SVG topográfico do próprio protótipo onde couber, seguindo `DESIGN.md` e os tokens. Nas demais telas, usar a especificação.
**Consequências** Cada rodada ganha uma comparação visual e um checklist por grupo. A etapa M1-T06 planeja as rodadas. A implementação fica nas respectivas fases.

### A-066 · Fechamento dos diálogos de idioma e paleta · aceita · 2026-12-09

**Contexto** Os quadros 74 e 75 mostram apenas título e opções. O app da M1 aplica as preferências e oferece o botão Pronto para voltar a Configurações.
**Alternativas** Fechar ao tocar em uma opção ou conservar o fluxo da M1 com fechamento explícito.
**Decisão** Conservar Pronto em Configurações. Assim é possível experimentar várias paletas com o diálogo aberto. Os quadros 5 e 6 orientam os dois passos do primeiro uso.
**Consequências** O cartão de Configurações fica mais alto que o da referência estática. A troca de idioma continua a atualizar os rótulos ao fechar, e a paleta muda na hora.

### A-067 · Foco de teclado nos diálogos de escolha · aceita · 2026-12-10

**Contexto** Ao abrir o diálogo de idioma, a opção selecionada podia exibir um segundo anel por receber também o foco do teclado.
**Alternativas** Marcar o foco na bolinha ou na linha tocável da opção.
**Decisão** Abrir o diálogo com foco no título. Quando o teclado alcança uma opção, desenhar o contorno de foco na linha inteira. O círculo continua indicando a seleção.
**Consequências** Idioma e paleta seguem o mesmo padrão no primeiro uso e em Configurações.

### A-068 · Capa provisória e tamanho dos cartões · aceita · 2026-12-10

**Contexto** O quadro 3 desenha miniaturas. A Biblioteca da M1 ainda não recebe miniaturas do extrator. O processamento e metadados longos podem ocupar mais linhas.
**Alternativas** Usar uma imagem provisória que pareça uma capa ou manter um símbolo de documento. Fixar a altura ou permitir expansão do conteúdo.
**Decisão** Manter o símbolo de documento no espaço de 72 × 104 dp. Usar a capa para definir a altura mínima do cartão e deixar o texto adicional caber. Preservar o contador de tags ao encurtar a etiqueta.
**Consequências** A diferença em relação às capas desenhadas fica visível até a integração de miniaturas. Títulos continuam limitados a duas linhas.

### A-069 · Campo de busca, alvos de toque e movimento · aceita · 2026-12-10

**Contexto** O quadro 86 reúne busca e ordenação em um contorno. O Redmi não repassou a opção de remover animações para a consulta de preferência da tela web do app.
**Alternativas** Usar controles separados ou o campo compartilhado do quadro. Consultar só a preferência web ou também a configuração nativa.
**Decisão** Usar cápsula de 52 dp com botão Ordenar de 48 dp e etiquetas de 36 dp com área de toque de pelo menos 48 dp. Consultar a configuração nativa antes de animar o painel.
**Consequências** A lista acompanha a abertura por 250 ms. Com animações desativadas, o painel e a lista assumem a nova posição de imediato.

### A-070 · Resumo de filtros no cabeçalho · aceita · 2026-12-10

**Contexto** Os quadros 87–88 mantêm a contagem na linha da coleção. O controle anterior deslocava o cabeçalho e mostrava o indicador fora da lupa.
**Alternativas** Usar um botão para a contagem inteira ou separar a contagem da ação Limpar.
**Decisão** Manter a contagem na linha da coleção, dar a Limpar um alvo de 48 dp e posicionar o indicador de 11 dp dentro da lupa quando o painel está fechado. Preservar a rolagem das etiquetas ao reabrir.
**Consequências** A lista filtrada e a contagem continuam visíveis ao fechar o painel. Só Limpar remove todos os critérios de uma vez.

### A-071 · Estado sem resultados da Biblioteca · aceita · 2026-12-10

**Contexto** O quadro 89 usa fundo sem ornamento na área dos resultados e destaca Limpar filtros. A altura disponível muda com o teclado e com a abertura do painel.
**Alternativas** Posicionar o aviso a uma distância fixa do topo, como no quadro estático, ou usar o espaço disponível abaixo dos controles.
**Decisão** Centralizar a mensagem no espaço útil, um pouco acima do meio, e usar a ação primária de 52 dp. Manter o ornamento restrito ao cabeçalho.
**Consequências** Limpar filtros continua acessível com o teclado aberto. A mesma ação restaura a coleção quando o painel está aberto ou fechado.

### A-072 · Menu Ordenar da Biblioteca · aceita · 2026-12-10

**Contexto** O quadro 90 mostra um menu com a ordem atual marcada por um visto. O botão anterior pintava toda a opção selecionada de âmbar.
**Alternativas** Reutilizar a marcação de botões ativos ou usar o visto do quadro com o mesmo fundo nas três linhas.
**Decisão** Usar o visto, manter alvos de 48 dp e ancorar o menu com 16 dp de distância do botão. O fundo é escurecido sem desfoque. A abertura põe foco no menu; Tab destaca a linha.
**Consequências** Recentes, Título e Progresso continuam a aplicar a ordem e a fechar o menu. A marca acompanha a escolha ao reabrir.

### A-073 · Botão de busca e filtros da Biblioteca · aceita · 2026-12-10

**Contexto** No Redmi, o gradiente do botão de busca aberto se repetia sob a borda transparente, e o texto dos filtros ficava cerca de 2 px acima do centro.
**Alternativas** Remover a borda do botão ou ajustar o preenchimento dos filtros em pixels.
**Decisão** Pintar o gradiente a partir da borda, sem repetição. Centralizar a linha dos filtros com `align-content: center`, que acompanha o zoom de texto do Android.
**Consequências** O botão mantém 48 dp e as reticências dos filtros continuam funcionando.

### A-074 · Janela de título ao importar · aceita · 2026-12-10

**Contexto** No Redmi, a janela abria com o teclado sobre os botões, rótulos simples, sugestões como botões grandes e Cancelar e Salvar empilhados. O quadro 80 mostra outra composição.
**Alternativas** Ajustar todos os diálogos de formulário ou só a janela de título, usada na importação e em Renomear.
**Decisão** Só a janela de título: rótulos em maiúsculas, campos em `--bg`, sugestões tracejadas de 36 dp com + Nova na mesma linha, dica de sugestões e botões lado a lado. Abre com foco no título da janela, sem teclado. Tags, Excluir e os outros diálogos ficam para os seus itens da rodada.
**Consequências** Renomear herda o mesmo desenho (quadro 73). Cancelar, Voltar e tocar fora continuam removendo o livro importado.

### A-075 · Menu do livro na Biblioteca · aceita · 2026-12-10

**Contexto** No Redmi, o menu ⋮ não tinha divisor antes de Excluir, usava borda grossa e cantos de diálogo e abria colado abaixo do botão. Perto da barra inferior, só desviava da borda da janela.
**Alternativas** Copiar as linhas de 44 dp do quadro 7 ou manter os alvos de 48 dp do menu Ordenar.
**Decisão** Seguir o quadro 7 com alvos de 48 dp: largura 236, borda 1, cantos 16, rótulos 500 e divisor `--line` antes de Excluir. Abre 8 dp acima do fim do botão e sobe quando passaria da barra inferior. Foco no menu, como em A-072.
**Consequências** As ações ausentes na M1 (modo, velocidade, trecho, destaques e capa) entram com o primeiro divisor quando existirem.

### A-076 · Tags na janela Renomear · aceita · 2026-12-10

**Contexto** No Redmi, Renomear mostrava as tags salvas como caixas de marcar em linha de 48 dp, com + Nova em outra linha. O quadro 73 mostra tags em pílulas, com + Nova no fim da mesma linha.
**Alternativas** Pílulas também na janela Tags ou só na janela de título (importação e Renomear).
**Decisão** Só na janela de título: tags salvas viram pílulas de 36 dp com contorno `--line` contínuo e peso 500. Selecionada = gradiente (âmbar chapado com efeitos reduzidos). Sugestões continuam tracejadas.
**Consequências** A janela Tags mantém as caixas de marcar com contagem até o seu item da rodada (quadro 92).

### A-077 · Janela Detalhes do livro · aceita · 2026-12-10

**Contexto** No Redmi, Detalhes empilhava rótulo e valor, sem divisores, com Arquivo depois de Adicionado e sem Tamanho. O quadro 13 mostra linhas de 38 dp com rótulo à esquerda e valor em negrito à direita.
**Alternativas** Valor longo em várias linhas ou numa só linha com marquee (Biblioteca §6).
**Decisão** Ordem do quadro 13: Título, Autor, Arquivo, Idioma, Tags, Páginas, Tamanho, Adicionado, Progresso. Linhas divididas por `--line`. Valor longo numa linha, indo até o fim e voltando. Com efeitos reduzidos, sem movimento: o valor quebra em linhas. Tamanho vem da cópia privada; Idioma só aparece depois da extração.
**Consequências** Progresso mostra só a porcentagem até o leitor gravar a página atual.

### A-078 · Janela Tags do livro · aceita · 2026-12-10

**Contexto** No Redmi, Tags do livro mostrava caixas nativas em fluxo, contagem "1 livro", + Nova e Cancelar. O quadro 91 mostra o nome do livro, uma linha de 56 dp por tag, campo Nova tag com Criar e só Pronto.
**Alternativas** Criar a tag só ao tocar Pronto ou já ao tocar Criar.
**Decisão** Layout do quadro 91. Caixa de 24 dp com gradiente quando marcada (âmbar chapado com efeitos reduzidos). A contagem mostra só o número e acompanha a marcação; a frase "N livros" fica para leitores de tela. Criar (ou Enter) grava a tag e já a marca no livro. Pronto salva; Voltar ou tocar fora fecham sem salvar as marcações.
**Consequências** Uma tag criada e depois descartada continua existindo, como em Gerenciar tags. Com mais de cinco tags, a lista rola dentro da janela.

### A-079 · Janela Excluir do livro · aceita · 2026-12-10

**Contexto** No Redmi, Excluir ocupava a largura dos formulários, com Cancelar e Excluir empilhados e texto do corpo em `--ink`. O quadro 11 mostra uma janela mais estreita, texto mais claro e os dois botões lado a lado.
**Alternativas** Foco inicial em Cancelar ou em Excluir.
**Decisão** Layout do quadro 11: 320 dp, título de 1,5 rem, corpo em `--ink2`, botões de 52 dp lado a lado com peso 600. Excluir segue em `--danger-solid`. O foco abre em Cancelar, a opção segura.
**Consequências** Excluir tag em Gerenciar tags continua com o desenho antigo até o quadro 92.

### A-080 · Lista de Configurações · aceita · 2026-12-10

**Contexto** No Redmi, Configurações tinha títulos de seção grandes, caixas de marcar nativas e botões de contorno em largura total. A barra inferior perdia os ícones fora da biblioteca. Os quadros 10, 43, 49, 55 e 61 mostram cabeçalho com curvas, grupos em cartão e interruptores.
**Alternativas** Mostrar Leitura e Sobre desativados ou omiti-los até existirem.
**Decisão** Layout dos quadros: título de 30 px, Ajustes gerais, filete âmbar, rótulos de grupo em maiúsculas, cartões com linhas de 56 dp, valor à direita com seta e interruptor 52x30 (trilho `--line`, âmbar ligado, bola `--ink`). A barra inferior usa o mesmo desenho da biblioteca. Leitura e Sobre ficam de fora até a M2.
**Consequências** Paleta, Idioma e Gerenciar tags mostram o valor atual. A contagem de tags se atualiza ao abrir a aba e ao fechar Gerenciar tags.

### A-081 · Tela Gerenciar tags · aceita · 2026-12-10

**Contexto** No Redmi, Gerenciar tags abria uma janela com círculos de lápis e ×, a contagem embaixo do nome e Fechar. O quadro 92 mostra uma tela própria dentro de Configurações.
**Alternativas** Manter a janela e só trocar os ícones, ou abrir uma tela com voltar.
**Decisão** Tela do quadro 92: seta de voltar, título Tags de 26 px, Biblioteca, filete âmbar, cartão com linhas de 56 dp (nome, contagem, lápis e lixeira em `--ink2`), aviso e Nova tag primária. A barra inferior fica com Configurações ativa. A seta, o Voltar do Android e a aba Configurações retornam à lista de Configurações.
**Consequências** Criar e renomear usam a janela de Renomear (quadro 73) com o campo Nome da tag. Excluir usa a janela do quadro 11 com o título "Excluir a tag “nome”?". Quatro textos novos em TEXTOS.md.

### A-082 · Ícone da abertura do Android · aceita · 2026-12-11

**Contexto** No Redmi, a abertura usava o ícone adaptativo e o MIUI o recortava em quadrado arredondado. O quadro 83 mostra um círculo.
**Alternativas** Manter o ícone adaptativo ou desenhar um ícone próprio para a abertura.
**Decisão** `pagepace_splash.xml`: círculo de 164 dp com o gradiente quente e as barras da A-030, dentro da zona segura de 192 dp da tela de 288 dp. O fundo continua `--brand-launch`.
**Consequências** O círculo aparece inteiro com qualquer máscara do sistema. O ruído do quadro não é reproduzido, porque o vetor do Android não tem ruído. O ícone do app na tela inicial não muda.

### A-083 · Trechos e páginas do leitor dinâmico · aceita · 2026-12-11

**Contexto** A M2-T01 liga o texto do `Book` aos trechos Frase, Parágrafo e Página (A-004, A-005) e à página do PDF (A-029). O `Book` não guarda em que caractere um parágrafo muda de página.
**Alternativas** Página do PagePace igual à do PDF ou por número de palavras; palavra com só o intervalo de páginas do bloco ou com página estimada.
**Decisão** `apps/reader/src/reading/passages.ts`: palavra = `splitWords` do texto do bloco, id `blocoId:índice`, offsets no texto do bloco. Pula nota, referência, legenda, figura, tabela, equação, código, nota de margem, bloco sem texto e chamada de nota (A-015). Frase = segmentador dentro do bloco; parágrafo = bloco. Página = 250 palavras; quando as 250 caem no meio da frase, a página termina a frase (pergunta 5, escolha do PO). Bloco em duas páginas: página estimada pela altura das caixas, com `pageEstimated`. Livro `mixed` ou `unknown` usa as regras do português.
**Consequências** Mesmo `Book` gera o mesmo plano no PC e no Redmi (mesmo hash em três livros). Rebus (38.533 palavras) leva 204 ms no Redmi.

### A-084 · Ritmo e reprodução do leitor dinâmico · aceita · 2026-12-11

**Contexto** A M2-T02 liga o relógio da leitura aos estados da tela. A pergunta 4 (pesos do ritmo) pede testes de uso.
**Decisão** `reading/rhythm.ts`: palavra comum pesa 1; acima de 6 letras soma 0,08 por letra (até 0,8); vírgula, ponto e vírgula, dois-pontos ou travessão +0,5; fim de frase +1; fim de parágrafo +1,5 (no lugar do da frase). As durações são proporcionais aos pesos e a média no livro é exatamente 60.000 ÷ velocidade. `reading/playback.ts`: prazos absolutos desde o início da leitura, no máximo uma troca por quadro (S-A7). Contagem 3, 2, 1 em 1,5 s na primeira vez da sessão e 0,5 s sem número depois (A-051). Fim do trecho para (padrão) ou segue sozinho. Letra de foco: letra central sem pontuação; com número par, a da esquerda.
**Limites** O PO aprovou os pesos (pergunta 4) e escolheu Frase como trecho padrão de livro novo (pergunta 19), com 400 ppm; isso substitui o "padrão parágrafo" da A-004. Até a M2-T04, a entrada expandida da biblioteca abre o leitor.
**Consequências** No Redmi, 1.600 palavras a 800 ppm: desvio acumulado 0,0006%, p95 de 14,2 ms, nenhum quadro acima de 50 ms (pior 33,5 ms).

### A-085 · Pausa com contexto e trilha interativa · aceita · 2026-12-11

**Contexto** A M2-T03 liga as duas pausas da A-050 e a trilha interativa (TELAS-leitor-dinamico §§1–3).
**Decisão** `reading/pause.ts`: a pausa simples mostra até duas vizinhas de cada lado, só dentro do trecho. A pausa com contexto mostra a página PagePace da palavra (não muda com o tipo de trecho), com os parágrafos dos blocos, Arial 20 px e margens de 24 px; o texto se desloca para pôr o centro da palavra no centro da tela. Palavra atual a 100%, resto do trecho a 30%, fora dele a 10%. A trilha divide o trecho em fatias iguais por palavra; tocar ou arrastar escolhe a palavra e nunca sai do trecho. A engrenagem abre "Ajustes de leitura" só com Pausa (Simples ou Com contexto) e Pronto; a escolha vale para todos os livros e fica no aparelho.
**Limites** Padrão provisório: Simples (como no protótipo), até a resposta do PO (pergunta 20). Os outros ajustes e a gravação por livro chegam na M2-T04.
**Consequências** No Redmi, a palavra ficou no centro com diferença menor que 1 px, ao tocar e ao arrastar a trilha; palavra longa (endereço da web) quebra em duas linhas na pausa com contexto e usa reticências na simples.

### A-086 · Pausa simples e Parágrafo como padrões · aceita · 2026-12-11

**Contexto** A pergunta 20 (pausa padrão) ficou aberta na A-085. Depois da A-084, o PO mudou de ideia sobre o trecho padrão (pergunta 19).
**Decisão** Livro novo pausa na pausa simples (opção 1A). O trecho padrão de livro novo volta a ser Parágrafo, como na A-004; `dynamic-view.ts` abre em Parágrafo e Configurações mostra "Tamanho do trecho · Parágrafo".
**Consequências** Substitui a escolha de Frase da A-084. A M2-T04 grava esses padrões nos ajustes.

### A-087 · Preparação, ajustes por livro e retomada · aceita · 2026-12-11

**Contexto** A M2-T04 liga "Como você quer ler?" (TELAS-biblioteca §5), os ajustes de leitura completos (TELAS-leitor-dinamico §3), as páginas a pular e a posição salva (A-027, A-029).
**Decisão** Cada livro guarda, numa coluna `reading` do SQLite (migração 4), velocidade, trecho, tamanho da letra, "ao fim de cada trecho", páginas a pular e a palavra atual (pelo id estável `bloco:índice`). Livro novo copia os padrões de Configurações (Velocidade padrão e Tamanho do trecho). Letra de foco, Pausa e "Retomar em" (Trecho, padrão, ou Palavra) valem para todos os livros e ficam no aparelho. As páginas marcadas saem da sessão e as páginas PagePace são refeitas sem elas; se a palavra salva cair numa página pulada, a leitura abre na próxima palavra mantida. Velocidade de 100 a 1.000 ppm, passos de 25. Progresso na biblioteca: página atual do PDF sobre o total, até 99%; só o fim do livro grava 100%.
**Limites** O cartão "Leitura padrão" fica fora até o visualizador do M3, e o botão provisório "Leitura dinâmica" da entrada expandida continua sendo a porta do livro. Abrir o leitor não grava nada; só mover, mudar ajuste, chegar ao fim ou sair depois de mudar.
**Consequências** No Redmi, Rebus com 6 páginas puladas abriu na página 7, retomou no trecho e na palavra após fechar o app, e chegou a "Fim do livro" com 100%.

### A-088 · Leitura padrão no visualizador Kotlin do app · aceita · 2026-12-12

**Contexto** A M3-T01 leva o protótipo da A-042 ao app. A A-042 pedia isolamento de PDFs não confiáveis e compatibilidade por versão antes da integração.
**Alternativas** A) tela no mesmo processo do WebView; B) tela num processo próprio; C) serviço `isolatedProcess` que devolve as imagens das páginas entre processos.
**Decisão** B. `PdfViewerActivity` roda no processo `:pdf`, não é exportada e só abre cópias privadas de `files/pdfs` (caminho canônico conferido no plugin e na tela). PDF danificado, com senha ou página que falha mostra "Não foi possível mostrar esta página" e "Tentar de novo"; uma falha nativa derruba só o leitor. C fica para PDF sem cópia privada ou se B falhar, porque copia cada imagem entre processos durante a pinça.
**Desenho** Imagem base na largura da tela (até 1,6 MP), imagem nítida só da parte visível em repouso com zoom, vizinhas pré-desenhadas e imagens fora da janela recicladas na hora. Kotlin embutido no AGP 9.4.1, sem dependência nova. Textos e cores vêm do TypeScript (TEXTOS.md e tema atual); o papel usa `--bg` e `--ink` do tema Dia.
**Consequências** No Redmi (Android 15), três rodadas por PDF: Phobos e Rebus mostram a primeira página nítida em 0,8–1,1 s no teste e em 1,0 s (processo frio) ou 0,3 s pela biblioteca; 19 conferências de zoom, p95 de quadros 25–36 ms. Escaneado de 319 páginas rolado até o fim: pico 348–349 MB, 182 MB em repouso, p95 22–38 ms. Sem reciclar as imagens, o pico chegava a 712 MB. Emulador Android 8 (API 26) e 14 (API 34): o mesmo teste passa e a página 1 do Phobos tem 17,5–17,9% de tinta nas três versões; antes do Android 9, o campo da página tomava o foco sozinho e travava a barra, e a raiz da tela passou a guardar o foco.

### A-089 · Seleção e barra de baixo no leitor Kotlin · aceita · 2026-12-12

**Contexto** A M3-T02 liga a seleção da A-043 ao app. O leitor roda no processo `:pdf` (A-088), longe do WebView.
**Alternativas** A) barra e painéis no WebView, com a tela do PDF fechada; B) barra nativa no leitor e a seleção entregue ao TypeScript; C) transmissão (broadcast) entre processos.
**Decisão** B. A barra de seleção (88 dp, `--card` com divisória `--line`, textos de TEXTOS.md) fica na tela do PDF. Cada botão entrega ao plugin `PdfViewer` a ação, a página (base 1), o tamanho da página e os retângulos em pontos PDF da página como aparece, por um `ResultReceiver` do processo do app; o plugin emite `selectionAction` ao TypeScript. Voltar com seleção só encerra a seleção. `unrotatedRects` converte para frações da página sem rotação (A-019), com a rotação do extrator. C exigiria receptor registrado e filtro de pacote.
**Consequências** No Redmi (Android 15): seleção da palavra, destaque igual em 1×, 4× e após rolar, Copiar exato, Voltar e envio da Nota passam no teste; pela biblioteca, "Descartes" chegou ao TypeScript. Matriz: Android 8 (API 26) e 14 (API 34) mostram as páginas, sem seleção e sem barra. PDF gerado pelo `PdfDocument` do Android separa as letras e a pressão longa pega uma letra; o teste usa um PDF escrito à mão com Helvetica. Destaque, Nota e Dinâmico usam a entrega na M3-T03 e na M3-T04.

### A-090 · Salvar destaques e notas do leitor de PDF · aceita · 2026-12-12

**Contexto** A M3-T03 grava destaque e nota (A-014, A-019). O leitor roda no processo `:pdf` (A-088) e o banco fica no app (A-031).
**Alternativas** A) seletor e diálogo no WebView, com a tela do PDF fechada; B) seletor e diálogo nativos no leitor, que desenha na hora e entrega ao TypeScript para salvar; C) o leitor grava direto no SQLite de outro processo.
**Decisão** B. "Destacar" troca a barra pelo seletor de 268 dp (prévia na seleção) e "Nota" abre o diálogo central; o leitor cria o id, desenha e manda `annotationSaved` pelo `ResultReceiver` (o plugin guarda o evento até haver ouvinte). O TypeScript valida com `parseAnnotation` e grava em `library_annotations` (migração 5, JSON inteiro, apaga junto com o livro). Ao abrir, as anotações vão no intent. O app não conhece a rotação da página, então os retângulos são frações da página como o Android mostra (rotação 0). Tipo no esquema 1.3.0 (ADR-117). C teria dois processos escrevendo no mesmo banco.
**Consequências** No Redmi, o destaque chegou ao banco com o leitor aberto e o `PdfViewerTest` passa (seletor, nota, reabertura). Ver nota, Editar, Excluir com Desfazer e a fila para quando o app morre com o leitor aberto ficaram no BACKLOG.

### A-091 · Notas, balão do trecho e troca de modo · aceita · 2026-12-13

**Contexto** A M3-T04 liga a aba Notas, os Destaques do livro, o balão do trecho no leitor Kotlin (PO: ver, editar, excluir com Desfazer) e a troca de modo (A-019, A-028, A-029).
**Alternativas** A) posição única em palavra do `Book`; B) a leitura padrão guarda página e fração da página (`pdfPosition`, migração 6) e a troca sincroniza pela página; C) cada modo com sua posição, sem ligação.
**Decisão** B. O leitor manda `positionChanged` ao sair, `annotationEdited`/`annotationDeleted` do balão e `viewerAction` do ⋮ (fecha e o app abre Destaques ou o Dinâmico na página). A exclusão some na hora e só vai ao banco quando o Desfazer de 5 s acaba. O Dinâmico do trecho fecha o leitor, monta um plano local da seleção (`selection.ts`: hífen de fim de linha e aspas normalizados) e não grava posição; ⏭ continua no livro pela primeira palavra encontrada. "Ir para o trecho" reabre o leitor centrado na marca, que pisca uma vez. A não mapeia página sem texto; C quebraria a A-029.
**Consequências** `PdfViewerTest` passa no Redmi (balão, editar, desfazer, excluir, menu, piscar). Sumário, Ajustes de página e Detalhes do ⋮ seguem no BACKLOG.

### A-092 · Correções do texto pelo ⋮ do livro · aceita · 2026-12-13

**Contexto** A M3-T05 liga a tela de correção (A-032): juntar e separar parágrafos e marcar título, sem mexer no PDF nem na extração. O esquema já tinha `Overlay` e `applyOverlay` (ADR-072).
**Alternativas** A) gravar o `Book` corrigido no lugar do extraído; B) guardar só o `Overlay` (coluna `overlay`, migração 7) e aplicar ao abrir; C) correção feita na tela do Dinâmico.
**Decisão** B. Cada ação é um grupo de ops (`<id>` e `<id>+space`) e Desfazer remove o último grupo. Juntar põe um espaço na emenda com `edit_text` sobre as duas palavras vizinhas, exceto se já houver espaço ou hífen no fim (o `merge_with_next` só concatena). Título marcado tem nível 2. A palavra salva do Dinâmico vai para a mesma posição no novo plano (juntar, separar e marcar não mudam a sequência de palavras). Ver original abre o PDF na primeira página do trecho. A perde a ligação com a reextração; C não está desenhada.
**Consequências** Dinâmico, seleção e troca de modo leem o livro corrigido. Sumário do card segue o da extração. Testes em `corrections.test.ts` e `storage.test.ts`; o PO confere `tests/manual/m3-t05-corrections-checklist.md`.

### A-093 · Extração só com a biblioteca visível · aceita (recomeço trocado pela pausa da A-117) · 2026-12-13

**Contexto** A M3-T06 repetiu a S-A4 com o leitor Kotlin (A-042, A-045). Rolando junto, a extração ficou 4 a 5 vezes mais lenta (Rebus 135 ms/página, Phobos 1.913) e o pico somado foi 398/555 MB; a rolagem não piorou (pior quadro 40 ms). Orçamento: 150 ms/página e 300 MB.
**Alternativas** A) liberar a simultânea; B) bloquear "Leitura padrão" durante a extração (contraria A-020 e LACUNAS 2026-12-12); C) parar a extração quando a página fica oculta e recomeçar do início na volta; D) pausar sem perder o progresso (o extrator não tem retomada).
**Decisão** C, em `library/foreground-work.ts` pelo `visibilitychange`: o worker é encerrado e o card mostra "Aguardando extração". Também vale para o app em segundo plano, onde o Android já deixa o WebView lento.
**Consequências** Extração na velocidade normal ao voltar (36/407 ms/página). O pico não baixa (394/594 MB): o `:pdf` fica ~90 MB vivo após fechar (BACKLOG) e nenhuma operação cabe em 300 MB sozinha (pergunta 21). Números em `spikes/M3-T06-concorrencia.md`.

### A-094 · Limite de memória por parte do app · aceita · 2026-12-13

**Contexto** Pergunta 21: no Redmi, nenhuma operação cabe nos 300 MB somados do PROTOCOLO §2 nem sozinha (leitor rolando 320–381 MB, extração do Phobos 473–489 MB; M3-T06).
**Alternativas** A) manter 300 MB e criar tarefas para reduzir a memória; B) um limite por parte, como os 500 MB do leitor (A-036), e encerrar o leitor de PDF ao sair dele; C) outro valor.
**Decisão** B, do PO. Cada parte é medida pela soma dos processos do app enquanto ela roda: leitor de PDF 500 MB (A-036); extração com a biblioteca na tela 500 MB, provisório até o PO pedir outro valor. A operação simultânea segue barrada (A-093). O teto de 300 MB do extrator (ADR-092) não muda.
**Consequências** Hoje passam o leitor e a extração sozinhos; o pico do Phobos logo depois de fechar o PDF (594 MB) não passa até a tarefa do BACKLOG "encerrar o processo do leitor ao fechar".

### A-095 · Ver original, linha da nota e falha da leitura padrão (REV-X01) · aceita · 2026-12-15

**Contexto** Relatos do PO: depois de juntar e separar, Ver original do segundo trecho marcava o primeiro; o sublinhado saía torto ou parava no meio (parágrafos com travessão); a linha da nota era grossa e batia no destaque; um amigo viu "erro de importação" num livro que só não abria na leitura padrão, e um aviso de "não funciona abaixo do Android 14" num Android 16.
**Decisão** (1) `sourceBlocks` acha os blocos extraídos de um trecho corrigido pelos caracteres sem espaço (a correção só move emendas e espaços); Ver original manda as caixas de todos. (2) Se a caixa começa acima da primeira linha recuada, a seleção recomeça no meio do vão e mais à direita (`PdfMarks.selectFromFirstLine`). (3) Linha sem descendente sobe à altura mediana, para o sublinhado ficar nivelado. (4) A citação salva junta as linhas do PDF (`PdfMarks.quote`). (5) Linha da nota: tinta da página a 55%, 1,2 dp, traço 4 dp e vão 3 dp, abaixo da marca. (6) Falha ao abrir a leitura padrão vira aviso (`card.standardFailed`); o livro segue lido.
**Consequências** Nenhum texto nem checagem do app fala em Android 14 (minSdk 26; só a seleção pede Android 15, sem mensagem): o aviso do amigo veio provavelmente do build dele.

### A-096 · Sublinhado pela linha de base, nota com borda e bolinha, título ao importar (REV-X02) · aceita · 2026-12-15

**Contexto** O PO escolheu 1B e 2B na investigação da REV-X02: o sublinhado do Ver original ficava a distâncias diferentes por linha, porque o Android arredonda para fora os retângulos de seleção; a linha pontilhada da nota era detalhe demais no celular. Pediu também a janela de título na hora, com o nome do arquivo arrumado e o título e o autor das primeiras páginas, e arrastar na tela pausada do Dinâmico como na trilha.
**Decisão** (1) Cada linha do trecho tem a linha de base sondada pela seleção do Android 15+; uma reta por mínimos quadrados (folga de 1 pt) acerta o arredondamento e o sublinhado fica 0,25 da altura mediana abaixo dela (`PdfMarks.onBaselines`). (2) Nota: borda de baixo de 1,5 dp na cor da marca a 68% de brilho e bolinha de 3,5 dp na margem direita, na cor da marca, na linha da primeira linha da nota; notas na mesma linha dividem uma bolinha, que abre um menu com elas; ao abrir o PDF, a borda de baixo de cada marca salva vai para a mesma distância da linha de base (`PdfMarks.leveled`). (3) O título nasce do nome do arquivo (`fileTitle`); um worker do extrator lê 4 páginas (`readTitlePages`, `guessTitle`: maior letra acima de 1,25× o corpo, `Info.Title` sem ruído, nome de pessoa na página do título) antes da extração; a janela troca só o campo que a pessoa não mexeu, por até 1 s, e a extração não sobrescreve título nem autor salvos. (4) Arrasto de lado na tela pausada usa a mesma conta da trilha (`dragPosition`).
**Consequências** No Redmi a leitura do título leva cerca de 0,35 s (só o texto das páginas), não os 100 ms pedidos; o PO aceitou até 1 s (L-REV-X02-4). Android 8 a 14 seguem com o sublinhado antigo.

### A-097 · OCR em lote: escala 2, pular páginas em branco e motor depois do teste nativo (M4-T01) · aceita (PO, 1B) · 2026-12-15

**Contexto** A A-039 deixou a escala 1, o pular páginas sem texto e o motor do lote para depois de medir um livro inteiro (pergunta 17). Medido no Redmi com o `n5` (319 páginas), [relatório](spikes/M4-T01-ocr-lote.md).
**Números** WASM, escala 2, app visível: 111 min, 20,9 s/página, pico 594 MB, 0 erros. Escala 1: −24% de tempo, −23% de texto e erro de 15–23% em página pt (escala 2: 1,4–2%). Páginas em branco: 33, puladas sem perder palavra, ganho de 188 s. Segundo plano: sem serviço 1 página em 10 min; com serviço `dataSync` o WebView para depois de ~1 min.
**Decisão proposta** (1) Escala 2. (2) Pular página com tinta < 0,1% e fundo claro. (3) O WebView não roda o lote com o app fechado, nem com serviço: se o PO quiser o lote em segundo plano, medir o Tesseract nativo (Tesseract4Android, Apache-2.0) num serviço Kotlin antes da M4-T02; se aceitar o app aberto, a M4-T02 segue em WASM com pausa e retomada.
**Consequências** O pdf.js do lote não pode depender de `requestAnimationFrame` (não dispara com a página escondida). **Resposta do PO (1B, 2026-12-15):** o lote também roda com o app fechado; o próximo passo é o teste do Tesseract nativo num serviço Kotlin no Redmi, antes da M4-T02. Alerta do PO: a Xiaomi (HyperOS) resiste a manter apps muito tempo em segundo plano, mesmo sem restrição de bateria, mas um livro de 1 a 2 h deve caber; se um teste em segundo plano falhar, pode ser do sistema, não do código. Deixar o app aberto na tela foi só para a medição, não é o plano. Fecha a A-039 (o lote sai do WASM se o teste nativo confirmar).


### A-098 · Lote de OCR no Tesseract nativo num serviço Kotlin (M4-T01b) · aceita (segue a 1B da A-097) · 2026-12-15

**Contexto** A A-097 tira o lote do WASM se o Tesseract nativo rodar com o app fechado. Medido no Redmi com o `n5`, [relatório](spikes/M4-T01b-ocr-nativo.md).
**Números** Tesseract4Android 4.9.0 (OpenMP) num serviço `dataSync` com wake lock, app fechado e tela apagada: 319 páginas em 24 min (WASM com o app na tela: 111 min), pico 158 MB (594 MB), texto 95–99,7% igual ao do tesseract.js nas páginas boas.
**Decisão** O lote da M4-T02 roda no Tesseract nativo (OpenMP) num serviço Kotlin `dataSync` com wake lock parcial, escala 2 e o pular de página em branco da A-097. O WebView só mostra progresso e páginas prontas. A variante de 1 thread fica descartada (1,8× mais lenta).
**Dependência** `cz.adaptech.tesseract4android:tesseract4android-openmp:4.9.0` (JitPack; Apache-2.0; Tesseract Apache-2.0, Leptonica BSD-2, libjpeg-turbo e libpng permissivas); 8,3 MB de `.so` em arm64; Android nativo, não roda no navegador (o PC da M5 precisará de outro adaptador).
**Consequências** Conferido pelo PO com o gesto real de fechar nos recentes da HyperOS e o celular bloqueado: 319 páginas em 22 min, pico 143 MB (no cabo; Doze de bateria não medido). O limite de 6 h/dia do `dataSync` cabe, mas a M4-T03 deve pausar e retomar no `onTimeout`.

### A-099 · Páginas do OCR gravadas uma a uma e o Book montado no fim (M4-T02) · aceita · 2026-12-15

**Contexto** A M4-T02 liga o serviço da A-098 à importação: o OCR começa sozinho quando a extração acusa PDF sem texto (A-020) e as páginas prontas precisam sobreviver ao fechar o app.
**Decisão** (1) O serviço Kotlin grava cada página em `files/ocr/<sha256>/page-NNNN.json`, já no formato `OcrPageInput` do extrator, por arquivo temporário e renomeação: a página fica inteira ou não existe. As páginas vão em ordem; prontas = prefixo. (2) Página em branco (A-097) vira página sem linhas. (3) Quando todas estão salvas, um worker do WebView lê os arquivos e roda `ingestOcr` + `buildBook`, o mesmo caminho da CLI; o `Book` vai para a biblioteca como qualquer outro. (4) Sem raster no lote: o estilo estimado da E9-T03 fica de fora (custaria levar a imagem de cada página ao WebView). (5) Ao abrir a biblioteca, card com OCR começado e não terminado reinicia o serviço, que pula as páginas salvas. (6) Remover o livro para o serviço e apaga a pasta. (7) A notificação usa `card.processing` e `pdf.ocr.title` do TEXTOS.md.
**Medido** Redmi, instalação separada, comparando com a CLI (tesseract.js) por `scripts/ocr/compare-books.mjs`: `n5-en` (5 págs.) 97,1% das palavras iguais; `n5-pt` (319 págs.) 97,0%, ~22 min com o app em segundo plano e ~10 s para montar o `Book`. Matar o app na página 34 e reabrir seguiu da 35, sem tocar nas salvas.
**Consequências** Ler as páginas prontas antes do fim (Dinâmico e seleção) fica para a M4-T03/M4-T04. O APK de depuração passa de 17 para 54 MB (`.so` das 4 arquiteturas e 7,6 MB de modelos); BACKLOG.

### A-100 · Parar, continuar e pausa do OCR em lote (M4-T03) · aceita · 2026-12-16

**Contexto** A M4-T03 controla o OCR da A-099 pela biblioteca e pelo leitor (pergunta 10). O leitor roda em outro processo (A-088).
**Decisão** (1) Parar grava o marcador `files/ocr/<sha256>/cancelled`; o serviço olha o marcador antes de cada página e antes de salvá-la: a página em andamento é descartada e as salvas ficam. Arquivo, e não chamada, para o leitor parar do próprio processo. (2) Livro parado não volta sozinho ao abrir a biblioteca; só Continuar tira o marcador e recomeça das páginas salvas. (3) No `onTimeout` do `dataSync` (A-098) a fila pausa sem marcador e a próxima abertura da biblioteca retoma. (4) O contador é sempre o das páginas salvas: o card ouve os eventos do serviço e a faixa do leitor lê a pasta a cada 1,5 s.
**Consequências** Controles: linha no ⋮ do livro (Parar/Continuar processamento), botão Continuar no card parado e faixa no pé do leitor com Parar/Continuar (LACUNAS). Testes: `OcrPagesTest` (parar no meio da página, retomar) e `ocr-state.test.ts` (transições).

### A-101 · Seleção do texto reconhecido no PDF escaneado (M4-T04) · aceita · 2026-12-16

**Contexto** A M4-T04 torna selecionável o texto da A-099 no leitor Kotlin (A-043), que só seleciona páginas com camada de texto.
**Alternativas** (1) Gravar uma camada de texto no PDF; (2) selecionar pelas caixas do JSON de cada página, sem tocar no PDF.
**Decisão** (2). Página com `files/ocr/<sha256>/page-NNNN.json` é selecionada pelas palavras do OCR (`OcrLayer.kt`): caixas divididas pela escala da imagem e levadas aos pontos da página; ordem de leitura do arquivo; palavra sem texto ou sem caixa fica de fora. Pressão longa precisa acertar a palavra (folga de 3 pt); a alça pega a palavra mais próxima. Página sem JSON é lida de novo a cada pressão, então as prontas já selecionam com a fila andando. Vale também no Android 8 a 14.
**Consequências** Destaque, nota, Dinâmico e Copiar usam o mesmo `PdfSelection`, então a persistência e o desenho sob zoom não mudam. Testes: `OcrLayerTest` (projeção, ordem, caixas ausentes) e o modo `-e ocr true` do `PdfViewerTest`. "Ver original" em página escaneada segue sem texto (BACKLOG).

### A-102 · Ver original de um trecho separado: bordas achadas pelo texto (REV-X03) · aceita · 2026-12-16

**Contexto** Separar um trecho deixa as duas metades com o mesmo bloco de origem e a mesma caixa, então o Ver original sublinhava o bloco inteiro nas duas (A-095).
**Alternativas** (1) Guardar no `Overlay` a posição de cada palavra; (2) mandar ao leitor as palavras da borda e achá-las no PDF.
**Decisão** (2), sem mudar o esquema. `sourcePassage` manda as 8 primeiras palavras quando o trecho começa dentro do primeiro bloco e as 8 últimas quando termina dentro do último. O Kotlin procura com `Page.searchText` (Android 15+), fica com a caixa que melhor contém a borda, pode pular até 2 palavras de fora que o PDF não tem (número de nota colado, hífen) e recusa achados ambíguos com menos de 4 palavras. Sem achado, ou antes do Android 15, segue o bloco inteiro.
**Consequências** Testes: `corrections.test.ts` (`sourcePassage`), `PdfMarksTest` (`trimRows`) e as sondas `passage`/`search` do `PdfViewerTest` (64 casos no Redmi, n1, n2 e n3).

### A-103 · Pausa entre trechos, toque na palavra, carrossel elástico e piscada (REV-X03) · aceita · 2026-12-16

**Contexto** Pedidos do PO na rodada REV-X03; a spec não traz os números.
**Decisão** (1) "Pausa antes do próximo trecho" só aparece com Continuar: 0 a 60 s, inteiro, padrão 0; a última palavra fica na tela esse tempo. (2) Toque na palavra conta ao soltar, se o dedo ficou menos de 400 ms e dentro da folga do toque do Android; senão é arrasto e a palavra embaixo do dedo é ignorada. Na pausa simples, arrastar a tela da direita para a esquerda avança; a trilha não muda. (3) Carrossel das Notas puxa até 72 px com resistência crescente e volta em 320 ms. (4) Piscada: subida exponencial de 250 ms e saída ease-out de 1 s, sem patamar; com animações desligadas no Android fica a piscada curta antiga.
**Consequências** Textos `dyn.gap*` em TEXTOS.md; LACUNAS registra as escolhas visuais. Testes em `playback`, `pause`, `book-reading`, `elastic-strip` e `PdfMarksTest`.

### A-104 · Número da versão beta e assinatura do release · aceita (PO, Beta 0.28.40) · 2026-12-17

**Contexto** O PO quer um APK beta compilado para testadores, com versão "Beta 0.A.B": A = etapas planejadas das fases M concluídas, B = extras (correções, rodadas visuais e de debug, spikes fora do plano), contados por PR mesclado; PRs só de documentação e a trilha REV do extrator ficam fora.
**Decisão** Primeira beta: `versionName "Beta 0.28.40"`, `versionCode` = A × 100 + B (2840), que cresce a cada etapa ou extra. A chave de assinatura é do PO e fica fora do repositório (`*.jks` no `.gitignore`); o Gradle só assina quando `PAGEPACE_KEYSTORE` e a senha estão no ambiente, e `apps/reader/scripts/build-beta.ps1` pede a senha sem gravá-la. Sem essas variáveis, o release sai sem assinatura, como antes (CI).
**Consequências** Perder a chave obriga quem tem o beta a desinstalar para atualizar; o PO guarda uma cópia. Cada beta nova recalcula A e B.

### A-105 · Arrasto para a esquerda nas duas pausas, cores do CSS minificado e Beta 0.28.42 (REV-X04) · aceita · 2026-12-17

**Contexto** O PO pediu o arrasto da pausa com contexto igual ao da simples (A-103). Um testador achou a leitura padrão quebrada no Meia-noite: o minificador de CSS do build escreve o `--scrim` como hex de 4 dígitos (alfa por último) e o leitor Kotlin só lê `#rrggbb`/`#aarrggbb`.
**Decisão** (1) Na tela pausada, arrastar da direita para a esquerda avança nas duas pausas; a trilha segue da esquerda para a direita. (2) `androidColor` aceita `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa` e a notação funcional, e move o alfa para a frente; o motivo de uma falha ao abrir vai para o log e para o aviso. (3) Nova beta pela regra da A-104: A = 28, B = 40 + 2 PRs desta rodada = 42, `Beta 0.28.42` (código 2842).
**Consequências** Os temas Dia, Tarde e Noite também recebiam o scrim com o alfa no lugar errado (fundo do aviso transparente); agora todos chegam certos. Teste: toda cor de tokens.css vira uma cor que o Android aceita.

### A-106 · Casca do Windows: Tauri 2 com WebView2 (M5-T01) · aceita · 2026-12-17

**Contexto** A A-053 manda testar o Tauri primeiro e só medir o Electron se ele falhar. Medido neste PC (Windows 11 Pro, WebView2 159.0.4402.55): `apps/desktop` abre a interface do leitor (`apps/reader/dist`) servida de dentro do programa (`http://tauri.localhost`).
**Decisão** Ficar com o Tauri 2 (`tauri` 2.13.1, `@tauri-apps/cli` 2.13.1, ambos MIT ou Apache-2.0, sem plugins por enquanto). Instalador NSIS só para o usuário atual (sem administrador), versão igual à beta do Android (0.28.42). A CSP bloqueia qualquer endereço de fora (só `'self'`), então a casca roda sem internet. Se faltar o WebView2, o instalador baixa o bootstrapper da Microsoft (`downloadBootstrapper`). O Electron não foi medido: nenhum critério falhou.
**Medições** Instalador 3,8 MB; programa 5,9 MB; instalar em 1,6 s; abrir e desenhar a biblioteca em menos de 3 s (o teste espera 2 s de folga); `localStorage`, WebAssembly, Worker e escrita em `%APPDATA%\com.pagepace.desktop` funcionam; desinstalar remove programa, atalho e registro. `pnpm --filter @pagepace/desktop smoke` repete a abertura.
**Limitações** (1) Máquina sem WebView2 e sem internet não instala (o modo `offlineInstaller` somaria ~130 MB). (2) Instalador sem assinatura de código: o SmartScreen avisa na primeira vez. (3) Compilar exige Rust e as Build Tools do Visual Studio; o CI não compila a casca. (4) Importar PDF, banco e arquivos ainda são só do Android (M5-T02). (5) Sem Windows 10 nem máquina sem WebView2 para testar aqui: ficam no checklist manual.

### A-107 · Biblioteca local no Windows: SQLite no Rust, cópia do PDF e PDF.js no próprio worker (M5-T02) · aceita · 2026-12-17

**Contexto** A M5-T02 pede livros, `Book`, metadados e notas guardados na pasta do app no Windows, reabrindo sem internet depois de mover o PDF original, com busca e filtro ≤100 ms em 5.000 notas.
**Decisão** O mesmo `storage.ts` e o mesmo fluxo de importação do Android; só o acesso ao disco muda (`apps/reader/src/library/desktop.ts`). No Rust: `rusqlite` 0.44 com SQLite embutido (`bundled`, MIT), `sha2` 0.11 (MIT/Apache-2.0) e `tauri-plugin-dialog` 2.9 (MIT/Apache-2.0, traz `rfd` e `tauri-plugin-fs`). Banco em `%APPDATA%\com.pagepace.desktop\pagepace_library.db` (WAL, `synchronous=FULL`, migrações do `libraryMigrations` por `user_version`, cada uma numa transação); PDF copiado para `pdfs/<sha256>.pdf` com o hash calculado na cópia; `Book` e arquivos gravados num `.part` e renomeados por cima. Erros com o mesmo código do Android (`NO_SPACE`, `CANCELLED`, `COPY_FAILED`). A página lê o PDF pelo protocolo `asset`, liberado só para `pdfs`. A ponte usa `window.__TAURI_INTERNALS__` (o que `@tauri-apps/api` embrulha), sem dependência nova no JS.
**WebView2** Um worker criado dentro de outro worker nunca carrega no Tauri, e o PDF.js esperava o seu para sempre. No Windows, os workers de extração e de título recebem o nome `pagepace-inline-pdfjs` e rodam o PDF.js na própria linha do worker (`globalThis.pdfjsWorker`); o Android não muda.
**Medições** (este PC, `pnpm --filter @pagepace/desktop smoke`) Importar, extrair, apagar o original e reabrir: livro, título dos metadados, `Book` e PDF voltam. Com 5.000 notas: busca 11 a 12 ms, filtro por livro 9 a 11 ms, carregar a aba 74 a 103 ms (IPC e validação). Instalador 4,4 MB (era 3,8).
**Limitações** Leitores (PDF original e Dinâmico) só na M5-T03; OCR no Windows tem validação própria (PDF escaneado mostra "sem texto"). O SQL vem da página: aceitável porque ela só carrega código do próprio programa (CSP sem endereços de fora).

### A-108 · Fase M5D: telas próprias do PC · aceita · 2026-12-18

**Contexto** O plano só adaptava as telas do celular à janela do Windows; nenhum quadro do protótipo foi feito para computador. O PO pediu telas próprias para o PC, com planejamento, protótipos e implementação, depois do M5.
**Decisão** Nova fase M5D entre M5 e M6 (o nome mantém a ordem sem renumerar o M6): planejar (T01), prototipar e aprovar com o PO (T02), implementar biblioteca, leitores e notas (T03–T06) e conferir numa rodada visual própria (T07); números trocados pela A-109. O layout depende da largura da janela, não da plataforma; tokens, TEXTOS e DESIGN valem igual. A rodada "Biblioteca e leitores no Windows" após a M5-T03 passa a conferir só uso e ajuste das telas do celular na janela.
**Consequências** M5-T03 e M5-T04 seguem como estão. Protótipo e capturas ficam fora do git, como o do celular.

### A-109 · Fidelidade visual do celular dentro da M5D · aceita · 2026-12-18

**Contexto** Só a primeira rodada visual do Android foi feita (M1). Quatro grupos já cumpriram o marco (dinâmico, PDF e seleção, notas, importação e OCR) sem virar tarefa. O PO pediu que voltem depois do planejamento visual do PC, por serem menos telas.
**Decisão** Na M5D, depois de M5D-T01 (planejar) e M5D-T02 (protótipos do PC): M5D-T03 deixa todas as telas existentes do celular o mais próximo do protótipo; M5D-T04 desenha em HTML, no estilo dos quadros, as telas sem protótipo, pede a aprovação do PO e só então implementa. A implementação do PC vira M5D-T05 a M5D-T08 e a rodada do PC, M5D-T09. Entendi "planejamento visual do PC" como planejar e prototipar (T01 e T02).

### A-110 · Leitores no Windows: visualizador PDF.js na página e contexto abaixo (M5-T03) · aceita · 2026-12-18

**Contexto** No Android a leitura padrão é o visualizador Kotlin (A-042), que o Windows não tem. A M5-T03 pede os dois modos, anotar, reabrir pelo trecho, atalhos, contexto abaixo e nota por ponteiro.
**Decisão** O plugin `PdfViewer` ganha uma implementação web (`pdf-viewer-desktop.ts`), usada só fora do Android: páginas em canvas do PDF.js (só as perto da tela, teto de 12 Mpx por página), camada de texto do PDF.js para a seleção nativa, a mesma barra (Destacar, Nota, Dinâmico), marcas e balão. Manda os mesmos eventos do Kotlin, então `reading-flow.ts`, notas e posição não mudam. Uma instância só (o Capacitor chama o carregador uma vez por ouvinte). Esc é o voltar do PC (`pagepace-back`). Sem dependência nova.
**Dinâmico** "Contexto abaixo" (READING-MODES, PC): página do PagePace na metade de baixo, lidas em tinta, atual em `--amber-ink`, próximas em `--ink2`; clique leva à palavra. Ligado por padrão e só no Windows (`pagepace.belowContext`). Atalhos: Espaço, ←/→ (Shift: 5), ↑/↓ e PageUp/PageDown.
**Medições** (este PC, `smoke`, livro de 300 páginas com imagem, aberto durante a importação) Primeira página 0,79 a 0,86 s; rolar as 300 páginas 3,8 a 4,1 s (mediana 12 a 13 ms por página, máximo 57 ms); no máximo 3 canvases ao mesmo tempo; heap JS de 4,7 MB para 7 a 13 MB depois de rolar tudo.
**Limitações** Busca, Sumário, Ajustes de página, alça lateral e seleção entre páginas ficam para depois (como no celular); "Ver original" sublinha a caixa inteira, sem cortar nas palavras de começo e fim. A memória do processo do WebView2 não é medida, só o heap JS e o número de canvases.

### A-111 · Instalar, atualizar e restaurar no Windows (M5-T04) · aceita · 2026-12-18

**Contexto** A M5-T04 pede que instalar e atualizar guardem livros, notas e posição, que uma cópia de segurança restaure os dados e que importar e ler não usem a rede.
**Decisão** Cópia de segurança é uma pasta comum escolhida pela pessoa (Configurações › Aplicativo, só no Windows): banco copiado por `VACUUM INTO` (cópia consistente com o app aberto), `pdfs/`, `books/`, as configurações do `localStorage` e um `pagepace-backup.json` gravado por último (pasta sem ele não é cópia). Restaurar confere manifesto, `quick_check` e versão do esquema (cópia de versão mais nova é recusada), prepara tudo dentro da pasta do programa, fecha o banco e troca; a biblioteca de antes fica em `before-restore` até a próxima restauração e qualquer falha deixa tudo como estava. Sem ZIP e sem dependência nova. O WebView2 abre com `--disable-background-networking --disable-component-update` (além das opções do Tauri): sem isso ele abria uma conexão com a Microsoft (150.171.22.17:443) em algumas execuções.
**Verificação** `smoke` ganhou cópia, mudança, restauração e reabertura (título, 5.000 notas, posição do PDF, configurações, PDF e `Book`) e lista as conexões TCP do programa e dos processos do WebView2 em todas as execuções: nenhuma. `update-check` gera dois instaladores com identidade de teste (outro nome e outra pasta de dados, nunca a biblioteca do usuário), instala o antigo do zero, enche, atualiza por cima com o NSIS silencioso, confere tudo, restaura a cópia feita pela versão antiga e desinstala (a pasta de dados fica): 15 de 15.
**Limitações** A troca de versão foi entre duas compilações do mesmo código (0.0.1 e 0.28.42), com o mesmo esquema; migrações reais são as de `storage.ts`. "Sem rede" foi conferido pelas conexões, não com o cabo desligado. Cópia automática e serviço online ficam fora (BACKLOG).

### A-112 · Plano das telas do PC: decisões menores (M5D-T01) · aceita · 2026-12-18

**Contexto** A M5D-T01 planeja as telas do PC (`ux/TELAS-pc.md`). Larguras, navegação, uma ou duas páginas, painéis e biblioteca mudam o produto e ficaram para o PO (perguntas 22 a 26, recomendações marcadas como provisórias).
**Decisão** Teclado, mouse, clique direito e arrastar valem em todas as larguras (dependem do aparelho, não da janela). Foco visível: contorno 2 px `--ink` com folga de 2 px. Atalhos: os da M5-T03 (A-110) mais Ctrl+O, Ctrl+F, Ctrl+1/2/3, F11, F2, Delete, Shift+F10 e Ctrl+Z enquanto o aviso de Desfazer aparece. Clique direito abre o mesmo popover estilizado (card = itens do ⋮; seleção = Copiar, Destacar, Nota, Dinâmico); nunca o menu do WebView2. Arrastar PDF fora dos leitores = mesmo fluxo do +. No PC a barra de cima do PDF fica fixa e a barra de rolagem substitui a alça lateral.
**Consequências** Desenho, textos novos (dicas de atalho, "Solte para adicionar", "clique" no lugar de "toque") e tokens de estado do ponteiro entram na M5D-T02.

### A-113 · Telas do PC: respostas do PO às perguntas 22 a 26 (M5D-T01) · aceita (PO) · 2026-12-18

**Contexto** A M5D-T01 deixou cinco escolhas para o PO (larguras, navegação, páginas do PDF, painéis, biblioteca).
**Decisão** 22: PC e celular são interfaces separadas; no Windows a interface é sempre a do PC e se adapta a qualquer largura (estreita, média, larga) sem virar a do celular. Revoga a regra da A-108 de escolher o layout pela largura. 23A: barra lateral à esquerda. 24A: uma página por padrão, "Duas páginas" no ⋮ do PDF, por livro. 25A: painel à direita no leitor PDF (Sumário, Destaques, Notas) e aba Notas com lista e nota lado a lado. 26B: grade de capas grandes com card próprio do PC; o clique mostra as informações deslizando de trás da capa para o lado.
**Consequências** O PC não reaproveita as telas do celular: janela mínima de 640 × 480 e cada tela do PC com versão estreita no protótipo (M5D-T02). Abrir o livro vira "Ler", clique duplo ou Enter (LACUNAS). Android sem mudança.

### A-114 · Regras de design do PC (M5D-T01) · aceita · 2026-12-18

**Contexto** O PO pediu telas do PC com interface e regras próprias, não adaptadas do celular, e sem cara de programa feito às pressas (bordas muito arredondadas e afins). Ficam a paleta e as regras de marca, como o primário com o gradiente amarelo e laranja (`--hot`).
**Decisão** Novo arquivo quente `DESIGN-pc.md`, lido junto com `DESIGN.md`. Herda paleta, temas, `--hot` com ruído, fontes, ornamento, textos e regras de leitura. Troca: cantos de 0 a 8 px (nada de pílula), separação por linhas e fundos sem sombras, escurecimento sem desfoque, controles de 32 px, painéis no lugar de folhas, listas suspensas no lugar de diálogos curtos, dica com atalho no lugar do marquee, faixa gradiente no item ativo. Janela mínima 640 × 480.
**Consequências** Os valores são a proposta para o protótipo da M5D-T02, onde o PO aprova ou pede ajuste. O celular não muda.

### A-115 · Protótipos do PC aprovados e três formas de pausa no Dinâmico do PC (M5D-T02) · aceita (PO) · 2026-12-18

**Contexto** O PO aprovou os 47 quadros da M5D-T02 com um adendo: a tela dividida do Dinâmico (palavra em cima, página embaixo) já faz o papel da pausa com contexto, e ele quer também a forma do celular.
**Decisão** No PC, "Pausa" nos Ajustes de leitura tem três opções: Simples (só a linha da palavra), Contexto abaixo (tela dividida, padrão) e Com contexto (a página em volta da palavra, centrada, como no celular). O interruptor "Contexto abaixo" sai e vira essa opção. Quadros PC 35 a 37.
**Consequências** M5D-T07 implementa as três formas; texto novo `pc.pauseHint`. O celular não muda. Escolhas menores do protótipo seguem na LACUNAS (M5D-T02).

### A-116 · O livro abre no último modo; Modo, Velocidade e Trecho no ⋮ (M5D-T03) · aceita (PO) · 2026-12-18

**Contexto** Pergunta 27, opção A: a entrada provisória do card (Leitura padrão, Leitura dinâmica e sumário) dá lugar ao fluxo da spec (TELAS-biblioteca §§5–6, quadros 7, 8 e 70–72).
**Decisão** O toque no card abre o livro no último modo, guardado no `mode` da leitura do livro (`"dynamic"` ou `"standard"`), sem mudar o progresso. Sem leitura guardada, um livro com posição no PDF abre no PDF; senão, "Como você quer ler?" mostra os dois cartões (Dinâmica leva ao painel, com "Escolher outro modo"). Sem texto extraído, o toque abre o PDF. O ⋮ ganha Modo de leitura, Velocidade e Tamanho do trecho do livro, com o valor atual.
**Consequências** O sumário sai do card (fica no ⋮ do PDF). Textos novos `menu.mode.dynamic` e `menu.mode.standard`. Escolhas menores na LACUNAS (M5D-T03).

### A-117 · Extração em pausa, sem recomeçar, enquanto o PDF está aberto · aceita (PO) · 2026-12-18

**Contexto** O PO relatou que abrir um livro em processamento e sair dele recomeçava a extração do zero (alternativa C da A-093). Ele quer que continue de onde estava.
**Alternativas** A) liberar a extração junto com o PDF (pico somado de 555 MB na M3-T06, acima dos 500 da A-094); B) retomada no extrator, com `pageRange` e as páginas já lidas (mexe no núcleo e nas métricas); C) segurar o worker entre duas páginas enquanto a biblioteca está oculta.
**Decisão** C. `runPausingWhileHidden` (`foreground-work.ts`) manda `pause`/`resume` ao worker (`extraction.worker.ts`), que espera antes de ler a página seguinte; o card mantém a contagem. Substitui a parte "recomeçar do início" da A-093; a extração continua sem rodar junto com o PDF.
**Consequências** No Redmi, um PDF sintético de 3.000 páginas parou na 1.704 com o PDF aberto e seguiu da 1.704 ao voltar. O worker parado segura o que já leu enquanto o leitor está aberto: com ele parado na página 406, a soma (app, WebView e `:pdf`, PSS) deu 478 MB; com o mesmo livro já extraído e o PDF aberto, 595 MB. Excluir ainda aborta o worker na hora.

### A-118 · Inter e Playfair Display dentro do app (OFL 1.1) · aceita (PO) · 2026-12-19

**Contexto** Pergunta 28: o app pedia Inter e Playfair (DESIGN §3), mas não levava os arquivos; no Android tudo saía em Roboto e numa serifada do sistema.
**Alternativas** A) aceitar a SIL OFL 1.1 só para fontes e incluir as duas; B) fontes do sistema; C) trocar por fontes do sistema parecidas e ajustar o protótipo.
**Decisão** A, escolhida pelo PO. Subconjuntos `latin` e `latin-ext` variáveis (peso 100–900 e 400–900), sem itálico, copiados sem mudança do Fontsource 5.3 (`@fontsource-variable/inter` 5.3.2 e `playfair-display` 5.3.1) para `apps/reader/src/fonts/`, com as licenças ao lado e `@font-face` em `fonts.css`. Sem dependência npm nova. Precedente: ADR-099 do extrator.
**Consequências** +193 KB no app; nenhum pedido de rede. Vale para a interface web (Android e Windows). O leitor nativo do PDF (Kotlin) segue com as fontes do sistema (LACUNAS 2026-12-12).

### A-119 · Telas do celular sem quadro: desenhar, aprovar e só então implementar (M5D-T04) · aceita (PO) · 2026-12-19

**Contexto** A M5D-T03 deixou 17 telas e estados do Android sem quadro no protótipo.
**Alternativas** A) desenhar em HTML local no estilo dos quadros e implementar depois do aceite; B) implementar direto pela spec.
**Decisão** A, pedida pelo PO. Desenhos n01–n17 fora do git (prototipos/celular-novas); aceite com ajustes: número centralizado no campo da pausa, contexto a 25% (2B) e sete telas com quadro para outra tarefa (3A).
**Consequências** Especificação em `TELAS-celular-sem-quadro.md`; lacunas em LACUNAS 2026-12-19.

### A-120 · Curvas de nível animadas no PC (M5D-T05) · aceita (PO) · 2026-12-19

**Contexto** O PO pediu um ornamento próprio para as telas do PC: o padrão topográfico do celular, animado (ideia de After Effects: ruído grande, posterizado, só as bordas).
**Alternativas** A) só nas faixas de título; B) faixas e barra lateral borrada; C) fundo inteiro e barra lateral. Técnica: vídeo, SVG fixo, ou canvas com ruído calculado.
**Decisão** B, com 3 linhas, intensidade suave (`--orn`/`--ornA`) e lateral mais borrada. Canvas 2D: ruído simplex 3D (o tempo é o 3º eixo) numa grade de 7 px, bordas por marching squares, 24 quadros/s, só nas áreas visíveis; para com a janela escondida. Meia-noite e Reduzir efeitos: sem ornamento; animação reduzida: quadro parado.
**Consequências** Motor em `apps/reader/src/library/topography-motion.ts`, só no Windows; protótipo local `prototipos/PagePace-pc-topo.html`. A-024 continua valendo no celular.

### A-121 · Ícone do Windows com as barras maiores · aceita (PO) · 2026-12-20

**Contexto** O PO achou a logo do ícone do PC pequena demais, com muita margem laranja em volta.
**Alternativas** A) manter o bloco a 55% da A-030 (feito para a máscara do Android); B) aumentar o bloco só no ícone do Windows.
**Decisão** B: bloco a 80% em `prepare-shell.mjs`; cores, cantos e desenho iguais. O Windows não recorta o ícone, então a margem de segurança do Android não se aplica.
**Consequências** Todos os tamanhos do Tauri são gerados de novo no build; o ícone do Android não muda.
