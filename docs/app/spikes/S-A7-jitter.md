# S-A7 · Regularidade do leitor dinâmico e biblioteca de interface

Rodada de 2026-12-07 no Redmi (23129RA5FL), Android 15, WebView 158.0.8127.92. A área do protótipo era de cerca de 393 × 838 pixels CSS na primeira rodada e 393 × 872 após o adendo de tela cheia. O leitor usa HTML, CSS e TypeScript sem biblioteca de interface. O texto original de teste tem 43 palavras, com tamanhos variados, repetidas pela duração de cada rodada.

## Ritmo e quadros

Cada rodada roda por 120 s com o aparelho acordado, aplicativo em primeiro plano e sem toque na tela. A troca da palavra e a calibração usam `requestAnimationFrame` (chamada do WebView antes de desenhar um quadro). A taxa de atualização é estimada pela mediana de 90 intervalos consecutivos antes de cada rodada. A cada palavra, o leitor mira o quadro mais próximo de um prazo calculado a partir do início. Esse cálculo evita que o atraso de uma palavra se some ao prazo das seguintes. O leitor troca no máximo uma palavra por quadro, mesmo após um atraso.

- O **desvio acumulado** é a diferença absoluta entre a duração medida (incluindo o último intervalo) e 120 s, em porcentagem. A 800 palavras/min, 1% vale 1.200 ms.
- O **desvio por palavra** é a diferença absoluta entre o intervalo de duas trocas e o ideal. O p95 é o valor que cobre 95% dos intervalos. A 800 palavras/min, o intervalo ideal é 75 ms. A 60 Hz, um quadro vale 1.000 ÷ 60 ≈ 16,7 ms, cerca de 22% de 75 ms.
- A estimativa de **quadros perdidos** soma `max(0, arredondar(intervalo / período medido) − 1)`. Cada intervalo acima de 50 ms é contado separadamente. A medida é da cadência do WebView antes do desenho. O compositor e o painel físico do aparelho exigiriam instrumentação própria.

| Palavras/min (exibidas) | Duração / desvio acumulado | Desvio médio / p95 | Quadro medido · perdidos / > 50 ms · pior quadro |
| --- | --- | --- | --- |
| 300 (600) | 120.004,2 ms / 0,0035% | 0,93 / 0,60 ms | 16,70 ms · 5 / 0 · 33,50 ms |
| 500 (1.000) | 120.004,2 ms / 0,0035% | 4,99 / 13,70 ms | 16,70 ms · 1 / 0 · 33,40 ms |
| 800 (1.600) | 120.004,4 ms / 0,0037% | 8,35 / 8,60 ms | 16,70 ms · 3 / 0 · 33,40 ms |
| 1.000 (2.000) | 120.004,3 ms / 0,0036% | 8,08 / 9,90 ms | 16,70 ms · 2 / 0 · 33,40 ms |

**Aceite a 800 palavras/min atingido.** Desvio acumulado de 0,0037% (< 1%), p95 de 8,60 ms (≤ 16,70 ms) e nenhum quadro acima de 50 ms.

Com o modo de tela cheia, a repetição a 800 palavras/min exibiu 1.600 palavras em 120.004,3 ms (desvio de 0,0036%). O desvio médio foi 8,35 ms e o p95 ficou em 8,60 ms. A estimativa foi de 7 quadros perdidos e nenhum intervalo acima de 50 ms, com pior quadro de 33,40 ms.

Após a revisão visual e a correção das extremidades do trecho, a repetição exibiu as mesmas 1.600 palavras em 120.004,3 ms. O desvio médio foi 8,35 ms, o p95 ficou em 8,60 ms e o pior quadro foi de 33,50 ms. A estimativa foi de 4 quadros perdidos, com zero intervalos acima de 50 ms.

Após o adendo de pausa simples, contagem curta e tela acesa, a repetição exibiu 1.600 palavras em 120.004,3 ms. O desvio médio foi 8,35 ms, o p95 ficou em 8,60 ms e o pior quadro foi de 33,30 ms. A estimativa foi de 2 quadros perdidos, com zero intervalos acima de 50 ms.

### Aceite da tela

