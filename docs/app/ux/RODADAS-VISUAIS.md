# Rodadas de fidelidade visual do PagePace

A primeira rodada cobre o primeiro uso, a biblioteca e as configurações que já funcionam na M1. Começa após M1-T05 e M1-T06, antes de M2. Compare cada estado com o quadro correspondente de `ux/prototipos/PagePace.html` e use as regras de `DESIGN.md`, os textos de `ux/TEXTOS.md` e as cores de `ux/tokens.css`. Quando faltar um quadro, use a seção indicada de `ux/TELAS-*.md`.

## Inventário do protótipo

A galeria contém 92 quadros de 390 × 844 pixels CSS. A numeração segue a ordem de cima para baixo. Ela inclui variantes do mesmo desenho e conceitos históricos de abertura.

| Quadros | Telas e estados desenhados |
|---|---|
| 1–7 | Biblioteca limpa bege e escura, carregada bege, vazia, primeiro uso de idioma e paleta, menu do livro. |
| 8–15 | Escolha do modo na primeira leitura, preparação da dinâmica, Configurações normal e com efeitos reduzidos, Excluir, Detalhes, Capa e Letra de foco. |
| 16–20 | Leitor dinâmico parado, contagem, lendo, fim de trecho e ajustes. |
| 21–28 | PDF com barra visível, rolando, seleção, cor de destaque, criação e visualização de nota, fim da dinâmica por trecho e escaneado em processamento. |
| 29–37 | Notas de todos os livros e de um livro, busca, abrir nota, exclusão com Desfazer e vazio. Destaques em lista, abertos e vazios. |
| 38–61 | Seis quadros em cada tema, Dia, Tarde, Noite e Meia-noite. Biblioteca, primeira leitura, leitor dinâmico, seleção do PDF, Notas e Configurações. |
| 62–69 | Biblioteca em espera, estados de importação (duplicata, senha e arquivo danificado), diálogo de senha, busca no PDF, menu do PDF, ajustes de página, erro de página e sumário. |
| 70–81 | Modo, velocidade e trecho por livro. Renomear, paleta, idioma, contagem em Configurações, Sobre, Licenças, fim do livro, título na primeira importação e importação múltipla. |
| 82–85 | Conceito do ícone, abertura do sistema e dois conceitos de abertura do app. O quadro 83 é a referência de abertura segundo A-060. |
| 86–92 | Painel de busca, filtro por tag, aviso de filtro com painel fechado, nenhum resultado, ordenação, tags do livro e gerenciamento de tags. |

## Referências visuais de idioma e paleta

Os quatro prints do navegador confirmam os quadros 5, 6, 74 e 75. Compare somente a área de 390 × 844 px de cada quadro. A legenda acima e a margem branca externa pertencem à galeria do navegador. As capturas ficam na pasta local ignorada `.pagepace-cache/prints/`.

| Quadro | Captura | O que comparar |
|---|---|---|
| 5 | `primeiro-uso-idioma.png` | Cartão sobre a biblioteca vazia desfocada, título e etapa, opção selecionada em âmbar, códigos alinhados à direita, dois pontos centrais, voltar desativado e avançar ativo. |
| 6 | `primeiro-uso-paleta.png` | Mesmo cartão, quatro linhas com círculos de seleção à esquerda e quatro amostras sobrepostas à direita. A opção Tarde aparece selecionada. A ação ativa usa a marca de conclusão. |
| 74 | `config-paleta.png` | Cartão sobre Configurações desfocadas, título, separadores, círculos de seleção e as quatro amostras à direita de cada opção. |
| 75 | `config-idioma.png` | Cartão sobre Configurações desfocadas, título, linhas separadas e círculo âmbar na opção selecionada. Os códigos de idioma aparecem apenas no quadro do primeiro uso. |

Os quadros 74 e 75 exibem apenas título e opções. O app conserva o botão Pronto para fechar os diálogos. Essa diferença aumenta a altura dos cartões de Configurações (A-066).

## Elementos reutilizáveis

| Elemento | Origem e adaptação |
|---|---|
| Ícones de ação e navegação | Priorizar os quadros 5–6 e 74–75. Reaproveitar as setas de voltar e avançar e a marca de conclusão do primeiro uso. Nos diálogos de Configurações, usar como referência o círculo de seleção e as amostras. As opções de idioma e paleta não trazem um globo ou uma paleta desenhada. A seta da linha de Configurações pode ser reutilizada. Em seguida, avaliar documento, lupa, adição, ordenação, menu e navegação dos quadros 4, 7, 86 e 90 e lápis e lixeira do 92. Preservar a forma dos desenhos vetoriais, aplicar `currentColor` vinculado a `--ink`, `--on-amber` ou `--danger` segundo o estado, manter área de toque de 48 dp e usar nomes acessíveis do catálogo. |
| Curvas topográficas | O SVG (desenho vetorial) `.topo` tem dois conjuntos de curvas, no formato 390 × 844 nos quadros 4–6 e 390 × 210 nos cabeçalhos, por exemplo 38 e 44. Reusar a geometria, restaurar o atributo padrão `viewBox` do arquivo exportado e dimensionar com o cabeçalho de cerca de 190 px e transição suave para o fundo. Aplicar os tokens de ornamento `--orn` e `--ornA`, com contraste máximo de 1,25:1, ocultar no Meia-noite, em Reduzir efeitos e nos leitores. As listras ficam no primeiro uso e na biblioteca vazia quando os efeitos estão ligados. |
| Controles e superfícies | Reusar a composição do diálogo, campo, linha de preferência, amostras, interruptor, chip (etiqueta tocável), cartão, barra de progresso e aviso temporário. Aplicar os tamanhos e raios de `DESIGN.md`, adaptar fundo, borda, texto e perigo aos quatro temas. Em Reduzir efeitos, manter o desfoque dos diálogos e usar âmbar chapado, sem ruído ou ornamento. |

