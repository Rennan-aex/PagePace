# Spike do OCR nativo (M4-T01b)

Tesseract4Android num serviço Kotlin, sem WebView. Relatório: `docs/app/spikes/M4-T01b-ocr-nativo.md`.

1. Modelos: copie `s-a6-ocr/public/ocr/{por,eng}.traineddata` (gerados por `prepare-ocr-assets.mjs`)
   para `app/src/main/assets/tessdata/` (pasta fora do git).
2. `gradlew.bat assembleOmpDebug` (ou `assembleSingleDebug`), `adb install -r` do APK em `app/build/outputs/apk/`.
3. `adb shell appops set com.pagepace.m4native.omp MANAGE_EXTERNAL_STORAGE allow` e
   `adb shell pm grant com.pagepace.m4native.omp android.permission.POST_NOTIFICATIONS`.
4. PDF em `/sdcard/Documents/PagePace/n5-pt-astrofisica.pdf`.
5. Rodada: `node scripts/run.mjs omp <nome> 1 319 0.1` (uso no topo do arquivo). Saída em
   `$M4NATIVE_OUT` (padrão: pasta temporária), com texto de livro: nunca commitar.
6. Pelo ícone **OCR teste** (sem adb), o app roda o livro inteiro como rodada `po`; o log fica em
   `/sdcard/Android/data/com.pagepace.m4native.omp/files/po.jsonl`.
