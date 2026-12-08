# M0-D3 · Destino do PDF importado

**2026-12-08 · Pergunta 13 respondida.** O PO escolheu 1A, guardar uma cópia no PagePace (A-056).

## Espaço

| Acervo de PDFs de 10 MB cada | A · Cópias extras | B · Cópias extras |
|---|---:|---:|
| 1 livro | 10 MB | 0 MB |
| 100 livros | 1 GB | 0 MB |
| 1.000 livros | 10 GB | 0 MB |

A conta multiplica o número de livros pelo tamanho do PDF, em unidades decimais. Com 1.000 originais locais mantidos no aparelho, são cerca de 20 GB de PDFs com cópia ou 10 GB com vínculo. As duas opções ainda usam espaço para os dados da biblioteca e o conteúdo extraído do livro (S-A5, A-031). O teste do S-A5 usou dados sintéticos e não mediu o tamanho final do acervo. [Relatório S-A5](S-A5-armazenamento.md)

## A · Guardar uma cópia no PagePace

Depois de concluir a cópia na pasta permanente do app, o PDF abre sem rede e sem depender da permissão, da localização ou da existência do original. Desinstalar o app ou limpar seus dados remove a cópia interna. Reabrir depois disso exige recuperar o original ou outra cópia. [Armazenamento do Android](https://developer.android.com/training/data-storage/app-specific)

A importação precisa de espaço livre para o PDF e os dados gerados. Se faltar espaço ou a gravação for interrompida, a proposta é avisar, descartar a cópia parcial e só adicionar o livro à biblioteca após a cópia completa. A entrada original fica disponível onde o usuário a guardou.

## B · Manter o vínculo com o original

O PagePace guardaria o endereço do arquivo e uma permissão de leitura que, quando oferecida, pode durar após reiniciar o Android. O vínculo pode falhar se o arquivo mudar de lugar, for apagado, tiver a permissão revogada ou estiver em um serviço indisponível. Um original na nuvem pode depender de rede para abrir. S-A8(e) estimou a integração. Ainda falta validar a permissão persistente no aparelho pelos caminhos de entrada, inclusive arquivos recebidos por compartilhamento. [Relatório S-A8](S-A8-integracao.md) · [Permissões de arquivos no Android](https://developer.android.com/training/data-storage/shared/documents-files#persist-permissions)

Se perder acesso, a proposta é manter a entrada, as anotações e a posição e pedir que o usuário selecione o mesmo PDF novamente. Se o arquivo foi apagado, é preciso recuperá-lo ou encontrar uma cópia. O vínculo economiza o espaço da duplicação, mas a abertura ainda pode exigir espaço para dados extraídos ou temporários.

## Decisão

**1A, guardar uma cópia.** Ela permite retomar a leitura das páginas originais mesmo quando o arquivo de origem some ou perde a permissão. Os 10 GB extras são uma estimativa para o acervo do exemplo. Na implementação, validar a abertura depois de mover ou apagar o original e conferir que falta de espaço e gravação interrompida deixam a biblioteca sem uma entrada incompleta.

A pausa com contexto e a trilha interativa seguem no M2. A decisão sobre reconhecimento de texto em várias páginas (OCR em lote) segue no M4.
