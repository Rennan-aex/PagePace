# S-A6 · OCR no aparelho · 2026-12-05

**Resumo**
1. O que foi medido: tesseract.js 7 (WASM, modelos `best_int` `por`+`eng` servidos do próprio APK) no Redmi — tempo por página em 3 rodadas nas duas configurações de bateria, memória somada dos processos, rolagem + OCR ao mesmo tempo, tela apagada e segundo plano.
2. Número principal: **mediana 19.007 ms/página** (pior 29.952) na configuração padrão e **18.384 ms** (pior 28.430) em "sem restrições"; **pico de memória 476,8 MB**; combinado **587,6 MB**.
3. Contra o critério: as duas rodadas terminaram **sem erro e sem morte de processo**; pico do combinado **abaixo dos 600 MB** que acionariam o plano B (A-036); `.traineddata` empacotados no APK sem CDN. Falta do PO: repetir as duas configurações pela **UI do HyperOS** (medidas aqui via `adb`).
4. Limite importante: com o app em **segundo plano (HOME)** o Android **congelou** o OCR (ele parou e voltou ao voltar ao app); com a **tela apagada** ele continuou normal.
5. Decisão proposta: **o WASM basta** (OCR em lote na importação); Tesseract nativo **não entra** agora — só se o PO rejeitar ~60–80 min por livro de 319 páginas.

## Método
- Redmi Note 13, Android 15, carregando (bateria **71% → 73%** ao longo das rodadas; 38–39 °C), WebView **com.google.android.webview 158.0.8127.92** (`dumpsys webviewupdate`), tela a **60 Hz** (`peak_refresh_rate 60`; modo ativo 60,000004 Hz no `dumpsys display`).
- APK debug `com.pagepace.sa6` instalado com `adb install -r`; PDF do corpus pelo caminho Range (S-A2/A-037); **319 páginas**, 3 de texto (páginas 6, 7, 8) usadas nas 3 rodadas.
- `window.__sa6.run('ocrRun', {pages:[6,7,8], rounds:3})` via DevTools; tempo medido dentro da página (`performance.now()` em volta do `recognize`), render e boot medidos à parte.
- Memória: soma do `TOTAL PSS` dos processos do app (PROTOCOLO §2), amostrador herdado do S-A2 (`scripts/mem-sample.ps1`, ciclo real ~0,4–0,6 s por limite do próprio `dumpsys`).
- Quadros: `dumpsys gfxinfo` (reset antes/depois) e, dentro da página, os deltas de `requestAnimationFrame` da rolagem.
- Regime: nenhuma app nossa aberta além do teste; APK e dependências auditados antes de instalar.

## Resultado contra o critério

**Tempo — 3 páginas × 3 rodadas (mediana / pior das 3), em ms**

| página | (a) padrão | (b) sem restrições |
|---|---|---|
| 6 | 19.007 / 19.053 | 18.384 / 19.066 |
| 7 | 29.859 / 29.952 | 27.699 / 28.430 |
| 8 | 16.212 / 17.475 | 15.533 / 15.745 |
| geral | 19.007 / 29.952 | 18.384 / 28.430 |

- As duas configurações passaram: **0 erros, 0 reinícios**, texto idêntico nas 9 amostras de cada rodada (16.305 caracteres) — saída determinística.
- (a) **padrão**: sem entrada em `deviceidle whitelist`, `RUN_ANY_IN_BACKGROUND: default (allow)`; rodada inteira em 194,2 s. (b) **sem restrições** (via `adb`): `deviceidle whitelist +com.pagepace.sa6` → `user,com.pagepace.sa6,10423` e `RUN_ANY_IN_BACKGROUND: allow`; rodada em 185,2 s. Diferença de 3–5%, dentro do ruído; depois da medição **devolvi o aparelho ao estado (a)**.
- **Falta do PO:** repetir (b) pela UI (Ajustes → Aplicativos → PagePace → Bateria → **Sem restrições**) e confirmar que os dois estados batem.
- **Frio (depois de reiniciar o app):** boot do worker **796 ms**, primeira página **7.551 ms** (total 8.365 ms). **Escala 1** (em vez de 2): mediana **14.040 ms** (26% mais rápido) com os caracteres praticamente iguais (1.618/2.544/1.190) — alavanca de tempo se precisar.

**Memória — soma do TOTAL PSS (PIDs somados por rodada)**
- Processos somados: `29144` (app `com.pagepace.sa6`) + `29199` (renderer do WebView sob o UID do app) — depois do reinício: `19322` + `19377`.
- Ocioso **sem** OCR (n5 aberto): 326,4 / 329,6 / 329,5 MB. Ocioso **com** o worker residente: 396,5 / 403,7 / 403,7 MB → **OCR custa ~74 MB parado**.
- Pico da rodada (a): **449,2 MB**; da rodada (b): **476,8 MB**; combinado (abaixo): **587,6 MB**.
- Heap JS da página e nós de DOM: **9,5 MB / 1.300 nós**, constantes durante o OCR — o peso fica no worker + WASM, já contado no PSS.
- Contra o critério: nada acima de **600 MB** (A-036); 476,8 MB do OCR fica dentro dos 500 MB do leitor (A-036), e o combinado repete o pior caso já aceito do S-A2 (589 MB).

