# S-A5 · Armazenamento · 2026-12-07

Comparamos SQLite nativo pelo Capacitor com IndexedDB do WebView para guardar livros, anotações e caixas de OCR. No Redmi, SQLite cumpriu a meta de 100 ms para busca e filtro. IndexedDB passou no filtro e chegou a 160,4 ms na busca. OCR em lote segue para M4 (A-041).

## Método

- Redmi Note 13, Android 15, WebView 158.0.8127.92, carregando (74% a 75%). Três rodadas por banco e tamanho de livro. Cada rodada parte de um banco vazio, executa com o app na frente e apaga os dados de teste no fim.
- Cada rodada grava 200 livros de 1 ou 5 MB decimais (200 MB ou 1 GB de conteúdo serializado), 5.000 anotações em português e 300.000 caixas (50 por página de teste). Tudo sintético, sem arquivos PDF. O tamanho do `Book` é conferido em bytes antes da escrita.
- A escrita soma os tempos até a confirmação de cada transação: 1 livro, 500 notas ou 1.000 caixas por transação. A geração dos dados e a abertura do banco ficam fora. A leitura recupera um `Book` completo, o texto de uma nota ou as 50 caixas de uma página. No SQLite o livro continua dentro do banco, em partes, para limitar o tamanho das linhas devolvidas ao Android.
- Busca pela substring `girassol` (117 IDs), por varredura no IndexedDB e com `instr` no SQLite. FTS5 usa trigramas (grupos de três caracteres) para atender à mesma consulta. Filtro indexado por uma tag exata (200 IDs) nos dois bancos. O teste confere resultados, inclusive conteúdo do livro e coordenadas.
- Os tempos são medidos no JavaScript. No SQLite incluem a ponte entre o WebView e o Android. O índice de busca é construído uma vez e seu tempo é medido à parte das escritas. As leituras são feitas logo após carregar cada base, com a primeira rodada incluída na mediana.
- A primeira tentativa de SQLite transformava as partes dos livros em texto SQL no Android e foi interrompida após gravações de aproximadamente 1 s por livro de 1 MB. O comparativo definitivo liga cada parte como parâmetro SQL, com todas as partes juntas na transação do livro.

## Resultados no Redmi

Tempos em milissegundos, no formato **primeira / mediana / pior** das três rodadas.

### IndexedDB · WebView 158.0.8127.92

| Operação | Book de 1 MB | Book de 5 MB |
| --- | ---: | ---: |
| Gravar 200 livros | 2.310,6 / 5.423,2 / 5.781,2 | 6.939,8 / 7.116,3 / 7.287,9 |
| Gravar 5.000 notas | 926,2 / 948,1 / 1.040,5 | 997,8 / 1.071,5 / 1.083,4 |
| Gravar 300.000 caixas | 65.061,1 / 68.903,8 / 69.428,7 | 69.335,1 / 69.808,7 / 70.020,3 |
| Ler um livro | 3,7 / 3,7 / 3,8 | 16,8 / 16,8 / 27,5 |
| Ler uma nota | 1,5 / 2,4 / 16,9 | 7,7 / 7,7 / 9,4 |
| Ler caixas de uma página | 2,7 / 3,4 / 8,8 | 13,1 / 9,3 / 13,1 |
| Buscar texto por varredura | 127,0 / 127,0 / 135,4 | 160,4 / 134,7 / 160,4 |
| Filtrar por tag | 10,9 / 5,5 / 10,9 | 4,7 / 4,4 / 4,7 |

O filtro passou em todas as rodadas. A busca por varredura passou de 100 ms nos dois cenários. IndexedDB oferece índices por chave e não inclui FTS5. Para atingir a meta de busca, esse caminho precisaria testar um índice textual mantido pelo app.

### SQLite · versão nativa 3.53.3

| Operação | Book de 1 MB | Book de 5 MB |
| --- | ---: | ---: |
| Gravar 200 livros | 44.806,9 / 42.775,8 / 44.806,9 | 194.408,4 / 193.996,8 / 194.408,4 |
| Gravar 5.000 notas | 2.099,7 / 1.172,2 / 2.099,7 | 1.161,2 / 1.163,0 / 1.166,1 |
| Gravar 300.000 caixas | 27.567,5 / 24.224,5 / 27.567,5 | 24.320,6 / 24.934,6 / 25.051,2 |
| Ler um livro | 161,0 / 155,4 / 161,0 | 637,2 / 635,4 / 637,2 |
| Ler uma nota | 40,7 / 40,7 / 51,9 | 142,9 / 142,9 / 150,1 |
| Ler caixas de uma página | 7,7 / 7,2 / 7,7 | 7,0 / 7,0 / 7,1 |
| Buscar texto com `instr` | 11,5 / 11,5 / 13,3 | 9,8 / 9,5 / 9,8 |
| Buscar texto com FTS5 | 5,7 / 5,7 / 6,5 | 5,6 / 5,2 / 5,6 |
| Construir o índice FTS5 | 305,2 / 151,7 / 305,2 | 173,4 / 154,2 / 173,4 |
| Filtrar por tag | 6,5 / 6,5 / 8,2 | 7,4 / 5,5 / 7,4 |

