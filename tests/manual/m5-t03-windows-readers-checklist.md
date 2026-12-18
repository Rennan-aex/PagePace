# Checklist manual: leitores no Windows (M5-T03)

No PC com Windows, com o PagePace instalado pelo instalador gerado por `pnpm --filter @pagepace/desktop build`. Use um PDF com texto (não escaneado) e com algumas dezenas de páginas.

## Leitura padrão (PDF original)
- [ ] No card do livro, abra a leitura padrão. A primeira página aparece em até 2 s, centralizada, na largura da leitura (numa janela larga ela não passa de ~960 px).
- [ ] Role com a roda do mouse até o fim e volte: as páginas aparecem sem travar. A barra de cima some ao descer e volta ao subir.
- [ ] Teclas: **Page Down**/**Page Up** e **Espaço**/**Shift+Espaço** descem e sobem uma tela; **↓**/**↑** descem e sobem um pouco; **→**/**←** vão à próxima página e à anterior; **Home**/**End** vão à primeira e à última.
- [ ] **Ctrl + roda**, **Ctrl +** e **Ctrl −** aumentam e diminuem até 4×; **Ctrl 0** volta ao tamanho normal. A janela em si não muda de tamanho.
- [ ] **Ctrl G** (ou um clique no campo "12 / 340"): digite um número e **Enter** leva à página.
- [ ] Aumente e diminua a janela: as páginas acompanham a largura e a leitura fica na mesma página.

## Seleção, destaque e nota
- [ ] Arraste o mouse sobre uma frase: a seleção fica azul e a barra de baixo sobe com **Destacar**, **Nota** e **Dinâmico**, sem cobrir a frase.
- [ ] **Ctrl C** copia o texto selecionado.
- [ ] **Destacar**: a barra cresce com os 3 estilos, as 5 cores e "Aplicar destaque"; a escolha aparece na hora sobre o texto. Aplique: o destaque fica.
- [ ] **Nota**: abre o diálogo com o trecho, o campo, a marcação e "Salvar nota". Salve: a marca fica com a borda de baixo mais escura e uma bolinha na margem direita.
- [ ] **Dinâmico** na seleção: abre o leitor dinâmico só com o trecho; voltar traz o PDF de novo.
- [ ] **Esc** com seleção apaga só a seleção; o livro continua aberto.

## Nota por ponteiro
- [ ] Pare o ponteiro sobre o trecho da nota (ou sobre a bolinha): o balão aparece com o texto e a data, e some ao tirar o ponteiro.
- [ ] Clique no trecho: o balão fica, com **Editar** e **Excluir**. Editar reabre o diálogo; Excluir mostra "Nota excluída" com **Desfazer**.
- [ ] Clique num destaque simples: o balão mostra "Destacado em…", com Editar (estilo e cor) e Excluir.

## Sair e voltar
- [ ] **Esc** (sem balão nem seleção) fecha o PDF. Abra de novo: ele volta na mesma página.
- [ ] Na aba **Notas**, abra a nota e toque em **Ir para o trecho**: o PDF abre na página certa e o trecho pisca uma vez.
- [ ] No ⋮ do PDF, **Ler em dinâmico daqui** abre o Dinâmico na página atual; **Destaques** abre a lista do livro.

## Leitura dinâmica
- [ ] Abra o Dinâmico: a palavra fica na metade de cima e, na metade de baixo, a página do PagePace em letra menor ("contexto abaixo").
- [ ] **Espaço** começa e pausa. Lendo, as palavras já lidas ficam na cor normal, a atual em destaque e as próximas apagadas.
- [ ] **→**/**←** andam 1 palavra; com **Shift**, 5. **↑**/**Page Up** voltam ao começo do trecho; **↓**/**Page Down** vão ao próximo.
- [ ] Clique numa palavra do contexto abaixo: a leitura vai até ela.
- [ ] Em Ajustes de leitura, desligue **Contexto abaixo**: a palavra volta ao centro. Feche e abra: a escolha continua.
- [ ] Com a pausa **Com contexto**, ao pausar aparece a página inteira em volta da palavra (o contexto abaixo some até voltar a ler).
- [ ] **Esc** fecha o Dinâmico.

## Medição automática
`pnpm --filter @pagepace/desktop smoke` importa um livro de 300 páginas com imagens e, ainda durante a importação, abre os dois leitores: primeira página, rolagem por todas as páginas, memória, seleção, nota por ponteiro, atalhos e contexto abaixo.