**Teste combinado — rolagem + OCR ao fundo**
- Rolagem de **100 páginas em 20,0 s** com o OCR de fundo ligado: **1.128 quadros, mediana 16,7 ms** (vsync de 16,7), p95 16,8, pior 83,5; **14 quadros > 34 ms**, 13 > 50 ms, **0 > 200 ms**; 103 renders (mediana 21 ms, pior 138 ms); 100 páginas renderizadas.
- `gfxinfo` do pacote no mesmo período: 120 quadros, mediana 18,0 ms, p95 37,1, pior 86,6 — o número da página (rAF) é o confiável; a divergência vem de a tela só redesenhar quando o app redesenha.
- Nesse período o OCR fez 7 páginas (mediana 3.185 ms nas páginas 1–5, quase sem texto; pior 28.813 ms na página de texto); **pico somado 587,6 MB**.

**Tela apagada e segundo plano**
- **Tela apagada** (tecla de energia, janela de 45 s): o OCR **continuou** — 4 páginas completas dentro da janela, cada uma com CPU ≈ tempo de parede (não travou, não reiniciou, 0 erros).
- **Segundo plano (HOME, 40–48 s):** o Android **congelou** o renderer. A página em andamento terminou logo após o HOME (14,0 s de CPU), a seguinte consumiu **14,2 s de CPU em 45,8 s de parede** (praticamente nada em segundo plano) e só terminou **15,4 s depois de voltar**; nenhum erro e o laço **retoma de onde parou**.
- Conclusão: sozinho, o OCR anda com a **tela apagada**; em segundo plano de verdade precisa do serviço do item (g) do **S-A8**.

**Tamanho e empacotamento dos `.traineddata` (sem CDN)**
- Origem npm: `@tesseract.js-data/eng` e `/por` 1.0.0 (MIT), `4.0.0_best_int/*.traineddata.gz` (2.952.873 e 1.392.239 B) — nada baixado em runtime.
- **Armadilha medida:** o AGP **descompacta `.gz` dentro de `assets/` e tira a extensão** (conteúdo igual ao do `gunzip`, hash conferido) — por isso o build descompacta de propósito para `public/ocr/` e o tesseract roda com `gzip: false`.
- Servido da própria origem (`https://localhost/ocr/`, 200): `worker.min.js`, `tesseract-core-simd-lstm.wasm.js`, `por.traineddata`, `eng.traineddata`.
- No APK: eng 5.199.098 → 3.034.657 B, por 2.422.444 → 1.433.289, core 3.899.472 → 1.694.051, worker 111.307 → 38.836 → **OCR custa 6.200.833 B (5,91 MB)** no APK.
- APK: **11.706.565 B** vs **5.489.506 B** do S-A3 → **+6.217.059 B (5,93 MB)**.

**Dependências (auditoria antes de instalar; A-038)**
- `tesseract.js` 7.0.0, `tesseract.js-core` 7.0.0, `@tesseract.js-data/eng|por` 1.0.0, transitivos `idb-keyval` 6.3.0 e `wasm-feature-detect` 1.10.1 — **todos Apache-2.0**, versão exata pinada, lockfile próprio (a raiz não mudou).
- Tamanho instalado: core 45,3 MB, data/eng 13,9 MB, data/por 8,1 MB, tesseract.js 1,4 MB, idb-keyval 56 KB.

**Tesseract nativo — só pesquisa, não construído**
- Candidato: **Tesseract4Android** (adaptech-cz), **Apache-2.0**, 4.9.0 (Tesseract 5.5.1, Leptonica 1.85, libjpeg/libpng), minSdk 21, via JitPack, variantes Standard e OpenMP; sucessor mantido do `tess-two` (abandonado).
- Tamanho: **AAR ~12,2 MB**; `traineddata` v4 precisa ficar em `filesDir/tesseract/tessdata` (cópia dos assets → ~7,6 MB em disco duplicados).
- Integração: plugin Capacitor pequeno em Kotlin/Java chamando `TessBaseAPI` em thread própria, transferindo o bitmap da página e devolvendo texto/caixas — **estimativa 200–400 linhas** + NDK no projeto.
- Ganhos esperados (não medido, estimativa): **3–10× mais rápido** que o WASM (da ordem de 2–6 s/página contra os 15–30 s medidos).

## Limitações (o que NÃO foi medido)
- As duas configurações de bateria foram aplicadas por `adb` (fingerprint anotada acima), **não pela tela do HyperOS**; falta o PO confirmar. Tempo de tela apagada testado 45 s e segundo plano 40–48 s — não horas.
- Não existe ainda serviço de segundo plano (S-A8 item g): o teste foi o laço do spike, não o serviço real.
- Só o scan `n5` (pt) e as páginas 6–8; `eng` entrou como modelo mas não foi testado em página em inglês; escala padrão 2 (a escala 1 foi medida uma vez).
- Não medido: ganho real do Tesseract nativo (só estimativa) e `performance.memory`/`chrome://inspect` (o heap da página foi lido pela API do WebView).

## Decisão proposta (para o PO; vira ADR se aceita)
1. **WASM basta** (A-039): tesseract.js no WebView segue como caminho do OCR em lote na importação (A-020). Tempo de 15–30 s/página e ~**60–80 min para um livro de 319 páginas** (estimativa a partir das páginas medidas) acontecem com o app aberto ou com a tela apagada.
2. **Tesseract nativo não entra agora** — o gatilho da A-033 continua fechado. Reabrir só se (i) o PO rejeitar o tempo de importação, (ii) precisar rodar em segundo plano de verdade (aí serviço S-A8 + nativo juntos) ou (iii) o pico combinado passar de 600 MB.
3. **Alavancas baratas antes de qualquer código nativo:** escala 1 do OCR (−26% de tempo, mesmo texto) e pular páginas sem texto (as 4 páginas em branco gastaram 4–7 s cada).
4. **Teto do OCR:** manter 600 MB para o conjunto leitor+OCR (o pico medido 587,6 MB repete o pior caso aceito na A-036).
