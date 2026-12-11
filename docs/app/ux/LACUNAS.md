# Lacunas de UX (registro)

Quando a spec não cobre algo, registre aqui (data, tela, dúvida, o que você assumiu) e siga com a opção mais conservadora dos tokens. O PO revisa esta lista.

## Já conhecidas (ainda sem desenho)

- **2026-12-08 · M1-T01:** a tela inicial provisória mostra o nome e um seletor de paleta com quatro opções. A escolha fica salva no aparelho. O desenho da biblioteca entra em tarefa própria. Nesta base, as fontes usam as alternativas locais dos tokens para funcionar em modo avião.

- **2026-12-07 · PDF / seleção Kotlin (S-A3-K02):** a especificação não define a cor de seleção transitória no protótipo. Usar o azul de `--hl-blue` semitransparente, alças e ação Copiar do Android. No Android 8 a 14, o protótipo só visualiza páginas (A-043).

- **2026-12-06 · PDF / protótipo Kotlin (S-A3-K01):** a tela isolada abre pelo seletor de arquivos do Android e exibe somente as páginas, sem barras do app. A abertura pela biblioteca, a seleção e o painel entram nas etapas seguintes da A-042. Em erro de abertura, usa o texto de erro e a ação de tentar de novo do catálogo.
- Tela de correção do texto (leitura dinâmica), acessada pelo ⋮ do livro.
- Estado de OCR dentro do leitor com cancelar e retomar; OCR só no carregador (ideia).
- Mensagens de erro genéricas e de permissão do Android.
- Layout de PC e de tela horizontal (antes do M4 de PC).
- Seleção que atravessa a quebra de página.
- Tags: combinar mais de um tipo de filtro além do descrito; cor por tag (decidido: sem cor).
- Teclado do sistema (senha, título, nota, página): só verificar que nada fica escondido.
- Ícones da barra de seleção (Destacar, Nota, Dinâmico): a spec pede ícone + legenda, mas nenhum ícone está definido — no S-A3 a barra ficou só com a legenda.
- Seleção que termina atrás da barra de baixo: a spec diz que a barra não pode cobrir a seleção, mas não diz o que fazer quando isso acontece (rolar a página, encolher a barra, nada) — no S-A3 só se registra (`coveredByBar`). **Decidido em 2026-12-03 (2B):** não fazer nada; a pessoa rola com o dedo.
- Ponto de onde o zoom parte na pinça: a spec diz só que a pinça dá zoom (`TELAS-leitor-pdf.md` §1), sem dizer de onde a página cresce. **Decidido em 2026-12-06:** a página fica **presa embaixo dos dedos** (o ponto da pinça não sai do lugar na tela) e o botão `zoom 2` usa o centro da tela — antes o zoom partia do topo-centro da página e a tela pulava. Se o PO preferir outro ponto (canto da página, centro fixo da tela), é trocar uma linha em `viewer.ts`.
- Teto do zoom: a spec não diz o limite do zoom. O clamp da pinça valia 3×; **decidido em 2026-12-06 (1A):** o teto passa a **4×**, igual para a pinça e para o comando (o `zoom 2`/`zoom 1` dos botões não mudam). Vale para `phobos`, `rebus` e `n5`; se o PO quiser outro valor (2×, 6× ou por livro), é mudar uma constante em `viewer.ts`.
- **2026-12-07 · Leitor dinâmico (S-A7):** se uma palavra for mais larga que a tela, o protótipo mantém a caixa centralizada e usa reticências. A especificação exige centro fixo e texto dentro da tela. A apresentação de palavras inteiras em larguras extremas fica para a implementação do leitor.
- **2026-12-07 · Leitor dinâmico (S-A7):** a especificação não trazia distância entre os controles e a borda inferior. O protótipo usa 20 dp (`--s5`) além da área reservada pelo sistema, conforme a revisão A-049.
- **2026-12-07 · Diagnóstico S-A8:** os controles de exclusão da borda, tela cheia, voz e serviço aparecem só na sonda. O protótipo usa a alça e os tokens documentados. O leitor padrão do celular segue sem botão de tela cheia.
- **2026-12-09 · Biblioteca (§4, M1-T03):** a etapa de cópia mostra o andamento, permite cancelar o PDF atual e avisa sobre falta de espaço ou falha. Até integrar os cartões e a abertura do livro, o resultado aparece em texto junto a Adicionar PDF, incluindo o aviso de duplicata.
- **2026-12-09 · Biblioteca (§§4–5, M1-T04):** a lista provisória expande pelo título do livro e mostra o sumário em ordem. Uma importação nova expande a entrada e inicia a extração. A abertura de uma entrada pendente retoma a extração pela cópia privada. Os avisos de PDF sem texto ou protegido aparecem na própria entrada.
- **2026-12-09 · Biblioteca (M1-T05):** a capa usa símbolo de documento até o app receber miniaturas do extrator. Detalhes quebra valores longos em linhas (substituído por A-077). A ordenação e os filtros de progresso já usam o valor do catálogo; o avanço durante a leitura depende da integração do leitor.
- **2026-12-10 · Biblioteca vazia (quadro 4):** a seta faz parte da orientação para importar. Ela continua visível em Meia-noite e com Reduzir efeitos. Nesses estados, as curvas e listras decorativas são ocultadas.
- **2026-12-10 · Biblioteca preenchida (quadro 3):** a capa desenhada vira um símbolo de documento dentro da moldura de 72 × 104 dp até integrar miniaturas. A altura mínima vem da capa. Metadados e mensagens de processamento podem ocupar linhas adicionais. A-068.
- **2026-12-10 · Título ao importar (quadro 80):** a janela abre com foco no título da janela, sem abrir o teclado, para que a pessoa veja todos os campos. Os avisos de importação (repetido, vários livros) seguem em texto acima da lista até o aviso flutuante dos quadros 62–63 ser implementado. A-074.
- **2026-12-10 · Menu do livro (quadro 7):** o quadro usa linhas de 44 dp. O app mantém 48 dp, o alvo mínimo do DESIGN §3. Sem as ações de leitura, destaques e capa da M1, o menu tem um só divisor, antes de Excluir. A-075.
- **2026-12-10 · Renomear (quadro 73):** no print, a tag selecionada aparece sem contorno e quase sem cor. O app usa o gradiente do chip selecionado (DESIGN §4), como nas sugestões do quadro 80. A janela Tags segue com caixas de marcar até o quadro 92. A-076.
- **2026-12-10 · Detalhes (quadro 13):** o quadro mostra Progresso como "Pág. 2 · 18%". O catálogo ainda não guarda a página atual, então o app mostra só a porcentagem. Idioma aparece depois da extração. Com efeitos reduzidos, o valor longo quebra em linhas em vez de andar. A-077.
- **2026-12-10 · Tags do livro (quadro 91):** o quadro não diz se Criar grava a tag na hora nem o que fazer com muitas tags. O app grava ao tocar Criar e marca a tag no livro. A lista mostra até cinco linhas e rola. Voltar fecha sem salvar as marcações, porque o quadro não tem Cancelar. A-078.
- **2026-12-10 · Excluir (quadro 11):** o quadro não diz qual botão recebe o foco ao abrir. O app foca Cancelar, a escolha mais conservadora para uma ação que não se desfaz. A-079.
- **2026-12-10 · Configurações (quadros 10, 43, 49, 55 e 61):** os quadros incluem Leitura e Sobre, que ainda não têm controles na M1. O app omite os dois grupos em vez de mostrar linhas desativadas. Em Meia-noite o quadro tem curvas no cabeçalho; o app segue o DESIGN §5 e não mostra ornamento. A-080.
- **2026-12-10 · Gerenciar tags (quadro 92):** não há quadro para criar, renomear e excluir tag. Criar e renomear usam a janela de Renomear (quadro 73) com o campo "Nome da tag"; excluir usa a janela do quadro 11 com o título "Excluir a tag “nome”?" e o aviso da tela. Tag sem livro mostra "0 livros". A-081.
- **2026-12-11 · Abertura do sistema (quadro 83):** o quadro não diz o tamanho do círculo, que é definido pelo Android. O app usa 164 dp dentro da zona segura e um gradiente sem ruído. Entre a abertura e a Biblioteca aparece por um instante o fundo escuro do sistema, como prevê a A-060. A-082.
- **2026-12-11 · Leitor dinâmico (M2-T02):** até a M2-T04 trazer "Como você quer ler?", a entrada expandida do livro na biblioteca ganha o botão "Leitura dinâmica", que abre o leitor em 400 ppm e Frase (pergunta 19, confirmada pelo PO). A engrenagem de ajustes fica de fora até existir o diálogo (M2-T03). A trilha só mostra o progresso do trecho. Configurações ganha o grupo Leitura só com Letra de foco; as outras linhas chegam com o diálogo de ajustes. A-084.
