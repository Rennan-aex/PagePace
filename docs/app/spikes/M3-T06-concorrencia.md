# M3-T06 · Rolagem do leitor Kotlin com extração ao mesmo tempo · 2026-12-13
**Resumo**
1. Repetição da S-A4 com o leitor Kotlin (processo `:pdf`) rolando enquanto o extrator roda no worker do WebView. Rebus (99 págs.) e Phobos (10 págs.), 3 rodadas por cenário.
2. A rolagem não sofre: pior quadro 42 ms, nenhum quadro acima de 50 ms em nenhum cenário. A extração fica 4 a 5 vezes mais lenta (Rebus 135 ms/página, Phobos 1.913) e o pico somado chega a 398 MB (Rebus) e 555 MB (Phobos).
3. Contra o orçamento (150 ms/página e 300 MB somados): a operação simultânea **reprova** e não é liberada. Nenhuma operação cabe em 300 MB nem sozinha: rolagem 320/364 MB, extração 312/473 MB.
4. Risco: o caminho em série não baixa o pico. O processo `:pdf` fica ~90 MB vivo depois de fechar, e o worker cancelado deixa ~40 MB até a coleta.
5. Decisão (A-093): a extração só roda com a biblioteca visível. Com o leitor aberto ou o app em segundo plano, ela para e recomeça do início na volta. O teto de 300 MB vai ao PO (pergunta 21).

## Método
- Redmi Note 13, Android 15, WebView 158.0.8127.92, tela a 60 Hz (quadro de 16,7 ms), no cabo USB, bateria 73% → 74%.
- Instalação de teste separada (`com.pagepace.reader.m3t06`), com o mesmo código do app. O app do PO não foi aberto nem reinstalado.
- Cada rodada reinicia o app. A extração é a real: o card do livro com `pageCount = 0` é aberto e chama `processPdf`. O leitor abre pelo botão "Leitura padrão".
- Rolagem: 6 arrastes para baixo e 6 para cima (`input swipe`, 200 ms), ~7,6 s. Na rodada simultânea, a extração começa 1,5 s depois da rolagem. A sobreposição foi de 5,8 s em todas.
- Quadros: `dumpsys gfxinfo <pid do :pdf>`, zerado antes da rolagem e lido no fim dela. Pior quadro pelo histograma.
- Memória: soma do `TOTAL PSS` do processo principal, do `:pdf` e do WebView do app, amostrada a cada ~1 s ([PROTOCOLO §2](PROTOCOLO.md#2-memória-adb)). MB decimais.
- Reprodução: `apps/reader/scripts/concurrency/` (README do app, seção M3-T06).

## Resultados (mediana / pior das 3 rodadas)
| Cenário | Extração (ms/pág.) | Pico somado (MB) | Quadros: >50 ms / pior |
|---|---:|---:|---:|
| Rebus · só extração | 34,7 / 34,9 | 312 / 435 | — |
| Rebus · só rolagem | — | 320 / 323 | 0 / 38 ms |
| Rebus · simultâneo | 135,0 / 135,8 | 396 / 398 | 0 / 40 ms |
| Rebus · em série | 36,1 / 36,3 | 394 / 394 | 0 / 40 ms |
| Phobos · só extração | 376,7 / 379,8 | 473 / 489 | — |
| Phobos · só rolagem | — | 364 / 381 | 0 / 40 ms |
| Phobos · simultâneo | 1.913 / 1.917 | 548 / 555 | 0 / 38 ms |
| Phobos · em série | 406,6 / 406,7 | 584 / 594 | 0 / 42 ms |

- Quadros por rodada: 404 a 456. Quadros fora do prazo do Android: 1 a 4 por rodada em todos os cenários. p95 de 19 a 31 ms.
- Repouso do app (biblioteca aberta): 204 a 214 MB. Leitor aberto parado: 298 a 331 MB.
- **Por que a extração fica lenta:** com o leitor na frente, a página da biblioteca fica `hidden` e o Android dá menos CPU ao WebView do app. Os temporizadores da página caem para 1 por segundo. A lentidão continua depois do fim da rolagem.
- **Em série:** a extração para assim que o leitor abre (o card mostra "Aguardando extração") e recomeça ao fechar, na velocidade normal. Pico durante a rolagem: Rebus 361/364 MB, Phobos 409/459 MB. O pico da tabela é o da extração depois de fechar o leitor, somado ao `:pdf` ainda vivo (~90 MB).
- A rodada simultânea 1 do Rebus terminou com erro no fim do script (editado durante a rodada). Os números já estavam gravados e entram na tabela.

## Aceite
- [x] Três rodadas no Redmi com Rebus e Phobos: só extração, só rolagem e as duas juntas.
- [x] Comparação com 150 ms/página e 300 MB: simultâneo reprova nas duas metas; não é liberado.
- [x] Caminho em série implementado (`library/foreground-work.ts`) e medido em 3 rodadas por PDF.
- [x] Teto de 300 MB: não cabe nem com uma operação só. O PO trocou por limite por parte (A-094).
