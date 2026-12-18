# DESIGN-pc — regras de interface do PC (Windows)

Leia junto com `DESIGN.md` antes de qualquer tarefa de interface do PC. Telas: `ux/TELAS-pc.md`. Decisões: A-112, A-113, A-114. O PC é uma interface própria, separada da do celular (A-113): parece um programa de mesa, nem site nem celular esticado.

## 1. O que herda do celular
- `DESIGN.md` §0 (protocolo), §2 (paleta, os quatro temas e todas as regras de cor), §7 (texto), §8 (regras de leitura) e §9 (proibições). Cor só de `tokens.css`, texto só de `TEXTOS.md`.
- Marca: gradiente `--hot` com ruído no botão primário e no item ativo; `--on-amber` sobre ele; âmbar nunca como texto em tema claro.
- Fontes: Playfair Display nos títulos, Inter na interface, Arial na palavra do Dinâmico.
- Ornamento (§5): mesmas curvas e listras, só no cabeçalho da Biblioteca, nas telas vazias e no primeiro uso; nunca nos leitores nem na Meia-noite. "Reduzir efeitos" vale igual.

## 2. O que não herda
Alvo de 48 dp, raios grandes, pílulas, barra inferior, folhas que sobem de baixo, marquee, aviso acima da barra inferior, botão na largura toda, coluna estreita centralizada imitando o celular.

## 3. Forma
- **Cantos:** 0 em barras, painéis, barra lateral e divisões da janela; 4 px em botões, campos, chips, menus e dicas; 6 px em cards e capas; 8 px em diálogos. Nada acima de 8 px e nada em forma de pílula.
- **Bordas, sem sombras:** separar áreas por linha de 1 px `--line` e pela troca de fundo (`--bg` na área de trabalho, `--card` em painéis, barras e diálogos). Diálogo e menu: borda 1 px `--line`. Escurecimento `--scrim` só atrás de diálogo, sem desfoque.
- **Grade:** tudo alinhado numa grade de 4 px; colunas e painéis com bordas retas que se tocam.

## 4. Densidade e tipografia
- Controles com 32 px de altura (primário 36 px); linha de lista 36 px (com 2 linhas, 52 px); área clicável mínima 24 px.
- Barra lateral: 56 px só com ícones, 220 px com rótulos. Barra de ferramentas da tela: 48 px.
- Inter 14 px no texto da interface, 12 px no secundário (`--ink2`), 13 px seminegrito em rótulo de grupo. Playfair 28 px no título da tela, 20 px em título de painel ou diálogo.
- Ícones de 20 px em traço, como os do protótipo do celular (RODADAS-VISUAIS, elementos reutilizáveis).

## 5. Ponteiro, foco e teclado
- **Ao passar o ponteiro:** linhas e botões de ícone ganham fundo `--line`; cards e capas ganham contorno 1 px `--ink`. Seta normal do Windows em botões; mãozinha só em links.
- **Dica:** depois de 600 ms parado, com o nome e o atalho ("Buscar · Ctrl+F"). Valor cortado com reticências mostra o texto inteiro na dica (no lugar do marquee).
- **Foco:** só pelo teclado (`:focus-visible`), contorno 2 px `--ink` com 2 px de folga (A-112). Toda ação tem caminho pelo teclado (`TELAS-pc.md` §9).
- **Item ativo:** na barra lateral e em abas, faixa de 3 px com o gradiente na borda esquerda (lateral) ou de baixo (abas) e texto em seminegrito.

## 6. Componentes
- **Primário:** gradiente `--hot` com ruído, cantos 4 px, 36 px, um por área. **Secundário:** borda 1 px `--ink`. **Perigo:** `--danger-solid` com texto branco. **Botão de ícone:** 32 × 32, sem borda até o ponteiro passar.
- **Campo:** 32 px, borda 1 px `--line`, que vira `--ink` com foco. **Lista suspensa** no lugar de diálogo de opções curtas (idioma, trecho, ordenar).
- **Menu (popover):** linhas de 32 px, atalho alinhado à direita em `--ink2`, divisores `--line`. Nunca o menu do WebView2 nem do Windows.
- **Painel:** coluna `--card` presa à borda da janela, título 20 px, largura ajustável por arrasto na borda (280 a 480 px). Substitui as folhas do celular.
- **Aviso:** no canto de baixo à direita da área de conteúdo, `--tbg/--tfg`, some em 5 s (fica enquanto o ponteiro estiver em cima).

## 7. Movimento
Passar o ponteiro e menus: 150 ms. Painéis: 200 ms. Card da biblioteca abrindo: 250 ms. Sempre desaceleração, sem quique nem efeito elástico. Com "Mostrar animações" desligado no Windows (`prefers-reduced-motion`): corte seco, exceto as prévias animadas da escolha do modo (como no celular).

## 8. Janela
Mínimo 640 × 480; abre em 1280 × 800 (menor se a tela não couber) e lembra tamanho, posição e maximizado. Faixas e reorganização em `TELAS-pc.md` §1.
