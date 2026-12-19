# TELAS — PC (Windows): plano das telas (arquivo frio)

Plano da M5D-T01 (A-112 a A-114, respostas do PO às perguntas 22 a 26). Regras visuais em `../DESIGN-pc.md`. Sem desenho final: o protótipo é a M5D-T02. Cada tela é pensada para mouse, teclado e janela larga; os estados e os fluxos são os mesmos do celular (quadros entre parênteses, em `RODADAS-VISUAIS.md`), a forma não.

## 1. Janela e faixas (P-22)
No Windows a interface é sempre a do PC; ela nunca vira a do celular. Mínimo 640 × 480, abre em 1280 × 800. Medida em px do CSS (escala de 150% numa tela de 1920 dá 1280).
| Faixa | Largura | Reorganização |
|---|---|---|
| Estreita | 640 a 899 | Lateral só com ícones; painéis por cima do conteúdo; Notas em uma coluna; grade com capas menores. |
| Média | 900 a 1279 | Lateral só com ícones; um painel lado a lado, o segundo por cima. |
| Larga | ≥ 1280 | Lateral com rótulos; painéis lado a lado; Notas em três colunas. |
Mudar a largura reorganiza na hora, sem perder rolagem, seleção nem leitura em andamento.

## 2. Moldura
- **Barra lateral** à esquerda (P-23): PagePace, Início, Notas, Configurações; embaixo, "Adicionar PDF". Ativo = faixa gradiente na borda esquerda (DESIGN-pc §5).
- **Barra de ferramentas** de 48 px no topo de cada tela: título à esquerda, ações à direita.
- Nos leitores a lateral some e a barra de ferramentas vira a do leitor; Esc volta (A-110).

## 3. Primeiro uso (5–6)
Janela de boas-vindas em duas colunas sobre o ornamento: à esquerda o nome e o passo ("1 de 2"); à direita as opções. Passo 2 mostra uma miniatura da janela que muda de tema na hora. Voltar e Avançar embaixo à direita; Enter avança.

## 4. Biblioteca (1–4, 38–64, 80–81, 86–92)
- **Barra de ferramentas:** campo de busca sempre visível, Ordenar (lista suspensa), status (Lendo · Não iniciados · Concluídos) como abas, "Tags" (lista suspensa com caixas e contagem), "N de M · Limpar" quando há filtro. Ornamento só na faixa do título.
- **Curvas de nível animadas** (A-120): na barra lateral (mais borrada), na faixa do título e na área vazia; paradas com animação reduzida, somem em Meia-noite e em Reduzir efeitos.
- **Grade de capas grandes** (P-26): colunas conforme a largura (capa de cerca de 160 px na estreita a 200 px na larga, proporção da página). Embaixo da capa: título (2 linhas) e autor.
- **Card, estados:**
  - *Fechado:* capa, etiqueta da primeira tag e barra de progresso fina na base da capa.
  - *Ponteiro em cima:* contorno `--ink`; aparece ⋮ no canto da capa.
  - *Foco pelo teclado:* contorno de foco (DESIGN-pc §5).
  - *Aberto:* clique (ou Espaço) faz o painel de informações sair de trás da capa e deslizar para o lado, contínuo, 250 ms, por cima dos cards vizinhos, sem mudar a grade (pedido do PO na M5D-T05: afastar os cards fazia o último da linha pular para a seguinte). Mostra título, autor, páginas, progresso ou estado, tags, adicionado em, e os botões "Ler" (primário), "Detalhes" e ⋮. Perto da borda direita, desliza para a esquerda. Um aberto por vez; Esc ou clique fora fecha.
  - *Animação reduzida ou Reduzir efeitos:* o painel aparece já aberto, sem deslizar.
  - *Processando / OCR:* faixa na base da capa com "página X de Y"; abre o painel normalmente.
  - *Protegido:* capa `--card` com cadeado; o painel traz "Inserir senha". *Danificado:* capa `--card` com aviso; painel com "Remover" (perigo).
  - *Capa só de texto (artigos):* a 1ª página como está; enquanto a miniatura não existe, `--page` com o título em Playfair.
- **Abrir o livro:** "Ler", clique duplo na capa ou Enter (LACUNAS). Primeira vez: escolha do modo (§5).
- **Vazia:** a área inteira vira um alvo de soltar com ornamento: "Arraste PDFs para cá" e o botão "Adicionar PDF". **Sem resultado:** mensagem e "Limpar filtros" no centro da grade.
- **⋮ e clique direito:** mesmo menu do ⋮ do celular. Detalhes, Tags e Renomear abrem um painel à direita, com os campos editáveis no lugar; Excluir e Trocar capa são diálogos.
- **Importação:** Ctrl+O, "Adicionar PDF" ou arrastar. Diálogo Título em duas colunas (capa à esquerda, campos à direita). Vários PDFs: um aviso com a contagem. Duplicata e senha: mesmos textos do celular.

## 5. Escolha do modo (8–9, 15)
Diálogo largo com os dois cartões lado a lado e as prévias animadas. Dinâmica: os controles (velocidade, trecho) aparecem à direita do cartão escolhido, sem trocar de tela.

