# S-A8 — Integração no Android

## Montagem

Sonda isolada em `apps/spikes/s-a8-android/`, com WebView, ponte Android e biblioteca de teste. O alvo é o mesmo SDK 37 do protótipo nativo S-A3. A rodada usou o Redmi com Android 15 e navegação por gestos. A sonda reaproveita a versão e os modelos de OCR do S-A6. O teste de OCR usa 12 imagens sintéticas iguais de 1.200 × 1.500, com texto conhecido, e exige reconhecer a frase em cada imagem. Para os arquivos foi usado o PDF público de Wittgenstein já presente no corpus.

Na raiz do PagePace, com o Redmi conectado, rode no PowerShell:

```powershell
pnpm --dir apps/spikes/s-a6-ocr install --frozen-lockfile
pnpm --dir apps/spikes/s-a6-ocr assets
.\apps\spikes\s-a3-kotlin\gradlew.bat -p apps/spikes/s-a8-android :app:assembleDebug
adb install -r apps/spikes/s-a8-android/app/build/outputs/apk/debug/app-debug.apk
adb shell pm grant com.pagepace.sa8 android.permission.POST_NOTIFICATIONS
adb shell mkdir -p /sdcard/Documents/PagePace-SA8
adb push corpus/vendored/n3-pt-scielo-wittgenstein.pdf /sdcard/Documents/PagePace-SA8/PagePace-SA8.pdf
adb shell am start -n com.pagepace.sa8/.ProbeActivity
```

O instalador deve informar `Success` e o celular deve abrir **PagePace S-A8**. Para acompanhar os resultados, rode `adb logcat -s PagePaceSA8:I` na mesma pasta e use Ctrl+C para encerrar.

## Borda, voltar e barras

- **Borda direita (a), testada e reprovada no Redmi.** No mesmo arraste de 350 ms, iniciado sobre a alça a cerca de 16 dp da borda, o sistema voltou ao painel com `touch-action: none` em CSS e repetiu o comportamento com a exclusão Android ativa. O teste repetiu o resultado com início a 2 dp da borda e com o retângulo registrado tanto no WebView quanto no contêiner. No contêiner, a sonda registrou uma faixa de 48 × 56 dp. O arraste a cerca de 29 dp da borda chegou ao WebView. Revalidar com dedo no visualizador Kotlin antes de fixar a posição e a área de toque da alça.
- **Voltar (b), testado.** Com tela cheia, Voltar restaurou a barra e manteve o leitor aberto. O segundo Voltar retornou para as importações de teste. Na raiz, Voltar fechou a sonda. O manifesto habilita o retorno do Android para entregar o gesto ao app.
- **Barras (c), testadas em parte.** A barra de status passou de visível para oculta e voltou a aparecer ao sair da tela cheia. O Redmi estava com navegação por gestos e barra de navegação já oculta. A alternância visual da barra inferior em modo de três botões fica sem teste.

## Recebimento e armazenamento

- **Abrir e compartilhar (d), testados por comando e no celular.** O Android resolveu os dois destinos `VIEW` e `SEND` para a sonda. `VIEW` abriu com o processo encerrado, `SEND` chegou com a sonda aberta. A biblioteca de teste manteve entradas para ambos e devolveu os mesmos 596.315 bytes e a mesma soma SHA-256 do original. O teste por comando usou o acesso já concedido pelo seletor. Na conferência manual, o PO confirmou que **Abrir com** e **Compartilhar** funcionaram no Redmi.
- **Seletor e acesso durável (e), testados.** Selecionei pelo explorador do Android em **Redmi Note 13 → Documents → PagePace-SA8**. A cópia e a referência leram os mesmos 596.315 bytes após encerrar o processo, com o mesmo SHA-256. Renomear o original tornou a referência indisponível e a cópia continuou legível. A referência voltou a abrir quando restaurei o nome. Para este arquivo, a cópia usa mais 596.315 bytes em dados privados. A referência grava o endereço e a autorização. A decisão do destino continua em M0-D3.

## Voz e OCR em segundo plano