O plugin compilou com FTS5, criou uma tabela de trigramas e devolveu os mesmos 117 IDs da busca por varredura em todas as rodadas. A busca e o filtro ficaram abaixo de 100 ms nas seis rodadas. A leitura de uma nota foi medida logo após a leitura do livro inteiro e chegou a 150,1 ms. Esse resultado pede uma medição isolada antes de atribuir a demora à consulta da nota.

## Licença, versão e manutenção

- **SQLite.** `@capacitor-community/sqlite` **8.1.1**, MIT, 2.034.996 bytes descompactado no npm, versão publicada em 2026-08-06. O pacote declara Capacitor ≥ 8 e foi compilado com Capacitor 9.0.0 (MIT). O Android usa `sqlcipher-android` **4.17.0**, licença do tipo BSD e 4.007.507 bytes no pacote Android (AAR). A medição usa banco sem criptografia. O caminho testado roda no Android pela ponte, dentro de uma página do WebView. [Release](https://github.com/capacitor-community/sqlite/releases/tag/v8.1.1) · [Licença do plugin](https://github.com/capacitor-community/sqlite/blob/v8.1.1/LICENSE) · [Licença do SQLCipher](https://github.com/sqlcipher/sqlcipher-android/blob/v4.17.0/LICENSE)
- **IndexedDB.** API do WebView, sem dependência npm nem tamanho adicional de biblioteca. A versão medida é a do WebView Chromium 158.0.8127.92, mantido via atualização do Android System WebView. O espaço e a retenção seguem a política do WebView para a origem do app. [Política de armazenamento](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)
- Ferramentas do protótipo reutilizadas de A-034, com versões fixas: Capacitor Core, Android e CLI **9.0.0** e Vite **8.4.1** (MIT). O arquivo de versões do protótipo é independente do projeto principal.

## Reproduzir

No PowerShell, a partir da raiz do PagePace, com Java 21, Android SDK e Redmi conectado:

```powershell
Set-Location apps/spikes/s-a5-banco
pnpm.cmd install --ignore-workspace --frozen-lockfile
pnpm.cmd run build
pnpm.cmd exec cap add android
pnpm.cmd exec cap sync android
Set-Location android
.\gradlew.bat assembleDebug
adb install -r app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n com.pagepace.sa5/.MainActivity
```

A linha `cap add android` só é necessária na primeira vez. Deixe o Redmi carregando, com pelo menos 50% de bateria e o app aberto. Toque em **Medir armazenamento**. A tela mostra as rodadas, a versão real do SQLite, o resultado da criação da tabela FTS5 e os tempos em JSON (formato de dados estruturados).

## Limites

A carga é sintética, com texto repetido nos livros e nas notas. O texto repetido facilita a compressão e pode favorecer a escrita no IndexedDB em relação a um acervo real. A busca mede uma única substring em 5.000 anotações e o filtro usa uma única tag, sem paginação ou combinação de filtros. As leituras medem recuperação dos dados, sem desenhar a tela. O teste não mede espaço final, recuperação após perda de energia ou persistência após reinstalar o app.

## Decisão aceita em 2026-12-07

- O PO confirmou a opção 1A (A-031). Usar SQLite para metadados da biblioteca, tags, anotações, posições e caixas de OCR. A busca simples já cumpre a meta com 5.000 notas. FTS5 fica disponível se houver necessidade de busca mais rica ou se o volume crescer. Se adotado, manter o índice atualizado na mesma transação das notas.
- Manter o conteúdo completo do `Book` em cache local. No SQLite testado, ler 5 MB pela ponte chegou a 637,2 ms e gravar 200 livros desse tamanho levou cerca de 194 s. O caminho de leitura pelo cache ainda precisa ser medido.
- IndexedDB é uma alternativa sem plugin. Para escolhê-lo como banco dos dados pesquisáveis, o próximo passo seria implementar e medir um índice de texto no próprio WebView.
