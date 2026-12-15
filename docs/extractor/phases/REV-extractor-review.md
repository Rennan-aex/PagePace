# REV · Revisão completa do extrator

**Origem:** pedido do PO em 2026-12-13, depois da M3-T05. Uma trilha só de revisão: rever e testar todas as funções do extrator, corrigir e aperfeiçoar. Isso inclui marcar trechos que não são títulos e não devem entrar no modo dinâmico, como copyright e ficha catalográfica (ADR-119; absorve o E11).
**Vem na trilha:** depois da M3-T06 e antes do M4 do app.
**Depende de:** E0–E10, SEG e o esquema 1.3.0.
**Regras:** a regra de ouro das métricas vale em toda tarefa (AGENTS.md). Heurística nova ou alterada usa a skill `add-heuristic`; mudança no esquema usa `evolve-schema`; tarefa de tela usa `ui-task`. Gabarito no git só de PDF CC BY, CC0 ou domínio público (regra 12).
**Saída da trilha:** todos os módulos de `packages/extractor/src` revistos, com testes e métricas no `pnpm eval`, agora também em páginas reais. Problemas achados corrigidos ou registrados no BACKLOG com motivo. O paratexto do gabarito fica fora do Dinâmico sem tirar texto corrido. Nenhuma métrica do baseline pode piorar sem ADR.
**Análise e números:** [spikes/REV-T00-analise.md](../spikes/REV-T00-analise.md) (achados A–K citados abaixo). Plano: ADR-120 (accepted).

## Tarefas
### REV-T00 · Análise profunda e plano da trilha · `done` (2026-12-13, plano aprovado pelo PO: 1A, 2A)
- Relatório em `spikes/REV-T00-analise.md`; tarefas abaixo. **Fora do Dinâmico:** créditos, copyright, licença, ISBN, ficha, sumário, índice, colofão, listas de figuras e tabelas, elogios de contracapa e "outros livros do autor". **Ficam:** dedicatória, epígrafe, prefácio, agradecimentos e "sobre o autor" (o usuário tira na T06).

### REV-T01 · Gabarito de páginas reais e métricas do Dinâmico · `done` (2026-12-13, ADR-121)
- **Feito:** 4 gabaritos `hand-annotated` (21 páginas; Rebus com p53 no lugar da p45, que termina no meio de parágrafo; regras em `corpus/golden/README.md`); formato do golden 1.2.0 com `dynamic: false`; 3 métricas novas; `text_cer` por faixa de páginas com distância de edição em banda; baseline regravado (0 mudadas, 92 novas).
- **Objetivo:** medir antes de mexer. Hoje as 12 métricas só olham sintéticos.
- **Passos:** gabarito de ~25 páginas reais (Rebus p3–8, p21–22, p25–27, p45; SciELO pt e en p1–3 e uma página com nota; Phobos p1). Cada bloco com texto, tipo e a marca "fora do Dinâmico". Métricas novas: `paratext_recall`, `paratext_false_positive` e `dynamic_noise` (blocos lidos que o gabarito diz que não são do livro: cabeçalho, fólio, paratexto). As métricas antigas passam a medir também essas páginas.
- **Aceite:** `pnpm eval` mostra os 3 documentos reais com números; baseline regravado com o estado atual (piora zero, só entrada nova); teste da métrica com `Book` sintético. Skill `write-golden-test`.
- **Fora de escopo:** mudar heurística.

### REV-T02 · Contrato: "fora do Dinâmico" no esquema · `done` (2026-12-13, ADR-122)
- **Feito:** esquema **1.4.0** com `Block.role` opcional (`credits`, `toc`, `index`, `figure_list`, `promo`, `paratext`), op `set_role` (`role` ou `null`) e `isOutOfDynamic`; `isReadInDynamic` do eval respeita o `role`; versões 1.0–1.3 seguem lidas. Baseline intacto.
- **Objetivo:** decidir e implementar como um bloco diz "não ler no Dinâmico" e como o usuário muda isso.
- **Passos:** comparar (a) `role` novo no bloco (`front_matter`, `toc`, `index`, `credits`), (b) `BlockKind` novos, (c) flag. Recomendação: (a) campo opcional `role` + op de overlay `set_role` (MINOR do esquema, versões 1.x continuam lidas, ADR-117). O texto do bloco nunca some.
- **Aceite:** ADR, nota em `SCHEMA.md`, bump MINOR e tag; testes de leitura das versões anteriores passam. Skill `evolve-schema`.

