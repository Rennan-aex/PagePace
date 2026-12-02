# STATE: app

- **Fase atual:** planejamento. Tarefa **M0-T01 — ajustar o plano do M0 após revisão do PO** concluída nesta sessão na branch `docs-m0-review` (PR aberto; só mesclar com todos os checks verdes).
- **Próximo passo:** depois do merge, **S-A1 (toolchain e casca)** seguindo `docs/app/phases/M0-spikes.md` — **ordem recomendada: S-A1 → S-A2 → S-A3 → S-A6 → S-A5 → S-A4 → S-A7 → S-A8** (dependências de cada tarefa continuam valendo) — e o método de `docs/app/spikes/PROTOCOLO.md`.
- **Regra:** nenhuma IA deve implementar o app antes de o M0 estar planejado em fases e tarefas (`ROADMAP.md`) — planejamento **concluído** (PR #29) e revisado (M0-T01).

## Handoff (atualizar a cada checkpoint; ≤ 15 linhas)
- **M0-T01 (2026-12-02, branch `docs-m0-review`):** `PROTOCOLO.md` §2 — a memória oficial agora **soma o `TOTAL PSS` de todos os processos do app** (`adb shell ps -A` filtrando por pacote e por `webview`, um `dumpsys meminfo <pid>` por PID, amostragem de 1 s, `chrome://inspect` como complemento, processos somados registrados no relatório); §3 — quadros com `dumpsys gfxinfo <pacote> reset` antes e `framestats` depois, conferidos com deltas de `requestAnimationFrame`, taxa de atualização da tela anotada, **mediana e pior das 3** (p95 só com ≥ 100 amostras) e OCR do S-A6 nas duas configurações de bateria do HyperOS.
- `phases/M0-spikes.md`: ordem recomendada no topo; **S-A1** (lista dos processos incluindo o do WebView + comando exato da soma validado com PDF aberto); **S-A2** (rolagem de 100 pág com `n5-pt-astrofisica` ou `n1-en-lostworld`, `n2-en-astrofisica` só no pior caso de 1 página; entrega **ponte do Capacitor × URL local com `Capacitor.convertFileSrc` + `rangeChunkSize`** checando Range; **LIMITE 95% < 50 ms reprova / META 95% < 34 ms só registra**; medir zoom por pinça e 1ª página com camada de texto); **S-A4/S-A6** (teste combinado PDF rolando com extração/OCR ao fundo, pico somado); **S-A5** (relatório diz se o plugin tem FTS5 e o tempo da busca com/sem); **S-A7** (jitter: acumulado < 1% em 2 min a 800 ppm, p95 do desvio por palavra ≤ 1 quadro da taxa medida, nenhum quadro > 50 ms, com a explicação de 60 Hz no relatório); **S-A8(e) + M0-D1** (decisão copiar × referenciar com custo de espaço).
- `OPEN-QUESTIONS.md`: item 11 atualizado (LIMITE/META do S-A2) e **item 13 novo** (copiar o PDF para o armazenamento do app ou só referenciar — decisão na M0-D1).
- Repo: `.gitignore` ganhou `android/`, `*.apk`, `*.aab`, `*.jks`, `*.keystore`, `local.properties`, `.gradle/`, `dist/` e `node_modules/` dentro de `apps/spikes`; `biome.json` e `tsconfig.json` de fora `apps/spikes`; PROTOCOLO §5 regras 5–6 (spikes com `package.json`/lockfile próprios, fora do workspace do pnpm; nunca commitar chave de assinatura).
- `pnpm verify` verde (1406 testes) depois de todas as mudanças; nada criado em `apps/` nem `packages/`.

## Bloqueios / ações do humano (PO)
- Conectar o Redmi com depuração USB **antes do S-A1** (passo a passo: `docs/GUIA-DO-PO.md` § Preparar o Android).
- Confirmar os critérios do **S-A2** (`OPEN-QUESTIONS.md` item 11) e escolher o PDF privado da rolagem de 100 páginas: **`n5-pt-astrofisica` (319 págs, escaneado) ou `n1-en-lostworld` (228)** — BACKLOG 2026-12-01.
- Antes do **S-A6**: deixar o HyperOS pronto para testar o OCR com a bateria **padrão** e com **sem restrições** (Ajustes → Aplicativos → app → Bateria).