## Marcos de revisão

| Grupo | Marco funcional | Referências e comparação |
|---|---|---|
| Primeiro uso, biblioteca e configurações | M1-T05 verificada no Redmi e planejamento M1-T06 concluído. Rodar antes de M2. | Quadros e seções na lista por tela abaixo. |
| Abertura de livro e leitura dinâmica | Após M2-T04, com escolha do modo, leitura, pausa, fim e retomada verificáveis no Redmi. | Quadros 8–9, 15–20, 70–72 e 79, `TELAS-biblioteca.md` §5 e `TELAS-leitor-dinamico.md` §§1–4. Conferir prévias e comandos, contagem e retorno das barras, palavra central e ausência de ornamento, fim e retomada na posição. |
| PDF original e seleção | Após M3-T02, com PDF, zoom, rolagem, seleção e cópia estáveis. | Quadros 21–24, 65–69, `TELAS-leitor-pdf.md` §§1–2. Conferir encaixe das barras, alinhamento da seleção no zoom e rolagem, comandos legíveis e estados de erro e sumário quando disponíveis. |
| Notas, destaques e troca de modo | Após M3-T04, com busca de notas, retorno ao trecho e troca de modo preservando a referência de página. | Quadros 24–27 e 29–37, `TELAS-notas-config.md` §§1–2, `TELAS-leitor-pdf.md` §§2–3 e `TELAS-leitor-dinamico.md` §5. Conferir cores, vazio/busca, abrir e editar, exclusão com Desfazer, retorno à página e alinhamento do destaque. |
| Importação e reconhecimento de texto em escaneados | Após M4-T04 e M4-T03, com camada de texto selecionável, progresso, cancelamento e retomada verificados. M4-T04 depende de M4-T02 e M3-T02. | Quadros 28, 62–64 e 81, `TELAS-biblioteca.md` §4 e `TELAS-leitor-pdf.md` §4. Conferir contador de páginas, distinção de espera, erro e sucesso, ação de cancelar/retomar e alinhamento do texto reconhecido sob zoom. Usar a especificação para as transições sem quadro próprio. |
| Biblioteca e leitores no Windows | Após M5-T03, com os dois leitores, navegação e atalhos testáveis no desktop. Só uso e ajuste das telas do celular na janela: a fidelidade das telas próprias do PC é a M5D-T09 (A-108). As rodadas do celular que já cumpriram o marco são a M5D-T03 e as telas sem quadro, a M5D-T04 (A-109). | Quadros 1–3, 16–24 e 29–34 para padrões compartilhados, `TELAS-biblioteca.md` §2, `TELAS-leitor-dinamico.md` §§1–3, `TELAS-leitor-pdf.md` §§1–3 e `TELAS-notas-config.md` §1. Conferir redimensionamento, navegação com teclado, controles de leitura e abertura de notas com ponteiro. |
| Voz, variações de leitura e exportação | Após M6-T04 para controles de leitura aprovados e após M6-T05 para exportação de notas. A sincronização ganha revisão própria quando o fluxo estiver implementado. | Quadros 15, 20 e 29–34, `TELAS-leitor-dinamico.md` §§3–4 e `TELAS-notas-config.md` §§1–2. Conferir controles de voz implementados e letra de foco centrada. Para exportação, comparar estados de progresso, sucesso e cancelamento com a especificação disponível e verificar a referência de página no arquivo. |

## Primeira rodada no Redmi

Começar pelos ícones e controles dos diálogos de idioma e paleta. Usar uma instalação de teste no Redmi Note 13, dois PDFs sintéticos de tamanhos diferentes, um título longo e duas tags. Antes de implementar cada tela ou grupo, pedir à pessoa responsável capturas das telas de referência e dos estados em trabalho. Usar as quatro capturas já conferidas como referência inicial dos diálogos. No Redmi, conferir a largura real e registrar diferenças de moldura, barras do Android e escala de fonte. A comparação com o app no aparelho ocorre durante a rodada visual.

Em cada tela, marcar a revisão só depois de conferir alinhamento, tipografia, textos nos dois idiomas, alvos de toque, contraste, tema e cortes de conteúdo. Repetir biblioteca e Configurações nos quatro temas e com efeitos reduzidos. Registrar evidência por tela com o quadro, o tema e a captura. Para estados sem quadro próprio, citar a seção da especificação junto à captura.

### Comparação dos quatro diálogos · 2026-12-09

Redmi Note 13 com 392 × 872 pixels CSS, tela física de 1080 × 2400 e fonte do Android em 90%. Comparação em Tarde com `.pagepace-cache/redmi/comparacao-tarde.png`, recortando as margens brancas das referências e a barra de status do Android. A navegação e a lista atrás dos diálogos correspondem à versão funcional da M1. Desde a correção A-067, a janela abre com foco no título, e a indicação de foco do teclado contorna a linha da opção. Capturas da correção em `.pagepace-cache/redmi/config-idioma-tarde-sem-anel.png` e `config-idioma-tarde-foco-teclado.png`.

