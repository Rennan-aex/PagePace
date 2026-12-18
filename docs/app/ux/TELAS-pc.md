# TELAS — PC (Windows): plano das telas (arquivo frio)

Plano da M5D-T01 (A-108, A-112). Sem desenho final: o protótipo é a M5D-T02. Regras de `DESIGN.md`, `tokens.css` e `TEXTOS.md` valem igual. **[provisório: P-NN]** = depende da pergunta NN em `OPEN-QUESTIONS.md`; a recomendação vale até o PO responder.

## 1. Larguras (o layout segue a largura da janela, não a plataforma)
Medida em px do CSS (com a escala do Windows em 125% ou 150%, uma tela de 1920 vira 1536 ou 1280 px). **[provisório: P-22]**
| Faixa | Largura | Disposição |
|---|---|---|
| Compacta | < 720 | Telas do celular, com barra inferior. |
| Média | 720 a 1199 | Barra lateral só com ícones; painéis abrem por cima do conteúdo. |
| Larga | ≥ 1200 | Barra lateral com rótulos; painéis lado a lado. |
Janela inicial 1280 × 800 (menor se a tela não couber); mínimo 360 × 560 (A-106). Mudar a largura troca a faixa na hora, sem perder rolagem, seleção nem leitura em andamento. Teclado, mouse, clique direito e arrastar valem em **todas** as faixas (dependem do aparelho, não da largura).

## 2. Moldura e navegação
- **[provisório: P-23]** Barra lateral à esquerda: nome PagePace no topo, Início, Notas, Configurações; ativa = pílula gradiente (como a barra inferior). Na média, só ícones com dica ao passar o ponteiro.
- Os leitores escondem a barra lateral (leitura limpa, DESIGN §1.2); Esc volta (A-110).
- Ornamento: igual ao celular (só cabeçalho, vazio e primeiro uso), esticado na largura, nunca atrás de texto.

## 3. Inventário: celular → PC (faixa larga)
Quadros do protótipo do celular em `RODADAS-VISUAIS.md`. Os estados de cada tela (TELAS-*) continuam os mesmos.
| Tela do celular (quadros) | No PC |
|---|---|
| Primeiro uso (5–6) | Mesmo cartão central sobre a biblioteca vazia. |
| Biblioteca e card (1–3, 38–61, 62) | **[provisório: P-26]** Cards do celular em 2 a 4 colunas (largura máx. do card 420); busca, ordenar e chips sempre visíveis no cabeçalho (sem lupa nem painel que desce); "N de M · Limpar" igual. Estados do card iguais (processando, senha, danificado, OCR). |
| Biblioteca vazia (4) | Igual, texto "clique" e "arraste um PDF para cá" (§6). |
| Busca, filtro, ordenar, sem resultado (86–90) | Mesmos controles na linha do cabeçalho; popover de ordenar ancorado. |
| Importação, duplicata, senha, título, vários (62–64, 80–81) | Ctrl+O, botão + ou arrastar; mesmos diálogos e avisos. |
| Menu ⋮ do livro e diálogos (7, 10–14, 70–72, 91) | ⋮, clique direito no card ou Shift+F10 abrem o mesmo menu; diálogos centrais iguais. |
| Escolha do modo e preparo (8–9, 15) | Mesmo diálogo; os dois cartões lado a lado na larga. |
| Leitor dinâmico (16–20, 79) | Mesmo leitor; "contexto abaixo" ligado (A-110); controles com largura máx. de 720, centralizados. |
| Leitor PDF (21–22, 65–69) | Barra de cima fixa (não some ao rolar); página até 960 px (L M5-T03); **[provisório: P-24]** uma página por vez; **[provisório: P-25]** painel à direita com Sumário, Destaques e Notas do livro. Barra de rolagem no lugar da alça lateral. |
| Seleção, destaque, nota, ver nota (23–27) | Barra de seleção igual; clique direito na seleção (§5); balão por ponteiro e clique (A-110). |
| PDF escaneado com OCR (28) | Faixa de estado no pé, igual. |
| Notas (29–34) | **[provisório: P-25]** Lista à esquerda (máx. 480) e a nota aberta à direita, editável no lugar; carrossel de capas em cima da lista. Na média, a nota abre no diálogo do celular. |
| Destaques do livro (35–37) | Na larga, aba do painel do leitor; fora do leitor (⋮ do livro), tela igual à do celular em coluna central. |
| Configurações, paleta, idioma, contagem (10–11, 73–76) | Coluna central (máx. 640) na ordem do celular, mais as linhas do Windows (cópia de segurança, A-111). |
| Sobre, Licenças, Tags (77–78, 92) | Coluna central, iguais. |
| Fim do livro (79) | Mesmo diálogo. |
| Ícone e abertura (82–85) | Ícone já gerado dos tokens (M5-T01); janela abre em `--brand-launch`. |
| Sem quadro no celular | Tela cheia (F11), aviso de soltar PDF (§6), menus de clique direito (§5), dicas de atalho. Desenhados na M5D-T02. |

