# TELAS — Biblioteca, importação e livro (arquivo frio: leia só a seção da tarefa)

Regras gerais em `docs/app/DESIGN.md`. Textos em `TEXTOS.md`. Cada seção termina com "Aceite" (checklist para o PO).

## 1. Primeiro uso (abertura do app pela primeira vez)
Fundo: biblioteca vazia (§3) com ornamento completo e listras. Cartão central, 2 passos, 2 pontos de progresso, seta de voltar (desativada no passo 1) e seta de avançar (no último passo vira ✓).
- Passo 1 Idioma: Português (Brasil) PT-BR, English (US) EN-US. Padrão: idioma do aparelho.
- Passo 2 Paleta: Dia, Tarde, Noite, Meia-noite, com 4 amostras de cor cada. Aplica na hora.
Aceite: sem texto vazando; o passo 2 muda o tema ao tocar; não reaparece depois de concluído.

## 2. Biblioteca (aba Início)
Cabeçalho: título "PagePace" (Playfair), linha pequena "Coleção · N documentos", botão lupa (contorno, 48) e botão + (gradiente, 48). A lupa não aparece com a biblioteca vazia. Ornamento só no cabeçalho.
Lista de cards (§2.1). Barra inferior com 3 abas.
- Lupa: parada (contorno) · painel aberto (gradiente) · filtro ativo com painel fechado (ponto laranja de 11 px).
- Painel (desce de trás do cabeçalho; lista desliza junto): campo "Buscar por título, autor ou tag" e botão de ordenar de 48 dp compartilham uma cápsula de 52 dp (menu popover: Recentes, Título, Progresso). Na fileira rolável, os chips de 36 dp têm área de toque de 48 dp: Lendo · Não iniciados · Concluídos | divisor | tags da pessoa. Com a opção de remover animações do Android, a posição muda de imediato.
- Menu Ordenar: alinhado à borda direita do botão, a 16 dp, com escurecimento e sem desfoque. Cada linha tem alvo de 48 dp. Um visto marca a ordem atual. Escolher uma ordem atualiza a lista e fecha o menu.
- Regras: tags combinam (todas as selecionadas); status é um por vez; texto, status e tags se somam. Tocar de novo no chip desmarca. Com filtro ativo, a linha da coleção mostra "N de M · Limpar" com o painel aberto ou fechado. Limpar usa a cor âmbar de texto, sublinhado e alvo de 48 dp. Fechar conserva o resultado e a rolagem das etiquetas. O ponto de filtro ativo aparece dentro da lupa fechada.
- Sem resultado: mensagem centralizada abaixo dos controles, em fundo sem curvas. Mostrar "Nenhum livro encontrado", "Tente outra palavra ou limpe os filtros" e o botão primário "Limpar filtros" de 52 dp. Limpar devolve a lista e mantém o estado aberto ou fechado do painel.
Aceite: nada pula ao abrir o painel (a lista só desliza); o ícone de ordenar fica centralizado no botão; filtro ativo nunca fica invisível.

### 2.1 Card de livro
Capa 72x104 (miniatura da 1ª página, proporção mantida, cortada de cima); etiqueta da primeira tag no canto de baixo da capa ("Livro", "Artigo +1"). Título (até 2 linhas, Playfair 17), "Autor · N págs", legenda + barra. ⋮ no canto. Toque abre o livro (§5).
Estados: normal ("Progresso de leitura · N%"); processando ("Processando texto · página X de Y", barra); protegido por senha (botão "Inserir senha"); danificado ("Não foi possível ler este PDF", botão "Remover" em perigo); sem texto em OCR (igual a processando). Sem "livro/artigo" inventado: o tipo é uma tag da pessoa.
Aceite: nenhum card muda de altura entre estados; a etiqueta não cobre o título da capa de forma ilegível.

## 3. Biblioteca vazia
Ornamento completo (curvas e listras), ícone de documento em círculo, "Nenhum livro ainda", "Toque no botão + para adicionar o seu primeiro PDF." e uma seta âmbar apontando para o +.

## 4. Importação
O + abre o seletor de arquivos do sistema (um ou vários). Cada PDF vira um card com a capa e o processamento já em andamento (extração e OCR em paralelo).
- Um arquivo, com "Perguntar o título ao importar" ligado: diálogo Título (§4.1). Vários: importa todos com a sugestão e mostra o aviso "N livros adicionados".
- Mesmo arquivo já importado (mesmo sha-256): aviso "Este livro já está na biblioteca" com ação "Abrir".
- Protegido por senha: card §2.1; "Inserir senha" abre diálogo "PDF protegido" (campo de senha; erro "Senha incorreta. Tente de novo."; Cancelar e Abrir).
- Abrir um livro sem nenhuma página pronta: aviso "Aguarde um momento". Com pelo menos uma página pronta, abre.

