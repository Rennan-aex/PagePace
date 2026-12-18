# DESIGN — regras de UX do PagePace (arquivo quente)

Leia ANTES de qualquer tarefa de interface. Detalhe por tela: `docs/app/ux/TELAS-*.md` (leia só a seção da tarefa). Textos: `docs/app/ux/TEXTOS.md`. Cores: `docs/app/ux/tokens.css`. Decisões: A-017 a A-032 em `docs/app/DECISIONS.md`.

## 0. Protocolo
1. Não invente cor, tamanho, texto, animação nem tela. Use tokens, componentes e textos do catálogo.
2. A spec não cobre algo? Escolha a opção mais conservadora dos tokens e registre em `docs/app/ux/LACUNAS.md` (data, tela, dúvida). Nunca improvise em silêncio.
3. Mudou uma decisão de UX? ADR curta (até 12 linhas) e atualize este arquivo (orçamento: 8 KB).
4. O PO revisa o visual no celular. Toda tarefa de UI termina com o checklist da tela (TELAS-*.md) marcado e a lista do que o PO deve olhar.
5. **Telas do PC (Windows):** interface própria, separada da do celular (A-113). Leia também `docs/app/DESIGN-pc.md`, que diz o que deste arquivo vale no PC.
6. Antes de mexer em uma tela, peça ao PO capturas de referência da tela e dos estados em trabalho. Use essas capturas na comparação visual.

## 1. Princípios
1. Calma: leitura profunda. Nada pisca, nada chama atenção sem motivo.
2. Leitura limpa: telas de leitura não têm ornamento, só os controles.
3. Um toque: a navegação essencial nunca passa de 1 toque.
4. Estado sempre visível: filtro ativo, processando, erro. Nunca silencioso.
5. A pessoa decide: o app sugere (título, tags), nunca impõe.

