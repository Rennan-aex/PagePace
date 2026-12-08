# S-A4 · Extrator no aparelho

**Rodada de 2026-12-07.** Redmi Note 13 (`23129RA5FL`), Android 15, WebView `158.0.8127.92`, ligado ao carregador da primeira à última medição (78% → 79%). APK de teste do Capacitor 9.0.0. Os dois PDFs textuais públicos foram escolhidos pelo seletor nativo aberto pelo Capacitor. Casos escaneados com OCR ficam fora desta medição.

## Método

- **Lote:** `ingestPdfjs` → `buildBook`. **Por etapas:** `extractStream` emite página, grupo de blocos e `Book` final. Em ambos, o pipeline vai até o `Book` completo. Os dados de página e os blocos ficam no worker. A tela recebe só o progresso e as métricas.
- A tela entrega o `ArrayBuffer` ao worker por transferência. Os tempos de pipeline começam no worker e incluem a abertura do PDF, a leitura das páginas e a montagem do `Book`. O tempo total também inclui leitura do arquivo, inicialização do worker, cache e cálculo do tamanho e do hash do JSON UTF-8. A divisão pelo total de páginas inclui o custo fixo de abrir o documento.
- **Cache:** IndexedDB como adaptador de teste para o cache local de `Book` da A-031. Gravação inclui serialização e confirmação da transação. Leitura inclui acesso, parse e validação do esquema. O cálculo da chave a partir do PDF é medido à parte. Lote, por etapas e cache devolveram JSON de mesmo tamanho e mesmo SHA-256 para cada documento.
- **Memória:** soma do `TOTAL PSS` dos processos do app e do WebView associado a ele no `adb`, com três amostras em repouso por teste e coleta a cada ~1 s ([PROTOCOLO §2](PROTOCOLO.md#2-memória-adb)). Os valores da tabela usam MB decimais (1 MB = 1.000.000 bytes). A resolução do amostrador é insuficiente para isolar o pico de uma transação de cache de poucos milissegundos. O pico reportado para cache cobre a rodada inteira, incluindo uma amostra logo após o término.
- O PDF.js usado pelo extrator precisa de configuração sem DOM no worker: porta explícita para o worker interno, fontes sem registro no DOM e recursos de fonte, CMap e WASM carregados pelo worker a partir do APK. A configuração fica no adaptador de teste. O código de `packages/` é usado sem alteração.

## Extração e cache

| PDF e modo | Pipeline (total da operação) | ms/página | Pico amostrado |
|---|---:|---:|---:|
| Phobos · 10 págs. · lote | 3.867 ms (4.243 ms) | 386,7 | 482,2 MB |
| Phobos · por etapas | 3.719 ms (5.142 ms) | 371,9 | 532,7 MB |
| Phobos · cache | (578 ms) | — | 309,4 MB |
| Rebus · 99 págs. · lote | 3.146 ms (3.522 ms) | 31,8 | 318,4 MB |
| Rebus · por etapas | 3.198 ms (3.611 ms) | 32,3 | 328,2 MB |
| Rebus · cache | (431 ms) | — | 297,1 MB |

| PDF | PDF → `Book` (bytes) | Primeira página / primeiros blocos | Gravação / leitura / chave na leitura |
|---|---:|---:|---:|
| Phobos | 8.904.453 → 101.562 | 540 / 3.541 ms | 6,9 / 27,0 / 170,6 ms |
| Rebus | 859.976 → 442.238 | 278 / 2.704 ms | 28,0 / 44,8 / 31,2 ms |

Em Phobos, os primeiros blocos chegaram depois de 3,54 s dos 3,72 s do pipeline por etapas. A maior parte do tempo ocorreu na leitura e na análise, antes da montagem e do cache. Phobos tem ~8,9 MB de entrada para 10 páginas. Rebus tem ~0,86 MB para 99 páginas. O modo por etapas publica progresso e conserva os dados para análise e finalização do documento. Nesta primeira série, os modos de cada PDF rodaram em sequência no mesmo WebView, o que elevou o repouso das rodadas subsequentes.

| PDF e modo | Três amostras em repouso (KiB) | Pico (KiB) |
|---|---|---:|
| Phobos · lote | 204591 / 211016 / 210968 | 470877 |
| Phobos · por etapas | 294764 / 294720 / 294716 | 520242 |
| Phobos · cache | 296458 / 295954 / 296138 | 302116 |
| Rebus · lote | 205736 / 213090 / 213154 | 310923 |
| Rebus · por etapas | 279090 / 279032 / 279135 | 320486 |
| Rebus · cache | 285028 / 285025 / 285028 | 290114 |

Na primeira série, somamos os processos `23075` e `23276` para Phobos e `24117` e `24159` para Rebus. O primeiro de cada par é `com.pagepace.sa4` e o segundo é `com.google.android.webview:sandboxed_process0:org.chromium.content.app.SandboxedProcessService0:0`.

## Rolagem com extração em segundo plano

Repetimos Phobos com um WebView novo por rodada. O visualizador do S-A2 abriu o arquivo escolhido por uma URL `blob:`. A sonda de intervalo retornou `206`. O caminho da URL local do Capacitor foi medido no S-A2. A rolagem foi de nove alturas de página em nove segundos. O script registra o início e o fim da rolagem efetiva e do processamento para calcular a sobreposição.

| Cenário | Repouso (KiB) | Pico da rodada (KiB / MB) | PIDs app + WebView |
|---|---|---:|---|
| Cache persistido | 206096 / 213862 / 213815 | 239226 / 245,0 | 25439 + 25499 |
| Extração por etapas | 206796 / 214379 / 214191 | 500375 / 512,4 | 25752 + 25785 |
| Só rolagem | 402042 / 391083 / 391073 | 474741 / 486,1 | 26003 + 26037 |
| Rolagem + extração | 402477 / 388760 / 388509 | 618990 / 633,8 | 26324 + 26357 |

Os nomes dos processos são os mesmos da primeira série. O pico combinado foi a soma de **278.933 KiB do app + 340.057 KiB do WebView** durante os **4,33 s de sobreposição**. O WebView contribuiu com 340.057 KiB, ante 230.846 KiB no pico da rolagem isolada. O app contribuiu com 278.933 KiB, ante 243.895 KiB. A abertura do visualizador já elevou o repouso para cerca de 398 MB e a extração acrescentou pressão principalmente no processo do WebView. A coleta localiza o aumento entre os processos. Para identificar os objetos responsáveis dentro deles seria preciso perfilar alocações.

A rolagem isolada e a combinada duraram ~9,01 s, com p95 de 16,8 ms e pior quadro de 50,2 ms em ambas. As duas rodadas renderizaram seis páginas durante a rolagem e terminaram sem erro. A extração por etapas levou **373,7 ms/página** sozinha e **422,4 ms/página** durante a rolagem. Em uma leitura do cache persistido, foram 28,8 ms para recuperar e validar o `Book`, 172,0 ms para calcular a chave e 569 ms ponta a ponta. O pico da rodada de cache foi amostrado logo depois da leitura.

## Aceite da investigação

- [x] Extrator completo em worker no WebView, com dois PDFs públicos selecionados pelo Android.
- [x] Tempo por página, pico amostrado do pipeline, progresso por etapas, cache e tamanho do `Book` medidos.
- [x] Rolagem e extração concorrentes medidas com a soma dos processos. Pico **333,8 MB acima** do limite de 300 MB.
- [x] Desvios registrados. Rebus atingiu a meta de 150 ms/página e passou de 300 MB durante a extração. Phobos ficou acima das duas metas. A-045 registra a configuração do teste e os resultados que precisam ser revistos antes de liberar concorrência no app.

Para conferir o protótipo no Redmi, toque em **Adicionar PDF**, selecione Rebus e observe se o contador avança e o resumo termina com 99 páginas.

## Reprodução no Windows

Na raiz do repositório, rode `pnpm.cmd install --frozen-lockfile`. Na pasta `apps/spikes/s-a4-extrator`, rode:

```powershell
pnpm.cmd install --ignore-workspace --frozen-lockfile
pnpm.cmd run build
pnpm.cmd exec cap add android
pnpm.cmd exec cap sync android
Set-Location android
.\gradlew.bat assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n com.pagepace.sa4/.MainActivity
Set-Location ..
```

`cap add android` é só para a primeira montagem. Leve os dois PDFs públicos para o aparelho. Na mesma pasta do spike, prepare a medição e toque em **Adicionar PDF** no Redmi:

```powershell
$env:SA2_PKG = 'com.pagepace.sa4'
node ../s-a2-pdf/scripts/cdp.mjs 'sa4.hold()'
node ../s-a2-pdf/scripts/cdp.mjs 'sa4.selected()'
node scripts/measure.mjs batch (Join-Path $env:TEMP 'sa4-batch.json')
node scripts/measure.mjs stream (Join-Path $env:TEMP 'sa4-stream.json')
node scripts/measure.mjs cache (Join-Path $env:TEMP 'sa4-cache.json')
node ../s-a2-pdf/scripts/cdp.mjs 'sa4.openViewer()'
node scripts/measure.mjs viewer (Join-Path $env:TEMP 'sa4-viewer.json')
node scripts/measure.mjs combined (Join-Path $env:TEMP 'sa4-combined.json')
```

Para medir cada modo em um WebView novo, pare e reabra o aplicativo entre os modos, mande `sa4.hold()` e selecione novamente o mesmo PDF. Para cache, grave com `stream` antes de reiniciar. Para as duas rodadas de rolagem, abra o arquivo no visualizador pelo comando `sa4.openViewer()` após cada seleção. Os arquivos de resultados ficam na pasta temporária e contêm apenas métricas, nomes dos PDFs públicos e hashes.