**Conferência Android na S-A8**
- [x] Selecionar um PDF permite reler a cópia e o original referenciado após fechar o processo.
- [x] Os comandos Android de abrir e compartilhar PDF chegam à biblioteca de teste.
- [x] O PO confirmou **Abrir com** e **Compartilhar** no Redmi.

**Aceite da cópia permanente no Redmi (M1-T03)**
- [x] Adicionar PDF, Abrir com e Compartilhar entregam o arquivo ao app.
- [x] A importação confirma o resultado e avisa quando o mesmo PDF já está na biblioteca.
- [x] Cópia e registro sobrevivem à remoção da origem e à reabertura. Falha e cancelamento foram simulados em testes automatizados.

**Aceite da extração e do sumário no Redmi (M1-T04)**
- [x] O PDF N1 importado na M1-T03 ganha título dos metadados e 23 entradas de sumário no mesmo registro.
- [x] O sumário reabre em modo avião, com Wi-Fi desligado, após encerrar o processo. O app lê o livro salvo.

### 4.1 Diálogo Título (importação e renomear: o mesmo)
Campos: Título (sugestão preenchida), Autor (opcional, dos metadados), Tags (chips; na primeira importação mostra sugestões Livro, Artigo, Documento e "+ Nova"; depois mostra as tags existentes), nome do arquivo original em cinza ("Arquivo: …"). Na importação: nota "Cancelar remove este livro da biblioteca. O arquivo no celular continua lá." Tocar fora e voltar do Android = Cancelar. Botões: Cancelar (contorno) e Salvar (primário). Em Renomear, tocar fora fecha.
Aceite: o campo de tags não vaza; Cancelar na importação remove o card e não apaga o arquivo.

## 5. Primeira abertura de um livro
Diálogo "Como você quer ler?" com o nome do livro, dois cartões empilhados com prévia: Leitura dinâmica (prévia animada: uma de 3 frases sorteadas, palavra a palavra, 4,8 s com pausa, letra de foco desligada) e Leitura padrão (mini-página).
- Padrão: abre o PDF direto.
- Dinâmica: o painel de controles toma o lugar do cartão Padrão: Velocidade (campo digitável com − e +, valor inicial vindo das Configurações; legenda "400 livros simples · 350 livros complexos · 300 artigos"), Tamanho do trecho (Frase, Parágrafo, Página), botão "Começar a ler" e link "Escolher outro modo".
- Só na primeira leitura dinâmica de todas: menu "Letra de foco" (Palavra inteira, Letra de foco, com a mesma frase sincronizada) e "Você pode mudar isso depois em Configurações."
- Depois: o livro abre direto no último modo; mudar pelo ⋮.
Aceite: as prévias usam palavras de tamanho ímpar para a letra de foco cair no centro.

## 6. Menu ⋮ do livro (popover ancorado)
Linhas com o valor atual: Modo de leitura · Dinâmica; Velocidade · 300 ppm; Tamanho do trecho · Frase. Divisor. Destaques, Tags, Trocar capa, Renomear, Detalhes. Divisor. Excluir (perigo).
- Modo, Velocidade, Tamanho do trecho: diálogos curtos (radio ou campo numérico), por livro. Velocidade usa o mesmo componente da primeira abertura.
- Tags: caixas com contagem por tag, campo "Nova tag" + Criar, botão Pronto.
- Trocar capa: se a capa é a 1ª página, só "Escolher nova capa"; se já é outra, também "Voltar à capa padrão".
- Detalhes (quadro 13): Título, Autor, Arquivo, Idioma, Tags (tocáveis: fecha e filtra), Páginas, Tamanho, Adicionado, Progresso. Valores longos usam marquee; com efeitos reduzidos, quebram em linhas (A-077).
- Excluir: diálogo "Excluir este livro?" (remove o livro e as notas do PagePace, não desfaz), Cancelar e Excluir (vermelho chapado).
Aceite: o texto longo nunca vaza do Detalhes; o ⋮ cabe sem encostar na barra inferior.

**Aceite da M1-T05 no Redmi**
- [x] Primeiro uso permite avançar e trocar as quatro paletas. O diálogo cabe na tela e não reaparece ao reabrir.
- [x] Renomear permite editar título, autor e tags. O título editado continua após encerrar e abrir o app.
- [x] Busca lê título, autor e tags. Duas tags exigem ambas e permanecem visíveis no indicador ao fechar a busca.
- [x] Cancelar a importação com Voltar ou confirmar Excluir remove os arquivos privados e preserva o PDF de origem.
- [ ] Revisão visual de capas, detalhes com valores longos e transição da busca no celular.
