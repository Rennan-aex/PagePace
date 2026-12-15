# M4-T01: serviço de primeiro plano do spike

A pasta `android/` dos spikes é gerada e fica fora do git. Para repetir a M4-T01:

1. Copie `OcrService.java` para `android/app/src/main/java/com/pagepace/sa6/`.
2. No `android/app/src/main/AndroidManifest.xml`, dentro de `<application>`:
   `<service android:name=".OcrService" android:exported="true" android:foregroundServiceType="dataSync" />`
   e, junto das permissões, `FOREGROUND_SERVICE` e `FOREGROUND_SERVICE_DATA_SYNC`.
   O `exported="true"` existe só para o `adb shell am start-foreground-service` da medição.
3. `pnpm build`, `npx cap sync android`, `gradlew assembleDebug`, `adb install -r`, e
   `adb shell appops set com.pagepace.sa6 MANAGE_EXTERNAL_STORAGE allow`.
4. PDFs em `/sdcard/Documents/PagePace/` (n5-pt-astrofisica, n5-en-newton, n3-pt-scielo-wittgenstein).
5. Rodadas: `node scripts/m4t01-book.mjs` (uso no topo do arquivo).
