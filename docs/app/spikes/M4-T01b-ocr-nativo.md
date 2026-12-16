# M4-T01b · Tesseract nativo num serviço Kotlin, com o app fechado · 2026-12-15
**Resumo**
1. Mesmo livro da M4-T01 (`n5-pt-astrofisica`, 319 páginas), mesmos modelos (`best_int` por+eng, LSTM), mesma escala 2 e mesma regra de página em branco, agora com **Tesseract4Android 4.9.0 (Tesseract 5.5.1, OpenMP)** num serviço `dataSync` com wake lock parcial, app fechado (tarefa removida dos recentes) e tela apagada a partir da página ~80.
2. **Livro inteiro: 24 min** (1.437 s), contra 111 min do WASM com o app na tela (**4,6×**). 319 de 319 páginas, 0 erros, 33 em branco puladas, primeira página pronta em 1,5 s.
3. **Memória: pico de 158 MB** (soma do `dumpsys meminfo`), contra 594 MB. O processo nunca foi congelado.
4. **Texto praticamente igual** ao do tesseract.js: 95 a 99,7% de concordância de caracteres em páginas boas, 89,5% numa página fraca (em que o nativo teve confiança maior).
5. **Conferência do PO:** aberto pelo ícone e fechado com o gesto real nos recentes (a HyperOS registra `removeTask` e `doSwapUPClean`), celular bloqueado: o serviço seguiu e terminou as 319 páginas em 22 min (301 com a tela apagada), pico 143 MB.
6. Decisão (A-098): o lote da M4-T02 usa o Tesseract nativo num serviço Kotlin.

## Método
- Redmi Note 13 (SM6225, 8 núcleos), Android 15, no cabo USB (bateria 84%, 39–43 °C). Spike em `apps/spikes/m4-native-ocr/` (Kotlin puro, sem WebView), instalação separada `com.pagepace.m4native.omp`; o app do PO não foi tocado.
- `StartActivity` inicia o serviço com o app na tela (como o app fará) e chama `finishAndRemoveTask()` (o mesmo que tirar dos recentes no Android). `OcrBatchService` renderiza com `PdfRenderer` (pontos × 2, fundo branco), roda `setImage`/`getUTF8Text`, conta as palavras com caixa (`ResultIterator`, o app vai precisar delas) e grava uma linha JSON por página.
- Duas variantes do mesmo motor: `single` (1 thread, como o tesseract.js) e `omp` (OpenMP). Memória: `Debug.getPss()` por página e `dumpsys meminfo` a cada 30 s, com o estado do processo (`cgroup` congelado ou não) e da tela.
- Qualidade: texto do nativo contra o tesseract.js no computador (`s-a6-ocr/scripts/m4t01-quality-node.mjs`, escala 2), páginas 6, 7, 8, 19, 22, 50 e 100. O texto fica fora do repositório.
- Reprodução: `apps/spikes/m4-native-ocr/scripts/README.md`.

## Resultados

**Páginas 1–30 (mesma janela da tabela de escalas da M4-T01)**
| | WASM (app na tela) | nativo 1 thread | nativo OpenMP |
|---|---:|---:|---:|
| Tempo total | 544 s | 156 s | **87 s** |
| Reconhecimento, mediana / pior | 17,8 / 42,6 s | – | 3,4 / 6,7 s |
| Caracteres | 27.297 | – | 30.931 |
| Confiança mediana (páginas com texto) | 91 | – | 92 |
| Pico | 499 MB | – | 111 MB (PSS do processo) |

**Livro inteiro (OpenMP, app fechado)**
| | WASM M4-T01 (app na tela) | nativo |
|---|---:|---:|
| Duração | 6.676 s (111 min) | **1.437 s (24 min)** |
| Por página (média) | 20,9 s | 4,5 s |
| Páginas com texto: mediana / p90 / pior | 22,6 / 34,5 / 45,2 s | 5,0 / 8,2 / 15,8 s |
| Páginas em branco puladas | 33 (0 palavras perdidas) | 33 |
| Pico de memória | 594 MB | **158 MB** |
| Confiança mediana | 93 | 92 |
- Tela ligada: 4,2 s/página (80 páginas). Tela apagada: 5,8 s/página (239 páginas), sem parar nenhuma vez.
- Verificação de tinta: 25 ms/página. Bateria 84% → 84% (no cabo); temperatura até 42,7 °C.

**Qualidade (concordância nativo × tesseract.js, escala 2)**
| Página | 6 | 7 | 8 | 19 | 22 | 50 | 100 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Concordância | 98,8% | 99,4% | 99,2% | 99,7% | 99,0% | 94,9% | 89,5% |
| Confiança WASM / nativo | 91/92 | 91/93 | 90/92 | 93/94 | 92/94 | 88/91 | 78/84 |

**Tamanho:** as bibliotecas nativas de arm64 somam 8,3 MB (Tesseract 5,0, Leptonica 2,9, libjpeg e libpng 0,5); os modelos (7,6 MB) são os mesmos de hoje. O WASM do tesseract.js (3,9 MB) e o worker saem do APK se o lote e o OCR da página aberta migrarem juntos.

## Limitações
- Sempre no cabo USB (o PO usava o cabo para outra tarefa): o Doze profundo de bateria não foi medido. O gesto real de fechar da HyperOS foi conferido e não parou o serviço.
- Uma rodada por cenário; a variante de 1 thread mediu só 30 páginas (1,8× mais lenta que a OpenMP).
- O serviço `dataSync` tem limite de 6 h por dia no Android 15: cabe com folga (24 min por livro), mas a M4-T03 deve pausar e retomar se o sistema avisar (`onTimeout`).

## Decisão proposta (A-098)
O lote da M4-T02 roda no **Tesseract4Android (OpenMP) dentro de um serviço Kotlin `dataSync` com wake lock parcial**, com escala 2 e o pular de página em branco da A-097. O WebView só mostra o progresso e as páginas prontas.
