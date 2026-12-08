# S-A7 · Regularidade do leitor dinâmico e biblioteca de interface

Rodada de 2026-12-07 no Redmi (23129RA5FL), Android 15, WebView 158.0.8127.92 e tela útil de cerca de 393 × 838 pixels CSS. O leitor usa HTML, CSS e TypeScript sem biblioteca. O texto original de teste tem 43 palavras, com tamanhos variados, repetidas pela duração de cada rodada.

## Ritmo e quadros

Cada rodada roda por 120 s com o aparelho acordado, aplicativo em primeiro plano e sem toque na tela. A troca da palavra e a calibração usam `requestAnimationFrame` (chamada do WebView antes de desenhar um quadro). A taxa de atualização é estimada pela mediana de 90 intervalos consecutivos antes de cada rodada. A cada palavra, o leitor mira o quadro mais próximo de um prazo calculado a partir do início. Esse cálculo evita que o atraso de uma palavra se some ao prazo das seguintes. O teste conta uma palavra por quadro, mesmo se houver um atraso excepcional.

- **Desvio acumulado:** diferença absoluta entre a duração medida (incluindo o último intervalo) e 120 s, em porcentagem. A 800 palavras/min, 1% vale 1.200 ms.
- **Desvio por palavra:** diferença absoluta entre o intervalo de duas trocas e o ideal. O p95 é o valor que cobre 95% dos intervalos. A 800 palavras/min, o intervalo ideal é 75 ms. A 60 Hz, um quadro vale 1.000 ÷ 60 ≈ 16,7 ms, cerca de 22% de 75 ms.
- **Quadros perdidos:** estimativa pela soma de `max(0, arredondar(intervalo / período medido) − 1)`. Cada intervalo acima de 50 ms é contado separadamente. A medida é da cadência do WebView antes do desenho. O compositor e o painel físico do aparelho exigiriam instrumentação própria.

| Palavras/min (exibidas) | Duração / desvio acumulado | Desvio médio / p95 | Quadro medido · perdidos / > 50 ms · pior quadro |
| --- | --- | --- | --- |
| 800 (1.600) | 120.004,4 ms / 0,0037% | 8,35 / 8,60 ms | 16,70 ms · 3 / 0 · 33,40 ms |

### Aceite da tela

- [x] Palavra atual no centro mesmo com vizinhas longas. Foram 43 palavras em cada largura de 320, 360 e 393 pixels CSS (129 verificações no Redmi). Desvio horizontal máximo de 0,003 pixel CSS.
- [x] Durante a leitura, só a palavra fica visível. A sonda em Chromium, com a tela em tamanho de celular, confirmou a palavra visível, as vizinhas escondidas e as barras fora da tela. Um toque trouxe as vizinhas de volta.
- [x] Em **Remover animações**, o deslize vira corte seco e a contagem continua. A sonda ativou `prefers-reduced-motion` e confirmou transição de 0 s, contagem e início da leitura.

O protótipo exercita pausa, contagem e leitura. Os botões de voltar e de ajustes compõem a tela parada. A biblioteca do usuário, ajustes por livro, navegação entre trechos reais e persistência entram na implementação do app. Para conferir no celular com a S-A7 aberta, toque em ▶, espere a contagem e veja se só a palavra permanece no centro. Toque na palavra para trazer os controles de volta. Com **Remover animações** ligado no Android, repita e observe se as barras somem sem deslizar.

## Comparação de bibliotecas

As quatro opções montam a mesma estrutura da tela parada: palavras, barras, botões e progresso. Um único arquivo fornece a marcação e o comparador verifica nomes, atributos, textos e filhos dos elementos. A referência usa clonagem de um template HTML. Preact monta elementos com `h` e `render`. Solid usa o template nativo e `render`. Svelte compila o componente e confirma a montagem com `flushSync`.

O tamanho soma JavaScript e CSS minimizados de cada versão, em bytes. O valor compactado soma os mesmos arquivos com gzip. Cada opção monta 120 vezes em um quadro separado. As 20 primeiras aquecem o navegador e 100 entram na conta. A medição começa antes da chamada de montagem e termina após a consulta do tamanho da palavra, que força o cálculo de layout. Carga inicial, análise dos arquivos, pintura física, atualizações reativas e navegação ficam fora do cronômetro.

| Opção | JS + CSS / gzip (bytes) | Montagem mediana / p95 no Redmi | Versão |
| --- | ---: | ---: | --- |
| Nenhuma | 6.182 / 2.647 | — | HTML + DOM |
| Preact | 16.368 / 6.867 | — | 10.29.4 |
| Solid | 15.622 / 6.157 | — | 1.9.20 |
| Svelte | 27.820 / 11.228 | — | 5.56.4 |

Licenças e versões auditadas para o protótipo em A-046. [Preact](https://www.npmjs.com/package/preact/v/10.29.4), [Solid](https://www.npmjs.com/package/solid-js/v/1.9.20), [Svelte](https://www.npmjs.com/package/svelte/v/5.56.4).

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
node scripts/measure.mjs
```

Use `cap add android` só na primeira vez. Aguarde a tela do leitor antes de rodar a medição. Cada linha do script registra o ambiente, a centralização, uma rodada de dois minutos ou a comparação de montagem. O leitor pode ser conferido no navegador do computador com `pnpm preview` e o endereço que aparece no terminal.
