# S-A3 · Seleção de texto nativa · 2026-12-03

**Resumo**
1. O que foi medido: camada de texto do pdf.js no Redmi — leitura de texto, página e retângulos da seleção (pontos PDF, origem no topo-esquerdo), barra de baixo (A-018), zoom e seleção que atravessa página; 28 verificações automatizadas + pressão longa real.
2. Número principal: **28/28 verificações**; retângulos conferem com o `getTextContent` do pdf.js em **−0,01 pt (x)** e **1,35 pt (y)**.
3. Contra o critério: texto, página e retângulos corretos em todas as verificações; alças e menu nativos aparecem na pressão longa real; a barra some quando a seleção termina. **Falta o PO:** as 20 seleções manuais do checklist.
4. Limite importante: a seleção que atravessa página fica atrás da barra em parte da rolagem (`coveredByBar: true`); o PDF escaneado `n5` não tem texto para selecionar.
5. Decisão proposta: manter seleção nativa + camada de texto do pdf.js; página cruzada vai para a OQ 9; confirmar no app real o zoom da pinça (o S-A2 não confirmava).

## Método
- Redmi Note 13, Android 15, WebView **157.0.8103.50**, 60 Hz, carregando (bateria **82%**); APK debug `com.pagepace.sa3` instalado com `adb install -r`.
- Spike `apps/spikes/s-a3-selecao/` (cópia do S-A2 + `src/selection.ts`, leitura em `selectionchange`); PDFs públicos `n2-en-arxiv-phobos` (com texto) e `n5-pt-astrofisica` (escaneado), entregues pelo caminho Range do S-A2.
- Verificações em `scripts/verify-selection.mjs` via DevTools: seleções criadas pela API `Range`/`Selection` e conferidas (a) contra o DOM com `TreeWalker`, (b) contra `page.getTextContent()` do pdf.js e (c) contra os limites da página. Não há tempo nem 3 rodadas aqui: é corretude, não desempenho (PROTOCOLO §3 não se aplica).
- Pressão longa real com `adb input swipe` (800 ms) + captura de tela; toque real com `adb input tap`.
- **Permissão no manifest:** `MANAGE_EXTERNAL_STORAGE` (o S-A2 já a tinha, sem registro em doc) — sem ela o servidor local do Capacitor responde **404** em `/sdcard/Documents` e o PDF não abre.
- Sem dependência nova (nada a auditar, nenhuma ADR de licença); nada em `packages/`.

## Resultado contra o critério
**28/28 verificações — `scripts/verify-selection.mjs`**
- **Texto:** 1 palavra 9/9 caracteres; 4 trechos 12/12; multi-linha 5722 caracteres = 5643 do DOM **+ 79 separadores de linha** que o `Range.toString()` do navegador insere; atravessando página 5864 = 5782 + 82.
- **Página:** seleção simples `[1]`; seleção longa `[1]`; seleção que atravessa `[1, 2]` com retângulos nas duas (237 + 12).
- **Retângulos (pontos PDF, topo-esquerdo):** todos dentro de `0..595,28 × 0..841,89`; 1ª linha `y = 38,3`, última linha `y + h = 778,8`, margem esquerda `x = 40,2`.
- **Conferência independente (getTextContent do pdf.js):** mesma palavra → `dx −0,01 pt`, topo `+1,35 pt`; item com 44,8 pt de avanço × 40,4 pt de caixa do glifo (diferença esperada).
- **Barra (A-018):** 88 dp, sobe com a seleção, some ao limpar e ao tocar fora (toque real); o botão registra a ação e mantém a seleção; `Destacar/Nota/Dinâmico` são stubs neste spike.
- **Zoom:** escala do texto 0,66 → 1,32 (2×) com os pontos constantes (40,38 → 40,36 pt); **pinça de verdade** (eventos de toque) confirma o zoom no `touchend` (1,51×) — no S-A2 ela só fazia o preview em CSS.
- **Pressão longa real:** alças nas duas pontas + menu nativo **Copiar / Selecionar tudo** no topo + nossa barra embaixo (captura conferida); leitura correta (página 1, 2 retângulos, `coveredByBar: false`).
- **`n5` escaneado:** 0 `span`s na página 1 → nada selecionável (seleção só depois do OCR, S-A6).

**Pendente do PO:** segunda rodada dos itens 9, 10, 11 e 13 do checklist (corrigidos em 2026-12-03, ver "Retorno do PO").

