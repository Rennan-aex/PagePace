# STATE: app

- **Fase atual:** M0 concluído no PR #58. O PO aprovou o plano M1–M6 em 2026-12-08. A implementação do leitor começa no M1.
- **Próxima tarefa (copiada em 2026-12-08):** M1-T02 · Persistência da biblioteca · `todo`.
  - **Requisitos:** A-031, A-056.
  - **Objetivo:** Salvar o registro do livro e publicar seu cache local.
  - **Entradas / dependências:** M1-T01, S-A5; [TELAS-biblioteca.md](ux/TELAS-biblioteca.md) §§4–5. Aplicar [DESIGN.md](DESIGN.md).
  - **Passos sugeridos:** Criar interface de persistência · aplicar migração SQLite · publicar cache após gravação completa.
  - **Aceite (verificável):** Registro e Book sobrevivem à reabertura. Falha de escrita mantém os dados anteriores consistentes.
  - **Fora de escopo:** Interface de busca e OCR.
  - **Testes:** Integração com banco vazio/reaberto e falhas injetadas. Conferência no Redmi.
  - Plano: [M1-app-base.md](phases/M1-app-base.md).

## Handoff (atualizar a cada checkpoint; ≤ 15 linhas)
- **Correção M1-T01:** retirada a segunda tela de abertura no PR #59 (A-060). Atualização instalada no Redmi, abertura única confirmada a frio em modo avião e quatro temas conferidos novamente.
- **M1-T01 concluída:** APK de depuração instalado no Redmi. Abertura a frio em modo avião e quatro temas validados. Meia-noite preservada ao reabrir. `pnpm verify` e `pnpm eval --ci` verdes.
- **M0-ARQ:** PR #58 confirmado na main em `a29b6f6`.
- **Próximo:** conferir a integração de M1-T01 e seguir o protocolo de início para M1-T02. Para empacotar a interface Android, rode `pnpm --filter @pagepace/reader android:sync`.
- **M2:** pausa com contexto e trilha interativa (A-050); **M3:** integrar visualizador Kotlin, revisar compatibilidade/isolamento e repetir extração com rolagem (A-042/A-043/A-045); **M4:** decidir OCR em lote após as medições (pergunta 17).
- **M5:** programa local no Windows, Tauri é o primeiro candidato (A-053); **M6:** voz padrão do Android (A-055).
- Evidências S-A1 a S-A8 ligadas na arquitetura. Checkpoints anteriores em [archive/handoff-2026-12.md](archive/handoff-2026-12.md).

## Bloqueios / ações do humano (PO)
- Nenhuma ação pendente do PO.

## Log

- **2026-12-08 · M1-T01.** Base em `apps/reader` com Vite, Capacitor, catálogo e tokens (A-059).
  Abertura do Android sem segunda tela (A-060), quatro temas e preferência persistida no Redmi, em modo avião.
  Verificação local e avaliação sem regressão. Próxima tarefa M1-T02.

- **2026-12-08 · M0-ARQ.** Arquitetura A-057/A-058, fases M1–M6 e README concluídos.
  O PO aprovou os planos M1–M6 no PR #58.
  Próxima tarefa M1-T01, depois da integração de M0-ARQ.
