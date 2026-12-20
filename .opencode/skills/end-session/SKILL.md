---
name: end-session
description: Use ao terminar uma tarefa ou quando a sessão estiver perto do fim dos tokens. Fecha a tarefa com verificação, atualiza STATE.md para a próxima IA, commita e abre o PR.
---

# Fim de sessão (ou fim de tokens)

## Se a tarefa terminou
1. `pnpm verify` verde (olhe só as últimas ~20 linhas da saída). Se mexeu na extração: `pnpm eval` sem regressão (use a skill `run-eval`).
2. Atualize `docs/extractor/STATE.md` respeitando o orçamento (`pnpm check:docs` precisa passar):
   - **Tarefa atual:** copie a **próxima tarefa** (do arquivo da fase ou do ROADMAP) para a seção "Tarefa atual" — cópia completa, com a data da cópia. Não deixe a seção vazia.
   - **Log:** registro de **3 a 4 linhas** (data · tarefa · o que ficou · próximo). Ao registrar, **mova** as entradas além das 2 mais recentes para `docs/extractor/archive/` (nada é apagado; uma entrada não pode crescer sem limite).
   - **Handoff:** no máximo **15 linhas**.
3. Se tomou decisão: skill `record-decision` (ADR de no máximo 12 linhas).
4. Commit (Conventional Commits em inglês) e `git push` da branch.
5. Abra o PR: `gh pr create --base main --title "<Conventional Commits, em inglês>" --body-file <arquivo temporário fora do repositório>` (nunca `--body` com texto de várias linhas — aspas quebram no PowerShell; o `.github/pull_request_template.md` é o guia do conteúdo). O repositório é público: nada de e-mail comum, caminho local (`C:\Users\...`) ou dado pessoal no título, no corpo, nos commits ou nos arquivos.
6. Rode `gh pr checks`:
   - Todos os checks obrigatórios (o `verify`) passando: **mescle na mesma sessão** com `gh pr merge --auto --squash --delete-branch` (repositório público com a `main` protegida: o auto-merge espera o check sozinho; se o comando recusar porque o auto-merge está desligado, use `gh pr merge --squash --delete-branch`) e depois `git branch -D <nome>` (a branch local; o `-d` minusculo falha depois de squash, e isso é esperado).
   - Algum check falhado ou pendente: **não mescle**; deixe para o `start-session` da próxima sessão conferir e mesclar (corrigir agora só se o erro for desta tarefa).
7. Se o `gh` falhar por qualquer motivo (rede, auth etc.), não insista: registre em STATE.md (Bloqueios) e entregue ao PO o título e a descrição do PR pela skill `report-to-po`, como era feito antes do `gh`.
8. **Versão principal do PO (regra do PO, toda tarefa do app):** depois do merge, atualize o que o PO usa para testar, sem pedir que ele gere nada. Windows: `pnpm --filter @pagepace/desktop build` e, num terminal fora de sandbox, `powershell -NoProfile -ExecutionPolicy Bypass -File apps/desktop/scripts/install-main.ps1 -Checklist tests/manual/<checklist da tarefa>.md` (instala por cima em `%LOCALAPPDATA%\PagePace`, mantém a biblioteca, refaz o atalho "PagePace" e troca o "PagePace - checklist de teste.txt" na área de trabalho; recusa se o programa estiver aberto: peça ao PO para fechá-lo). Android: `adb install -r` por cima de `com.pagepace.reader` no Redmi.
9. Reporte ao PO pela skill `report-to-po` o que aconteceu: PR aberto / mesclado / aguardando CI.

## Se a sessão vai acabar no meio da tarefa
1. Faça commit `wip: <o que está feito>` com o código no estado mais estável possível (testes que falham de propósito devem estar marcados `it.todo`/`skip` com comentário).
2. Atualize o bloco **Handoff** de STATE.md com precisão e **máx. 15 linhas**: **feito**, **pela metade** (arquivo e função), **próximo comando exato**, **armadilhas descobertas**, resultado do último `pnpm verify`.
3. `git push` da branch.

Nunca deixe trabalho só no disco, e nunca termine com STATE.md desatualizado (`pnpm check:docs` verde).
Ao terminar, escreva a mensagem final usando a skill report-to-po.
