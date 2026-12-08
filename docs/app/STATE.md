# STATE: app

- **Fase atual:** planejamento. **S-A6 (OCR no aparelho)** concluída em 2026-12-05 (PR #42), **2ª correção do zoom do S-A3** em 2026-12-06 (PR #45 squash `448454e`: zoom 4× + camada de texto por `transform`, ver Handoff) e a **1ª correção** no PR #43 (squash `c6bf694`); M0-T01 fechou o plano (PR #31).
- **Tarefa atual:** M0-D1, formato do PagePace no PC (copiada do M0 em 2026-12-08), **bloqueada pela escolha do PO**. Depende de S-A4, S-A5 e S-A6. O agente compara site instalável e programa local, e o PO decide. Escopo de decisão e critérios. Aceite: ADR com alternativas, critérios e consequências, nota em `spikes/M0-D1-pc.md` e pergunta 1 respondida.
- **Regra:** nenhuma IA deve implementar o app antes de o M0 estar planejado em fases e tarefas (`ROADMAP.md`) — planejamento **concluído** (PR #29) e revisado (M0-T01).

## Handoff (atualizar a cada checkpoint; ≤ 15 linhas)
- **M0-D1 (2026-12-08):** comparação e critérios em `spikes/M0-D1-pc.md`. Recomenda programa local para Windows, com Tauri como primeiro candidato no M5. Depois da resposta, registrar a escolha em `DECISIONS.md` e fechar a tarefa. Pausa com contexto e trilha interativa no M2, decisão sobre OCR em lote no M4.
- **Adendo da S-A7 concluído (2026-12-07):** pausa configurável e trilha com palavra fixa no centro registradas para M2 (A-050). No Redmi passaram linha única, engrenagem, contagem de 1,5 s/0,5 s e tela acesa com limite temporário de 10 s (A-051). A 800 palavras/min, 0,0036% de desvio acumulado, p95 de 8,6 ms e pior quadro de 33,3 ms. Próxima tarefa S-A8.
- **S-A7 concluída (2026-12-07, PR #52):** PO escolheu começar sem biblioteca (1A, A-047). A-049 validada no Redmi, incluindo os limites do trecho. A rodada final a 800 palavras/min passou (0,0036% de desvio, p95 de 8,6 ms, pior quadro de 33,5 ms), com quatro montagens. A trilha interativa entra no M2. Próxima tarefa S-A8. OCR em lote segue em M4.
- **S-A4 concluída (2026-12-07, PR #51 mesclado, `5b6093e`):** Redmi, dois PDFs públicos. Por etapas: Rebus 32,3 ms/página e 328,2 MB, Phobos 373,7 ms/página e 512,4 MB em WebView novo. Rolagem + extração: 633,8 MB (limite 300 MB), cache persistido 245 MB. Desvios em A-045 e `spikes/S-A4-extrator.md`. OCR em lote segue em M4.
- **S-A5 concluída (2026-12-07):** PR #50 mesclado (`99431e7`). Escolha 1A em A-031 e na OQ 18: SQLite para os dados da biblioteca e `Book` completo em cache local. No Redmi, busca <14 ms e filtro ≤8,2 ms. Relatório em `spikes/S-A5-armazenamento.md`.
- **S-A3-K02 concluída (2026-12-07):** PR #48 mesclado. Seleção do PDF Kotlin no Android 15 ou superior (A-043). No Redmi, página 1 e texto “Phobos” fixos e destaque alinhado antes, durante e depois da pinça e após rolar. Copiar devolveu o mesmo texto. Alça ajustada e página de imagem sem seleção. Próximo: ler S-A5 em `phases/M0-spikes.md` e iniciar a comparação de armazenamento. OCR em lote segue em M4.
- **S-A3-K01 concluída (2026-12-06, PR #48 squash `28945af`):** opção C (A-042). PDF público e escaneado (319 páginas) no Redmi: 15/15 verificações de zoom cada, pior quadro de 20,9/23,3 ms e memória ~179 MiB em repouso. Método em `spikes/S-A3-selecao.md`.
- **S-A3 2ª correção (2026-12-06, PR #45 squash `448454e`):** PO relatou (1) o zoom ainda travando, (2) o destaque desalinhado (print: cobria parte de "This" e metade de "behavior") e (3) OCR ~110 min em 350 páginas. **Base medida antes do fix:** pinça 2×/3× e comando 4× com pior quadro **200–217 ms (1–2 acima de 200)** e, durante a repintagem, a camada de texto ficava **vazia ~1 s** (impossível selecionar). **Correção:** caixa da `.textLayer` **congelada** na escala da construção e zoom só num `scale()` (posições em % e fonte acompanham o canvas **sem** re-layout → seleção sobrevive), guarda de geração em `renderText`, clamp da pinça **3→4**; a tentativa de só sincronizar a escala foi descartada por piorar o jank (medido: 220 ms de restyle em 1681 spans num quadro só). **Depois:** 0 quadros > 200 ms nos 3 cenários, p95 50–67 ms, pior 134 ms, PSS 389 MB, `verify-selection` **47/47** (7 novos já vermelhos antes do fix), sonda `probe-text-sync` OK nos 3 momentos e conferência visual no aparelho (destaque exato em 2×; seleção sobrevive a 2→3×). Decisões **A-041**, **OQ 17** e teto 4× em `ux/LACUNAS.md`; relatório na 4ª rodada de `spikes/S-A3-selecao.md`.
- **S-A3 1ª correção (2026-12-06, PR #43 squash `c6bf694`):** âncora da pinça no ponto sob os dedos, canvas pintado em camada oculta (0 quadros em branco em 242 amostras), `cancel()` único que não apaga a imagem e `updateWindow` fora do gesto. Verificado: âncora 1,52×, deslocamento texto×canvas ≤ 0,03 pt, commit mediana 16,7 ms / 0 quadros > 200 ms, 32/32 verificações. Decisão **A-040**; lacuna da âncora em `ux/LACUNAS.md`. Detalhes no PR #43 e em `spikes/S-A3-selecao.md`.
- **OQ 16 respondida (2026-12-03, opção A — só o Range):** registrada em `OPEN-QUESTIONS.md` item 16 e `DECISIONS.md` **A-037**; commitada e mesclada em 2026-12-05 (PR #41 squash `5572adb`).
- `phases/M0-spikes.md`: ordem recomendada no topo (S-A1 → S-A2 → S-A3 → S-A6 → S-A5 → S-A4 → S-A7 → S-A8); os critérios de cada spike e as mudanças do M0-T01 estão no próprio arquivo.
- `OPEN-QUESTIONS.md`: **item 17 aberto para OCR em lote (2A); escolha C do visualizador registrada na A-042**; **item 15 respondido (3A → A-036)**; **item 9 respondido (1C)**; **item 16 respondido (A → A-037)**; itens 11, 13 e 14 como estavam. `ux/LACUNAS.md`: 4 entradas do S-A3 (ícones da barra; seleção atrás da barra — esta **decidida 2B**; âncora da pinça — **decidida 2026-12-06**; **teto do zoom — decidido 4× (1A)**).
- `pnpm verify` verde (1406 testes) depois de todas as mudanças; em `packages/` nada foi criado (spikes só em `apps/spikes/`); nenhum PDF no git.
- **Respostas do PO (2026-12-03):** checklist do S-A3 (16 ok + itens 9/10/11 e 13 com problema → corrigidos), **1C** (página cruzada), **2B** (seleção atrás da barra) e **3A** (teto 500 MB → A-036).

## Bloqueios / ações do humano (PO)
- **M0-D1:** responda 1A para site instalável pelo navegador ou 1B para programa instalado no Windows. A proposta recomenda 1B pelo controle sobre a biblioteca local.
- **S-A8:** o PR #54 passou na verificação do GitHub, mas a tentativa de inclusão na versão principal foi recusada porque o PR está em rascunho.
- **PR #53:** pronto para revisão. A consulta ao `verify` do GitHub atingiu o tempo limite da conexão. Na próxima sessão, conferir o resultado antes de mesclar. Os testes locais passaram.
- ~~**S-A6 — configurações de bateria (HyperOS):**~~ **ENCERRADA em 2026-12-06:** o PO confirmou que a opção **"Sem restrições"** aparece no HyperOS pelo caminho Ajustes → Aplicativos → PagePace → Bateria (as duas rodadas do spike foram feitas por `adb` e batem com a UI). Sem ação pendente.
- **S-A3 Kotlin:** S-A3-K02 validada no Redmi. S-A3-K03 depende do app-base para integrar painel e notas. OCR em lote segue em M4.
- **S-A3 — primeira e segunda rodada do checklist:** itens 9, 10, 11 (botões) e 13 (zoom esticado) já corrigidos e conferidos no PR #39; a terceira rodada (21–25) vale a pena se der tempo.
- **OQ 15 (S-A2) respondida em 2026-12-03 (opção 3A: teto de 500 MB)** — registrada em `DECISIONS.md` A-036; sem bloqueio.
- **OQ 16 (S-A2, Range) respondida em 2026-12-03 (opção A: só o Range como caminho único)** — registrada em `DECISIONS.md` A-037; sem bloqueio.

## Log

- **2026-12-08 · M0-D1.** Comparação entre site instalável e programa local concluída.
  Proposta de programa local e critérios para o M5 registrados.
  Próximo passo: confirmar a opção de PC e registrar a decisão.

- **2026-12-07 · S-A7.** PR #51 mesclado e leitor testado no Redmi.
  Quatro velocidades e quatro montagens registradas no relatório. Critérios da S-A7 cumpridos.
  Biblioteca confirmada (1A). Adendo validou pausa simples, contagem curta e tela acesa. Contexto e trilha ficam no M2.