### REV-T03 · Cabeçalhos, rodapés e fólios que sobram (achados A, B, H) · `done` (2026-12-13, ADR-123)
- **Feito:** rodapé provado pelo fólio (arábico ou romano, distância constante da página) em `repeated.ts`; junção entre páginas com margem do corpo, por cima das notas do pé, mesma fonte e sem juntar página curta (`pagejoin.ts`). Rebus: 0 rodapés no Dinâmico (eram 29); parágrafos em minúscula 48 → 12, nenhum na virada de página (6 são tabelas do fim do livro, 1 sobrenome, 1 nota que continua, 4 depois de citação ou lista: achados D, I). `header_footer_f1` Rebus 0,35 → 0,83 e Phobos 0 → 0,67; `para_boundary_f1` Rebus 0,24 → 0,54. Fólio solto: `n3-pt-filosofia2` 139 → 1, `n3-en-filosofia` 116 → 33 (romanos de OCR). Piora de medida aceita na ADR-123 (borda da cobertura do gabarito).
- **Objetivo:** tirar do fluxo o rodapé de página ímpar com número ("PHILOSOPHY OF MIND 5"), o romano do pré-texto e o fólio solto, para a junção entre páginas voltar a funcionar.
- **Aceite:** no Rebus, 0 rodapés no Dinâmico (eram 29) e blocos que começam em minúscula caem de 48 para ≤ 5; `header_footer_f1` e `para_boundary_f1` das páginas reais sobem; sintéticos sem piora. Skill `add-heuristic`.

### REV-T04 · Créditos, copyright, licença, ISBN e ficha catalográfica (achado C) · `done` (2026-12-13, ADR-124)
- **Feito:** `credits.ts` marca com `role: credits` os blocos de créditos nas páginas da borda (marcador no começo, 2 marcadores ou 1 marcador em bloco curto) e a folha de rosto antes da página de créditos. Créditos do gabarito 17/19 fora do Dinâmico (Rebus 5/5, Phobos 6/6, SciELO 3/4 cada), falso positivo 0, `dynamic_noise` cai nos 4. `paratext_recall` geral do Rebus 0,20 porque o sumário (20 blocos) é da T05; os 2 que faltam são títulos SciELO colados com o DOI (BACKLOG, T09).
- **Objetivo:** marcar com o `role` da T02 os blocos dessas páginas (e o colofão): densidade de marcadores (©, ISBN, DOI, CIP, "direitos reservados", "all rights reserved", Creative Commons), posição no começo ou no fim do livro, letra menor.
- **Aceite:** `paratext_recall` ≥ 0,90 e `paratext_false_positive` ≤ 0,01 no gabarito; nenhuma métrica antiga piora. Rascunho em [E11-paratext.md](E11-paratext.md).

### REV-T05 · Sumário impresso, índice remissivo e listas de figuras (achado C) · `done` (2026-12-13, ADR-125)
- **Feito:** `paratext.ts` marca com `toc`, `index`, `figure_list` ou `promo` a seção aberta por um título exato nas pontas do livro (entradas com fólio ou pontilhado, rótulos curtos, entrada cortada em dois blocos; `promo` até o próximo título) e 3+ entradas pontilhadas seguidas sem título. Rebus: sumário 20/20 e elogios fora do Dinâmico, `paratext_recall` 0,20 → 1,00, `dynamic_noise` 0,1964 → 0,0217, falso positivo 0. Os SciELO não têm sumário. Corpus privado conferido à mão; sumário de e-book sem fólio fica (BACKLOG).
- **Objetivo:** marcar o sumário (linhas "título … página", hoje itens de lista), o índice remissivo, as listas de figuras e tabelas, os elogios de contracapa e "outros livros do autor", reaproveitando o `DOT_LEADER` e o número de página alinhado.
- **Aceite:** sumário do Rebus (p5–6) e dos SciELO fora do Dinâmico; métricas como na T04.

### REV-T06 · App: Dinâmico pula o paratexto e "Corrigir texto" tira/devolve · `done` (2026-12-13)
- **Feito:** `passages.ts` pula bloco com `role` (Rebus começa na p. 7; 667 palavras fora); `roleOp` em `corrections.ts`; palavra salva que sai vai para a próxima lida. Textos `fix.outOfDynamic`, `fix.toOutOfDynamic`, `fix.toDynamic`. Checklist `tests/manual/rev-t06-dynamic-paratext-checklist.md`.
- **Objetivo:** `apps/reader/src/reading/passages.ts` pula o bloco marcado; a tela "Corrigir texto" mostra "Fora do Dinâmico" e ganha "Tirar do Dinâmico" / "Ler no Dinâmico" (op `set_role` do overlay, com Desfazer).
- **Aceite:** o Rebus abre o Dinâmico no primeiro texto do livro sem pular páginas à mão; contagem de palavras e progresso não contam o paratexto; a escolha do usuário fica salva depois de fechar o app; testes em `passages.test.ts` e `corrections.test.ts`; textos em `TEXTOS.md`. Skill `ui-task`.

