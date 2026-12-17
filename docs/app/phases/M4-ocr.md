# M4 · OCR no aparelho

**Objetivo:** Tornar selecionável um PDF escaneado com reconhecimento em português e inglês.
**Requisitos atendidos:** OCR automático, páginas prontas durante a execução, progresso, cancelamento e seleção (A-020, A-039, A-041, A-052).
**Depende de:** M3 e extrator E9.
**Critério de saída da fase:** Importar um escaneado público, acompanhar a primeira página pronta e abrir o texto reconhecido para seleção. Cancelar, retomar, completar e reiniciar sem perder páginas prontas. Medir duração e pico de memória de um livro inteiro antes de decidir o motor para lote. `pnpm verify` verde.

## Tarefas

### M4-T01 · Medir e decidir OCR em lote
- **Status:** `done` (2026-12-15, [relatório](../spikes/M4-T01-ocr-lote.md); PO escolheu 1B: testar o Tesseract nativo num serviço Kotlin antes da M4-T02, A-097)
- **Requisitos:** A-039, A-041, A-052; pergunta 17.
- **Objetivo:** Medir o custo real do lote e registrar a decisão com o PO.
- **Entradas / dependências:** M3-T06, E9, S-A6 e S-A8; [TELAS-leitor-pdf.md](../ux/TELAS-leitor-pdf.md) §4; [TELAS-biblioteca.md](../ux/TELAS-biblioteca.md) §4. Aplicar [DESIGN.md](../DESIGN.md).
- **Passos sugeridos:** Comparar escala 1 e escala original · medir pular páginas sem texto com verificação de conteúdo · medir livro inteiro e comportamento em segundo plano.
- **Aceite (verificável):** Relatório com duração total, tempo/página, qualidade pt/en, pico de memória e páginas concluídas com e sem segundo plano. Registrar escolha do motor e do serviço antes de implementar o lote.
- **Fora de escopo:** Implementação do lote ou decisão antecipada sobre motor nativo.
- **Testes:** Medição repetível no Redmi e conferência de trecho público reconhecido nas duas escalas.

### M4-T01b · Testar o Tesseract nativo com o app fechado
- **Status:** `done` (2026-12-15, [relatório](../spikes/M4-T01b-ocr-nativo.md); A-098; conferido pelo PO com o gesto real de fechar nos recentes)
- **Objetivo:** Medir o Tesseract4Android num serviço Kotlin no Redmi, com o app fechado, contra os números da M4-T01.
- **Aceite (verificável):** Livro inteiro com o app fechado: duração, pico de memória, qualidade contra o WASM e páginas concluídas com a tela apagada.

### M4-T02 · Reconhecer e gravar páginas
- **Status:** `done` (2026-12-15, A-099; `n5-pt` e `n5-en` com 97% das palavras iguais às da CLI no Redmi)
- **Requisitos:** A-020, A-031; decisão M4-T01.
- **Objetivo:** Iniciar OCR automático quando a importação detectar PDF sem texto.
- **Entradas / dependências:** M4-T01, M1-T04, E9; [TELAS-biblioteca.md](../ux/TELAS-biblioteca.md) §4; [TELAS-leitor-pdf.md](../ux/TELAS-leitor-pdf.md) §4. Aplicar [DESIGN.md](../DESIGN.md).
- **Passos sugeridos:** Ligar detecção e fila · alimentar adaptador escolhido · gravar resultado e caixas por página com estado retomável.
- **Aceite (verificável):** Um escaneado pt e um en geram texto validado offline. Páginas prontas ficam disponíveis por ordem e sobrevivem à reabertura.
- **Fora de escopo:** Controles da fila e seleção no original.
- **Testes:** Testes de gravação por página, reprocessamento e retomada. Validação offline no Redmi.

### M4-T03 · Progresso, cancelamento e retomada
- **Status:** `done` (2026-12-16, A-100; Parar/Continuar no ⋮, no card e na faixa do leitor)
- **Requisitos:** A-020; pergunta 10.
- **Objetivo:** Controlar o trabalho de OCR pela biblioteca e pelo leitor.
- **Entradas / dependências:** M4-T02; [TELAS-biblioteca.md](../ux/TELAS-biblioteca.md) §4; [TELAS-leitor-pdf.md](../ux/TELAS-leitor-pdf.md) §4. Aplicar [DESIGN.md](../DESIGN.md).
- **Passos sugeridos:** Decidir localização e comportamento dos controles · ligar progresso e cancelamento · retomar a fila pelo estado salvo.
- **Aceite (verificável):** Contador corresponde às páginas persistidas. Cancelar interrompe a fila, preserva páginas prontas e permite retomar após reiniciar.
- **Fora de escopo:** Camada selecionável e novos motores.
- **Testes:** Testes de transição de estado e cancelamento durante uma página. Conferência de texto e progresso no Redmi.

### M4-T04 · Seleção da camada de OCR
- **Status:** `done` (2026-12-16, A-101; seleção pelas caixas do JSON de cada página)
- **Requisitos:** A-018–A-020.
- **Objetivo:** Selecionar o texto reconhecido no PDF original.
- **Entradas / dependências:** M4-T02 e M3-T02; [TELAS-leitor-pdf.md](../ux/TELAS-leitor-pdf.md) §§2–4. Aplicar [DESIGN.md](../DESIGN.md).
- **Passos sugeridos:** Projetar caixas no espaço do PDF · expor texto à seleção · reutilizar o painel e a persistência de destaque.
- **Aceite (verificável):** Primeira página pronta permite seleção e cópia antes do fim da fila. Destaque permanece alinhado sob zoom e após reabertura.
- **Fora de escopo:** Edição da saída OCR e reconhecimento na nuvem.
- **Testes:** Testes de projeção, ordem e caixas ausentes. Checklist manual com PDF escaneado.

## Checklist manual do PO ao fim da fase

- [ ] Conferir progresso, seleção no mesmo lugar com zoom, cancelamento, retomada e reabertura em modo avião.

## Riscos

- O protótipo chegou a cerca de 19 s/página e o Android suspendeu trabalho em segundo plano. A escolha para lote continua na pergunta 17.
