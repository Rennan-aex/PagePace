# M5D · Telas próprias do PC e fidelidade do celular

**Objetivo:** Dar ao programa do Windows telas desenhadas para computador (janela larga, mouse e teclado), em vez das telas do celular esticadas. Pedido do PO em 2026-12-18 (A-108). Depois dos protótipos do PC, a fase também retoma a fidelidade visual do celular (A-109).
**Requisitos atendidos:** A-012 (PC com outra disposição), A-053, A-056 e os mesmos fluxos do celular: biblioteca, importação, leitor PDF, leitor dinâmico, notas e configurações.
**Depende de:** M5 concluída (o programa funciona nos dois modos com as telas do celular). Vem antes do M6.
**Critério de saída da fase:** No celular, todas as telas existentes o mais próximo possível do protótipo e as telas sem protótipo desenhadas em HTML, aprovadas pelo PO e implementadas. No PC, todas as telas planejadas, com protótipo aprovado pelo PO, implementadas e conferidas lado a lado com o protótipo numa rodada visual no Windows. O celular não muda. `pnpm verify` verde.

## Regras da fase
- Mesmos tokens (`tokens.css`), textos (`TEXTOS.md`) e regras de `DESIGN.md`. Texto novo entra em TEXTOS nos dois idiomas; cor nova entra nos tokens.
- O protótipo HTML e as capturas ficam só no PC do PO (`docs/app/ux/prototipos/`, fora do git). No repositório ficam a especificação por tela e as decisões.
- O protótipo do celular (`PagePace.html`) é a referência das telas que ele tem; tela sem quadro ganha um desenho em HTML no mesmo estilo, aprovado pelo PO antes do código.
- PC e celular são interfaces separadas (A-113): no Windows, sempre a do PC, adaptada a qualquer largura de janela, sem virar a tela do celular. O Android não muda.

## Tarefas

### M5D-T01 · Planejar as telas do PC
- **Status:** `done` (2026-12-18; plano em `ux/TELAS-pc.md`, A-112 e A-113)
- **Objetivo:** Listar todas as telas e estados do PC e decidir a estrutura comum.
- **Entradas / dependências:** M5-T04; `RODADAS-VISUAIS.md` (inventário de 92 quadros); `TELAS-*.md`; `DESIGN.md`.
- **Passos sugeridos:** Inventariar telas e estados do celular e dizer o equivalente no PC · decidir larguras de quebra, navegação (barra lateral ou superior), painéis lado a lado, menus de clique direito, atalhos e foco do teclado · listar o que é exclusivo do PC (duas páginas no PDF, nota ao passar o ponteiro, arrastar PDF para a janela).
- **Aceite (verificável):** `docs/app/ux/TELAS-pc.md` com a lista de telas, estados, larguras e atalhos; perguntas que mudam o produto registradas em OPEN-QUESTIONS e respondidas pelo PO.
- **Fora de escopo:** Desenho final e código.

### M5D-T02 · Protótipos das telas do PC
- **Status:** `done` (aprovado pelo PO em 2026-12-18, A-115)
- **Objetivo:** Desenhar cada tela da M5D-T01 em HTML, nos quatro temas e nos dois idiomas.
- **Entradas / dependências:** M5D-T01.
- **Passos sugeridos:** Protótipo local em 1280 × 800 e 1920 × 1080, mais a largura mínima · reaproveitar ícones e curvas do protótipo do celular · entregar ao PO capturas por tela para aprovar.
- **Aceite (verificável):** Toda tela da lista tem protótipo e o PO aprovou (ou pediu ajustes, já feitos). Seção de cada tela em `TELAS-pc.md` atualizada com o desenho aprovado.
- **Fora de escopo:** Código do app.