| Quadro | Ajustes verificados | Capturas locais em `.pagepace-cache/redmi/` |
|---|---|---|
| 5 | Cartão estreito, indicação da etapa, códigos à direita, círculos e setas, voltar desativado e fundo com curvas. | `primeiro-uso-idioma-tarde.png`, `primeiro-uso-idioma-en-{tema}.png` |
| 6 | Quatro amostras sobrepostas, tema imediato, seta de voltar e marca de conclusão. Gradiente contínuo até a borda dos botões redondos. | `primeiro-uso-paleta-tarde.png`, `primeiro-uso-paleta-en-{tema}.png` |
| 74 | Cartão de Configurações, divisores, quatro amostras sobrepostas, mudança imediata e persistência. | `config-paleta-{tema}.png`, `config-paleta-efeitos-reduzidos.png` |
| 75 | Dois nomes de idioma, divisores, opção ativa e atualização dos rótulos ao fechar. | `config-idioma-{tema}.png` |

Os alvos de toque têm pelo menos 48 dp. O teste repetiu as escolhas com recarga no Redmi e verificou que a preferência de movimento reduzido simulada não introduz animação nos diálogos. Reduzir efeitos mantém o desfoque e retira o gradiente, o ruído e o ornamento no primeiro uso. Meia-noite também oculta o ornamento.

### Primeiro uso

- [x] **Idioma · 5, Biblioteca §1.** Em uma instalação de teste, conferir o fundo da biblioteca vazia, o cartão central, o idioma inicial do aparelho, o idioma selecionado, os dois indicadores de etapa e as setas. O botão de voltar fica desativado no primeiro passo. Os nomes e códigos dos dois idiomas cabem sem cortar.
- [x] **Paleta · 6, Biblioteca §1.** Conferir as quatro opções com quatro amostras por opção, o estado selecionado, o botão de voltar e a marca de conclusão. Tocar em cada paleta aplica o tema na hora. Concluir e reabrir mantém as preferências e abre a biblioteca direto.
- [x] **Abertura do sistema · 83, Configurações §6.** Em uma abertura a frio, conferir o ícone central e a transição para a primeira tela do app. Deve aparecer uma única tela de abertura.

### Biblioteca

- [x] **Vazia · 4, Biblioteca §§2–3.** Conferir ícone de documento, texto e seta para o botão +. A lupa fica oculta e a orientação de importação aparece inteira. Conferir curvas e listras onde o tema permite.
- [x] **Preenchida e cartões · 1–3, 38, 44, 50, 56, Biblioteca §§2–2.1.** Conferir título e contador, lupa e botão +, aba ativa, espaço para capa de 72 × 104 dp, título em duas linhas, autor e páginas, etiqueta e contador de tags, progresso e menu. Usar livro com um título longo e cartão em processamento para conferir alinhamento e altura. O símbolo provisório da capa e a variação de altura estão registradas em A-068.
- [x] **Busca aberta · 86, Biblioteca §2.** Tocar na lupa e conferir campo, ícone de ordenar centralizado e chips roláveis. A lista desliza junto com o painel. Com a preferência do Android para remover animações, conferir a transição sem deslocamento animado.
- [x] **Filtros · 87–88, Biblioteca §2.** Combinar texto, um status e duas tags. Fechar o painel preserva o resultado, mostra o ponto na lupa e exibe a contagem e Limpar. Tocar de novo no chip desmarca.
- [x] **Sem resultado · 89, Biblioteca §2.** Buscar um termo impossível e conferir a mensagem e o botão Limpar filtros. Limpar devolve a lista.
- [x] **Ordenação · 90, Biblioteca §2.** Abrir o menu junto ao ícone e comparar posição, espaço e indicação da opção selecionada. Conferir Recentes, Título e Progresso e o fechamento do menu depois da escolha.

**Evidência da biblioteca vazia · 2026-12-10.** `.pagepace-cache/redmi/biblioteca-vazia-comparacao.png` reúne quadro 4, antes e depois em Tarde, em uma instalação isolada no Redmi. Capturas adicionais em `biblioteca-vazia-{tema}.png`, `biblioteca-vazia-efeitos-reduzidos.png` e `biblioteca-vazia-tarde-en.png`. O botão + abre o seletor, a aba Notas ainda fica desabilitada e a seta permanece nos temas e modos sem ornamento.

**Evidência da biblioteca preenchida · 2026-12-10.** `.pagepace-cache/redmi/biblioteca-preenchida-comparacao.png` compara a referência Tarde do quadro 3 e o Redmi antes e depois, sem moldura da galeria. A coleção existente foi conferida nos quatro temas e com Reduzir efeitos (`biblioteca-preenchida-{tema}.png` e `biblioteca-preenchida-efeitos-reduzidos.png`). Na cópia de teste, o cartão com título longo, autor, duas tags e 42% de leitura exercitou o limite de linhas, a etiqueta e a trilha. O processamento usou um PDF público de 99 páginas. O cabeçalho conserva a busca existente e o menu dos cartões mantém as ações da M1. O visual do painel de busca e do menu tem itens próprios nesta rodada.

**Evidência da busca aberta · 2026-12-10.** `.pagepace-cache/redmi/biblioteca-busca-comparacao.png` reúne quadro 86, antes e depois em Tarde. Capturas `biblioteca-busca-{tema}.png` e `biblioteca-busca-efeitos-reduzidos.png`. No Redmi, o ícone de ordenar manteve o centro e o alvo de 48 dp, e as etiquetas rolaram ao arrastar. Foi conferida a busca com texto e o menu existente. Painel e lista deslizaram juntos por 250 ms. A opção nativa de remover animações eliminou o deslocamento animado (A-069). O gradiente da lupa ativa segue `DESIGN.md`.

