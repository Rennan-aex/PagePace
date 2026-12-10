# STATE: app

- **Fase atual:** M1. A biblioteca está no PR #63. A etapa de planejamento visual vem ao fim da trilha M1.
- **Próxima tarefa (copiada em 2026-12-09):** M1-T06 · Planejar as rodadas de fidelidade visual · `todo`.
  - **Requisitos:** A-023–A-025 e A-065.
  - **Objetivo:** Programar uma revisão visual para cada grupo de telas assim que seu fluxo estiver estável.
  - **Entradas / dependências:** M1-T05 com fluxo funcional verificado no Redmi, [DESIGN.md](DESIGN.md), seções relevantes de `ux/TELAS-*.md` e protótipo local `ux/prototipos/PagePace.html`.
  - **Passos sugeridos:** Abrir o HTML no navegador na largura do Redmi · inventariar telas e estados já desenhados, lacunas e elementos reutilizáveis · confirmar os marcos da tabela e detalhar a primeira rodada por tela · deixar as demais rodadas associadas às suas fases.
  - **Aceite (verificável):** Cada rodada tem grupo, marco funcional, referências e checklist de comparação. A primeira rodada pode ser iniciada após este planejamento. Ícones e o SVG do padrão topográfico têm reaproveitamento avaliado, com as adaptações de tema registradas.
  - **Fora de escopo:** Aplicar as correções visuais ou alterar fluxos do app nesta etapa.
  - **Testes:** Conferir a abertura do protótipo no navegador e a matriz de grupos contra as dependências das fases. Rodar `pnpm check:docs`.
  - Plano: [M1-app-base.md](phases/M1-app-base.md#m1-t06--planejar-as-rodadas-de-fidelidade-visual).

## Handoff (atualizar a cada checkpoint; ≤ 15 linhas)
- **Correção M1-T01:** retirada a segunda tela de abertura no PR #59 (A-060). Atualização instalada no Redmi, abertura única confirmada a frio em modo avião e quatro temas conferidos novamente.
- **M1-T01 concluída:** APK de depuração instalado no Redmi. Abertura a frio em modo avião e quatro temas validados. Meia-noite preservada ao reabrir. `pnpm verify` e `pnpm eval --ci` verdes.
- **M0-ARQ:** PR #58 confirmado na main em `a29b6f6`.
- **M1-T02 concluída:** migração SQLite, cache privado do `Book` e publicação após escrita completa (A-061). Quatro testes passaram. No Redmi, o registro e o conteúdo sobreviveram à falha de atualização e ao encerramento do processo.
- **M1-T03 concluída:** M1-T02 integrada no PR #60 (`445c89f`). Seletor, Abrir com e Compartilhar gravam o PDF em `pdfs/<sha256>.pdf` (A-062). Cópias e registros conferidos no Redmi após apagar as origens e reabrir. Limpeza em testes Android e integração SQLite.
- **M1-T04 concluída:** PR #61 integrado em `0ccfdf9`. O worker abre a cópia privada por URL e grava o Book no registro existente (A-063). No Redmi, Rebus (99 páginas) mostrou 23 entradas e reabriu offline sem extrair de novo. 36,0 ms/página e 319,4 MB de pico amostrado, acima de 300 MB (A-045).
- **M1-T04 integrada:** verificação obrigatória do PR #62 aprovada e integração em `3ab2710`.
- **M1-T05 concluída:** `codex/m1-t05-library-catalog`, A-064. Primeiro uso, edição, filtros e exclusão conferidos no Redmi com PDFs sintéticos. Próximo comando: `gh pr checks --required` na branch.
- **Revisão M1-T05:** opção 1A confirmada. Manter as tags Livro e Artigo no Redmi.
- **Estratégia visual:** opção A confirmada (A-065). Próximo passo M1-T06, inventariar o protótipo local e preparar a rodada de primeiro uso, biblioteca e configurações da M1.
- **M2:** pausa com contexto e trilha interativa (A-050); **M3:** integrar visualizador Kotlin, revisar compatibilidade/isolamento e repetir extração com rolagem (A-042/A-043/A-045); **M4:** decidir OCR em lote após as medições (pergunta 17).
- **M5:** programa local no Windows, Tauri é o primeiro candidato (A-053); **M6:** voz padrão do Android (A-055).
- Evidências S-A1 a S-A8 ligadas na arquitetura. Checkpoints anteriores em [archive/handoff-2026-12.md](archive/handoff-2026-12.md).

## Bloqueios / ações do humano (PO)
- Nenhuma ação pendente do PO.

## Log

- **2026-12-09 · Planejamento visual.** Opção A registrada na A-065. A etapa M1-T06 indica quando entra cada rodada.
  A biblioteca vem primeiro. O protótipo é a referência para telas desenhadas e pode fornecer ícones e o SVG topográfico.
  Próximo passo: conferir o protótipo no navegador e detalhar a primeira rodada na M1-T06.

- **2026-12-09 · M1-T05.** Catálogo, primeiro uso, busca e tags chegaram à biblioteca Android.
  Redmi confirmou a revisão do título após reabrir, a combinação de tags e a exclusão das cópias e dos caches.
  Próximo passo: revisar o PR da biblioteca antes de M2-T01.
