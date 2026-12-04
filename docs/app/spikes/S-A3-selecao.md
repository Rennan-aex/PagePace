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

**Pendente do PO:** as 20 seleções manuais em `tests/manual/sa3-selection-checklist.md`.

## Limitações
- Não medido: memória e quadros com a camada de texto ligada durante a rolagem (o S-A2 mediu a rolagem sem texto e 1 página com texto).
- Não feito pela IA: arrasto de alças e os 20 itens manuais; a pinça foi simulada com eventos de toque, no mesmo caminho do `touchend` real.
- Ícones da barra não existem na spec e a seleção que termina atrás da barra não tem regra definida (`ux/LACUNAS.md`, 2026-12-03).
- O texto do Range traz separadores de linha entre trechos absolutos: comportamento do navegador, registrado nas contas acima.

## Decisão proposta (para o PO; vira ADR se aceita)
1. **Manter a seleção nativa do Android + camada de texto do pdf.js**, lendo texto/página/retângulos por `Range` e `selectionchange` com normalização em pontos PDF no topo-esquerdo (conferida contra o pdf.js).
2. **Seleção que atravessa página:** o comportamento observado (duas páginas, retângulos por página, texto concatenado, barra podendo cobrir) vai para a **OQ 9**, que decide a ancoragem da anotação.
3. **Confirmar no app real o zoom da pinça** no `touchend` (o S-A2 deixava só o preview) e a faixa usada no spike (1× a 3×).