**Evidência dos filtros ativos · 2026-12-10.** `.pagepace-cache/redmi/biblioteca-filtros-comparacao.png` reúne quadros 87–88, antes e depois no Redmi em Tarde, sem a moldura da galeria. Capturas `biblioteca-filtro-{tema}-{estado}.png` registram os quatro temas. A instalação de teste combinou texto, status e duas etiquetas em português e conferiu a contagem e Limpar também em inglês. Fechar preservou o resultado e indicou o filtro na lupa. Ao reabrir, as etiquetas mantiveram a rolagem, e tocar de novo desmarcou. Limpar recuperou a lista completa e manteve o cabeçalho na mesma posição (A-070).

**Evidência da busca sem resultados · 2026-12-10.** `.pagepace-cache/redmi/biblioteca-sem-resultado-comparacao.png` reúne o quadro 89 e o Redmi, antes e depois, em Tarde. Capturas `biblioteca-sem-resultado-{tema}.png`, `biblioteca-sem-resultado-teclado.png`, `biblioteca-sem-resultado-fechado.png` e `biblioteca-sem-resultado-efeitos-reduzidos.png`. Conferidos título, orientação e ação em português e inglês. A busca por “xadrez”, com e sem filtro de status, retornou zero livros. Limpar filtros restaurou a lista completa. A-071 registra o posicionamento.

**Evidência do menu Ordenar · 2026-12-10.** `.pagepace-cache/redmi/biblioteca-ordenar-comparacao.png` reúne quadro 90 e capturas do Redmi antes e depois em Tarde. Capturas `biblioteca-ordenar-{tema}.png`, `biblioteca-ordenar-efeitos-reduzidos.png`, `biblioteca-ordenar-titulo.png` e `biblioteca-ordenar-progresso.png`. Conferidos os quatro temas, o visto, o foco por Tab e o fechamento por Voltar. Na instalação de teste, Recentes, Título e Progresso reorganizaram os livros e fecharam o menu. Rótulos conferidos em português e inglês. A-072 registra a posição e a marcação.

**Evidência do título ao importar · 2026-12-10.** `.pagepace-cache/redmi/importar-titulo-antes.png` e `importar-titulo-{tema}.png` comparam o quadro 80 com o Redmi, em instalação isolada e primeira importação. Rótulos em maiúsculas, campos em `--bg`, sugestões tracejadas com + Nova na mesma linha, dica de sugestões e botões lado a lado. A janela abre sem teclado. Cancelar e Voltar removeram o cartão e mantiveram o PDF em Downloads. Salvar gravou a tag nova. Conferidos quatro temas, efeitos reduzidos, inglês, aviso de arquivo repetido e sumário (A-074). O aviso continua em texto acima da lista, como na lacuna de M1-T03.

**Evidência do menu do livro · 2026-12-10.** `.pagepace-cache/redmi/menu-livro-comparacao.png` reúne o quadro 7, o Redmi antes e depois, e o menu aberto no último cartão, acima da barra inferior. Capturas `menu-livro-{tema}.png`, `menu-livro-en-efeitos-reduzidos.png` e `menu-livro-excluir.png`. Conferidos divisor antes de Excluir, cor de perigo, largura, foco por Tab e fechamento por Voltar. Tags, Renomear, Detalhes e Excluir abrem os seus diálogos, e Cancelar preserva o livro (A-075).

**Evidência de Renomear · 2026-12-10.** `.pagepace-cache/redmi/renomear-antes.png` e `renomear-depois.png` comparam o quadro 73 com o Redmi. As tags salvas viraram pílulas, com + Nova tracejada no fim da linha. `renomear-temas.png` reúne quatro temas, inglês e efeitos reduzidos. Salvar atualizou título e tag do cartão. O título continuou após encerrar e reabrir o app. Tocar fora e Voltar fecham sem salvar (A-076).

**Evidência de Detalhes · 2026-12-10.** `.pagepace-cache/redmi/detalhes-antes.png` e `detalhes-tarde-marquee.png` comparam o quadro 13 com o Redmi. Linhas de 38 dp na ordem do quadro, valor em negrito à direita e nome de arquivo longo andando dentro da linha. `detalhes-{dia,noite,meia,en,efeitos-reduzidos}.png` cobrem quatro temas, inglês e a quebra em linhas sem movimento. Tocar em RPG fechou a janela e filtrou a lista (1 de 3). Voltar fecha (A-077).

**Evidência de Tags do livro · 2026-12-10.** `.pagepace-cache/redmi/tags-comparacao.png` compara o quadro 91, o antes e o depois no Redmi. Nome do livro, linhas de 56 dp com caixa, contagem à direita, Nova tag + Criar e Pronto. Criar Filosofia com Enter marcou a tag. Pronto deixou "Artigo +2" no cartão. Busca com Artigo e Filosofia e o texto "filosofia" mostraram só esse livro. Voltar fecha sem salvar. `tags-{dia,noite,meia,en,efeitos-reduzidos}.png` cobrem temas, inglês e efeitos reduzidos (A-078).

**Evidência de Excluir · 2026-12-10.** `.pagepace-cache/redmi/excluir-comparacao.png` compara o quadro 11, o antes e o depois no Redmi. Janela de 320 dp, título de 1,5 rem, texto em `--ink2` e Cancelar ao lado de Excluir, ambos com 52 dp. `excluir-temas.png` reúne quatro temas, inglês e efeitos reduzidos; o botão de perigo fica em `--danger-solid` com texto branco em todos. O foco abre em Cancelar. Cancelar e Voltar preservaram República; Excluir removeu o cartão, e ele não voltou ao reabrir o app (A-079).

