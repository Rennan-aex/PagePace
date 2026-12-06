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