## Limitações
- Não medido: memória e quadros com a camada de texto ligada durante a rolagem (o S-A2 mediu a rolagem sem texto e 1 página com texto).
- Não feito pela IA: arrasto de alças e os 20 itens manuais; a pinça foi simulada com eventos de toque, no mesmo caminho do `touchend` real.
- Ícones da barra não existem na spec e a seleção que termina atrás da barra não tem regra definida (`ux/LACUNAS.md`, 2026-12-03).
- O texto do Range traz separadores de linha entre trechos absolutos: comportamento do navegador, registrado nas contas acima.

## Decisão proposta (para o PO; vira ADR se aceita)
1. **Manter a seleção nativa do Android + camada de texto do pdf.js**, lendo texto/página/retângulos por `Range` e `selectionchange` com normalização em pontos PDF no topo-esquerdo (conferida contra o pdf.js).
2. **Seleção que atravessa página:** o comportamento observado (duas páginas, retângulos por página, texto concatenado, barra podendo cobrir) vai para a **OQ 9**, que decide a ancoragem da anotação.
3. **Confirmar no app real o zoom da pinça** no `touchend` (o S-A2 deixava só o preview) e a faixa usada no spike (1× a 3×).

**Respondidas pelo PO em 2026-12-03:** página cruzada = **1C** (decidir mais tarde, OQ 9); seleção atrás da barra = **2B** (não fazer nada, `ux/LACUNAS.md`); teto de memória do S-A2 = **3A** → **A-036**.

## Retorno do PO (2026-12-03, checklist de 20 seleções)
**Resultado do PO:** 16 itens direitos; três problemas e uma observação:
- **Itens 9, 10, 11 (Destacar/Nota/Dinâmico):** "nada acontece". Causa: o spike gravava a ação numa variável que o painel não mostrava. **Corrigido:** o painel agora mostra `action: Destacar` (e os botões continuam mantendo a seleção). Verificado em 32/32.
- **Item 13 (zoom):** a página esticava só na vertical. Causa: o `relayout()` aumentava a **altura** com o zoom e o canvas era redesenhado na escala nova, mas a **caixa continuava com a largura da tela** — canvas esmagado na horizontal e a direita cortada. **Corrigido:** a largura também escala (página proporcional; a tela passa a rolar na horizontal, como leitor de PDF de verdade). Verificado: zoom 2 → página **786 px = 2 × 393** e aspecto do canvas **0,71 = aspecto da página** (sem distorção). O botão `zoom 2` usa o mesmo caminho.
- **Texto do painel não batendo com a seleção:** com toque real (pressionar longo + arrastar a alça) o texto do painel foi **idêntico** ao da seleção do navegador (5487 caracteres, `equalPanel: true`). A diferença que você viu vinha do formato antigo: o JSON **cortava o texto em 4000 caracteres** (seleção longa perdia o fim) e mostrava a quebra de linha como `\n` (2 caracteres), deslocando a leitura. **Corrigido:** o painel mostra o texto inteiro com quebras de linha reais (painel rola). Verificado em 32/32.
- **Item 16:** comportamento esperado (arrastar um pouco mantém; arrastar muito desfaz).

**Re-verificação:** APK reinstalado no Redmi; **32/32 verificações** (`scripts/verify-selection.mjs`, era 28). **Nota:** o spike **S-A2** tem o mesmo bug de zoom; as medidas de tempo e memória dele **não mudam** (a resolução do canvas é calculada igual), só o visual — o S-A2 não foi reaberto.