### REV-T07 · Listas e diálogo (achado D) · `done` (2026-12-13, ADR-126)
- **Feito:** "•" abre item; linha pendurada fica no item; "- " rente com fala ou num livro que fala com hífen é parágrafo; "…are:" não é título; `para_boundary_f1` conta sem espaços. Romance pt 589 → 0 falas como lista; Rebus p7–8 e p10–12 com `block_kind_f1` 1 (gabarito ganhou p10–12); sintético `syn-n1-pt-dialogo`.
- **Objetivo:** travessão de diálogo não é item de lista; a linha de continuação de um item com recuo pendente fica no item (não vira citação); dois marcadores num bloco viram dois itens.
- **Aceite:** gabarito de diálogo sintético (pt) e Rebus p7–8 e p10–11 com `block_kind_f1` = 1; 0 diálogos como lista no romance pt do corpus privado (contagem no relatório).

### REV-T08 · Referências com recuo pendente (achado E) · `done` (2026-12-14, ADR-127)
- **Feito:** linha recuada da entrada colada na entrada (`mergeReferenceContinuations`); "Further reading" e parecidos abrem a seção. Rebus p27/36/43 sem linha de referência no Dinâmico; `block_kind_f1` 0,53 → 0,67.
- **Objetivo:** a entrada inteira (todas as linhas) é um bloco `reference`; "Further reading", "Leituras recomendadas" e parecidos contam como seção.
- **Aceite:** Rebus p27, p36 e p43 sem linha de referência lida no Dinâmico; `block_kind_f1` sobe nas páginas reais.

### REV-T09 · Títulos (achado F) · `done` (2026-12-14, ADR-128)
- **Feito:** título partido colado (duas linhas, ou sob "CHAPTER 1."); mesmo tipo, mesmo título; cabeçalho corrido com número fora; OCR ruidoso mede pela mediana. `heading_f1` Rebus 0,69 → 0,94, SciELO 0,57/0,67 → 1; Lost World 559 → 58 títulos (o resto é lixo de OCR de imagem e cabeçalho corrido sem número).
- **Objetivo:** título de várias linhas vira um título só; corpo de texto em camada de OCR não vira título; mesma seção, mesmo tipo no livro inteiro.
- **Aceite:** `heading_f1` das páginas reais sobe; títulos do Lost World caem de 559 para perto do número de capítulos; SciELO Livros p1–2 com um título por linha lógica.

### REV-T10 · Fonte com letra trocada (achado G) · `done` (2026-12-14, ADR-129)
- **Feito:** spike S10 disse que dá; no livro com a assinatura da ADR-084, "à" fora da crase vira "fi" e "á" antes de vogal vira "fl". Sofia pt com 0 trocas; outros 16 PDFs iguais.
- **Objetivo:** spike primeiro: dá para trocar "à" por "fi"/"fl" dentro da palavra com o léxico e a assinatura da ADR-084 sem estragar palavras com "à" de verdade? Se sim, heurística; se não, só o aviso mais claro no app.
- **Aceite:** relatório do spike; se implementado, 0 trocas restantes no Sofia pt e nenhuma palavra correta alterada nos outros 16 PDFs.

### REV-T11 · Citações e quebras de parágrafo (achados H, I, K) · `done` (2026-12-14, ADR-130)
- **Feito:** Rebus p25–26 com uma citação só; fólio no meio da página não parte o parágrafo (Curinga pt 178 → 47 blocos em minúscula); citação em letra menor com recuo raso. K não se reproduz (o extrator grava "Über" certo).
- **Objetivo:** citação longa que vira a página fica um bloco só; quebra falsa no meio da página em camada de OCR; caractere perdido (U+FFFD) em nome alemão.
- **Aceite:** Rebus p25–26 com uma citação só; contagem de blocos que começam em minúscula no romance pt cai pela metade; sem piora.

### REV-T12 · Testes do que não tem teste · `done` (2026-12-14, ADR-131)
- **Objetivo:** testes de unidade para `ingest/pdfjs.ts`, `ingest/text-layer.ts`, `ingest/memory.ts`, `claims.ts` e `explain.ts`; revisar a precedência entre tipos em `book.ts` (um `if` encadeado) e documentá-la numa tabela.
- **Aceite:** cada arquivo com teste próprio; `pnpm verify` verde; sem mudança de saída (`pnpm eval --ci` igual).

### REV-T13 · Fechamento · `done` (2026-12-15, ADR-135; trilha fechada)
- **Feito:** baseline já igual ao estado atual (`--update-baseline` sem mudança); ADR-135 com o antes e o depois de cada métrica nas 4 páginas reais; BACKLOG com o achado J e a chamada de nota sem link; checklist em `tests/manual/rev-t13-closing-checklist.md`. `pnpm eval --ci` e `pnpm bench --ci` verdes (o bench só avisa, ADR-091).
- **Objetivo:** baseline novo, ADR com o antes e o depois de cada métrica, BACKLOG com o que ficou (matemática e figuras, achado J) e checklist no Redmi com os 3 livros do PO.
- **Aceite:** `pnpm eval --ci` e `pnpm bench --ci` verdes; checklist em `tests/manual/`.

**Ordem:** T01 → T02 → T03 → T04 → T05 → T06 (o PO já sente a diferença) → T07–T11 (cada uma sozinha) → T12 → T13. Matemática e figuras (J) não entram: ficam no BACKLOG.
