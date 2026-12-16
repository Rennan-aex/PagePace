# M4-T01 · Custo real do OCR em lote · 2026-12-15
**Resumo**
1. Livro escaneado inteiro (`n5-pt-astrofisica`, 319 páginas) no Redmi com tesseract.js em WASM, escala 2, app visível: **111 min** (6.676 s), **20,9 s/página** (mediana do reconhecimento 22,6 s nas páginas com texto), 0 erros, pico somado **594 MB**.
2. A escala 1 é 24% mais rápida mas perde texto: −23% de caracteres no Redmi e, em página digital pt, erro de caractere de **15 a 23%** contra **1,4 a 2%** na escala 2. Reprovada.
3. Pular páginas sem texto é seguro e barato, mas ganha pouco: 33 páginas em branco, 0 palavras perdidas, **188 s** economizados (2,8%); a verificação custa ~40 ms/página.
4. Segundo plano: sem serviço, **1 página em 10 min**. Com o serviço `dataSync` ligado, o processo fica em primeiro plano para o Android, mas o WebView **para depois de ~1 min** (8 páginas em 7 min; a página parada só terminou quando o app voltou à tela).
5. Proposta (A-097, aguarda o PO): o lote não cabe no WebView se precisar rodar com o app fechado; medir o Tesseract nativo num serviço Kotlin antes de implementar o lote.

## Método
- Redmi Note 13, Android 15, WebView 158.0.8127.92, no cabo USB (bateria 57% → 81%, 39–41 °C). Tela com 10 min para apagar.
- Spike S-A6 reaproveitado em instalação separada (`com.pagepace.sa6`, já removida), com `src/batch.ts` (laço do livro, verificação de tinta e sonda de qualidade) e um serviço `dataSync` iniciado por `adb`. O app do PO não foi aberto nem reinstalado.
- Por página: verificação de tinta (render a 0,5, margens de 6% fora, pixel 70 níveis abaixo da luminância mediana), render na escala pedida e `recognize` com `por+eng`, `best_int`, LSTM. Memória: soma do `TOTAL PSS` do app e do renderer do WebView a cada ~5 s.
- Qualidade: no computador, com o mesmo tesseract.js (`scripts/m4t01-quality-node.mjs`). Página digital pública: OCR contra a camada de texto do próprio PDF (erro de caractere e palavras recuperadas). Página escaneada: escala 1 contra escala 2 e confiança média.
- O pdf.js desenha por `requestAnimationFrame`, que não dispara com a página escondida; nas rodadas em segundo plano o script troca o rAF por `MessageChannel` antes de começar.
- Reprodução: `apps/spikes/s-a6-ocr/scripts/m4t01-*` e `scripts/m4t01-android/README.md`.

## Resultados

**Escala 1 × 2 no Redmi (páginas 1–30 do n5, app visível)**
| | escala 1 | escala 2 |
|---|---:|---:|
| Tempo total (30 págs.) | 410 s | 544 s |
| Reconhecimento, mediana / pior | 11,4 / 34,9 s | 17,8 / 42,6 s |
| Caracteres reconhecidos | 20.960 | 27.297 |
| Confiança mediana (páginas com texto) | 84 | 91 |
| Pico somado | 454 MB | 499 MB |

**Qualidade no computador (erro de caractere / palavras recuperadas)**
| Página | escala 1 | escala 2 |
|---|---:|---:|
| pt digital (wittgenstein p2, p3, p4) | 15,5 / 22,1 / 23,4% · 71–79% | 1,5 / 1,4 / 2,0% · 95–97% |
| en digital (rebus p10, p30, p60) | 1,2 / 1,6 / 2,8% · 87–97% | 0,1 / 0,2 / 0,7% · 93–99,5% |
| pt escaneada (n5 p6, p7, p8, p50): concordância 1×2, confiança | 86 / 89 / 89 / **14%** · 84–88, p50 **39** | confiança 88–91 |
| en escaneada (newton p1–p5): concordância 1×2, confiança | 84 / **23** / 86 / 89 / 86% · p2 **49** | confiança 90–92 |
O texto do Redmi e o do computador diferem levemente (136 de 319 páginas com mais de 2 caracteres de diferença): a tabela é indicativa, a ordem de grandeza vale.

**Livro inteiro (n5, escala 2, app visível)**
- 319 de 319 páginas, 0 erros, **6.676 s (111 min)**, 20,9 s/página; primeira página pronta em 16 s.
- Páginas com texto (286): mediana 22,6 s, p90 34,5 s, pior 45,2 s. Confiança mediana 93.
- Memória: 437 MB no começo, mediana 506 MB, **pico 594 MB** (o teto de 600 da A-036 vale para leitor + OCR; aqui é o OCR sozinho).
- A tela não chegou a apagar durante a rodada, então "tela apagada" segue só com a janela de 45 s do S-A6.

**Pular páginas sem texto (regra: tinta < 0,1% e fundo claro)**
- n5: 33 páginas em branco puladas, 0 com palavras; a capa (fundo escuro, 8 palavras) não é pulada. Menor tinta numa página com texto: 0,30%.
- Custo dessas 33 páginas no OCR: 188 s (mediana 4,6 s cada). Verificação: mediana 40 ms/página (~13 s no livro). Ganho líquido ~3 min (2,8%).

**Segundo plano (HOME)**
| Cenário | Páginas | Observação |
|---|---:|---|
| Sem serviço, 10 min (págs. 31→) | 1 | Processo congelado pelo Android |
| Com serviço `dataSync`, 7 min | 8 | 5 páginas no 1º minuto; a 8ª ficou 426 s parada e terminou ao voltar à tela |
- Com o serviço, o app e o renderer ficam em `fg`/FGS, cpuset `foreground`, sem congelamento (`cgroup.freeze` = 0), mas o worker do tesseract e a thread principal da página dormem: é o próprio WebView que pausa a página escondida. O S-A8 (g) mediu só 32 s e não viu isso.

## Limitações
- Um livro escaneado em pt; o en escaneado tem 5 páginas. Uma rodada por cenário (o livro inteiro leva ~2 h).
- Tesseract nativo continua sem medição (estimativa de 3–10× do S-A6). ML Kit e OCR na nuvem não foram medidos: o ML Kit é fechado e depende do Google Play, a nuvem tira o livro do aparelho (regras 5 e de privacidade).

## Decisão proposta (A-097, para o PO)
1. **Escala 2** fica (a 1 perde texto). **Pular páginas sem texto** entra no lote (seguro, ~3 min por livro).
2. **Motor e serviço:** com WASM o lote só anda com o app na tela (~110 min por livro de 319 páginas, pico ~594 MB). Se o PO quer o lote com o app fechado, a próxima etapa é um teste curto do **Tesseract nativo (Tesseract4Android, Apache-2.0) dentro de um serviço Kotlin** no Redmi, antes da M4-T02. Se o PO aceita o app aberto, a M4-T02 segue em WASM com pausa e retomada.