## Retorno do PO 2 (2026-12-06, zoom e destaque) — corrigido
**Resultado do PO:** quatro problemas na leitura. Causa e correção de cada um (tudo em `src/viewer.ts`):
- **Pinça ancorava no topo-centro da página:** o `transform-origin` era `top center`, então a página crescia a partir do topo do documento e a tela pulava. **Corrigido:** a origem passa a ser o **ponto inicial da pinça** (coordenadas da página em que os dedos se encontraram) e o scroll é recalculado para que esse ponto não saia da tela (`scroll' = âncora × (z1/z0 − 1) + scroll`); o botão `zoom 2` segue ancorando no centro da tela. Verificado: para uma pinça de 1,51×, o trecho embaixo dos dedos se moveu **1,52×** na vertical e **1,51×** na horizontal (quase exato).
- **Página piscava e refazia o texto aos pedaços:** o `release()` apagava o canvas no início do render, deixando um quadro vazio (cor da página) que o pdf.js repintava progressivamente. **Corrigido:** o render agora pinta numa **camada oculta** (`slot.buf`) e só troca por um `drawImage` síncrono quando termina — o canvas visível não é apagado. Verificado: **0 quadros em branco** em 242 amostras no `n5` (o escaneado que pisca a página inteira) e 0 em `phobos`.
- **Destaque deslocado para a direita depois do zoom:** o texto da camada de seleção e o canvas podiam ficar em escalas diferentes (o texto era cancelado depois da troca do canvas). **Corrigido:** um `cancel()` único cancela, de uma vez, o render em voo **e** o texto do slot, sem apagar a imagem na tela; a janela só é re-renderizada depois do commit. Verificado: o mesmo trecho fica no mesmo ponto da página antes e depois do zoom (deslocamento **≤ 0,03 pt**) e a escala do texto dobra com o zoom (0,66 → 1,32 em 2×).
- **Travamento durante a pinça:** a janela de páginas era recalculada dentro do gesto, disparando renders durante o zoom. **Corrigido:** `updateWindow` não mexe na janela enquanto a pinça está em curso. Verificado no commit do zoom: mediana **16,7 ms**, pior **83,5 ms**, **0 quadros > 200 ms**.

**Re-verificação:** APK reinstalado; `scripts/verify-selection.mjs` **32/32**; sonda própria de 5 checagens (âncora, deslocamento texto×canvas, dessincronia, quadros em branco, alinhamento css) **5/5**; `pnpm verify` verde. Decisão **A-040** (`DECISIONS.md`); lacuna da âncora registrada em `ux/LACUNAS.md`. **Falta do PO:** a "Terceira rodada" do checklist (`tests/manual/sa3-selection-checklist.md`, passos 21–25).

## Retorno do PO 3 (2026-12-06, zoom ainda pesado, destaque desalinhado e OCR) — corrigido
**Resultado do PO:** (1) o zoom **continuava travando**; (2) a seleção saía **desalinhada** (print: o destaque cobria parte de "This" e metade de "behavior" enquanto o painel dizia `behavior`); (3) o OCR de ~19 s/página daria **~110 min** em 350 páginas — viabilidade; (4) "Sem restrições" de bateria não mudava nada (é esperado: o OCR roda com a tela ligada, não é bug do app).
**Respostas do PO (registradas na A-041 e na OQ 17):** **1A** teto do zoom → **4×**; **2A** viabilidade do OCR adiada para o **M4**, medindo antes escala 1 (−26%) e pular páginas sem texto; **3A** TypeScript×Kotlin só depois dessas medições.

**Medição de base antes do fix** (`scripts/measure-zoom.mjs`, 3 rodadas por cenário, janela do 1º toque até a repintagem parar): pinça 2× p95 **50–67 ms** / pior **150 ms**; pinça 3× pior **200,5 ms (1 quadro > 200)**; comando 4× p95 **50–84 ms** / pior **217 ms (1–2 quadros > 200)**; janela 1,4–2,0 s; PSS 380–409 MB. A sonda `scripts/probe-text-sync.mjs` mostrou que, **durante a repintagem do zoom, a camada de texto ficava vazia** (0 spans, `textScale` 0, `--scale-factor` velho) por ~0,5–1,5 s — impossível selecionar, e qualquer seleção morria; em repouso estava alinhada.

**Causa do alinhamento e correção:** a camada de texto era **recriada** a cada zoom. A primeira tentativa (sincronizar só a escala, mantendo a recriação) piorou o jank — p95 **100–117 ms**, pior quadro **250–367 ms** — porque medir o custo do restyle mostrou **~220 ms num único quadro** ao trocar `--scale-factor` de 1681 spans. **Correção adotada:** a caixa da `.textLayer` é **congelada na escala da construção** e o zoom entra só num `scale()` (posições em % e fonte acompanham o canvas **sem** re-layout); `renderText` ganhou guarda de geração; o clamp da pinça subiu de 3 para 4.