- **Voz (f).** O WebView informou que a API Web Speech estava indisponível. O motor Android declarou a voz `pt-BR-language` sem necessidade de rede e enviou cinco intervalos (`0–4`, `5–12`, `13–16`, `17–20`, `21–26`), além do início e do fim. O PO confirmou os resultados no Redmi. A opção Web ficou indisponível, como esperado, e a voz padrão do Android disse «Cada palavra tem seu tempo». A reprodução em modo avião fica sem verificação. O próprio motor precisa fornecer os tempos para que o Android entregue os eventos. [Android — eventos por intervalo](https://developer.android.com/reference/android/speech/tts/UtteranceProgressListener.html).
- **OCR (g).** Após a terceira imagem, a sonda saiu para a tela inicial por cerca de 32 s. Sem serviço, terminaram **2 imagens** em segundo plano, em **12,1 s e 18,7 s**. Com serviço de primeiro plano (`dataSync`) confirmado pelo Android, terminaram **4 imagens**, em **6,0 s, 6,0 s, 6,0 s e 10,0 s**. As primeiras três imagens da comparação levaram entre **5,8 s e 6,6 s** com a sonda visível. Na repetição final com serviço, também terminaram quatro imagens em segundo plano, **12 de 12** no total e o serviço encerrou ao concluir. O serviço acompanha o OCR em WASM no WebView. Testes de longa duração, encerramento pelo sistema, retomada persistente e execução de um livro real ficam para M4. Para apps que visam Android 15 ou superior, `dataSync` tem limite de tempo em segundo plano. [Tipos de serviço Android](https://developer.android.com/develop/background-work/services/fgs/service-types) · [Limites de tempo do Android](https://developer.android.com/develop/background-work/services/fgs/timeout).

## Estimativa para A-033

Os números representam Kotlin próprio estimado para integrar cada função no app. Manifesto Android, código TypeScript, testes e implementação dos plugins oficiais ficam fora da contagem.

| Item | Kotlin próprio | Integração |
|---|---:|---|
| (a) Exclusão de borda | 20–35 linhas | Estimativa para registrar e liberar a área estreita com `setSystemGestureExclusionRects` no componente Kotlin do PDF. A proteção ainda precisa passar no visualizador. |
| (b) Voltar | 0 linhas | Tratar em TypeScript pelo evento `backButton` do plugin App, com a opção de retorno do Android habilitada no manifesto. |
| (c) Barras e tela cheia | 0 linhas | Usar `SystemBars.hide/show` do Capacitor e as margens de segurança em CSS. A sonda usa a API Android equivalente. |
| (d) Abrir e compartilhar | 35–60 linhas | Manifesto XML declara os dois destinos. Ponte captura `VIEW` e `SEND`, incluindo início a frio, e entrega o arquivo à importação em TypeScript. |
| (e) Seletor e permissão persistente | 35–65 linhas | Ponte para `ACTION_OPEN_DOCUMENT`, permissão durável e leitura do endereço `content://`. Escolha entre copiar e referenciar em M0-D3. |
| (f) Voz com tempos por palavra | 45–70 linhas | Ponte para `TextToSpeech` e `onRangeStart`, se essa via for escolhida em M0-D2. O destaque e o avanço do leitor ficam em TypeScript. |
| (g) Serviço para OCR | 45–75 linhas | Serviço de primeiro plano com notificação, início com o app visível e encerramento. Implementação de fila durável, retomada ou eventual troca de motor fica para M4. |

Referências das APIs: [Exclusão de gestos](https://developer.android.com/reference/android/view/WindowInsets.html#getSystemGestureInsets()) · [Capacitor App](https://capacitorjs.com/docs/v8/apis/app) · [Capacitor System Bars](https://capacitorjs.com/docs/v8/apis/system-bars), também presente no Capacitor 9 do S-A1 · [Seletor e permissão de leitura](https://developer.android.com/training/data-storage/shared/documents-files).

## Como repetir a conferência no celular

1. Em **Arquivos → armazenamento interno → Documentos → PagePace-SA8**, abra `PagePace-SA8.pdf`. Se outro leitor abrir por padrão, use **Abrir com** no menu do arquivo. Escolha **PagePace S-A8**. A tela deve mostrar **Abrir com · Arquivo disponível**.
2. No mesmo arquivo, toque em **Compartilhar** e escolha **PagePace S-A8**. A tela deve mostrar **Compartilhar · Arquivo disponível**. Compare as duas somas SHA-256 (a sequência que identifica o conteúdo). Elas devem ser iguais.
3. Em **PagePace S-A8**, toque em **Ouvir pela Web** e depois em **Ouvir pelo Android**. No Redmi, a primeira opção informou `web tts unavailable`. Na segunda, confira se ouve “Cada palavra tem seu tempo.” e se aparecem cinco linhas `range`, uma por palavra. Se houver diferença, anote qual opção, o que ouviu e a mensagem visível.