**Evidência de Configurações · 2026-12-10.** `.pagepace-cache/redmi/config-lista-comparacao.png` compara o quadro 10, o antes e o depois no Redmi. Cabeçalho com curvas e filete âmbar, rótulos em maiúsculas, cartões com linhas de 56 dp, valores com seta e interruptores 52x30. `config-lista-temas.png` reúne quatro temas, efeitos reduzidos (pílula âmbar chapada, sem curvas) e inglês. Com Perguntar o título desligado, um PDF entrou direto na lista com o nome do arquivo; ligado, a janela Título abriu. Paleta mostra o tema escolhido na hora (A-080).

**Evidência de Reduzir efeitos · 2026-12-10.** `.pagepace-cache/redmi/reduzir-efeitos-comparacao.png` reúne o quadro 12 e o Redmi: Configurações, biblioteca antes e depois de ligar, busca com filtros, Tags e Meia-noite. Uma varredura dos estilos no WebView não achou gradiente, curvas, listras, ruído nem sombra na biblioteca, na busca, no menu do livro, em Tags, Renomear, Detalhes, Excluir, Gerenciar tags, Paleta e Idioma; os diálogos mantêm o desfoque de 3 px. Com a preferência desligada, a mesma varredura encontra as curvas e o gradiente. A preferência continuou ao encerrar e reabrir o app. Em Meia-noite, as curvas somem com a preferência desligada, e ligá-la deixa os botões em âmbar chapado. Nenhuma mudança de código foi necessária. Capturas `reduzir-efeitos-*.png`.
**Evidência de Gerenciar tags · 2026-12-10.** `.pagepace-cache/redmi/manage-tags-comparacao.png` compara o quadro 92, a janela antiga e a tela nova no Redmi. `manage-tags-fluxo.png` mostra Nova tag, Renomear, a confirmação de exclusão e o resultado: Poesia criada, Filosofia renomeada para Ensaio e Artigo excluída. Os cinco livros continuaram na biblioteca, sem a etiqueta Artigo. A seta, o Voltar do Android e a aba Início saem da tela; Voltar com a janela aberta só fecha a janela. `manage-tags-temas.png` reúne quatro temas, inglês e efeitos reduzidos (A-081).

### Importação e edição

- [x] **Título ao importar · 80, Biblioteca §§4–4.1.** Importar um PDF com a preferência ligada. Conferir título sugerido, autor opcional, nome do arquivo, tags e botões sem corte. Cancelar remove o cartão e preserva o arquivo original. Conferir a informação de progresso, aviso de arquivo repetido e abertura do sumário no fluxo já disponível. Usar os quadros 62–63 e 81 para a aparência dos avisos quando o estado correspondente puder ser reproduzido.
- [x] **Menu do livro · 7, Biblioteca §6.** Abrir ⋮ num cartão perto da barra inferior. Conferir ancoragem, divisores e leitura do item Excluir. As ações disponíveis na M1 são Tags, Renomear, Detalhes e Excluir.
- [x] **Renomear · 73, Biblioteca §4.1.** Conferir o mesmo desenho dos campos de título e autor e a composição de tags. Salvar atualiza o cartão e mantém o título ao reabrir.
- [x] **Detalhes · 13, Biblioteca §6.** Conferir ordem e alinhamento dos campos. Usar um nome de arquivo longo para verificar que o valor fica dentro do espaço. Conferir que tocar em uma tag aplica o filtro.
- [x] **Tags do livro · 91, Biblioteca §6.** Conferir caixa de seleção, contagem, Nova tag, Criar e Pronto. Selecionar duas tags e verificar a etiqueta no cartão e a busca.
- [x] **Excluir · 11, Biblioteca §6.** Conferir nome, confirmação, foco e contraste do botão de perigo. Cancelar preserva o livro. Confirmar em um livro de teste remove o cartão.

### Configurações

- [x] **Lista de preferências · 10, 43, 49, 55, 61, Configurações §3.** Conferir ordem e hierarquia dos grupos funcionais Biblioteca, Aparência e Aplicativo, rolagem, estados do interruptor e aba ativa. Testar Perguntar o título ao importar ligado e desligado. Leitura, Contagem, Sobre e Licenças têm desenho, mas os controles ainda não estão disponíveis no app da M1.
- [x] **Reduzir efeitos · 12, DESIGN §5.** Ligar, voltar à biblioteca e conferir cor chapada, retirada de curvas, listras e ruído e manutenção do desfoque dos diálogos. Reabrir o app para conferir persistência. Repetir em Meia-noite, que não tem curvas mesmo com a preferência desligada.
- [x] **Diálogo Paleta · 74, Configurações §3.** Conferir título, círculos, quatro amostras e opção ativa. Trocar pelos quatro temas, voltar à biblioteca e reabrir para conferir a persistência. Comparar com o primeiro uso.
- [x] **Diálogo Idioma · 75, Configurações §3.** Conferir seleção, espaçamento e texto dos dois idiomas. Trocar, fechar o diálogo e conferir os rótulos da biblioteca e da navegação. Reabrir e conferir a preferência.
- [x] **Gerenciar tags · 92, Configurações §4.** Conferir contagem de livros, ícones de editar e excluir, Nova tag e retorno à navegação. Testar criar, renomear e excluir uma tag com livro associado. O livro permanece. Para os diálogos de criar, renomear e confirmar a exclusão de tag, usar o desenho comum e a especificação.