**Depois do fix (3 rodadas cada):** **0 quadros > 200 ms** em pinça 2×, pinça 3× e comando 4×, p95 **50–67 ms**, pior quadro **134 ms**, janela 1,4–1,6 s, PSS **389 MB** (< 500, A-036). `verify-selection.mjs` **47/47** — os **7 testes novos já falhavam antes** do fix (camada vazia, escala velha +80 ms, seleção morta, teto 3×); a sonda de sincronia passou nos 3 momentos (dentro da repintagem e em repouso). Conferência visual no aparelho: destaque exato sobre as 3 linhas em 2×, e a seleção **sobrevive** ao zoom 2→3× continuando sobre as mesmas palavras.

**Re-verificação:** APK reinstalado no Redmi; `pnpm verify` verde. Decisões: **A-041** (`DECISIONS.md`), **OQ 17** (OCR/linguagem) e teto 4× em `ux/LACUNAS.md`. **Falta do PO:** a "Quarta rodada" do checklist (`tests/manual/sa3-selection-checklist.md`, passos 26–30).

## Retorno do PO 4 (2026-12-06, testou na mão) — registrado no PR #47
**O que o PO viu no celular** (APK da PR #45):
- **Bug — o zoom volta sozinho:** ele pinça rápido até passar de 4× e, **ao soltar**, o zoom cai para **2× ou 3×** em vez de parar em **4×** (o valor mais próximo de onde os dedos estavam). Ou seja: o limite é respeitado durante o gesto, mas o valor final do `touchend` não é o que ficou na tela.
- **Travamento continua:** a atualização do zoom ainda trava bastante ao pinçar rápido (o cenário medido em laboratório passou de 200 ms para 134 ms, mas em uso rápido ele ainda sente).
- **Desalinhamento continua:** o destaque ainda sai do lugar depois do zoom.
- **O que melhorou (confirmado):** a seleção **não some** mais ao dar nem ao tirar zoom.
- **S-A6 encerrado:** a opção **"Sem restrições"** de bateria **aparece no HyperOS** (Ajustes → Aplicativos → PagePace → Bateria).

**Encaminhamento pedido pelo PO:** pausar a correção. O próximo agente lê o estado atual (PR #43, #45, #46; medidores `measure-zoom.mjs` e `probe-text-sync.mjs`; 47 verificações), os problemas acima e os futuros (**OCR de 19.007 ms/página ≈ 110 min em 350 páginas** — S-A6/A-039/OQ 17) e **para para dar a sua opinião sobre manter o TypeScript ou mudar para Kotlin** (pergunta 3A). Só depois da resposta do PO ele resolve os bugs ou reescreve em Kotlin. **Nenhum código nesta etapa.**

**Resultado da decisão:** opção C aceita na A-042. A etapa abaixo registra a primeira implementação.

## S-A3-K01 · Desenho e zoom em Kotlin (A-042)

Protótipo independente em `apps/spikes/s-a3-kotlin/`, instalado ao lado do S-A3 em TypeScript. O seletor do Android entrega um arquivo local ao `PdfRenderer`. A tela calcula a proporção de cada página, desenha as visíveis e vizinhas em uma fila de trabalho e limita cada imagem a 1,6 milhão de pixels. Durante a pinça, mantém a imagem disponível. Ao soltar, atualiza a resolução. A distância inicial entre os dois dedos e o zoom vigente são a base do cálculo, com âncora no gesto e limite de 4×.

O primeiro ensaio no Redmi identificou que o detector padrão do Android começou a contar tarde naquela pinça e chegou a 1,92×. O gesto passou a usar a distância desde o primeiro contato de dois dedos. APK debug de **887.626 bytes (~0,85 MiB)** antes de incluir o APK separado de testes. O protótipo usa o motor do Android e a biblioteca padrão de Kotlin embutida na ferramenta de compilação.

**Método:** Redmi Note 13, Android 15, três ciclos de pinça 1→4→1 e 2→4→1, toque duplo e arrasto vertical. O teste injeta eventos de toque pelo Android e confere o zoom após soltar. Tempo inicial vai da abertura ao primeiro bitmap disponível. Quadros medidos pelo `FrameMetrics` da janela. Memória PSS (memória atribuída ao processo) amostrada ao fim.

| PDF | Primeira página | Pinças | Zoom | Quadros (p95 / pior) | Memória em repouso |
|---|---:|---:|---:|---:|---:|
| Público com texto (10 páginas) | 266 ms | 139–226 ms | 15/15 | 87 (18,7 / 20,9 ms) | 178,7 MiB |
| Escaneado (319 páginas) | 320 ms | 137–249 ms | 15/15 | 88 (21,2 / 23,3 ms) | 178,9 MiB |

Ambos tiveram zero quadros acima de 200 ms. O teste abriu o escaneado e rolou um trecho, sem percorrer todas as páginas. A comparação com o S-A3 completo depende de repetir o mesmo gesto e a mesma medição de quadros com seleção e painel disponíveis. O S-A3 anterior mediu intervalos entre quadros do WebView. Aqui foi medida a duração da renderização de cada quadro na janela do Android.

- [x] Abertura pelo seletor do Android no Redmi e conferência visual do PDF público ajustado à largura, com início da próxima página visível.
- [x] Rolagem, pinça de 1× e 2× até o teto de 4×, soltura, toque duplo e retorno a 1× nos dois arquivos.
- [ ] Seleção, texto do painel, barras e rolagem de longa duração. Critérios para as próximas etapas do visualizador.

### Repetir com o PDF público

No PowerShell, a partir da raiz do repositório, compile, instale e rode o teste. O PDF vem de `pnpm corpus:fetch` e fica fora do Git.

```powershell
Push-Location apps/spikes/s-a3-kotlin
.\gradlew.bat :app:assembleDebug :app:assembleDebugAndroidTest
Pop-Location
adb install --no-streaming -r apps/spikes/s-a3-kotlin/app/build/outputs/apk/debug/app-debug.apk
adb install --no-streaming -r apps/spikes/s-a3-kotlin/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk
adb push corpus/public/n2-en-arxiv-phobos.pdf /sdcard/Download/pagepace-k01-public.pdf
adb shell "run-as com.pagepace.sa3kotlin mkdir -p files"
adb shell "cat /sdcard/Download/pagepace-k01-public.pdf | run-as com.pagepace.sa3kotlin sh -c 'cat > files/gesture-test.pdf'"
adb shell am instrument -w com.pagepace.sa3kotlin.test/com.pagepace.sa3kotlin.PdfGestureTest
```

O teste deve imprimir `PASS pages=10` e `zoomChecks=15`. No Redmi usado na medição, a pasta `Redmi Note 13 → Download → 0-PagePace-K01` contém uma cópia pública para abrir pelo seletor. Arraste para a página seguinte e amplie rápido até 4×. A página deve acompanhar a pinça e manter a escala ao soltar.

## S-A3-K02 · Seleção no visualizador Kotlin (2026-12-07)

No Redmi Note 13 com Android 15, o teste manteve o dedo sobre “Phobos” na primeira página do PDF público. A posição da palavra veio da busca textual do Android. A seleção devolveu página 1 e retângulos em pontos PDF. Os limites da seleção ficaram a até 2 pt dos limites da busca. O teste conferiu os pixels do destaque em 1×, com dois dedos ainda na tela em 4×, após soltar e após voltar a 1× e rolar. O texto e os retângulos permaneceram iguais. A ação Copiar do Android colocou o mesmo texto na área de transferência antes e depois do gesto.

Em um PDF gerado no teste, a alça ampliou a seleção de “Alpha” para “Alpha Beta” e a cópia devolveu o trecho inteiro. O mesmo trecho, desenhado como imagem em outro PDF sem camada de texto, ficou sem seleção. A cobertura de seleção do protótipo começa no Android 15. O único aparelho usado nesta etapa foi o Redmi (A-043).

Na repetição do teste de zoom com o PDF público, as 15 verificações passaram e a rolagem funcionou. As duas primeiras execuções tiveram uma pinça simulada acima do limite de 250 ms durante o carregamento inicial. Após aguardar a preparação das páginas iniciais, as pinças simuladas levaram 134–173 ms e o pior quadro durou 35,4 ms. Essa rodada mediu zoom sem seleção ativa.

Depois dos comandos de instalação acima, rode no PowerShell:

```powershell
adb shell am instrument -w -e selection true com.pagepace.sa3kotlin.test/com.pagepace.sa3kotlin.PdfGestureTest
```

O teste deve imprimir `PASS selection word=Phobos`. Para conferir na tela, abra o PDF público, mantenha o dedo sobre “Phobos”, abra dois dedos mantendo a palavra à vista, solte e toque em **Copiar**. O azul deve continuar sobre a palavra e o conteúdo colado deve ser “Phobos”. Integração com painel e notas fica em S-A3-K03. A decisão de OCR em lote fica em M4.
