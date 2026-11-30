# Arquitetura do app (rascunho)

> **Rascunho.** Será detalhada no M0 do app, depois dos spikes.

## Camadas
```
Leitura padrão (A-017)
PDF ──► PDF.js em Web Worker ──► Leitor padrão (páginas do PDF, rolagem vertical)
                                      └─ seleção nativa + barra Destacar/Nota/Dinâmico

Leitura dinâmica e o resto
PDF ──► @pagepace/extractor ──► Book (+ Overlay do usuário)
                                        │
        ┌───────────────────────────────┼──────────────────────────┐
        ▼                               ▼                          ▼
  Motor de leitura dinâmica       Paginador (reflow)          Motor de TTS
  (trecho + ritmo + render;        só para "Páginas"          (adaptador por
   Dinâmico por trecho a partir    da leitura dinâmica         plataforma)
   da seleção, sem Book)                  │                          │
        └──────────────► UI (componentes) ◄─┴────────────────────────┘
                              │                  │
                              ▼                  ▼
        Anotações ancoradas no PDF      Armazenamento local
        (Annotation: página +           — PROPOSTA: SQLite
         retângulos + texto citado)       (a confirmar no spike S-A5)
```

## Princípios
1. **Núcleo sem UI** em TypeScript puro: extrator, segmentador, motores de leitura, paginador, âncoras. Testável sem tela.
2. **O PDF também alimenta o leitor padrão:** o PDF original vai direto ao modo padrão (PDF.js em Web Worker, A-017); o `Book` extraído alimenta a leitura dinâmica, o Dinâmico por trecho e as Notas (A-017, A-028 — ADR-113).
3. **Motores de leitura plugáveis:** cada modo da leitura dinâmica implementa três estratégias: *chunker* (frase/parágrafo/página), *pacer* (ritmo: WPM, pesos por tamanho/pontuação, ORP) e *renderer* (palavra por palavra, pacer-fade, contexto PC).
4. **Posição e âncoras:** no dinâmico, posição = `(blockId, wordIndex)`; na leitura padrão, posição = página + posição na página (A-029). Anotação ancorada **no PDF** = `Annotation` (página, retângulos normalizados, texto citado, A-019); `Anchor` do esquema continua para o leitor dinâmico.
5. **Armazenamento atrás de interface:** biblioteca, tags, `Book` em cache, overlay, posições, marcações, anotações, configurações, caixas de OCR. **PROPOSTA: SQLite** (A-031), a confirmar no spike S-A5 no Redmi. Salvamento imediato de anotações.
6. **Adaptadores de plataforma:** arquivos, TTS, compartilhamento. Capacitor no Android; web no PC.
7. **Paginador próprio:** gera as páginas do PagePace para "Páginas" da leitura dinâmica, com referência à página original; **não** é mais o modo normal (A-017).
8. **Temas por tokens de design:** Dia, Tarde, Noite e Meia-noite (A-023).
9. **Desempenho:** Web Workers para extração, paginação e render do PDF (A-021); renderização palavra a palavra com mínimo de reflow de layout.

## Spikes do app (M0)
S-A1 desempenho de render palavra a palavra no Android de entrada (alvo: 60 fps estáveis até ~1000 ppm) · S-A2 Capacitor + PDF.js/extração em WebView (memória) · S-A3 TTS: eventos por palavra, voz offline, Piper/Kokoro · S-A4 PWA vs app local no PC · S-A5 armazenamento (SQLite proposto por A-031 vs IndexedDB) · S-A6 paginação de reflow para "Páginas" da leitura dinâmica com bom ritmo visual · S-A7 render e seleção do PDF.js no Redmi (memória, só páginas visíveis) · S-A8 OCR por página no aparelho (progresso e cancelamento).
