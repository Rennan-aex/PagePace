# TELAS — Leitor dinâmico (arquivo frio)

Regras de leitura em `DESIGN.md` §8. Sem ornamento. Fundo `--bg` (preto na Meia-noite).

## 1. Estados
1. **Parado** (ao abrir, pausado): topo com voltar (esquerda) e ajustes (engrenagem, direita). Na pausa simples, a palavra atual e as vizinhas ficam na mesma linha e usam o mesmo tamanho (Arial, 40 px no padrão). As vizinhas mais próximas à esquerda e à direita ficam a 30% de opacidade e as demais a 10%. Na pausa com contexto, o texto mantém as margens e quebras da página exibida, e se desloca para manter a palavra atual no centro da tela. Embaixo ficam "Trecho N de M · palavra X de Y", a trilha com ⏮ e ⏭ e a fileira ‹5 ‹1 ▶ 1› 5›. Os ícones de voltar, ajustes e ▶ são centralizados e têm peso visual semelhante. O botão ▶ é circular (52 dp). A margem inferior dos controles soma 20 dp à área reservada pelo sistema.
2. **Contagem**: ao tocar ▶, as barras deslizam para fora (250 ms), todo o texto some (fade a 0%) e a tela permanece acesa. No Android, as barras de status e navegação somem durante a contagem. Na primeira vez da sessão aparecem 3, 2 e 1 no centro (anel âmbar), cada número por 0,5 s, num total de 1,5 s. Nas retomadas, a pausa dura 0,5 s sem número. Ao acabar, a palavra volta ao centro e a leitura começa.
3. **Lendo**: só a palavra e a tela permanece acesa. Um toque em qualquer ponto pausa. As barras do Android reaparecem, os controles e vizinhas voltam deslizando e o aparelho volta ao tempo normal de tela. Se a pessoa sair da tela, a leitura pausa, a tela volta a seguir o tempo normal e as barras do Android reaparecem.
4. **Fim do trecho**: última palavra parada, barras de volta; ▶ vira "próximo trecho" (ícone de pular) e a legenda diz "Fim do trecho · toque em ▶ para seguir". Com a opção "Continuar", segue sozinho.
5. **Fim do livro**: diálogo "Fim do livro", "Você chegou à última página de <título>.", botões empilhados: "← Voltar à biblioteca" (primário) e "Recomeçar" (contorno).

Na pausa simples, o começo do trecho deixa vazias as posições anteriores e o fim deixa vazias as posições seguintes. A palavra atual mantém o centro mesmo sem vizinhas. Na pausa com contexto, frase, parágrafo e página definem o trecho de leitura. A posição do texto na página continua a mesma ao mudar o tipo de trecho.
## 2. Controles
- ⏮ volta ao início do trecho atual; se já está na primeira palavra, vai ao início do trecho anterior. ⏭ vai ao próximo trecho.
- ‹5 ‹1 1› 5› movem por palavra. Só contorno (sem preenchimento); só o ▶ tem gradiente e ruído.
- No M2, tocar ou arrastar na trilha seleciona a posição no texto, e a palavra correspondente fica no centro. Na pausa com contexto, a página acompanha a seleção em volta da palavra central. Os botões de 1 e 5 palavras fazem o ajuste fino.
- Posição salva: trecho (padrão) ou palavra exata (opção).
## 3. Ajustes de leitura (diálogo central)
Velocidade (campo digitável, − e +, legenda das velocidades), Tamanho do trecho (Frase, Parágrafo, Página), Tamanho da letra (Pequeno, Médio, Grande, Gigante), Letra de foco (interruptor, desligado), "Ao fim de cada trecho" (Parar ou Continuar), botão Pronto. Vale para este livro, exceto Letra de foco (global).

No M2, oferecer a escolha entre pausa simples e pausa com contexto da página (A-050).
## 4. Letra de foco (opcional, global)
A letra central (ORP) fica sempre no centro horizontal; esquerda e direita são colunas de largura igual. Destaque na cor `--focus-letter`, mesmo tamanho e peso.
## 5. Dinâmico por trecho (vindo do PDF)
Mesmo leitor com o texto selecionado. Contagem configurável (0 a 3 s, padrão 1 s). No fim: ▶ vira "Voltar ao PDF" (só a seta), ⏭ "Continuar daqui no modo dinâmico". Não altera a posição salva do livro.
Aceite: a palavra atual não sai do centro com palavras longas nos lados; durante a leitura não há nenhum elemento além da palavra; em "remover animações" os deslizes viram corte seco, mas a contagem continua.