## Abertura do livro e leitura dinâmica (M5D-T03)

**Comparação · 2026-12-18.** O Redmi não estava ligado ao PC. A comparação usou o emulador Android do PC (API 34, 1080 × 2400, densidade 440, fonte em 90%: 393 × 776 px CSS, quase a largura do Redmi) com uma instalação separada (`com.pagepace.reader.m5dt03`) e o artigo do SciELO do corpus público. O WebView do emulador (Chrome 113) não roda o PDF.js do extrator; o livro foi extraído no PC e copiado para a instalação de teste. Quadros do protótipo capturados em 390 × 844, sem a moldura da galeria. Evidência local em `.pagepace-cache/m5dt03/`: `cmp09.png`, `cmp16.png`, `cmp17.png`, `cmp20.png`, `cmp79.png` (quadro, depois e, no 16, antes) e `themes-leitor.png`, `themes-preparo.png`, `themes-preparo-escuro.png`, `themes-ajustes.png` (Dia, Tarde, Noite, Meia-noite e inglês).

- [x] **Como você quer ler? · 9, Biblioteca §5.** Cartão da leitura dinâmica deitado (prévia de 106 × 78 no papel, título em Playfair, descrição), rótulos pequenos em maiúsculas, campo de velocidade curto com o número em Playfair, − e + com ícones e a unidade ao lado, segmentado com o canto do campo, Começar a ler em 600.
- [x] **Letra de foco · 15, Leitor dinâmico §4.** As duas opções usam o mesmo cartão do quadro, com a prévia no papel; a escolhida tem borda `--ink`. Segue dentro de "Como você quer ler?" (LACUNAS).
- [x] **Parado · 16, Leitor dinâmico §§1–2.** Voltar e ajustes em círculos de contorno a 20 dp das bordas, palavra em Arial 600, legenda 12 px/500, ⏮ e ⏭ com os ícones de contorno, trilha de 4 px com marcador redondo, passos ‹ 5 ‹ 1 1 › 5 › em pílulas de 56 dp espalhadas na largura.
- [x] **Contagem · 17 e Lendo · 18.** Anel âmbar de 102 dp com o número em Arial 700; lendo, só a palavra.
- [x] **Fim do trecho · 19.** Legenda e ▶ com o ícone de pular, sem mudança além das do quadro 16.
- [x] **Ajustes · 20, Leitor dinâmico §3.** Mesmos rótulos, campo e segmentados do quadro 9; Pronto em 600.
- [x] **Fim do livro · 79, Leitor dinâmico §1.5.** Texto em `--ink2` 14 px, botões de 52 dp em 600 logo abaixo.
- [x] **Escolher o modo · 8 e Modo, Velocidade e Trecho do livro · 70–72.** Feito no PR próprio da pergunta 27 (A-116): o card abre no último modo ou nos dois cartões; o ⋮ tem as três linhas com valor.
- [x] **Redmi.** Conferido no Redmi (fonte em 90%) com instalação separada: quadros 7, 8, 16, 20 e 70–72 nos quatro temas e em inglês. Evidência em `.pagepace-cache/m5dt03/`: `cmp08.png`, `cmp07-70.png`, `cmp71-72.png`, `cmp-redmi-16-20.png`, `rthemes-escolha.png`, `rthemes-menu.png`.

## PDF original e seleção (M5D-T03)

**Comparação · 2026-12-18.** No Redmi (fonte em 90%), com a instalação separada `com.pagepace.reader.m5dt03` e o artigo do SciELO do corpus público importado pelo seletor do Android. Quadros 21–24 e 65–69 capturados em 390 × 844. Evidência local em `.pagepace-cache/m5dt03/`: `cmp21.png` e `cmp66.png` (quadro, antes e depois), `cmp23-24-antes.png` e `cmp23-24.png` (barras de baixo, quadro e app), `pthemes-menu.png`, `pthemes-sel.png` e `pthemes-picker.png` (Dia, Tarde, Noite, Meia-noite e inglês).

- [x] **Barra de cima · 21.** Botões a 8 dp das bordas; campo de página curto (56 × 40) em `--card`, número em 600; "/ 11" em 15 sp/500 `--ink2`; os dois juntos no meio da barra.
- [x] **Barra de seleção · 23.** Fundo `--bg` com filete `--line`; ícones de linha do quadro (marcador, lápis e raio) sem círculo; legendas 12 sp/500.
- [x] **Seletor de destaque · 24.** Fundo `--bg`, como a barra de onde sai; o resto já batia (título, ×, estilos, cores e Aplicar destaque).
- [x] **Menu ⋮ · 66.** Popover de 262 dp sobre escurecimento, sem sombra, borda de 1 dp, itens de 48 dp em 15 sp/500, logo abaixo da barra.
- [x] **Erro de página · 68.** Mensagem em 15 sp negrito e "Tentar de novo" com 44 dp e 13 sp (toque de 48 dp). Não reproduzido no aparelho: conferido no código.
- [ ] **Alça lateral e balão (22), busca (65), Sumário (69), Ajustes de página (67) e Detalhes no ⋮.** Ainda não existem no app (A-110 e o S-A8 para a alça). Ficam para a M5D-T04 ou para tarefa própria.
- [x] **Páginas.** Seguem coladas e na largura toda, como o PO pediu na M3 (LACUNAS 2026-12-12); o quadro 21 mostra margens.

## Notas, destaques e troca de modo (M5D-T03)

