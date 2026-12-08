# M0-D2 — Voz no Android

Em 2026-12-08, o PO escolheu a opção 1B para comparar a voz padrão do Android com um motor local antes de escolher a voz do app (A-054).

## Comparação

| Opção | Português e uso sem rede | Sincronia por palavra | Custo e evidência |
|---|---|---|---|
| Voz padrão do Android | `pt-BR-language` leu a frase no Redmi e informou que dispensa a rede. A rodada da S-A8 não incluiu modo avião. | `onRangeStart` informou cinco intervalos, um por palavra. A entrega depende do motor instalado. | A ponte usa o motor do aparelho, sem modelo incluído no app. [S-A8(f)](S-A8-integracao.md) · [Android](https://developer.android.com/reference/android/speech/tts/UtteranceProgressListener.html#onRangeStart(java.lang.String,int,int,int)) |
| Web Speech no WebView | A API estava indisponível no Redmi. | Indisponível no teste. | [S-A8(f)](S-A8-integracao.md) |
| Kokoro-82M via MediaPipe | Modelo local com vozes `pf_dora`, `pm_alex` e `pm_santa` em português do Brasil. | O pacote documenta tempos e limites de caracteres por palavra. O destaque precisará acompanhar o relógio da reprodução. | O pacote GPU tem cerca de 295 MB. Modelo e bibliotecas declarados Apache 2.0. Há suporte documentado para Android nativo e Web, com execução na WebView do Redmi a confirmar se essa via for avaliada. [MediaPipe](https://developers.google.com/edge/mediapipe/solutions/audio/text_to_speech) · [Ficha do modelo](https://huggingface.co/litert-community/Kokoro-82M) |
| Piper atual | Oferece voz local, com licença a verificar por voz. | Sem medição no Redmi. | O motor mantido usa GPL-3.0-or-later, vedada para dependências do PagePace. O motor original MIT foi arquivado. [Licença atual](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/LICENSING.md) · [Repositório original](https://github.com/rhasspy/piper) |

## Rodada comparativa no Redmi (2026-12-08)

Sonda Android temporária, Android 15, MediaPipe Tasks Audio 1.3.0. A voz do sistema foi `pt-BR-language`. O Kokoro usou `pf_dora` e os pacotes oficiais de CPU e GPU. Os tamanhos dos modelos no disco foram 294,8 MB cada. A rodada principal foi em modo avião com Wi-Fi desligado, com os modelos já no aparelho. A configuração de rede foi restaurada depois.

| Medida | Voz padrão do Android | Kokoro · processador |
|---|---|---|
| Frase curta, «Cada palavra tem seu tempo.» | 5/5 intervalos em cada uma das três rodadas. O evento de início saiu entre 1,78 e 2,45 s (mediana de 2,11 s). | 5/5 intervalos em cada uma das três rodadas. Do pedido à reprodução foram 18,29 a 18,89 s (mediana de 18,29 s), após 1,44 a 2,40 s para carregar o motor. |
| Trecho longo, com acento e número | 16 intervalos para 17 palavras no texto. `8 horas` saiu em um intervalo. O início foi reportado em 2,45 s. | 17 intervalos para 17 palavras. A reprodução começou em 36,36 s, após 1,40 s para carregar o motor. |
| Maior memória observada (PSS) | Cerca de 81 MiB da sonda e 184 MiB do serviço de voz durante reprodução, com picos amostrados separadamente. | Cerca de 971 MiB da sonda, na primeira rodada da frase curta. |

O Android informou o início pelo evento `onStart`. O Kokoro foi medido pelo avanço do áudio na reprodução. São sinais diferentes. Os 17 intervalos do Kokoro 1.3.0 no trecho com acentos corresponderam ao texto quando interpretados como posições em bytes UTF-8. Para destacar no leitor TypeScript seria preciso convertê-los para UTF-16. Alguns intervalos incluem a pontuação junto da palavra. Após o comando de pausa do Kokoro, a posição avançou 40 ms e voltou a avançar após retomar. A sincronia visual do destaque e a reprodução contínua de trechos subsequentes ainda precisam de teste no leitor.

Na variante gráfica, a primeira inicialização caiu no OpenGL e falhou. Liberar `libOpenCL.so` como biblioteca opcional da sonda permitiu inicializar em 15,45 s e iniciar a leitura da frase curta após mais 20,90 s, com 5/5 intervalos e pelo menos 414 MiB de memória amostrada. Essa tentativa foi feita com a rede ligada.

As medições favorecem começar com a voz do Android. Ela funcionou sem rede, começou a falar mais cedo e dispensa incluir o modelo de voz no app. O destaque deve usar os intervalos enviados pelo motor, inclusive quando agrupam palavras. O Kokoro gerou voz localmente e exigiu mais espera, memória e armazenamento nesta rodada. A escolha do motor segue com o PO.

## Roteiro para repetir

1. Usar a voz padrão com a sonda da S-A8 e `pf_dora` com o exemplo oficial do MediaPipe. Fixar 1×, preparar os modelos e repetir em modo avião com Wi-Fi desligado. Conferir se ambas leem a frase de referência «Cada palavra tem seu tempo.» e um trecho original mais longo com acentos, números e pontuação. [Exemplo Android](https://github.com/google-ai-edge/mediapipe-samples/tree/main/examples/text_to_speech/android)
2. Registrar quantas palavras recebem intervalos válidos e se o destaque coincide com a palavra ouvida. No Android, observar os eventos do motor. No Kokoro, conferir os limites no texto e os tempos em relação ao áudio reproduzido. Incluir um teste de pausa e retomada do áudio.
3. Medir em três execuções o tempo do pedido ao primeiro áudio e o pico de memória. Registrar tamanho em disco e se a leitura faz pausas enquanto prepara o trecho seguinte. Pedir ao PO que compare clareza e naturalidade em português antes da escolha final.
