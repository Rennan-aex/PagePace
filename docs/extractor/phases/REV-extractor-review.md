# REV · Revisão completa do extrator

**Origem:** pedido do PO em 2026-12-13, depois da M3-T05. Uma trilha só de revisão: rever e testar todas as funções do extrator, corrigir e aperfeiçoar. Isso inclui marcar trechos que não são títulos e não devem entrar no modo dinâmico, como copyright e ficha catalográfica (ADR-119; absorve o E11).
**Vem na trilha:** depois da M3-T06 e antes do M4 do app.
**Depende de:** E0–E10, SEG e o esquema 1.3.0.
**Regras:** a regra de ouro das métricas vale em toda tarefa (AGENTS.md). Heurística nova ou alterada usa a skill `add-heuristic`; mudança no esquema usa `evolve-schema`.
**Saída da trilha:** todos os módulos de `packages/extractor/src` revistos, com testes e métricas no `pnpm eval`. Problemas achados corrigidos ou registrados no BACKLOG com motivo. O paratexto do gabarito fica fora do Dinâmico sem tirar texto corrido. Nenhuma métrica do baseline pode piorar sem ADR.

## Tarefas
### REV-T00 · Análise profunda e plano da trilha · `todo`
- **Objetivo:** conhecer o extrator inteiro antes de mexer e escrever as tarefas de todas as etapas seguintes da REV.
- **Passos:**
  1. Inventário dos módulos de `packages/extractor/src` (ingestão, linhas, parágrafos, limpeza, títulos, estilos, notas, citações, listas, referências, colunas, não textual, confiança, desempenho e OCR), cada um com o que faz, testes, métrica que o cobre e ADRs ligadas.
  2. Rodar `pnpm eval` e `pnpm bench` e anotar o baseline atual por documento e nível.
  3. Rodar o extrator nos PDFs do corpus público e nos livros que o PO usa no Redmi. Listar o que sai errado no modo dinâmico: paratexto, títulos falsos, junções, ordem e lixo.
  4. Agrupar os achados por etapa e ordenar por impacto na leitura e por risco.
- **Entrega:** este arquivo, com as etapas REV-T01 em diante escritas como tarefas atômicas (skill `plan-task`), cada uma com aceite verificável. Mais o relatório da análise em `docs/extractor/spikes/REV-T00-analise.md` e uma pergunta em OPEN-QUESTIONS para o que for decisão do PO (ex.: dedicatória, epígrafe e agradecimentos no Dinâmico).
- **Aceite:** o PO aprova o plano. A primeira etapa de correção (REV-T01) fica pronta para começar.
- **Fora de escopo:** mudar código do extrator.

### Etapas previstas (a REV-T00 confirma, reordena ou corta)
- **Paratexto fora do Dinâmico:** gabarito e métrica, contrato no esquema, página de créditos e copyright, sumário impresso, índice remissivo e listas. No app, o Dinâmico pula esses trechos e a tela "Corrigir texto" deixa tirar ou devolver um trecho. Rascunho detalhado em [E11-paratext.md](E11-paratext.md).
- **Revisão por grupo de módulos:** para cada grupo, ler o código e os testes, cobrir os casos sem teste e corrigir o que a análise achou. Grupos: ingestão e linhas · parágrafos e junção entre páginas · limpeza (repetidos, hifenização, unicode, fontes quebradas) · títulos, estilos e sumário · notas, citações, listas e referências · colunas e ordem de leitura · não textual · confiança e overlay.
- **Fechamento:** baseline novo, ADR com o antes e o depois de cada métrica e checklist no Redmi com os livros do PO.
