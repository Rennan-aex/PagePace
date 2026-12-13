# E11 · Paratexto fora da leitura dinâmica

> **Absorvido pela trilha REV (ADR-119).** Este arquivo fica como rascunho da etapa de paratexto; a REV-T00 decide a forma final das tarefas. Os ids E11-Txx não são mais usados.

**Origem:** pedido do PO em 2026-12-13, ao conferir a M3-T05: copyright, ficha catalográfica e textos parecidos entram no modo dinâmico como se fossem parte do livro (ADR-118).
**Requisitos:** REQ-EXT-06 (limpeza) e A-015 do app (o Dinâmico pula o que não é texto corrido).
**Depende de:** E3, E4, E7 e esquema 1.3.0. **Vem na trilha:** depois da M3-T06 e antes do M4 do app.
**Saída:** os blocos de paratexto do corpus saem do Dinâmico sem tirar texto do livro (meta inicial: ≥ 90% dos blocos do gabarito marcados, ≤ 1% de falso positivo em texto corrido). O PDF original e a tela de correção continuam mostrando tudo.

**O que é paratexto aqui:** página de créditos e copyright (©, "Todos os direitos reservados", ISBN, DOI, CIP/ficha catalográfica, dados da editora, licença Creative Commons), colofão, sumário impresso, índice remissivo e listas de figuras ou tabelas. **Fica de fora (pergunta ao PO na E11-T01):** dedicatória, epígrafe, agradecimentos e "sobre o autor".

## Tarefas
### E11-T01 · Gabarito e métrica de paratexto · `todo`
- **Objetivo:** medir antes de mexer. Marcar no gabarito do corpus público os blocos de paratexto e criar a métrica `paratext_recall` / `paratext_false_positive` no `pnpm eval` (baseline atual = 0 marcado).
- **Aceite:** gabarito de pelo menos 6 PDFs (pt e en, livro e artigo); a métrica aparece no `pnpm eval`; OPEN-QUESTIONS do extrator com a pergunta sobre dedicatória, epígrafe e agradecimentos.
- **Testes:** teste da métrica com um `Book` sintético. Skill `write-golden-test`.

### E11-T02 · Contrato: como o bloco diz "não ler no Dinâmico" · `todo`
- **Objetivo:** decidir e implementar no esquema. Opções: (a) flag `paratext` em `Block.flags` (sem bump de tipo; `flags` hoje é de baixa confiança); (b) novo `BlockKind` `front_matter`/`back_matter` (MINOR do esquema, `applyOverlay` e o app leem); (c) campo `role`.
- **Aceite:** ADR e nota em `SCHEMA.md`; leitura das versões anteriores continua (ADR-117). Skill `evolve-schema`.

### E11-T03 · Página de créditos e copyright · `todo`
- **Objetivo:** heurística por página: densidade de marcadores (©, ISBN, DOI, CIP, "direitos reservados", "all rights reserved", "Creative Commons", endereço de editora), posição (primeiras ou últimas páginas) e letra menor que o corpo. Marca os blocos da página, nunca a página do capítulo.
- **Aceite:** métrica da T01 sobe nos PDFs do gabarito, sem piorar nenhuma métrica do baseline (regra de ouro). Skill `add-heuristic`.

### E11-T04 · Sumário impresso, índice remissivo e listas · `todo`
- **Objetivo:** reaproveitar o `DOT_LEADER` e o alinhamento de números de página (E4/E10) para marcar o sumário impresso, o índice remissivo e as listas de figuras e tabelas.
- **Aceite:** como na T03.

### E11-T05 · App: o Dinâmico pula o paratexto · `todo`
- **Objetivo:** `apps/reader/src/reading/passages.ts` pula os blocos marcados (como já pula `figure`, `table` etc.). A tela "Corrigir texto" mostra o tipo "Fora do Dinâmico" e permite "Ler no Dinâmico" / "Tirar do Dinâmico" (correção do usuário no `Overlay`, sem apagar o bloco).
- **Aceite:** livro com página de copyright começa o Dinâmico no primeiro capítulo; a contagem de palavras e o progresso não contam o paratexto; a escolha do usuário persiste após reiniciar. Skill `ui-task`.
