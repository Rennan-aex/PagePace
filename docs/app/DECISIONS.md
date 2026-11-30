# Decisões do app

## Tomadas
| # | Decisão |
|---|---|
| A-001 | Nome: **PagePace** (verificar disponibilidade em Play Store/domínio/marca antes do lançamento) |
| A-002 | Stack: TypeScript, PWA + Capacitor (Android); núcleo independente de UI |
| A-003 | Reflow em todas as telas; PDF nunca exibido (exceto "ver original" na correção) — **revogada em parte por A-017** (a leitura padrão exibe o PDF) |
| A-004 | Leitura dinâmica: trechos frase/parágrafo/página; padrão parágrafo; 400 ppm; pausa ao fim do trecho |
| A-005 | Fim de parágrafo vem da estrutura; fim de frase do segmentador; "página" é a do PagePace |
| A-006 | Ritmo proporcional ao tamanho da palavra e à pontuação; pontuação junto da palavra |
| A-007 | ORP no palavra-por-palavra; Bionic só no pacer/normal e opcional — **Bionic revogado por A-032** |
| A-008 | Chunking multi-palavra descartado |
| A-009 | Ao voltar: recomeça o trecho (padrão); palavra exata é opção |
| A-010 | Temas: sistema, claro, escuro, midnight |
| A-011 | Aba de anotações com navegação ao trecho; exportação em Markdown |
| A-012 | PC com 2 páginas reconstruídas (configurável para 1); celular com subpáginas e indicador página/subpágina — **revogada em parte por A-017** (a leitura padrão exibe o PDF original) |
| A-013 | TTS padrão do dispositivo; TTS local neural a investigar |
| A-014 | Anotações/marcações salvas imediatamente |
| A-015 | Modo dinâmico pula não textual e notas; acessíveis no modo normal |
| A-016 | Dois estados na biblioteca (ADR-018/019 do extrator, 2026-10-04): **"sem texto: aguardando OCR"** (não abre) × **"texto de OCR embutido: leitura com aviso"** (abre, com aviso de que o texto pode ter erros) — o estado de espera mudou em **A-020** (o OCR começa sozinho na importação e dá para ler as páginas prontas) |
| A-017 | **Leitura padrão é o PDF original.** Decisão: a leitura padrão renderiza o PDF original (PDF.js, Web Worker), rolagem vertical contínua. Revoga A-003 (PDF nunca exibido) e A-012 (páginas reconstruídas) para a leitura padrão; no extrator, revoga em parte o ADR-003. Motivo: livros de RPG e de layout pesado perdem tudo na recriação; centraliza toda a leitura no app. Consequência: renderização só das páginas visíveis, teto de resolução, liberar páginas fora da tela (memória medida no Redmi). O extrator segue servindo leitura dinâmica, Dinâmico por trecho e Notas. |
| A-018 | **Seleção nativa + barra inferior própria.** Decisão: a seleção de texto é a nativa do Android (alças e Copiar do sistema). Ao haver seleção, uma barra própria sobe de baixo com Destacar, Nota e Dinâmico e some ao terminar. Motivo: não competir com o menu do sistema e deixar claro o que é nosso. Destacar sempre abre o seletor de estilo e cor (nunca aplica direto). |
| A-019 | **Anotações ancoradas no PDF.** Decisão: destaque e nota guardam página, retângulos normalizados (pontos PDF, origem no topo-esquerdo, página sem rotação), texto citado, estilo, cor, texto da nota, criação e edição. Novo tipo `Annotation` no `@pagepace/schema` (versão menor 1.3.0), com `Anchor` opcional para o leitor dinâmico. Nota tem destaque mais sublinhado pontilhado. "Ir para o trecho" abre a página, centraliza o trecho e o destaque pisca uma vez. |
| A-020 | **OCR automático e essencial.** Decisão: PDF sem texto inicia OCR sozinho na importação (português e inglês). Pode-se ler enquanto processa; sem nenhuma página pronta, aviso "Aguarde um momento". OCR sobe de "extra" (M6) para marco próprio (M4). Card mostra "Processando texto · página X de Y"; quando termina vira "Progresso de leitura". Seleção em PDF escaneado só depois do OCR (camada de texto invisível a partir das caixas por palavra, que precisam ser persistidas). |
| A-021 | **Título e autor definidos pela pessoa.** Decisão: ao importar, diálogo "Título" com sugestão (metadados do PDF se parecerem um título; senão o nome do arquivo limpo), autor opcional e tags. Cancelar na importação remove o livro da biblioteca (o arquivo no aparelho continua). Renomear reabre o mesmo diálogo. Vários arquivos: importa todos com a sugestão e avisa. Título e autor vivem no registro da biblioteca, fora do `Book`. Configuração "Perguntar o título ao importar" (ligada). |
| A-022 | **Tags, busca, filtros e ordenação.** Decisão: várias tags por livro, criadas pela pessoa (sugestões na primeira importação: Livro, Artigo, Documento). Filtro: tags combinam (todas as selecionadas), status (Lendo, Não iniciados, Concluídos) é um por vez, busca em título, autor e tag; ordenar por Recentes, Título ou Progresso. Tudo atrás de uma lupa; o painel desce de trás do cabeçalho. Com o painel fechado, o filtro vale e a linha do topo mostra "N de M · Limpar". Etiqueta de tag (primeira) no canto da capa. |
| A-023 | **Temas Dia, Tarde, Noite e Meia-noite.** Decisão: quatro paletas (nomes traduzíveis), valores em `tokens.css`, cores só por token. Meia-noite é preto puro (OLED). "Reduzir efeitos" volta ao visual simples sem desligar blur nem prévias animadas. Contraste mínimo 4,5:1, verificado no CI. |
| A-024 | **Regra do ornamento.** Decisão: curvas de nível (SVG gerado de um relevo suave) só em cabeçalho, telas vazias e primeiro uso, tom sobre tom (até 1,25:1) com uma camada âmbar suave. Nunca atrás de texto de leitura, nunca em tela de leitura, nunca na Meia-noite. Proibidos halftone, sombras, estrelas e ondas. |
| A-025 | **Menus, diálogos e texto que não cabe.** Decisão: menus sempre estilizados. Diálogos centrais; popover ancorado só para o ⋮ do livro, o ⋮ do PDF e ordenar. Botão cujo texto não cabe vira botões empilhados na largura toda; valor longo em Detalhes usa marquee; listas usam reticências. Textos vêm do catálogo i18n. |
| A-026 | **Leitor dinâmico.** Decisão: palavra atual no centro, vizinhas esmaecidas (30% e 10%), topo (voltar, ajustes) e base (trilha com ⏮ e ⏭ de trecho, controles de 5 e 1 palavra, play). Play inicia contagem de 3 s na primeira vez da sessão, 1 s depois; barras deslizam para fora. Um toque pausa. Fim do trecho: padrão Parar (▶ vira próximo); opção Continuar. A barra de progresso é navegável (tocar ou arrastar muda de trecho). |
| A-027 | **Letra de foco.** Decisão: letra de foco desligada por padrão. Menu único na primeira leitura dinâmica (Palavra inteira ou Letra de foco, com prévia); depois só em Configurações. Global, vale para todos os livros. Velocidade, modo e tamanho do trecho são por livro (com padrão nas Configurações). |
| A-028 | **Dinâmico por trecho.** Decisão: o botão Dinâmico lê só o texto selecionado (limpo: junta hífen, normaliza aspas e espaços), sem depender do `Book`. Contagem configurável (0 a 3 s, padrão 1 s). Ao fim fica na última palavra; ▶ vira "Voltar ao PDF" (só a seta); ⏭ continua daqui no modo dinâmico (usa a precisão de bloco do `Book`). Não altera a posição salva. |
| A-029 | **Posição única.** Decisão: o progresso mostrado é página atual dividida pelo total, nos dois modos. Posição de retomada: página mais posição na página (PDF) ou trecho (dinâmico). Trocar de modo preserva o ponto. |
| A-030 | **Ícone e abertura.** Decisão: ícone em grade (108): 5 linhas de barras, altura 14, espaço 5, margem 9, larguras por linha 30/55, 52/33, 90, 26/59, 43/42, opacidade 40/60/100/60/40, creme sobre o gradiente; versão adaptativa com o bloco a 55%. Abertura: tela do sistema (cor chapada, ícone no círculo), depois a nossa (gradiente, curvas, bloco e nome) ou a escura (preto, ícone, nome) conforme o modo do aparelho. |
| A-031 | **Armazenamento (proposta).** Decisão proposta: SQLite para biblioteca, tags, anotações, posições e caixas de OCR; Book em cache como hoje. A confirmar no spike S-A5 no Redmi. Sem conta e sem nuvem. |
| A-032 | **O que sai do modo normal.** Decisão: régua de foco e Bionic saem do modo normal (não há linha reconstruída). Voz (TTS) fica atrelada à leitura dinâmica. A tela de correção do texto continua, depois do leitor, acessada pelo ⋮ do livro. |

> A-017 a A-032: formato curto (até 12 linhas cada), estado *accepted* (salvo indicação), data 2026-11; origem `docs/app/ux/ADRS-UX.md`. A-003 e A-012 trazem a marca de revogação em parte (A-017) e A-007 a do Bionic (A-032), sempre depois do texto original.

## A decidir
Ver `OPEN-QUESTIONS.md`.
