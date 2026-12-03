# S-A2 · Render do PDF no WebView · 2026-12-03

**Resumo**
1. O que foi medido: PDF.js 6.4.299 no WebView do Redmi — abertura, rolagem de 100 páginas, zoom com pinça, abertura com camada de texto e o pior caso de página; 3 rodadas por medição (mediana e pior, PROTOCOLO §3).
2. Número principal: rolagem de 100 páginas do PDF de imagens `n5-pt-astrofisica` com **pico 472 MB (mediana) / 480 MB (pior)** e **p95 dos quadros 16,8 ms**.
3. Contra o critério: 1ª página **passou** (646 ms), quadros **passaram** (LIMITE 50 ms e META 34 ms), **memória não passou** (472 > 450 MB), **plano B não acionado** (< 600 MB, sem travadas ≥ 200 ms).
4. Limite importante: a ponte do Capacitor (arquivo inteiro) reprovou em tudo (4,5 s e 564 MB); o **Range** é a forma que funciona.
5. Decisão proposta: **Range como caminho único** e uma escolha do PO sobre o teto de memória (revisar para 500 MB ou mitigar o cache antes de fechar a A-033).

## Método
- Redmi Note 13, Android 15, WebView **157.0.8103.50**, tela a **60 Hz** (`peak_refresh_rate=60`, modeId 3), carregando: bateria **71% no início e 75% no fim**.
- Memória: soma do `TOTAL PSS` de **todos** os processos do app (principal + `sandboxed_process0` do WebView, dono confirmado no `dumpsys activity oom`; PIDs mudam a cada reinício), amostrada a cada 1 s (PROTOCOLO §2). Ocioso com `n5` aberto: **313,9 / 313,8 / 313,8 MB** (3 amostras; app recém-instalado sem PDF: 179,9 / 186,2 / 186,2 MB).
- Quadros: `dumpsys gfxinfo` (reset antes, framestats depois) **e** deltas de `requestAnimationFrame` na página; o gfxinfo guarda só os **120 quadros finais** da rodada (p95 dele vale para o fim).
- Cada rodada "limpa" reinicia o app (`force-stop` + `start`); quando a tarefa não era abrir, a abertura fica **fora** da medição. Ação disparada pelo DevTools (CDP); números brutos em `%TEMP%\pagepace-sa2` (nada no git).
- Dependência nova (auditoria PROTOCOLO §5.3): `@capacitor/filesystem` **9.0.0**, **MIT**, 436 KB — entrada em `DECISIONS.md` (A-035).

## Resultado contra o critério

**1ª página até 2 s — PDF `n5` (escaneado, 319 páginas, 18,9 MB)**
- **Range: 646 ms (mediana) / 791 ms (pior) — PASSOU.** Probe do Range 168–327 ms, carga do PDF.js 215–260 ms.
- Ponte (arquivo inteiro): 4483 / 4626 ms — reprovou; a leitura pela ponte sozinha levou 2915–3204 ms + 210–220 ms de base64.

**Pico até 450 MB no PDF de imagens**
- **Rolagem de 100 páginas: 472 MB (mediana) / 480 MB (pior) — NÃO PASSOU** (22–30 MB acima do teto).
- Abertura `n5` Range: 323 / 329 MB ✓ · abertura com texto (`phobos`): 393 / 395 MB ✓ · pior caso na abertura: 395 / 407 MB ✓ · pinça 1→2: 447 / 460 MB (pior acima do teto) · pior caso rolando as 14 páginas: 570 MB (1 rodada).
- A memória **não volta** ao ocioso depois da rolagem: em rodadas encadeadas (sem reinício) ela sobe 527 → 569 → **589 MB** (pior soma observada) e fica em ~566 MB.

