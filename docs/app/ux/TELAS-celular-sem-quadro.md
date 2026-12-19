# TELAS — Celular: telas sem quadro no protótipo (M5D-T04, arquivo frio)

Desenhos aprovados pelo PO em 2026-12-19 (17 quadros, n01 a n17, guardados fora do git). Regras gerais em `DESIGN.md`, textos em `TEXTOS.md`, decisão em A-119. Cada seção termina com "Aceite".

## 1. Corrigir texto (⋮ do livro, Corrigir texto) — n01 a n04
- Cabeçalho: voltar, título "Corrigir texto", subtítulo "<livro> · N correções" e o botão "Desfazer" (pílula de contorno, 44 dp) à direita. Sem correções o Desfazer fica apagado; na tela vazia (livro sem texto) o subtítulo é só o livro e o Desfazer some.
- Dica "Toque em um trecho para corrigir. O PDF original não muda." acima da lista.
- Cada trecho é uma linha do cartão: rótulo em caixa alta (Título, Parágrafo, Outro texto, com "· Fora do Dinâmico" quando sai da leitura) e "p. N" à direita; o texto vai em até 4 linhas na letra de leitura; títulos em Playfair 17.
- Trecho aberto: filete âmbar de 3 dp à esquerda e fundo `--bg`. Botões em duas colunas (44 dp): Juntar com o seguinte, Separar, Marcar como título (ou parágrafo), Tirar do Dinâmico (ou Voltar ao Dinâmico); "Ver original" com o ícone de olho ocupa a linha inteira.
- Separar parágrafo: diálogo com as palavras em fichas; tocar na palavra marca onde o novo parágrafo começa; Cancelar e Separar.
- Vazio: anel com o marca-texto, "Sem texto para corrigir" e a explicação.
Aceite: o Desfazer só fica ativo com correções; nenhum botão quebra em duas linhas no Redmi.

## 2. Leitura — n05 a n09
- **Como você quer ler? (esperando o texto):** o cartão Dinâmica mostra `open.dynamic.waiting` e, quando o livro tem progresso conhecido, uma barra âmbar de 3 dp que anda a cada meio segundo. Sem progresso conhecido, só o texto.
- **Ajustes de leitura:** título e "Pronto" (52 dp, largura toda) ficam fixos; o meio rola, com uma linha fina acima do Pronto. Ordem: Velocidade, Tamanho do trecho, Tamanho da letra, Espessura, Letra de foco, Pausa, Ao fim de cada trecho, Pausa antes do próximo trecho, Retomar em, Páginas a pular (linha com seta ›). O número dos campos numéricos fica no centro do campo (algarismos alinhados, pedido do PO).
- **Páginas a pular:** linhas de 64 dp com caixa, "p. N" em negrito e o começo do texto da página em 12 px; Pronto no fim.
- **Pausa com contexto:** palavra atual em negrito; o trecho atual a 50% e o resto da página a 25% (2B do PO; antes 30% e 10%).
Aceite: o Pronto nunca sai da tela, nem com letra grande; o texto fora do trecho se lê sem esforço na pausa com contexto, mas não compete com o trecho.

## 3. Tags (Configurações, Tags) — n10 a n12
- Nova tag: título "Nova tag", campo "Nome da tag", Cancelar e Criar (primário).
- Renomear: título "Renomear", o mesmo campo já preenchido, Cancelar e Salvar.
- Excluir: título "Excluir a tag “<nome>”?", a nota "Excluir uma tag não exclui os livros: eles só perdem a tag.", Cancelar e Excluir (vermelho chapado).
Aceite: os três diálogos têm a mesma largura e os botões a mesma altura.

## 4. Biblioteca e PDF — n13 a n17
- **Cartão, processamento parado:** "Processamento parado · página X de Y", barra parada e a pílula "Continuar".
- **Cartão, falha que dá para tentar de novo** (por exemplo o OCR): "Não foi possível ler este PDF" em `--danger` (12 px, peso 500) e a pílula "Tentar de novo". PDF danificado continua como no quadro 63 (capa tracejada e Remover).
- **Cartão, leitura padrão não abriu:** a frase "Não foi possível abrir a leitura padrão (<motivo>)" fica no cartão, em `--danger`, até a próxima tentativa (antes era um aviso que sumia).
- **Cartão, organizando capítulos:** barra sem porcentagem, com um trecho âmbar parado no meio (sem animação).
- **Menu ⋮ do livro:** Parar ou Continuar processamento no topo (com divisor), linhas de leitura, Destaques, Tags, Renomear, Detalhes, Corrigir texto, divisor, Excluir.
- **PDF, várias notas no mesmo ponto:** popover com o visual do ⋮ do PDF (quadro 66): 290 dp, borda de 1 dp, sem sombra, sobre o véu. Uma linha de 48 dp por nota: filete de 4 dp na cor do destaque e o começo da nota em uma linha, com reticências. Abre logo abaixo do ponto, a 8 dp da borda direita (acima dele quando não cabe).
- **Guardando PDF:** aviso escuro flutuante acima da barra de abas, "Guardando PDF…" e "Cancelar" em âmbar.
- **Sem espaço:** o mesmo aviso escuro com "Não há espaço para guardar o PDF." (já vinha da M5D-T03).
Aceite: nenhum cartão pula de altura ao trocar de estado sem necessidade; o popover de notas nunca sai da tela; o aviso de cópia não cobre a barra de abas.

## 5. Fora desta tarefa (3A do PO)
Sobre (77), Licenças (78), busca no PDF (65), Sumário (69), Ajustes de página (67), alça lateral (22) e PDF com senha (64) têm quadro, mas ficam para outra tarefa (BACKLOG do extrator, linhas de 2026-12-12, 2026-12-19).
