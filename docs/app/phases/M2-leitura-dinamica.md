# M2 · Leitura dinâmica no celular

**Objetivo:** Ler um livro N1 inteiro no Android com pausas, navegação e retomada.
**Requisitos atendidos:** Preparação, frase/parágrafo/página, ritmo proporcional, letra de foco, pausa com contexto e trilha interativa (A-026, A-027, A-049–A-051).
**Depende de:** M1 e extrator E1–E4 com SEG.
**Critério de saída da fase:** Concluir um N1, pausar nos três tipos de trecho e retomar após fechar o app. A 800 palavras/min por 1.600 palavras, desvio acumulado <1%, p95 ≤16,7 ms e zero intervalos >50 ms no ensaio S-A7. `pnpm verify` verde.

## Tarefas

### M2-T01 · Divisão em trechos e paginação
- **Status:** `done` (A-083)
- **Requisitos:** A-012, A-015, A-029; pergunta 5.
- **Objetivo:** Mapear o texto do Book aos três tipos de trecho e à página original.
- **Entradas / dependências:** M1-T04, SEG; [TELAS-leitor-dinamico.md](../ux/TELAS-leitor-dinamico.md) §§1, 3. Aplicar [DESIGN.md](../DESIGN.md).
- **Passos sugeridos:** Usar segmentador · montar paginação dinâmica · conferir o corte de frase com exemplos reais e registrar a decisão.
- **Aceite (verificável):** O mesmo Book gera os mesmos trechos. Cada palavra navegável conserva identidade e referência à página original.
- **Fora de escopo:** Render do PDF e motor de ritmo.
- **Testes:** Teste com frase cruzando página, nota e bloco sem texto. Conferência de ordem no Redmi.

### M2-T02 · Ritmo e reprodução
- **Status:** `done` (A-084)
- **Requisitos:** A-026, A-027, A-048, A-051; pergunta 4.
- **Objetivo:** Exibir uma palavra por vez com ritmo proporcional.
- **Entradas / dependências:** M2-T01, S-A7; [TELAS-leitor-dinamico.md](../ux/TELAS-leitor-dinamico.md) §§1, 4. Aplicar [DESIGN.md](../DESIGN.md).
- **Passos sugeridos:** Validar pesos e valores padrão · ligar o relógio aos estados de reprodução · integrar letra de foco, barras e tela acesa.
- **Aceite (verificável):** Primeira contagem tem 1,5 s; retomada, 0,5 s. Pausar ou sair libera tela acesa e restaura barras. Rodada de 800 ppm cumpre a saída da fase.
- **Fora de escopo:** Pausa com contexto, trilha e voz.
- **Testes:** Relógio simulado para estados e pesos. Ensaio S-A7 e tela cheia no Redmi.

### M2-T03 · Pausa com contexto e trilha
- **Status:** `done` (A-085; padrão da pausa: pergunta 20)
- **Requisitos:** A-026, A-049, A-050.
- **Objetivo:** Inspecionar a palavra atual no trecho e navegar pela trilha.
- **Entradas / dependências:** M2-T02; [TELAS-leitor-dinamico.md](../ux/TELAS-leitor-dinamico.md) §§1–3. Aplicar [DESIGN.md](../DESIGN.md).
- **Passos sugeridos:** Ligar pausa simples e contextual · definir o padrão com teste de uso e registrar · mapear toque, arraste e passos de 1/5 palavras.
- **Aceite (verificável):** Na pausa contextual, margens e quebras se mantêm e a palavra selecionada fica no centro ao tocar ou arrastar. Pausa simples respeita início e fim do trecho.
- **Fora de escopo:** Painel do PDF e contexto inferior no Windows.
- **Testes:** Testes de limites da trilha e posição. Verificar as duas pausas com palavras longas no Redmi.

### M2-T04 · Preparação e retomada
- **Status:** `done` (A-087)
- **Requisitos:** A-027, A-029.
- **Objetivo:** Salvar os ajustes, páginas a pular e posição do livro.
- **Entradas / dependências:** M2-T03; [TELAS-biblioteca.md](../ux/TELAS-biblioteca.md) §5; [TELAS-leitor-dinamico.md](../ux/TELAS-leitor-dinamico.md) §§1–4. Aplicar [DESIGN.md](../DESIGN.md).
- **Passos sugeridos:** Ligar preparação do livro · persistir ajustes globais e por livro · retomar por trecho ou palavra.
- **Aceite (verificável):** Páginas marcadas ficam fora da sessão. Reabrir retoma na granularidade escolhida. Concluir o N1 aciona a tela de fim.
- **Fora de escopo:** Retomada cruzada com o PDF original (M3).
- **Testes:** Testes de posição, páginas puladas e reinício. Leitura de um N1 até o fim.

## Checklist manual do PO ao fim da fase

- [ ] Pausar nas duas configurações, tocar e arrastar a trilha, trocar tipo de trecho, ajustar em 1 e 5 palavras, reiniciar e retomar.

## Riscos

- Resolver parâmetros do ritmo e corte de página (perguntas 4–5) nas tarefas indicadas, com teste de uso.