### M5D-T03 · Rodadas visuais do celular
- **Status:** `done` (grupo 1, PDF e notas em 2026-12-18; importação, OCR, revisão final e fontes, A-118, em 2026-12-19)
- **Objetivo:** Deixar todas as telas existentes do Android o mais próximo possível do protótipo, retomando as rodadas que já cumpriram o marco e não foram feitas.
- **Entradas / dependências:** M5D-T02; `RODADAS-VISUAIS.md` (marcos e referências por grupo); protótipo local.
- **Passos sugeridos:** Uma rodada por grupo, em PRs separados: abertura do livro e leitura dinâmica · PDF original e seleção · notas, destaques e troca de modo · importação e OCR · rever de novo primeiro uso, biblioteca e configurações contra o app atual · comparar lado a lado no Redmi (instalação de teste separada, removida no fim) nos quatro temas e dois idiomas.
- **Aceite (verificável):** Checklist de cada grupo marcado em `RODADAS-VISUAIS.md`, com evidência local; diferenças que restarem explicadas em `LACUNAS.md`; lista do que o PO deve olhar no celular.
- **Fora de escopo:** Telas sem quadro no protótipo (M5D-T04).

### M5D-T04 · Desenhar e implementar as telas do celular sem protótipo
- **Status:** `done` (2026-12-19, A-119)
- **Objetivo:** Desenhar em HTML, no estilo dos quadros existentes, as telas e estados do Android que não têm protótipo, aprovar com o PO e implementar.
- **Entradas / dependências:** M5D-T03 (lista das telas sem quadro); `LACUNAS.md`; `DESIGN.md`.
- **Passos sugeridos:** Listar telas e estados sem quadro · desenhar cada um em HTML local reaproveitando ícones, curvas e componentes dos quadros · mandar capturas ao PO e esperar a aprovação · só então implementar e conferir lado a lado.
- **Aceite (verificável):** Toda tela da lista tem desenho aprovado pelo PO, implementação conferida no Redmi e seção na especificação (`TELAS-*.md`).
- **Fora de escopo:** Telas do PC.

### M5D-T05 · Biblioteca, importação e configurações no PC
- **Status:** `done` (2026-12-19, A-120; checklist `tests/manual/m5d-t05-pc-library-checklist.md`)
- **Objetivo:** Implementar as telas aprovadas da biblioteca (lista, busca, filtros, cartões, menus, diálogos), importação e configurações.
- **Entradas / dependências:** M5D-T02 e M5D-T04.
- **Aceite (verificável):** Fluxos da biblioteca iguais ao celular, com o layout do PC acima da largura de quebra; teclado e mouse funcionam; checklist manual da tela.
- **Testes:** Testes da escolha de layout por largura; checklist no Windows.

### M5D-T06 · Leitor PDF no PC
- **Status:** `done` (2026-12-20; checklist `tests/manual/m5d-t06-pc-pdf-reader-checklist.md`)
- **Objetivo:** Implementar o leitor do PDF original com o desenho do PC (por exemplo, uma ou duas páginas, sumário e notas ao lado).
- **Entradas / dependências:** M5D-T02 e M5-T03.
- **Aceite (verificável):** Ler, selecionar, destacar, anotar e voltar ao trecho com o layout do PC; atalhos do checklist passam.

### M5D-T07 · Leitor dinâmico no PC
- **Status:** `done`
- **Objetivo:** Implementar preparação, leitura, pausa com contexto e fim com o desenho do PC.
- **Entradas / dependências:** M5D-T02 e M5-T03.
- **Aceite (verificável):** Ler, pausar, ver o contexto, retomar e trocar para o PDF no mesmo ponto, só com teclado ou só com mouse.

### M5D-T08 · Notas e destaques no PC
- **Status:** `done` (2026-12-20; checklist `tests/manual/m5d-t08-pc-notes-checklist.md`)
- **Objetivo:** Implementar a aba Notas e a tela de destaques com o desenho do PC.
- **Entradas / dependências:** M5D-T02 e M5D-T06.
- **Aceite (verificável):** Buscar, filtrar, editar, excluir com Desfazer e ir ao trecho; busca e filtro ≤100 ms com 5.000 notas.

### M5D-T09 · Rodada visual das telas do PC
- **Status:** `done` (2026-12-20; checklist `tests/manual/m5d-t09-pc-visual-round-checklist.md`)
- **Objetivo:** Comparar cada tela implementada com o protótipo aprovado, lado a lado, na mesma largura, tema, idioma e estado.
- **Entradas / dependências:** M5D-T05 a M5D-T08.
- **Aceite (verificável):** Checklist por tela em `RODADAS-VISUAIS.md` marcado, com evidência local; ajustes feitos; lista do que o PO deve olhar no PC.
