# Base Android do PagePace

No PowerShell, na raiz do repositório, com Node e pnpm do projeto, JDK 21 e Android SDK 37 instalados:

```powershell
pnpm install --frozen-lockfile
pnpm --filter @pagepace/reader android:sync
Set-Location apps/reader/android
.\gradlew.bat :app:assembleDebug
adb install -r .\app\build\outputs\apk\debug\app-debug.apk
```

`android:sync` empacota a interface e gera os recursos do Android a partir do catálogo e dos tokens. No Redmi, ative o modo avião, confira se o Wi-Fi está desligado e abra o PagePace. Toque em Dia, Tarde, Noite e Meia-noite. Cada toque muda o fundo e marca a opção escolhida. Ao fechar e reabrir, a última escolha permanece.