## 2. Temas e cores
Quatro temas: **Dia** (branco), **Tarde** (bege, padrão), **Noite** (escuro), **Meia-noite** (OLED, preto puro). Valores só em `tokens.css`; no código use `var(--token)`.
Funções: `--bg` fundo, `--card` cartões e folhas, `--line` divisores, `--ink` texto, `--ink2` texto secundário, `--amber-ink` texto de destaque, `--page` papel (capas, prévias), `--danger` texto/ícone de perigo, `--scrim` escurecimento, `--tbg/--tfg` aviso, `--orn/--ornA` ornamento.
Constantes: `--amber #FFB000`; gradiente `--hot` (#FFC400 a #FF6A00, 135°); texto sobre âmbar `--on-amber`; botão de perigo `--danger-solid` com texto branco.
- Marca-texto: 5 cores (`--hl-*`: amarelo, laranja, verde, azul, rosa), semitransparentes sobre a página.
- Âmbar nunca é cor de texto em tema claro (use `--amber-ink`).
- Contraste de texto mínimo 4,5:1; ornamento no máximo 1,25:1 contra o fundo. `pnpm check:design` reprova.

## 3. Tipografia e medidas
- Títulos: Playfair Display 700. Interface: Inter. Palavra da leitura dinâmica: Arial/Helvetica (sem serifa), tamanhos Pequeno, Médio (40 px, padrão), Grande, Gigante.
- Alvo de toque mínimo 48 dp. Raios: botão 26, card 14, diálogo 20, campo 12. Espaços: múltiplos de 4 (`--s1`..`--s6`).
- Texto nunca vaza do contêiner: lista usa reticências; valor longo em Detalhes rola de lado (marquee); botão cujo texto não cabe em uma linha na metade da largura vira botões empilhados na largura toda.

## 4. Componentes (um nome, uma regra)
- **Primário**: gradiente `--hot` + ruído, texto `--on-amber`, 52 dp, um por tela ou diálogo. **Contorno**: borda `--ink` 1,5. **Perigo**: `--danger-solid` chapado, texto branco (em qualquer modo). **Ícone**: círculo 48 dp contorno; ativo = gradiente.
- **Chip** 36 dp (filtro/tag): selecionado = gradiente. **Segmentado**: borda `--ink`, selecionado = âmbar chapado. **Interruptor** 52x30. **Radio** 22. **Caixa** 24.
- **Campo** 52 dp, borda `--ink` 1,5. Numérico: digitável + botões − e +.
- **Card de livro**: capa (1ª página, 72x104), título (Playfair), "Autor · N págs", legenda e barra de progresso, ⋮. Etiqueta de tag: pílula de 18 dp no canto de baixo da capa (primeira tag + "+N").
- **Diálogo**: central, largura 342, fundo `--card`, borda `--ink` 1,5, raio 20, escurecimento + blur 3 px. **Popover** (⋮, ordenar): ancorado ao botão, só escurecimento, sem blur.
- **Folha de lista** (Notas, Destaques, Sumário): fundo `--card`, cantos de cima 20.
- **Aviso (toast)**: `--tbg/--tfg`, ação em `--hot-1`, some em 5 s, acima da barra inferior.
- **Barra inferior**: Início, Notas, Configurações; ativa = pílula gradiente. **Barra de seleção** (PDF): 88 dp, expande para o seletor de destaque.
- **Progresso**: trilha 3 px `--line`, preenchimento `--amber`. Legenda "Processando texto · página X de Y" ou "Progresso de leitura · N%".
- Menus são SEMPRE estilizados, nunca os do Android (exceção: alças e "Copiar" da seleção de texto, nativos).

## 5. Ornamento e "Reduzir efeitos"
- Curvas de nível (topográfico): cinza tom sobre tom + um conjunto âmbar suave. Só no cabeçalho (cerca de 190 px, esmaecendo), telas vazias e primeiro uso. Listras âmbar diagonais só em telas vazias e no primeiro uso. **Nunca atrás de texto de leitura. Telas de leitura: nenhum ornamento. Meia-noite: nenhum ornamento.**
- Proibidos: halftone, sombras, estrelas, ondas.
- **Reduzir efeitos** (Configurações, Aparência) remove ornamento, gradiente (vira âmbar chapado) e ruído. Mantém o blur dos diálogos e as prévias animadas.

## 6. Movimento
Na abertura, o Android mostra sua tela de abertura. A primeira tela do app entra assim que estiver pronta, sem animação de abertura própria (A-060).

Menus e barras: 250 ms, desaceleração. O painel de busca desce de trás do cabeçalho e a lista desliza junto (anima deslocamento, nunca altura). Leitor dinâmico: as barras deslizam para fora na contagem. Marquee: pausa 2 s, rola a cerca de 40 px/s, pausa 2 s, volta. Com "remover animações" do Android: sem marquee (reticências) e sem deslize. As prévias animadas ficam sempre.

## 7. Texto
Português do Brasil é o padrão, inglês completo. Frases curtas, sem exclamação, maiúscula só no início. "…" para algo em andamento. Nenhum texto escrito no código: tudo vem de `TEXTOS.md` (chaves i18n).

## 8. Regras de leitura (valem sempre)
- Palavra atual SEMPRE no centro horizontal; colunas laterais com largura igual, que nunca deslocam o centro (`minmax(0,1fr) auto minmax(0,1fr)`).
- Na pausa simples, as vizinhas ficam na mesma linha e têm o mesmo tamanho da palavra atual. As mais próximas dos lados ficam a 30% de opacidade e as demais a 10%. O trecho limita as vizinhas (A-049 e A-050).
- Na pausa com contexto da página, o texto mantém margens e quebras de linha e se desloca para que a palavra atual permaneça no centro da tela. A preferência e a trilha interativa entram no M2 (A-050).
- Ao iniciar a leitura, tudo some (barras, botões, vizinhas). Um toque pausa e tudo volta.
- Durante a leitura dinâmica no Android, as barras de status e navegação ficam ocultas. Ao pausar ou sair do leitor, as barras reaparecem (A-048).
- A tela permanece acesa durante a contagem e a leitura ativa. Ao pausar ou sair, volta a valer o tempo de tela do aparelho (A-051).
- Leitura padrão = PDF original. Seleção de texto nativa do Android + nossa barra de baixo.

## 9. Proibido
Cor fora de `tokens.css`; texto fora do catálogo; menu nativo; ornamento fora do §5; botão com texto espremido; valor que vaza; ação destrutiva sem confirmação (exceto excluir nota ou destaque, que tem "Desfazer").