- [x] Palavra atual no centro mesmo com vizinhas longas. Foram 43 palavras em cada largura de 320, 360 e 393 pixels CSS (129 verificações no Redmi). Desvio horizontal máximo de 0,003 pixel CSS.
- [x] Durante a leitura, só a palavra fica visível. A sonda no Redmi confirmou a contagem, a palavra visível durante a leitura, as vizinhas escondidas e as barras fora da tela. A ação de pausar trouxe as vizinhas e barras de volta.
- [x] Em **Remover animações**, o deslize vira corte seco e a contagem continua. A sonda ativou `prefers-reduced-motion` e confirmou transição de 0 s, contagem e início da leitura.
- [x] No Android, a barra de status some na contagem e volta ao pausar ou retornar ao app. A sonda verificou a visibilidade no próprio sistema e confirmou que o leitor volta pausado depois de ir à tela inicial. O centro vertical da caixa da palavra ficou no mesmo ponto da tela física antes, durante e depois da leitura.
- [x] Na versão final, a pausa simples ficou com uma linha. As duas vizinhas imediatas ficaram a 30% de opacidade e as duas mais distantes a 10%, com o mesmo tamanho de letra da palavra atual. Os três ícones ficaram centralizados, com 20 px livres abaixo dos controles no Redmi.
- [x] A primeira palavra tem contexto apenas depois dela, e a última tem contexto apenas antes dela. O teste também confirmou contexto dos dois lados no meio do trecho e a mesma altura da palavra atual nas extremidades.
- [x] O primeiro toque em ▶ mostrou 3, 2 e 1 em 1.511 ms na sonda final. O teste interrompeu a primeira contagem e confirmou os três números ao tentar de novo. A retomada ficou em 516 ms sem algarismo.
- [x] A tela continuou acesa e o leitor ativo após 14 s sem toque, com o tempo de tela temporariamente em 10 s. O Android identificou a janela da S-A7 como responsável por manter a tela acesa. A pausa liberou a proteção e o ajuste do aparelho foi restaurado.

O protótipo exercita pausa, contagem e leitura. Os botões de voltar e de ajustes compõem a tela parada. A trilha só indica o progresso neste exemplo. A trilha interativa e a escolha entre pausa simples e pausa com contexto da página entram no M2 (A-050). Para conferir no celular, abra uma sessão nova da S-A7, veja a linha única na pausa e compare a engrenagem com a seta de voltar. Toque em ▶ para conferir a contagem curta e a tela com só a palavra. Toque na palavra para trazer de volta os controles e a barra de status. Com **Remover animações** ligado no Android, repita e observe se os controles somem sem deslizar.

## Comparação de bibliotecas

As quatro opções montam a mesma estrutura da tela parada, com palavras, barras, botões e progresso. Um único arquivo fornece a marcação e o comparador verifica nomes, atributos, textos e filhos dos elementos. A referência usa clonagem de um template HTML. Preact monta elementos com `h` e `render`. Solid usa o template nativo e `render`. Svelte compila o componente e confirma a montagem com `flushSync`.

O tamanho soma JavaScript e CSS minimizados de cada versão, em bytes. O valor compactado soma os mesmos arquivos com gzip. Cada opção monta 120 vezes em um quadro separado. As 20 primeiras aquecem o navegador e 100 entram na conta. A medição começa antes da chamada de montagem e termina após a consulta do tamanho da palavra, que força o cálculo de layout. Carga inicial, análise dos arquivos, pintura física, atualizações reativas e navegação ficam fora do cronômetro.

| Opção | JS + CSS / gzip (bytes) | Montagem mediana / p95 no Redmi | Versão |
| --- | ---: | ---: | --- |
| Nenhuma | 6.768 / 2.828 | 4,8 / 5,7 ms | HTML + DOM |
| Preact | 16.955 / 7.047 | 5,6 / 11,3 ms | 10.29.4 |
| Solid | 16.208 / 6.333 | 4,8 / 11,2 ms | 1.9.20 |
| Svelte | 28.414 / 11.396 | 5,1 / 9,1 ms | 5.56.4 |

Os valores são do adendo com uma única linha na pausa. Licenças e versões auditadas para o protótipo em A-046. [Preact](https://www.npmjs.com/package/preact/v/10.29.4), [Solid](https://www.npmjs.com/package/solid-js/v/1.9.20), [Svelte](https://www.npmjs.com/package/svelte/v/5.56.4).

O PO escolheu começar **sem biblioteca de interface** (1A, A-047). No comparativo usado para a decisão, a referência empatou com Solid na menor mediana e teve o menor pacote compactado. A comparação usa uma tela parada em um aparelho.

## Como repetir

No PowerShell, a partir da raiz do projeto, com o SDK do Android, Java e o Redmi conectado para depuração USB:

```powershell
Set-Location apps/spikes/s-a7-dinamico
pnpm install --ignore-workspace --frozen-lockfile
pnpm build
pnpm exec cap add android
pnpm exec cap sync android
Push-Location android
.\gradlew.bat assembleDebug
Pop-Location
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n com.pagepace.sa7/.MainActivity
node scripts/check-reader.mjs
node scripts/measure.mjs
```

Use `cap add android` só na primeira vez. Execute `check-reader.mjs` logo após abrir uma sessão nova do protótipo, antes de tocar em ▶. Aguarde a tela do leitor antes de rodar a medição. Cada linha de `measure.mjs` registra o ambiente, a centralização, uma rodada de dois minutos ou a comparação de montagem. O leitor pode ser conferido no navegador do computador com `pnpm preview` e o endereço que aparece no terminal.
