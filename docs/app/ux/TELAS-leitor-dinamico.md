# TELAS — Leitor dinâmico (arquivo frio)

Regras de leitura em `DESIGN.md` §8. Sem ornamento. Fundo `--bg` (preto na Meia-noite).

## 1. Estados
1. **Parado** (ao abrir, pausado): topo com voltar (esquerda) e ajustes (engrenagem, direita). A palavra atual e as vizinhas usam o mesmo tamanho (Arial, 40 px no padrão). As vizinhas mais próximas à esquerda, à direita, acima e abaixo ficam a 30% de opacidade, e as demais a 10%. Embaixo ficam "Trecho N de M · palavra X de Y", a trilha de progresso com ⏮ e ⏭ nas pontas, e a fileira ‹5 ‹1 ▶ 1› 5›. O botão ▶ é circular (52 dp) e o ícone é centralizado, assim como no botão de voltar. A margem inferior dos controles soma 20 dp à área reservada pelo sistema.
2. **Contagem**: ao tocar ▶, as barras deslizam para fora (250 ms), todo o texto some (fade a 0%), e o número da contagem aparece NO CENTRO da tela (anel âmbar). No Android, a barra de status (hora e notificações) e a barra de navegação somem durante a contagem. Primeira vez da sessão: 3 s. Depois: 1 s sem número, só o tempo. Ao acabar, a palavra volta ao centro e a leitura começa.
3. **Lendo**: só a palavra. Um toque em qualquer ponto pausa. As barras do Android reaparecem, e os controles e vizinhas voltam deslizando. Se a pessoa sair da tela, a leitura pausa e as barras do Android reaparecem.
4. **Fim do trecho**: última palavra parada, barras de volta; ▶ vira "próximo trecho" (ícone de pular) e a legenda diz "Fim do trecho · toque em ▶ para seguir". Com a opção "Continuar", segue sozinho.
5. **Fim do livro**: diálogo "Fim do livro", "Você chegou à última página de <título>.", botões empilhados: "← Voltar à biblioteca" (primário) e "Recomeçar" (contorno).

No início do trecho, ficam vazias as posições antes da palavra atual, à esquerda e acima. No fim, ficam vazias as posições seguintes, à direita e abaixo. A palavra atual mantém o centro mesmo sem vizinhas.
## 2. Controles
- ⏮ volta ao início do trecho atual; se já está na primeira palavra, vai ao início do trecho anterior. ⏭ vai ao próximo trecho.
- ‹5 ‹1 1› 5› movem por palavra. Só contorno (sem preenchimento); só o ▶ tem gradiente e ruído.
- A trilha é navegável: tocar ou arrastar muda de trecho (como vídeo); os botões de 1 e 5 palavras fazem o ajuste fino.
- Posição salva: trecho (padrão) ou palavra exata (opção).
## 3. Ajustes de leitura (diálogo central)
Velocidade (campo digitável, − e +, legenda das velocidades), Tamanho do trecho (Frase, Parágrafo, Página), Tamanho da letra (Pequeno, Médio, Grande, Gigante), Letra de foco (interruptor, desligado), "Ao fim de cada trecho" (Parar ou Continuar), botão Pronto. Vale para este livro, exceto Letra de foco (global).
## 4. Letra de foco (opcional, global)
A letra central (ORP) fica sempre no centro horizontal; esquerda e direita são colunas de largura igual. Destaque na cor `--focus-letter`, mesmo tamanho e peso.
## 5. Dinâmico por trecho (vindo do PDF)
Mesmo leitor com o texto selecionado. Contagem configurável (0 a 3 s, padrão 1 s). No fim: ▶ vira "Voltar ao PDF" (só a seta), ⏭ "Continuar daqui no modo dinâmico". Não altera a posição salva do livro.
Aceite: a palavra atual não sai do centro com palavras longas nos lados; durante a leitura não há nenhum elemento além da palavra; em "remover animações" os deslizes viram corte seco, mas a contagem continua.
