# M3 · Leitor PDF e anotações

**Objetivo:** Ler o PDF original, selecionar texto, anotar e recuperar o estado.
**Requisitos atendidos:** Leitura padrão, barra de seleção, notas, destaques, correções e troca de modos (A-014, A-017–A-019, A-028, A-029, A-032, A-042, A-043).
**Depende de:** M1–M2 e extrator E5/E7.
**Critério de saída da fase:** No Redmi, PDF com texto abre em ≤2 s, com p95 de quadros <50 ms no ensaio de rolagem e teto de 500 MB no leitor isolado com escaneado. Seleção fica alinhada até 4×. Após fechar à força, nota, destaque e posição são restaurados. Registrar a medição de rolagem com extração e o resultado da mitigação. `pnpm verify` verde.

## Tarefas

### M3-T01 · Integrar o visualizador Kotlin
- **Status:** `done` (A-088)
- **Requisitos:** A-036, A-042, A-043.
- **Objetivo:** Abrir o PDF original a partir da biblioteca no Android.
- **Entradas / dependências:** M1-T04, S-A3-K01/K02; [TELAS-leitor-pdf.md](../ux/TELAS-leitor-pdf.md) §1. Aplicar [DESIGN.md](../DESIGN.md).
- **Passos sugeridos:** Revisar isolamento e APIs por versão · ligar cópia local, janela de páginas e zoom · rodar os ensaios da fase.
- **Aceite (verificável):** Render validado em versões suportadas, pinça até 4× e desempenho isolado conforme a saída da fase. Registrar diferenças por versão.
- **Fora de escopo:** Notas, OCR e seleção na UI.
- **Testes:** Testes de abertura/ciclo de vida e ensaio no Redmi e em Android anterior ao 15.

### M3-T02 · Seleção e barra inferior
- **Status:** `done` (A-089)
- **Requisitos:** A-018, A-042, A-043, A-052.
- **Objetivo:** Expor a seleção do componente Kotlin ao painel TypeScript.
- **Entradas / dependências:** M3-T01 e protótipo S-A3-K02. Continua a integração prevista em S-A3-K03. [TELAS-leitor-pdf.md](../ux/TELAS-leitor-pdf.md) §§2–3. Aplicar [DESIGN.md](../DESIGN.md).
- **Passos sugeridos:** Traduzir coordenadas e eventos · ligar painel e gesto de voltar · conferir seleção e cópia.
- **Aceite (verificável):** No Android 15, texto copiado e caixas correspondem ao destaque antes/depois de zoom e rolagem. Matriz registra comportamento visível em Android 8–14.
- **Fora de escopo:** Persistir notas e OCR.
- **Testes:** Testes de conversão com rotação/zoom e checklist manual com alças, barra e Voltar.

### M3-T03 · Contrato e salvamento de anotações
- **Status:** `done` (A-090, ADR-117)
- **Requisitos:** A-014, A-019; perguntas 8–9.
- **Objetivo:** Gravar destaque e nota com âncora estável no PDF.
- **Entradas / dependências:** M3-T02; [TELAS-leitor-pdf.md](../ux/TELAS-leitor-pdf.md) §§2–3; [TELAS-notas-config.md](../ux/TELAS-notas-config.md) §§1–2. Aplicar [DESIGN.md](../DESIGN.md).
- **Passos sugeridos:** Validar o momento da evolução do esquema e seleção entre páginas · aplicar `evolve-schema` quando alterar contrato · salvar e restaurar as anotações.
- **Aceite (verificável):** Destaque e nota reabrem no lugar correto após encerrar o processo. Revisão de esquema, changelog e compatibilidade passam quando aplicáveis.
- **Fora de escopo:** Lista geral de notas, exportação e sincronização.
- **Testes:** Testes de âncora, salvamento imediato e reabertura. Conferir a persistência no Redmi.

### M3-T04 · Encontrar notas e trocar de modo
- **Status:** `done` (A-091)
- **Requisitos:** A-019, A-028, A-029.
- **Objetivo:** Voltar ao trecho anotado e abrir o Dinâmico pela seleção.
- **Entradas / dependências:** M3-T03, M2-T04; [TELAS-notas-config.md](../ux/TELAS-notas-config.md) §§1–2; [TELAS-leitor-dinamico.md](../ux/TELAS-leitor-dinamico.md) §5; [TELAS-leitor-pdf.md](../ux/TELAS-leitor-pdf.md) §§2–3. Aplicar [DESIGN.md](../DESIGN.md).
- **Passos sugeridos:** Ligar aba Notas e destaques do livro · abrir a âncora · retomar leitura e ligar Dinâmico por trecho.
- **Aceite (verificável):** Ir para o trecho centraliza e pisca o destaque uma vez. Trecho selecionado lê sem Book e preserva posição salva. Troca de modo conserva referência de página.
- **Fora de escopo:** Correções manuais e exportação.
- **Testes:** Testes de navegação entre modos e seleção local. Verificar as três ações no Redmi.

### M3-T05 · Correções do texto
- **Status:** `done` (A-092)
- **Requisitos:** A-032.
- **Objetivo:** Corrigir o texto extraído sem editar o PDF original.
- **Entradas / dependências:** M3-T04; [TELAS-biblioteca.md](../ux/TELAS-biblioteca.md) §6 e [TELAS-leitor-pdf.md](../ux/TELAS-leitor-pdf.md) §1. Aplicar [DESIGN.md](../DESIGN.md).
- **Passos sugeridos:** Ligar edição pelo menu do livro · gravar a camada de correções · conferir a nova saída dinâmica.
- **Aceite (verificável):** Juntar e separar parágrafos e marcar título persistem após reinício. Ver original volta à página correta.
- **Fora de escopo:** Mudança de heurística e OCR.
- **Testes:** Testes de aplicação das correções e conferência dos três tipos de edição.

### M3-T06 · Medição com extração concorrente
- **Status:** `done` (A-093, [medição](../spikes/M3-T06-concorrencia.md))
- **Requisitos:** A-036, A-045.
- **Objetivo:** Medir o visualizador Kotlin durante extração e aplicar o limite de liberação.
- **Entradas / dependências:** M3-T01 e M1-T04; [TELAS-biblioteca.md](../ux/TELAS-biblioteca.md) §4; [TELAS-leitor-pdf.md](../ux/TELAS-leitor-pdf.md) §1. Aplicar [DESIGN.md](../DESIGN.md).
- **Passos sugeridos:** Repetir S-A4 com rolagem · comparar com 150 ms/página e 300 MB · mitigar ou serializar trabalho pesado quando exceder o orçamento.
- **Aceite (verificável):** Medições em três rodadas no Redmi com Rebus e Phobos. Operação simultânea só liberada se cumprir os orçamentos; testar caminho serializado se necessário.
- **Fora de escopo:** Alterações de OCR e nova meta de memória.
- **Testes:** Rodadas comparáveis de tempo/memória; teste manual de leitura após importação.

## Checklist manual do PO ao fim da fase

- [ ] Selecionar texto antes e depois da pinça, criar uma nota, fechar à força, restaurar o trecho pela aba Notas e trocar de modo.

## Riscos

- S-A3-K03 precisa registrar a matriz de compatibilidade e isolamento. A-045 excedeu os orçamentos em PDF.js com extração concorrente.