**Comparação · 2026-12-18.** No emulador do PC (API 34, fonte em 90%), com a instalação `com.pagepace.reader.m5dt03`, o Rebus extraído no PC e seis anotações de teste gravadas no banco pelo CDP; o diálogo de criar nota (25) foi visto no Redmi. Quadros 25–37 em 390 × 844. Evidência local em `.pagepace-cache/m5dt03/`: `cmp29b.png`, `cmp30-31.png`, `cmp31.png`, `cmp32-33.png`, `cmp35.png`, `cmp34-37.png`, `cmp37.png`, `themes-notas.png` e `themes-nota-dialogo.png` (Dia, Tarde, Noite, Meia-noite e inglês).

- [x] **Notas · 29–31.** Folha de ponta a ponta com cantos de cima de 20, até o pé da tela; grupos em Inter 600; linhas com 20 de margem; capas de 56 com 12 entre elas; "Todos" com o ícone de camadas, contorno `--ink` e fundo da tela; anel do escolhido em `--ink` (o `--hot` num contorno não aparecia); campo de busca de 48; × da busca desenhado pelo app (o azul do WebView sumiu).
- [x] **Abrir nota · 32 e Destaque aberto · 36.** Rótulos em 12/600, trecho em `--ink2` 13 px, campo da nota no fundo `--bg`, cores centradas, Excluir e "Ir para o trecho" com 52 dp em 600/700.
- [x] **Excluir com Desfazer · 33.** Já batia.
- [x] **Vazios · 34 e 37.** Anel de 90 com o lápis ou o marca-texto, título 22 px, no meio do espaço livre; "Nenhuma nota" no lugar de "0 notas · 0 livros"; nos Destaques, só o nome do livro.
- [x] **Destaques · 35.** Curvas atrás do cabeçalho, folha de ponta a ponta até o pé, página em 12/500.
- [x] **Criar nota · 25.** Diálogo nativo igual ao quadro, com o quarto estilo "Só a nota" (REV-X02).
- [x] **Balão da nota (26) e fim do Dinâmico por trecho (27).** Conferidos no Redmi em 2026-12-19 (grupo importação): o balão ganhou o escurecimento da página, folgas do quadro e Editar e Excluir em 14 sp/600; a barra de cor só aparece quando há mais de uma marca. No fim do trecho, ▶ mostra o ícone ↺ do quadro. Evidência: `cmp26.png` e `cmp27.png`.
- [x] **Troca de modo.** Sem quadro novo além dos já conferidos (66 e 70–72); o ponto de leitura segue a A-029.

## Importação e reconhecimento de texto (M5D-T03)

**Comparação · 2026-12-19.** No Redmi (fonte em 90%), com a instalação separada `com.pagepace.reader.m5dt03` e PDFs de teste gerados no PC (fora do git): um escaneado de 40 e outro de 150 páginas, uma cópia com senha de um sintético, um arquivo danificado e os dois artigos do SciELO. Quadros 28, 62–64 e 81 em 390 × 844. Evidência local em `.pagepace-cache/m5dt03/`: `cmp28.png`, `cmp26.png`, `cmp27.png`, `themes-importacao.png` e as capturas `app/s1.png` a `app/s23.png`.

- [x] **Processando · 62.** Card com "Documento digitalizado · N págs" enquanto o OCR roda, a legenda "Processando texto · página X de Y" e a barra; o aviso "Aguarde um momento" saiu do fluxo com a A-117.
- [x] **Senha e danificado · 63.** Capa tracejada sem fundo, com cadeado ou alerta de 24 dp em `--ink2`; o aviso fica logo abaixo do título. O danificado mostra Remover (pílula de 44 dp, contorno `--danger`), que abre a confirmação de Excluir. Inserir senha não existe no app (LACUNAS).
- [x] **Avisos de importação · 63 e 81.** "N livros adicionados" e "Este livro já está na biblioteca" com Abrir saem do texto acima da lista e flutuam sobre a barra de abas, como o aviso de Desfazer.
- [ ] **PDF protegido · 64.** O app não abre PDF com senha (nem o extrator nem o leitor nativo): fica no BACKLOG.
- [x] **Faixa do OCR no leitor · 28.** Cartão flutuante a 16 dp das laterais e 24 dp do pé, cantos de 16, contorno `--ink`, título em serifa 16 sp, texto 14 sp em `--ink` e barra de 3 dp. Parar e Continuar ficam (M4-T03). Conferidos Parado e Continuar.
- [x] **Temas.** Cards de falha conferidos em Dia, Tarde, Noite, Meia-noite e inglês (`themes-importacao.png`).

## Revisão final: primeiro uso, biblioteca e configurações (M5D-T03)

**Comparação · 2026-12-19.** No Redmi (fonte em 90%), com a instalação separada `com.pagepace.reader.m5dt03`, cinco PDFs do corpus público importados juntos e três tags de teste. Quadros 1–7, 10–14, 38–61, 73–78, 80, 83 e 86–92. Evidência local em `.pagepace-cache/m5dt03/`: `cmp-fu.png`, `cmp-fu2.png`, `cmp-empty.png`, `cmp-lib.png`, `cmp-lib2.png`, `cmp-lib3.png`, `cmp-tags.png`, `cmp-set.png`, `cmp-set2.png`, `themes-final-a.png` e `themes-final-b.png` (Dia, Tarde, Noite, Meia-noite e inglês).