## 6. Leitor PDF (21–28, 65–69)
- **Barra fixa:** voltar, título do livro, página "12 / 340" editável, zoom (− 100% +), Uma página · Duas páginas (P-24, lembrado por livro, capa sozinha), busca (quando existir), botão do painel, ⋮. Em tela cheia (F11) some e volta com o ponteiro no topo.
- **Página:** uma por padrão, até 960 px de largura (A-110); duas lado a lado só na faixa larga. Barra de rolagem do Windows no lugar da alça.
- **Painel à direita** (P-25): abas Sumário, Destaques, Notas do livro. Clique leva à página; ponteiro sobre um item realça a marca na página.
- **Seleção:** barra pequena flutuando logo acima da seleção (Copiar, Destacar, Nota, Dinâmico); Destacar abre ali o seletor de estilo e cor. Clique direito abre as mesmas ações (§10).
- **Nota:** cria no painel, aba Notas, com o trecho citado e o campo já em foco; salva sozinha. Ver nota: balão por ponteiro e clique (A-110).
- **Escaneado:** faixa de estado no pé da área da página. **Erro de página:** igual ao celular.

## 7. Leitor dinâmico (16–20, 79)
Pausa em três formas, escolhidas em Ajustes de leitura (A-115): **Simples** (só a linha da palavra, na tela toda), **Contexto abaixo** (palavra na metade de cima e a página embaixo, padrão) e **Com contexto** (a página em volta da palavra, que fica no centro, como no celular). Controles numa faixa no pé, tipo tocador: ⏮ ‹5 ‹1 ▶ 1› 5› ⏭, trilha na largura da faixa, velocidade editável e trecho como lista suspensa. Ajustes de leitura num painel à direita, não em diálogo. Lendo: só a palavra; clique ou Espaço pausa; mover o ponteiro não mostra nada. Fim do livro: diálogo do celular com a forma do PC.

## 8. Notas e destaques (29–37)
- **Larga:** três colunas: livros (Todos + capas pequenas com contagem), notas (Hoje, Esta semana, Mais antigas; trecho e nota), nota aberta (editável no lugar, cor, datas, "Ir para o trecho", Excluir). Busca na barra de ferramentas.
- **Média:** livros viram lista suspensa; duas colunas. **Estreita:** a lista; a nota abre num painel por cima.
- **Destaques do livro** (⋮ do livro): a mesma tela já filtrada por aquele livro, com destaques e notas.

## 9. Configurações (10–11, 73–78, 92)
Duas colunas: índice à esquerda (Leitura, Biblioteca, Aparência, Aplicativo, Sobre) e o formulário à direita, rótulo à esquerda e controle à direita. Paleta: as quatro amostras visíveis na linha, sem diálogo. Idioma, trecho e contagem: listas suspensas. Gerenciar tags: tabela com renomear no lugar. Cópia de segurança (A-111) no grupo Aplicativo. Sobre e Licenças como seções do índice.

## 10. Teclado, foco e clique direito
- Tab na ordem de leitura; diálogo prende o foco e o devolve ao sair; setas dentro de grades, listas, abas e menus; Esc fecha o que estiver por cima e, nos leitores, volta.
| Onde | Teclas |
|---|---|
| Geral | Ctrl+O adicionar · Ctrl+F buscar · Ctrl+1/2/3 Início, Notas, Configurações · F11 tela cheia · Shift+F10 ou tecla Menu = clique direito · Ctrl+Z desfaz exclusão enquanto o aviso aparece |
| Biblioteca | Setas na grade · Espaço mostra as informações · Enter abre · F2 renomear · Delete excluir (pede confirmação) |
| Leitor PDF (A-110) | ↑ ↓ linha · PgUp PgDn Espaço tela · ← → página · Home End · Ctrl+G página · Ctrl + − 0 e Ctrl+roda zoom |
| Dinâmico (A-110) | Espaço lê/pausa · ← → 1 palavra (Shift: 5) · ↑ ↓ PgUp PgDn trecho |
| Notas | ↑ ↓ na lista · Enter abre · Delete exclui (com Desfazer) |
- **Clique direito** (menu do PC, nunca o do WebView2): card = itens do ⋮; texto selecionado = Copiar, Destacar, Nota, Dinâmico; destaque ou nota na página = Ver nota, Editar, Excluir; linha de nota = Ir para o trecho, Excluir; campo de texto = Recortar, Copiar, Colar, Selecionar tudo. Nos outros lugares, nada.

## 11. Exclusivo do PC
Arrastar PDF para a janela (fora dos leitores: camada `--scrim` com "Solte para adicionar"; não PDF = aviso), duas páginas, nota por ponteiro (A-110), contexto abaixo (A-110), tela cheia, painéis, dicas com atalho, zoom por Ctrl+roda.

## 12. Protótipo aprovado (M5D-T02)
Aprovado pelo PO em 2026-12-18 (A-115). Local, fora do git: `prototipos/PagePace-pc.html`, quadros PC 1 a PC 49 (quatro temas, dois idiomas, 640 a 1920 px); capturas em `.pagepace-cache/prints/pc/`. O desenho de cada seção acima é o do quadro correspondente; escolhas menores em LACUNAS (M5D-T02).

## 13. Depois
Desenho, medidas finas e textos novos (dicas, "Solte para adicionar", "clique" no lugar de "toque"): M5D-T02. Código: M5D-T05 a T08. Seleção de vários livros, janelas e abas: BACKLOG.

## Aceite (M5D-T01)
- [x] Telas e estados com o equivalente no PC, faixas, navegação, painéis, teclado, clique direito e exclusivos.
- [x] Regras de design do PC (`DESIGN-pc.md`).
- [x] Perguntas 22 a 26 respondidas pelo PO (2026-12-18) e aplicadas.
