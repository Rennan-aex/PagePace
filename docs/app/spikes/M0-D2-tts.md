# M0-D2 — Voz no Android

Em 2026-12-08, o PO escolheu 1B: comparar a voz padrão do Android com um motor local antes de escolher a voz do app (A-054).

## Comparação

| Opção | Português e uso sem rede | Sincronia por palavra | Custo e evidência |
|---|---|---|---|
| Voz padrão do Android | `pt-BR-language` leu a frase no Redmi e informou que dispensa a rede. A rodada da S-A8 não incluiu modo avião. | `onRangeStart` informou cinco intervalos, um por palavra. A entrega depende do motor instalado. | A ponte usa o motor do aparelho, sem modelo incluído no app. [S-A8(f)](S-A8-integracao.md) · [Android](https://developer.android.com/reference/android/speech/tts/UtteranceProgressListener.html#onRangeStart(java.lang.String,int,int,int)) |
| Web Speech no WebView | A API estava indisponível no Redmi. | Indisponível no teste. | [S-A8(f)](S-A8-integracao.md) |
| Kokoro-82M via MediaPipe | Modelo local com vozes `pf_dora`, `pm_alex` e `pm_santa` em português do Brasil. | O pacote documenta tempos e limites de caracteres por palavra. O destaque precisará acompanhar o relógio da reprodução. | O pacote GPU tem cerca de 295 MB. Modelo e bibliotecas declarados Apache 2.0. Há suporte documentado para Android nativo e Web, com execução na WebView do Redmi a confirmar se essa via for avaliada. [MediaPipe](https://developers.google.com/edge/mediapipe/solutions/audio/text_to_speech) · [Ficha do modelo](https://huggingface.co/litert-community/Kokoro-82M) |
| Piper atual | Oferece voz local, com licença a verificar por voz. | Sem medição no Redmi. | O motor mantido usa GPL-3.0-or-later, vedada para dependências do PagePace. O motor original MIT foi arquivado. [Licença atual](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/LICENSING.md) · [Repositório original](https://github.com/rhasspy/piper) |

## Rodada comparativa no Redmi

1. Usar a voz padrão com a sonda da S-A8 e `pf_dora` com o exemplo oficial do MediaPipe. Fixar 1×, preparar os modelos e repetir em modo avião com Wi-Fi desligado. Conferir se ambas leem a frase de referência «Cada palavra tem seu tempo.» e um trecho original mais longo com acentos, números e pontuação. [Exemplo Android](https://github.com/google-ai-edge/mediapipe-samples/tree/main/examples/text_to_speech/android)
2. Registrar quantas palavras recebem intervalos válidos e se o destaque coincide com a palavra ouvida. No Android, observar os eventos do motor. No Kokoro, conferir os limites no texto e os tempos em relação ao áudio reproduzido. Incluir um teste de pausa e retomada do áudio.
3. Medir em três execuções o tempo do pedido ao primeiro áudio e o pico de memória. Registrar tamanho em disco e se a leitura faz pausas enquanto prepara o trecho seguinte. Pedir ao PO que compare clareza e naturalidade em português antes da escolha final.
