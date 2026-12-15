# TELAS — Leitor de PDF (leitura padrão) (arquivo frio)

Visualizador Android em Kotlin (A-042), com PDF.js em Web Worker como referência do S-A3. Sem ornamento. Páginas ficam brancas em todos os temas (papel).

## 1. Visualização
Rolagem vertical contínua. Páginas centralizadas e ajustadas à largura na abertura. A pinça vai até 4× e o toque duplo alterna entre 1× e 2×.
- **Barra de cima** (64 dp): voltar, campo da página atual (digitável, "12 / 340"), busca, ⋮. Some ao rolar para baixo; volta ao rolar para cima ou tocar. Sem botão de tela cheia no celular.
- **Alça lateral** (8x56, a 12 dp da borda direita, para não brigar com o gesto de voltar do Android; excluir a faixa do gesto no Android): arrastar navega; ao rolar ou arrastar aparece o balão "12 / 340" ao lado (fica laranja enquanto arrasta, some em 1,5 s).
- Só as páginas visíveis (e vizinhas) ficam renderizadas, com teto de resolução; versão em baixa primeiro, afinar depois; cancelar render de quem saiu da tela.
- **⋮ do PDF**: Ler em dinâmico daqui, Sumário (só se o PDF tiver), Destaques, Ajustes de página, Detalhes.
- **Ajustes de página** (diálogo): Inverter cores (desligado; aviso "Pode distorcer imagens das páginas."), Brilho da página (controle deslizante), Pronto.
- **Sumário**: folha com níveis; capítulo atual com barra âmbar à esquerda; página à direita; toque vai à página.
- **Busca**: a barra de cima vira campo + contador "2 / 7" + anterior e próximo; resultados marcados na página.
- **Erro de página**: no lugar da página, "Não foi possível mostrar esta página" e botão "Tentar de novo".
Aceite: 300 páginas de imagem rolam sem estourar memória no Redmi; a alça não dispara o voltar do sistema.

**Conferência da alça na S-A8**
- [x] O gesto e o botão Voltar despacham o retorno quando a sonda recebe o comando do Android.
- [ ] O arraste sobre a alça preserva o leitor. No Redmi, o sistema disparou Voltar com e sem a exclusão Android ativa na sonda.

## 2. Seleção e barra de baixo
Seleção de texto nativa (alças e Copiar do sistema). Com seleção, a barra de baixo (88 dp) sobe com 3 botões de ícone e legenda: **Destacar**, **Nota**, **Dinâmico**. Some quando a seleção termina ou a ação conclui. Seleção dentro de uma página (atravessar página fica para depois).
- **Destacar**: a barra expande para ~268 dp (a seleção continua visível acima): cabeçalho "Destacar" com ×; 3 estilos (Sublinhado, Meia marca, Marca-texto); 5 cores (`--hl-*`); botão "Aplicar destaque". Sempre pede estilo e cor; prévia do estilo no texto selecionado.
- **Nota**: diálogo central com o trecho citado (barra âmbar à esquerda), campo de texto da nota, Marcação (3 estilos e 5 cores), Cancelar e "Salvar nota". Toda nota tem a borda de baixo mais escura na cor da marca e uma bolinha da cor da marca na margem direita, na linha da nota (REV-X02, LACUNAS L-REV-X02-1 e 2).
- **Ver nota**: tocar no trecho abre o balão abaixo dele (seta para cima) com o texto, "Criada em… · hh:mm", "Editada em…", Editar e Excluir. Editar reabre o diálogo; salva sozinho.
- **Dinâmico**: abre o leitor dinâmico só com o trecho (ver leitor dinâmico §5).
- Excluir nota ou destaque: aviso "… excluída" com "Desfazer" (5 s), sem diálogo.
Aceite: a barra não cobre a seleção; o seletor mostra cor e estilo juntos; a borda escura e a bolinha distinguem nota de destaque simples.

**Aceite do protótipo Kotlin (S-A3-K02)**
- [x] Pressão longa sobre palavra, duas alças ajustáveis e ação Copiar do Android.
- [x] Destaque acompanha a palavra durante a pinça, depois de soltar e ao rolar. O texto copiado antes e depois corresponde à seleção.
- [x] Página escaneada sem camada de texto fica sem seleção.

**Conferência no app (M3-T02, A-089)**
- [x] Com seleção, a barra sobe com Destacar, Nota e Dinâmico e não cobre a palavra; some ao Copiar, ao tocar fora, no Voltar e depois de um botão.
- [x] Voltar com seleção encerra só a seleção; o livro continua aberto.
- [x] Seletor de destaque (estilo e cor juntos, prévia na seleção) e diálogo da nota; reabrem no lugar após fechar o leitor (M3-T03, A-090).
- [x] Ver nota, Editar, Excluir e Dinâmico do trecho (M3-T04, A-091).

## 3. Âncora e posição (para o código)
Anotação = `Annotation` do schema (A-019): página, retângulos normalizados na página sem rotação, texto citado. No protótipo Kotlin, o resultado bruto da seleção usa página de base 1 e pontos PDF a partir do topo esquerdo (A-043). Posição de retomada: página + posição na página. Progresso do card = página atual / total.

## 4. PDF escaneado e OCR
Páginas aparecem como imagem. Faixa de estado no pé: "Processando texto" + "Página X de Y · você já pode ler as páginas prontas" + barra. Páginas já reconhecidas permitem seleção, notas e Dinâmico; as outras, não. OCR roda sozinho em segundo plano e pode ser cancelado pelo ⋮ do livro.
