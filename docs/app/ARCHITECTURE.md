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

## Linguagens e fronteiras (A-033)
- **TypeScript** para quase tudo: UI, leitor dinâmico, biblioteca, notas, banco e a ponte com o extrator (núcleo sem UI, sem APIs exclusivas de Node fora de adaptadores).
- **HTML e CSS** para marcação e visual; cores somente de `docs/app/ux/tokens.css` (A-023).
- **SQL** (SQLite) para os dados estruturados (A-031, a confirmar no S-A5); **XML do Android** para ícone, abertura e intents (A-030).
- **Kotlin só em plugins Capacitor pequenos**, e só se um spike provar que precisa — candidatos: excluir a borda direita do gesto de voltar (S-A8a), serviço de OCR em segundo plano (S-A8g) e Tesseract nativo se o WASM do S-A6 for lento demais.
- **Fora do plano:** Flutter, React Native, app inteiro em Kotlin/Java, Swift e Rust (reavaliar apenas com medição).
- **Plano B (S-A2):** se o leitor de PDF reprovar no Redmi, trocar **só o visualizador** por um componente nativo em Kotlin; o resto do app segue em TypeScript.

## Spikes do app (M0)
S-A1 toolchain e casca (Vite + TypeScript + Capacitor, APK no Redmi) · S-A2 render do PDF no WebView (PDF.js em worker, só páginas visíveis) · S-A3 seleção de texto nativa + barra de baixo · S-A4 extrator completo no aparelho · S-A5 armazenamento (SQLite vs IndexedDB) · S-A6 OCR no aparelho (tesseract.js) · S-A7 jitter do leitor dinâmico e biblioteca de UI por medição · S-A8 integração Android (gesto de voltar, tela cheia, abrir com, TTS, segundo plano) · depois M0-D1 (PC), M0-D2 (TTS) e M0-ARQ. Plano: `docs/app/phases/M0-spikes.md`; método e relatórios: `docs/app/spikes/`.
