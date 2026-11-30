# Especificação dos modos de leitura (rascunho consolidado)

Fonte: decisões do PO (A-017 a A-032 em `DECISIONS.md`; telas em `ux/TELAS-*.md`). **[A DEFINIR]** marca pontos dependentes de spike. A **leitura dinâmica** lê do `Book`, com posição `(blockId, wordIndex)`; a **leitura padrão** lê o **PDF original**, com posição = página + posição na página (A-029).

## 1. Leitura dinâmica (paced)

> Detalhe de tela em `ux/TELAS-leitor-dinamico.md` — leia aquilo em vez de copiar daqui. Ele cobre: os estados (parado, contagem, lendo, fim do trecho, fim do livro), os controles (⏮ ⏭, ‹5 ‹1 1› 5›, trilha de progresso navegável), o diálogo de ajustes (velocidade, tamanho do trecho, tamanho da letra, letra de foco, "ao fim de cada trecho"), a letra de foco (opcional e global) e o **Dinâmico por trecho** (§5, saindo da seleção no PDF).

### Tela de preparação (antes de abrir o modo)
- **Tamanho do trecho:** 3 botões: **Frases**, **Parágrafos** (padrão), **Páginas**.
  - Frases: para ao fim da frase (segmentador pt/en, não pelo ponto simples). Recomendado para livros complexos.
  - Parágrafos: para ao fim do bloco (vem da **estrutura**, não da pontuação). Meio-termo.
  - Páginas: para no fim da **página do PagePace** (reconstruída por nós, ver abaixo). Recomendado para textos leves.
- **Velocidade (palavras por minuto):** campo editável, padrão **400**; ajusta dinamicamente.
- **Modo de apresentação:** *palavra por palavra* (padrão) ou *pacer* (texto na tela, só a palavra atual visível/destacada; as anteriores se apagam rápido, no máximo 3–4 visíveis).
- **Páginas a pular:** seleção manual (título, prefácio, considerações etc.).
- **Régua/contexto** conforme plataforma (abaixo).

### Tela de leitura
- Abre pausada **na primeira palavra** do ponto de início.
- **Botões de ação:**
  - **Play:** inicia, continua de onde pausou, e avança para o próximo trecho quando o atual terminou. Cor diferente para *começar/continuar* e para *passar ao próximo trecho*.
  - **Pausar:** pausa na palavra atual.
  - **Voltar / Avançar** 1 ou mais palavras a partir da palavra pausada.
  - **Recomeçar** o trecho (ao pausar ou ao terminar).
  - **Pular** para o início do próximo trecho.
- **Enquanto lê:** todo o menu some; ficam só as palavras e o botão de pausar. A tela de pausa **não cobre o texto**: apenas mostra os demais botões e, no canto superior, o botão de **configurações** (tamanho do trecho, velocidade, modo de apresentação, contexto inferior, régua, etc.).
- **Fim do trecho:** o programa pausa e espera o leitor (próximo trecho ou recomeçar).

### Ritmo
- Tempo **proporcional**: palavras longas e pontuação demoram mais (configurável). Pontuação colada fica **junto da palavra** (`"tempo,"`).
- **ORP:** letra-âncora fixa na mesma posição da tela no modo palavra por palavra. Decisão: ORP tem prioridade sobre Bionic nesse modo.
- Parâmetros iniciais **[A DEFINIR com testes de uso]**: acréscimo por caractere acima de N letras; multiplicadores para vírgula/ponto/parágrafo.

### PC: contexto abaixo
No palavra-por-palavra no PC: palavra atual na **metade superior**; na **metade inferior** o texto inteiro, menor, mostrando onde o leitor está. Não lidas: levemente apagadas; atual: cor de destaque; já lidas: cor padrão. A área responde a voltar/recomeçar (as palavras após a nova atual voltam a apagar). Desligável nas configurações. **Clicar numa palavra leva a leitura até ela.**

### Páginas do PagePace
"Página" na leitura dinâmica = página **reconstruída por nós**, definida pelo nosso paginador (não a página do PDF). A página original fica como referência de localização.

### Posição ao sair
Salva o **trecho** em que estava. Ao voltar, **recomeça no início do trecho** (padrão, para recontextualizar). Opção nas configurações: retomar da **palavra exata**.

### Conteúdo não textual
No dinâmico: **pula** imagens, tabelas, equações e notas de rodapé (acessíveis no modo normal / painel de notas).

## 2. Leitura normal (padrão)

> Detalhe de tela em `ux/TELAS-leitor-pdf.md` (visualização, seleção e barra de baixo, âncora e posição, PDF escaneado). Decisões: A-017 (PDF original), A-018 (seleção nativa + barra), A-019 (anotações ancoradas) e A-029 (posição).

- **PDF original:** a página do PDF renderizada pelo PDF.js em Web Worker, rolagem vertical contínua, com só as páginas visíveis (e vizinhas) em memória. Não há página reconstruída nem subpáginas: A-017 revogou A-012 para a leitura padrão.
- **Navegação:** campo de página da barra de cima ("12 / 340"), alça lateral e busca; a barra some ao rolar para baixo e volta ao rolar para cima.
- **Seleção:** a **nativa do Android** (alças e Copiar do sistema). Ao haver seleção, a **barra inferior** sobe com **Destacar**, **Nota** e **Dinâmico** e some quando a seleção termina ou a ação conclui (A-018). Destacar sempre abre o seletor de estilo e cor, nunca aplica direto.
- **Anotações:** destaque e nota **ancorados no PDF** — página, retângulos normalizados e texto citado (`Annotation`, A-019). Salvas **assim que escritas**; tocar no trecho abre a anotação. Acessíveis também pela aba central de anotações.
- **Ao sair:** salva página e posição na página (A-029); ao voltar, mesma posição. Trocar de modo preserva o ponto.
- **Saiu do modo normal (A-032):** régua de foco e Bionic.
- **PDF escaneado:** seleção, nota e Dinâmico só nas páginas já reconhecidas; o OCR roda sozinho (A-020, `ux/TELAS-leitor-pdf.md` §4).

## 3. Text to speech

> **A-032:** a voz ficou **atrelada à leitura dinâmica**. O que segue é a especificação do motor e precisa ser reconciliado com `ux/TELAS-leitor-dinamico.md` na tarefa de TTS (M6).

- Mesma aparência do modo normal + **os botões de ação da leitura dinâmica** (Play, Pausar, Voltar/Avançar, Recomeçar, Pular).
- **Play** inicia a leitura em voz alta; a **palavra falada** aparece em cor de destaque.
- Único botão extra: **velocidade** (fácil acesso).
- Usa o TTS do dispositivo por padrão. **[A DEFINIR]**: TTS local neural leve (Piper com vozes pt-BR, Kokoro) para qualidade melhor offline; destaque palavra a palavra depende de eventos de progresso do motor (confiável no Android/iOS nativos, irregular na Web Speech API). Fallback: destacar a frase. No Android, "pausar" é "parar e retomar da palavra".
