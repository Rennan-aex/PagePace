# Handoff arquivado (STATE: app)

Entradas já concluídas tiradas de `docs/app/STATE.md` em 2026-12-06 para caber no orçamento
de 8 KB. O histórico completo está no git (commits e PRs).

- **S-A2 (2026-12-03, branch `m0-sa2-render`, PR #36 squash `01b7f52`, CONCLUÍDA):** spike `apps/spikes/s-a2-pdf/` (pdfjs-dist 6.4.299 + `@capacitor/filesystem` 9.0.0 MIT auditado → A-035, lockfile próprio, raiz intacta), APK debug no Redmi, viewer com janela de páginas + prévia + pinça + texto, scripts de medição (`scripts/round.mjs`, `mem-sample.ps1`, `cdp.mjs`). 3 rodadas limpas por medição (mediana/pior): 1ª página **646/791 ms ✓**, quadros **p95 16,8 ms ✓** (LIMITE e META), **pico da rolagem 472/480 MB ✗ acima dos 450** (plano B não acionado: pior 589 MB < 600, sem travadas ≥ 200 ms), **Range vence a ponte** (646 ms e 323 MB × 4483 ms e 564 MB; Range 206 + `Accept-Ranges` 3/3). Relatório: `docs/app/spikes/S-A2-render-pdf.md`. **OQ 15 respondida em 2026-12-03 (3A): teto de 500 MB → A-036**; **OQ 16 respondida em 2026-12-03 (A): só o Range → A-037**.
- **S-A1 (2026-12-02, branch `m0-sa1-casca`, CONCLUÍDA):** spike `apps/spikes/s-a1-casca/` (Capacitor 9.0.0 + Vite 8.4.1 + TS 5.9.3 + **pdfjs-dist 6.4.299** pinados, A-034; lockfile próprio, raiz intacta), APK debug instalado no Redmi (`778416db`), página importa `tokens.css` e mostra os 4 temas; **Meia-noite em `--bg` #000000** (pixel verificado). **OQ 14 → 1A (PO):** pdf.js renderizou o PDF de amostra no aparelho. Medições com PDF aberto: abertura frio **1405/1206/1209 ms (mediana 1209)**, WebView **157.0.8103.50**, processos **15766 (app) + 16103 (WebView, dono confirmado no oom)**, soma 3 amostras **232428–232512 kB (227 MB)**; sem PDF (referência): até 198,6 MB. Relatório: `docs/app/spikes/S-A1-casca.md` (PR #34).
- **M0-T01 (2026-12-02, PR #31 squash `90618a5`):** `PROTOCOLO.md` §2 — memória oficial **soma o `TOTAL PSS` de todos os processos do app** (um `dumpsys meminfo <pid>` por PID, amostragem de 1 s, `chrome://inspect` complementa); §3 — quadros com `gfxinfo reset` + `framestats`, deltas de `requestAnimationFrame`, **mediana e pior das 3** (p95 só com ≥ 100 amostras) e OCR do S-A6 nas duas baterias do HyperOS.
- Repo: `.gitignore` ganhou `android/`, `*.apk`, `*.aab`, `*.jks`, `*.keystore`, `local.properties`, `.gradle/`, `dist/` e `node_modules/` dentro de `apps/spikes`; `biome.json` e `tsconfig.json` de fora `apps/spikes`; PROTOCOLO §5 regras 5–6 (spikes com `package.json`/lockfile próprios, fora do workspace do pnpm; nunca commitar chave de assinatura).
- **Respostas do PO (2026-12-02):** critérios do S-A2 **confirmados** (OPEN-QUESTIONS 11) e PDF da rolagem escolhido: **`n5-pt-astrofisica`** (2A); decisão **copiar × referenciar** virou tarefa própria **M0-D3** (depende de S-A5 e S-A8e; OPEN-QUESTIONS 13 aponta para lá) e saiu da M0-D1.

Bloqueios já resolvidos, retirados de `docs/app/STATE.md` na mesma data:

- **OQ 14 respondida em 2026-12-02 (opção 1A, pdf.js no spike)** — sem bloqueio no S-A1.
- Conectar o Redmi com depuração USB **antes do S-A1** (passo a passo: `docs/GUIA-DO-PO.md` § Preparar o Android) — **feito em 2026-12-02**.
- **Copiar `n5-pt-astrofisica` ao Redmi pelo id do manifest antes do S-A2** — **feito em 2026-12-02 pela IA** (sha conferido com o manifest; arquivo em `/sdcard/Documents/PagePace/n5-pt-astrofisica.pdf`, 18938430 bytes).


## Entradas arquivadas em 2026-12-07

- **Sessão 2026-12-05 — tarefa S-A6 (OCR no aparelho), branch `m0-sa6-ocr`, CONCLUÍDA:** spike `apps/spikes/s-a6-ocr/` (cópia do S-A3 + `src/ocr.ts`: tesseract.js 7, worker + core WASM + modelos `best_int` **por+eng** servidos do próprio APK, sem CDN). **Armadilha medida:** o AGP descompacta `.gz` em `assets/` e tira a extensão → o build descompacta e usa `gzip: false` (antes: 404 em `/ocr/eng.traineddata.gz`). **Mediana 19.007 ms/página (pior 29.952)** na configuração padrão e **18.384 / 28.430** em "sem restrições" (as duas completas, 0 erros, texto idêntico); escala 1 → 14.040 ms; boot frio 796 ms. Memória: ocioso 329 MB sem OCR / 404 MB com worker, pico **449 / 477 MB**, combinado **587,6 MB** (< 600, A-036). Teste combinado (100 páginas em 20 s com OCR): mediana **16,7 ms**, pior 83,5 ms, 0 quadros > 200 ms. **Tela apagada: OCR continua; HOME (segundo plano): o Android congela o renderer** e o laço retoma ao voltar. Relatório: `docs/app/spikes/S-A6-ocr.md`; decisões: `DECISIONS.md` **A-038** (dependências) e **A-039** (WASM basta, nativo não entra — proposta ao PO).
- **S-A3 (2026-12-03, branch `m0-sa3-selecao`, PR #37 squash `1e2f3cd`, CONCLUÍDA):** spike `apps/spikes/s-a3-selecao/` (cópia do S-A2 + `src/selection.ts`: texto/página/retângulos em **pontos PDF, topo-esquerdo** via `Range`/`selectionchange`; barra de 88 dp da A-018 com Destacar/Nota/Dinâmico). **28/28 verificações** (`scripts/verify-selection.mjs`), conferência independente com o pdf.js em **−0,01 pt (x)** e **1,35 pt (y)**, pressão longa real com **alças + menu nativo** confirmados por captura, toque real limpa e esconde a barra. Pinça agora **confirma o zoom no `touchend`** (gap herdado do S-A2) e `n5` escaneado segue sem seleção. Relatório: `docs/app/spikes/S-A3-selecao.md`; checklist: `tests/manual/sa3-selection-checklist.md`. **Permissão `MANAGE_EXTERNAL_STORAGE` no manifest** (o S-A2 já usava sem registro): sem ela o Range do Capacitor responde **404**.
- **S-A3 retorno do PO + correções (2026-12-03, PR #39 squash `656ec9f`):** respostas **1C** (página cruzada → OQ 9), **2B** (seleção atrás da barra → LACUNAS) e **3A** (teto 500 MB → **A-036**). Checklist: 16 ok; itens **9/10/11** (botões sem feedback) e **13** (zoom esticava na vertical) **corrigidos** — painel mostra `action:`, largura da página escala com o zoom (2×: 786 = 2 × 393, aspecto 0,71 = 0,71). Texto do painel conferido com toque real: **idêntico** (5487 chars); a diferença que o PO viu vinha do JSON (corte em 4000 chars, `\n` escapado como 2 caracteres). **32/32 verificações**, APK reinstalado. O spike **S-A2** tem o mesmo bug de zoom (medidas não mudam).

- **2026-12-07 · S-A4.** Extração medida sozinha e durante a rolagem no Redmi.
  Resultados acima dos limites para Phobos registrados em A-045. S-A4 enviada no PR #51.
  S-A7 ficou como próxima tarefa. A decisão sobre OCR em lote ficou para M4.

- **2026-12-07 · S-A7.** PR #51 mesclado e leitor testado no Redmi.
  Quatro velocidades e quatro montagens registradas no relatório. Critérios da S-A7 cumpridos.
  Biblioteca confirmada (1A). Adendo validou pausa simples, contagem curta e tela acesa. Contexto e trilha ficam no M2.

- **2026-12-07 · S-A8.** PR #54 mesclado. Medições Android e estimativas registradas em A-052 e no relatório da sonda.
  PO confirmou os testes manuais de Abrir com, Compartilhar e voz no Redmi.
  Próxima tarefa M0-D1. A decisão sobre OCR em lote segue em M4.

- **2026-12-08 · M0-D1.** PO escolheu o programa local para Windows (1B).
  A escolha e os critérios para o M5 ficaram em A-053 e no relatório.
  Próximo: M0-D2, comparar e decidir o motor de voz.