**LIMITE — 95% dos quadros abaixo de 50 ms na rolagem de 100 páginas**
- `requestAnimationFrame`: **p95 16,8 ms nas 3 rodadas** (1730–1749 quadros; pior quadro 50,2–66,9 ms; acima de 50 ms em 7–13 quadros = 0,4–0,7%) — **PASSOU**.
- `gfxinfo`: p95 24,3–28,2 ms, pior quadro 85,7–150,1 ms — **PASSOU**. Os dois números divergem (gfxinfo mede o processo do app e só os últimos 120 quadros; rAF mede o ritmo da página) — causa registrada.
- ms por página na rolagem: **20,4 ms (mediana)** / 20,7 ms (pior das 3); pior render único 71,2 ms.

**META — 95% dos quadros abaixo de 34 ms (só registrar)**
- Atingida: p95 16,8 ms (rAF) e 24,3–28,2 ms (gfxinfo).

**Plano B da A-033 — pico > 600 MB ou travadas ≥ 200 ms recorrentes**
- Pior pico 589 MB; pior quadro 180 ms (gfxinfo na pinça) e um único 321 ms na abertura fria do pior caso — **não recorrente** → **NÃO ACIONADO**.

**As duas formas de entrega do PDF (mesmo `n5`, 3 rodadas limpas cada)**

| Número | Range (URL local) | Ponte (arquivo inteiro) |
|---|---|---|
| 1ª página | 646 / 791 ms | 4483 / 4626 ms |
| Pico de memória | 323 / 329 MB | 564 / 579 MB |
| Range funcionou | **sim: 206 + `Accept-Ranges: bytes` (3/3)** | não se aplica |

- **Veredito do Range: funciona.** `Capacitor.convertFileSrc` responde 206 com `Accept-Ranges` e o PDF.js lê em blocos de 64 KB (`rangeChunkSize`), sem carregar o arquivo inteiro.

**Zoom com pinça (1→2, `n5`, 3 rodadas)**
- Pico 447 / 460 MB; gesto 1088 ms; commit 203 ms; rAF pior 83,6 ms (3 de 62 acima de 50 ms); gfxinfo pior 156–180 ms. Sem p95: só 62 quadros (PROTOCOLO §3).

**1ª página com camada de texto (`phobos`, 3 rodadas)**
- 673 / 767 ms; pico 393 / 395 MB; gfxinfo pior 64–66 ms; texto renderizado (952 `span`s na primeira janela).

**Pior caso de página (`n2-en-astrofisica`, 14 páginas, privado, id do manifest)**
- Abertura 931 / 1026 ms, pico 395 / 407 MB. Rolagem das 14: pico 570 MB, render mediana 193 ms e **pior 3387 ms** numa página; rAF p95 33,5 ms (pior quadro 100,3 ms); gfxinfo p95 42,4 ms.

## Limitações
- A rodada 1 de cada grupo é fria (processo novo) e **entrou na mediana**; nela saíram os piores quadros (150–321 ms).
- `gfxinfo` devolve só os 120 quadros finais; a pinça tem 62 quadros (sem p95); o pior caso da rolagem teve **1 rodada**.
- Não medido: rolagem com texto ligado, heap JS e nós de DOM do `chrome://inspect` (complemento do PROTOCOLO §2) e a causa exata da memória que não volta (suspeita: cache de páginas/imagens do PDF.js).
- APK debug com a página servida do APK; sem outro app em segundo plano e com a tela sempre ligada.

## Decisão proposta (para o PO; vira ADR se aceita)
1. **Range como caminho único** para entregar o PDF ao worker; a ponte fica só como reserva para arquivo sem servidor local — reprovou: ~7× mais lento e +241 MB no pico.
2. A rolagem de 100 páginas ficou **22–30 MB acima dos 450 MB**, mas **muito abaixo dos 600 MB do plano B**. Duas opções: **(a)** aceitar **teto de 500 MB** para PDF escaneado, com registro em `DECISIONS.md`; **(b)** pedir **uma mitigação antes de fechar a A-033** (limitar o cache de páginas/imagens do PDF.js e repetir esta mesma medição com os scripts já prontos).
3. O LIMITE dos quadros e o tempo de 1ª página estão cumpridos — o spike **não aciona o plano B**; o que decide é só o teto de memória (item 2).
