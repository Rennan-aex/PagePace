# Checklist de 20 seleções — spike S-A3 (leitor de PDF)

Faça no Redmi, com o app **PagePace S-A3** aberto e o PDF `phobos` carregado (botões `phobos` → `abrir`).
Em cada item, confira o que está escrito e marque. O painel de baixo mostra o que o app leu da seleção:
`text` (texto), `pages` (página), `perPage[].rects` (retângulos em pontos PDF da página, origem no topo-esquerdo;
a página inteira tem `pageW` ≈ 595 e `pageH` ≈ 842).

1. Pressão longa numa palavra do topo da página 1 → aparecem **alças** (bolinhas) e o menu nativo **Copiar / Selecionar tudo** em cima; a barra **Destacar · Nota · Dinâmico** sobe embaixo.
2. Painel: `pages` é `[1]` e há ao menos 1 retângulo com `y` menor que 200.
3. Arraste a alça da direita até o fim da linha → o `text` do painel acompanha a seleção.
4. Selecione 2 linhas → painel continua com `pages: [1]` e 2 ou mais retângulos.
5. Selecione umas 10 linhas → nenhum retângulo tem `x`/`y` negativo nem passa de 595/842.
6. Selecione a **primeira** linha da página → o `y` do primeiro retângulo é menor que 100.
7. Role até o pé da página 1 e selecione a **última** linha → a soma `y + h` do retângulo mais baixo é maior que 600.
8. Toque em qualquer ponto fora da seleção → alças, menu e barra somem.
9. Selecione de novo e toque em **Destacar** → o painel registra `"Destacar"` e a seleção continua na tela (neste spike não abre o seletor de cor).
10. Com a seleção ainda aberta, toque em **Nota** → painel registra `"Nota"`.
11. Toque em **Dinâmico** → painel registra `"Dinâmico"`.
12. Confirme que o menu nativo fica **em cima** e a nossa barra **embaixo**, sem um disputando espaço com o outro.
13. Faça pinça até cerca de 2× e selecione uma palavra → `pageW`/`pageH` continuam 595/842 e os retângulos continuam dentro da página.
14. Ainda com zoom, arraste as alças → mesma leitura (texto, página e retângulos certos).
15. Toque no botão `zoom 1`, selecione a mesma palavra do passo 1 → a largura `w` volta ao valor do passo 1 (cerca de 40).
16. Selecione uma palavra e depois **role a página** → diga o que acontece com a barra (some, fica ou some só quando a seleção sai da tela).
17. Arraste a alça até atravessar a quebra da página 1 para a página 2 → painel: `pages` vira `[1, 2]`, há retângulos nas duas páginas e o `text` termina com o trecho da página 2.
18. Com essa seleção de 2 páginas, diga se algum retângulo ficou **atrás da barra** (o painel mostra `"coveredByBar": true`).
19. Botão `n5` → `abrir`: PDF escaneado não oferece seleção (nenhuma alça ao pressionar o texto da página).
20. Botão `phobos` → `abrir`, role até a página 3 e selecione um trecho → o painel mostra `pages: [3]`.

Registre qualquer item que não funcione (o número do item e o que apareceu) e devolva esta lista preenchida.

## Segunda rodada (2026-12-03)
Na primeira rodada você achou os itens **9, 10, 11** (nada aparecia ao tocar nos botões) e **13** (zoom esticando a página). Os dois casos foram corrigidos e o app foi reinstalado. Refaça **só** esses 4 itens (9, 10, 11 e 13) e confirme:
- 9, 10, 11: ao tocar em Destacar / Nota / Dinâmico, a linha `action:` no painel de baixo passa a mostrar o nome do botão.
- 13: com zoom 2, a página fica **proporcional** (letra maior nos dois sentidos) e dá para arrastar para os lados para ver o resto da página.
O item 16 você descreveu como funcionando; os outros itens não mudaram.

## Terceira rodada (2026-12-06)
Você relatou 4 problemas na leitura (a pinça puxava a página para o topo, a página piscava e refazia o texto aos pedaços, o zoom travava e o destaque saía do lugar depois do zoom). Os quatro foram corrigidos e o app foi reinstalado. Refaça **só** estes 5 passos, com o PDF `phobos` aberto:

21. **Pinça no meio da tela:** faça pinça com os dois dedos perto do centro da página. O trecho que está embaixo dos dedos não pode sair do lugar enquanto você abre e fecha (a tela não pula).
22. **Pinça perto do topo:** repita com os dedos bem em cima, quase na barra de cima. Mesma coisa: o trecho embaixo dos dedos fica parado.
23. **Nada pisca:** durante a troca de zoom, a página fica visível o tempo todo — nenhuma página fica branca ou vazia e o texto não reaparece aos pedaços.
24. **Destaque no lugar:** faça pinça até 2× e selecione umas 3 palavras. O destaque cobre exatamente as palavras que você arrastou e o `text` do painel começa e termina com as mesmas palavras (não pula a primeira nem junta a seguinte).
25. **N5:** botão `n5` → `abrir` → faça pinça. A página escaneada também não pode piscar.

Registre o número de qualquer passo que não funcione e o que apareceu no lugar.

## Quarta rodada (2026-12-06)
Você relatou 3 problemas (o zoom ainda travava, o destaque saía do lugar depois do zoom e o OCR de 19 s/página parece inviável). O zoom e o destaque foram corrigidos e o app foi reinstalado; o OCR fica para depois, medindo antes. Refaça **só** estes 5 passos, com o PDF `phobos` aberto:

26. **Zoom chega a 4×:** abra bem os dedos na pinça (ou use `zoom 2` e continue abrindo). A página deve chegar a 4× — o `zoom:` do painel mostra `4`. Antes ele parava em 3.
27. **Seleção sobrevive ao zoom:** selecione umas 3 palavras em 2× e, sem tocar em mais nada, faça pinça até 3×. O destaque continua azul **sobre as mesmas palavras** e o `text` do painel não muda.
28. **Selecionar logo depois do zoom:** logo depois de soltar a pinça (espere a página parar), selecione uma palavra. Ela seleciona de primeira — antes, ficava ~1 s em que não dava para selecionar nada.
29. **Destaque exato em 4×:** em 4×, selecione umas 3 palavras. O destaque cobre exatamente as palavras, sem cair na palavra da linha de baixo nem parar no meio.
30. **N5 até 4×:** botão `n5` → `abrir` → pinça até 4×. A página escaneada não pisca e não fica branca.

Registre o número de qualquer passo que não funcione e o que apareceu no lugar.
