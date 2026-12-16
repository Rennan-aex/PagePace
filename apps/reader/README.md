# App de leitura do PagePace (Android)

O app do PagePace para Android: biblioteca com importação e título, leitura padrão do PDF original num visualizador nativo em Kotlin (`android/app/src/main/java/com/pagepace/reader/pdf/`), leitor dinâmico, destaques e notas, e correção do texto extraído. A interface é HTML, CSS e TypeScript (`src/`), montada pelo Vite e empacotada pelo Capacitor; os dados ficam no SQLite (`@capacitor-community/sqlite`) e o extrator roda num Web Worker com pdf.js. PDF escaneado passa sozinho pelo OCR nativo (Tesseract num serviço Kotlin, `android/app/src/main/java/com/pagepace/reader/ocr/`), que segue com o app fechado e grava página por página; os modelos `por`/`eng` entram no APK pelo `scripts/prepare-tessdata.mjs`, chamado no `android:sync`. Ainda faltam os controles e a seleção do OCR (M4), o programa para Windows (M5) e a voz (M6). Resumo completo no [README da raiz](../../README.pt-BR.md#-o-app).

## Montar e instalar

No PowerShell, na raiz do repositório, com Node e pnpm do projeto, JDK 21 e Android SDK 37 instalados:

```powershell
pnpm install --frozen-lockfile
pnpm --filter @pagepace/reader android:sync
Set-Location apps/reader/android
.\gradlew.bat :app:assembleDebug
adb install -r .\app\build\outputs\apk\debug\app-debug.apk
```

`android:sync` empacota a interface e gera os recursos do Android a partir do catálogo e dos tokens. No Redmi, ative o modo avião, confira se o Wi-Fi está desligado e abra o PagePace. Toque em Dia, Tarde, Noite e Meia-noite. Cada toque muda o fundo e marca a opção escolhida. Ao fechar e reabrir, a última escolha permanece.

## Teste do leitor de PDF (M3-T01)

O teste roda no processo do leitor (`:pdf`) e não apaga dados do app. Sem argumentos, ele gera um PDF de 12 páginas, testa abertura, pinça até 4×, toque duplo, barra de cima, campo da página, recriação da tela e PDF danificado, e apaga os arquivos que criou. Sem argumentos ele também testa a seleção (M3-T02) num segundo PDF gerado: pressão longa sobre "line", destaque em 1×, 4× e após rolar, Copiar, Voltar e o botão Dinâmico da barra de baixo; depois o seletor de destaque, o diálogo da nota e as marcas salvas desenhadas ao reabrir (M3-T03). Por fim, o balão do trecho (Editar e Pronto, Excluir com Desfazer, exclusão enviada após 5 s), o ⋮ Destaques com a posição e o "Ir para o trecho" que centraliza e pisca (M3-T04). No Android 14 ou anterior, confere que nada é selecionado (`selection=unsupported`). Checklists visuais: `tests/manual/m3-t02-selection-checklist.md` e `tests/manual/m3-t03-annotations-checklist.md` e `tests/manual/m3-t04-notes-checklist.md`.

```powershell
Set-Location apps/reader/android
.\gradlew.bat :app:assembleDebug :app:assembleDebugAndroidTest :app:testDebugUnitTest
adb install -r .\app\build\outputs\apk\debug\app-debug.apk
adb install -r .\app\build\outputs\apk\androidTest\debug\app-debug-androidTest.apk
adb shell am instrument -w com.pagepace.reader.test/com.pagepace.reader.pdf.PdfViewerTest
```

A saída deve começar com `PASS`. Para um PDF do corpus, copie-o para `files/pdfs` com um nome começado por `m3-t01-` e passe `-e file <nome>`; `-e scroll true` rola até a última página e mede a memória (critério da fase: até 500 MB com o escaneado).

```powershell
adb push ..\..\..\corpus\public\n2-en-arxiv-phobos.pdf /data/local/tmp/m3-t01-phobos.pdf
adb shell "run-as com.pagepace.reader sh -c 'cat /data/local/tmp/m3-t01-phobos.pdf > files/pdfs/m3-t01-phobos.pdf'"
adb shell am instrument -w -e file m3-t01-phobos.pdf com.pagepace.reader.test/com.pagepace.reader.pdf.PdfViewerTest
adb shell run-as com.pagepace.reader rm files/pdfs/m3-t01-phobos.pdf
adb shell rm /data/local/tmp/m3-t01-phobos.pdf
```

Para conferir as linhas que "Ver original" sublinha, sem abrir tela, passe também a caixa do bloco (`origin.bbox`, página de base 0): `-e passage "6,56.69,431.95,555.3,473.75"`. A saída diz `lines=N` e as linhas em pontos.

Para olhar marcas e sublinhado na tela, use `-e show <página>` com `-e file`, `-e marks <json no aparelho>` (lista de `Annotation`) e `-e seconds N`: o leitor fica aberto N segundos para print (`-e passage` também vale). A saída diz `rows=` e `baselines=` de cada linha.

Em build de depuração, `adb logcat -s PdfViewer:I` mostra `openMs`, o tempo entre o toque em "Leitura padrão" e a primeira página nítida.

## Rolagem com extração ao mesmo tempo (M3-T06)

A extração só roda com a biblioteca na tela (A-093): ao abrir o PDF ela para ("Aguardando extração") e recomeça ao voltar. Para repetir a medição, monte uma instalação separada (o app do dia a dia fica intocado) com um script de init do Gradle que põe `applicationIdSuffix = '.m3t06'` no build de depuração, rode `android:sync` e `assembleDebug` com `--init-script`, instale o APK e copie Rebus e Phobos para `files/pdfs/<sha-256>.pdf` (`run-as com.pagepace.reader.m3t06`). Abra o app, encaminhe o DevTools (`adb forward tcp:9341 localabstract:webview_devtools_remote_<pid>`) e cadastre os dois livros. No Git Bash, em `scripts/concurrency`:

```bash
node seed.cjs 9341
for r in 1 2 3; do for pdf in rebus phobos; do for sc in E S C Z; do ./round.sh $pdf $sc $r out; done; done; done
node analyze.cjs out
```

`E` é só extração, `S` só rolagem, `C` as duas juntas e `Z` o caminho em série. O script mexe na tela do celular: deixe-o livre durante as rodadas. No fim, `adb uninstall com.pagepace.reader.m3t06`. Resultados em `docs/app/spikes/M3-T06-concorrencia.md`.