## 4. Teclado e foco
- Foco visível em tudo que é clicável: contorno 2 px `--ink` com 2 px de folga (A-112). Ordem do Tab = ordem de leitura; diálogo prende o foco e devolve ao botão que o abriu.
- Setas andam dentro de listas, chips, menus e segmentados; Enter ou Espaço ativa; Esc fecha o que estiver por cima (menu, diálogo, painel); sem nada aberto, no leitor, volta.
| Onde | Teclas |
|---|---|
| Geral | Ctrl+O adicionar PDF · Ctrl+F buscar (biblioteca, notas; no PDF quando existir a busca) · Ctrl+1/2/3 Início, Notas, Configurações · F11 tela cheia · Shift+F10 ou tecla Menu = clique direito no item com foco · Ctrl+Z desfaz a exclusão enquanto o aviso aparece |
| Biblioteca | Setas entre cards · Enter abre · F2 renomear · Delete abre "Excluir este livro?" |
| Leitor PDF (A-110) | ↑ ↓ linha · PgUp PgDn Espaço (Shift volta) tela · ← → página · Home End · Ctrl+G página · Ctrl + − 0 e Ctrl+roda zoom |
| Dinâmico (A-110) | Espaço lê/pausa · ← → 1 palavra (Shift: 5) · ↑ ↓ PgUp PgDn trecho |
| Notas | ↑ ↓ na lista · Enter abre · Delete exclui (com Desfazer) |
Todo atalho aparece na dica do botão ("Buscar (Ctrl+F)"); textos novos entram em TEXTOS na M5D-T02.

## 5. Menus de clique direito
Sempre o popover estilizado (DESIGN §4), nunca o do WebView2. Onde não há menu, o clique direito não faz nada.
| Onde | Itens |
|---|---|
| Card de livro | Os mesmos do ⋮ (§6 de TELAS-biblioteca), na mesma ordem. |
| Texto selecionado no PDF | Copiar · Destacar · Nota · Dinâmico. |
| Destaque ou nota no PDF | Ver nota (só nota) · Editar · Excluir. |
| Linha de nota ou destaque (listas) | Ir para o trecho · Excluir. |
| Campos de texto | Recortar · Copiar · Colar · Selecionar tudo. |

## 6. Exclusivo do PC
- **Arrastar PDF para a janela:** sobre qualquer tela fora dos leitores, uma camada `--scrim` com "Solte para adicionar"; soltar = mesmo fluxo do + (um ou vários, duplicata, título). Arquivo que não é PDF: aviso, nada é importado. Dentro do leitor, soltar não faz nada.
- **Nota ao passar o ponteiro** e clique que fixa o balão: feito na M5-T03 (A-110).
- **Duas páginas no PDF:** **[provisório: P-24]** opção no ⋮ do PDF (Uma página · Duas páginas), lembrada por livro; capa sozinha à direita; só na larga.
- **Contexto abaixo** no Dinâmico (A-110), tela cheia, zoom por Ctrl+roda, dicas de atalho, clique direito e painel do leitor (P-25).
- Estados de ponteiro: botão, card e linha mostram o estado sob o ponteiro (cor do estado no protótipo, só com tokens).

## 7. Fica para depois (fora da M5D-T01)
Desenho, medidas finas e textos exatos: M5D-T02. Código: M5D-T05 a T08. Busca no PDF, alça e seleção entre páginas: como no celular (A-110). Janelas múltiplas, abas de livros e ditado: BACKLOG.

## Aceite (M5D-T01)
- [x] Lista de telas e estados do celular com o equivalente no PC (§3).
- [x] Larguras, navegação, painéis, clique direito, teclado e exclusivos do PC (§1–§6).
- [ ] Perguntas 22 a 26 respondidas pelo PO e marcas **[provisório]** resolvidas.