- [x] **Primeiro uso · 5–6.** O fundo atrás do cartão agora repete a biblioteca vazia: contador "Coleção · vazia", seta, filete âmbar, ícone de documento e a barra de abas com ícones (antes, pílulas só com texto). "Passo 1 de 2" em 500 e 0,18em.
- [x] **Biblioteca · 1–4, 38, 44, 50, 56.** Margens de 20 dp como as Configurações, lupa em contorno de 1 dp sem fundo, + desenhado (antes, o caractere), título do card em 600, contador em 500 e 0,18em.
- [x] **Busca, filtros e ordenar · 86–90.** Já batiam.
- [x] **Menu, Renomear, Detalhes, Excluir · 7, 73, 13, 11.** Já batiam.
- [x] **Tags do livro · 91.** Nome da tag em 600 e contagem em 11 px/500.
- [x] **Configurações · 10, 43, 49, 55, 61, 74, 75 e 92.** Já batiam.
- [x] **Contagem · 76.** A explicação fica acima das opções, em 14 px, como no quadro.
- [ ] **Sobre e Licenças · 77–78.** Ainda não existem no app (LACUNAS 2026-12-10): M5D-T04.
- [x] **Fontes.** Inter e Playfair vão dentro do app desde a A-118 (pergunta 28); conferidas no Redmi em Configurações e Paleta (`cmp-fonts.png`).

## Telas do PC contra o protótipo aprovado (M5D-T09)

**Comparação · 2026-12-20.** Harness local (`.pagepace-cache/m5dt09`, ponte Node no lugar do Tauri, Edge sem janela) contra `prototipos/PagePace-pc.html?only=<quadro>`, mesma largura (1280, 1024 e 760 px), tema (Tarde, Noite, Dia), idioma e estado. Cada captura tem o quadro à esquerda e o app à direita: `.pagepace-cache/prints/pc/m5dt09/` (40 pares; separadas em `raw/`).

- [x] **Primeiro uso · PC 1–2.** No PC aparecia a tela do celular (barra de abas embaixo, fundo escurecido). Agora é o cartão em duas colunas sobre as curvas de nível, com miniatura da janela no passo 2, Voltar e Avançar em texto e Enter avança; na estreita, uma coluna.
- [x] **Biblioteca · PC 3–5, 9, larguras e temas.** Já batia. Sem resultado agora fica no meio da área toda (a grade vazia ocupava metade) e "Limpar filtros" é botão de contorno; na estreita, Ordenar mostra só o ícone.
- [x] **Menu ⋮ do card · PC 6.** Abria para a esquerda, sem ícones; e, preparado depois que o ⋮ sumia (ponteiro fora), saía da janela. Agora começa por "Ler · Enter", tem ícones e os atalhos F2 e Delete, abre para a direita do ⋮ e nunca fora da janela.
- [x] **Tags e Ordenar · PC 7–8.** Linhas em 14 px, o visto de Ordenar à esquerda e "Gerenciar tags" no fim da lista de tags (leva à tabela das Configurações).
- [x] **Detalhes, Renomear, Tags do livro, Excluir · PC 12–15.** Excluir bate; os outros seguem como diálogos (LACUNAS M5D-T05).
- [x] **Importação · PC 17, 20.** Rótulos do diálogo Título em texto simples; o aviso de "Cancelar" dizia "celular" e agora usa o texto do PC. O aviso de livro repetido mostrava "Ctrl+Z" ao lado de Abrir (e Ctrl+Z abria o livro): agora só Desfazer tem o atalho.
- [x] **Como você quer ler? · PC 21–22.** Cartões de 260 px como no quadro (estavam com 184 px).
- [x] **Leitor PDF · PC 23–34.** Já batia (barra, página, painel, seleção e ⋮).
- [x] **Leitor dinâmico · PC 35–41.** Painel de Ajustes com 336 px e as escolhas em uma linha ("Contexto abaixo" quebrava).
- [x] **Notas · PC 42–45.** Já batiam (faixa de 72 px e datas: LACUNAS M5D-T08).
- [x] **Configurações · PC 46–49.** O índice marcava "Aplicativo" ao abrir e ao escolher um grupo perto do fim; agora marca o grupo certo. Paleta em miniaturas de janela, como no quadro; velocidade com "ppm".
- [ ] **Sobre e Licenças · PC 49.** Ainda não existem no app do PC (LACUNAS M5D-T05).

## Limites das referências

- Os quadros estáticos orientam a forma e a composição. A preferência de reduzir movimento do Android, a persistência, as transições e as combinações de busca precisam ser conferidas no app.
- O menu do protótipo inclui troca de capa, destaques e ajustes de leitura. A primeira rodada compara as ações que já existem. Usar os quadros 8–9, 14–20 e 70–72 quando os respectivos fluxos estiverem disponíveis.
- Os quadros 63, 64 e 81 mostram estados adicionais de importação. Se senha, retomada de OCR ou importação em lote não estiverem disponíveis na versão de teste, registrar a condição e verificar no marco funcional correspondente. O seletor do Android é referência do sistema.
- **2026-12-19 · M5D-T04, telas sem quadro (n01–n17):** Redmi (instalação `.m5dt04`, artigo SciELO do corpus): Corrigir texto, ⋮ do livro, Ajustes de leitura (começo e fim), Páginas a pular, pausa com contexto, Nova tag, Excluir tag e o popover de notas no mesmo ponto do PDF iguais aos desenhos. Emulador `pagepace-api34`: estados do card (falha com Tentar de novo, organizando capítulos) e o aviso "Guardando PDF…". Harness local: espera em "Como você quer ler?" e Separar parágrafo. Diferença aceita: subtítulo da correção em duas linhas com título longo.
