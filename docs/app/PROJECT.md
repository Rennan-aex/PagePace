# PagePace (app): visão do produto

> **UX:** ler `docs/app/DESIGN.md` antes de qualquer tarefa de interface.

> **Status: RASCUNHO.** Registra tudo o que já foi decidido. O que depende de spikes está marcado **[A DEFINIR]** e é detalhado quando o extrator amadurecer (ver `ROADMAP.md`). Não implementar o app antes do marco M0 do app.

## Resumo
App de leitura para **leitura profunda** (filosofia, artigos, técnicos), com dois modos: a **leitura padrão exibe o PDF original** (PDF.js em Web Worker, rolagem vertical contínua, A-017) com seleção nativa e barra inferior Destacar/Nota/Dinâmico, e a **leitura dinâmica** recria o texto por trechos a partir do `Book` extraído. Funcionalidades diferenciais: **leitura dinâmica por trechos com pausa**, **leitura normal com marcações e anotações**, **TTS com destaque**. **OCR automático e essencial** (A-020): PDF sem texto inicia o OCR sozinho na importação.

## Princípio de produto
**Pausar e pensar é o centro.** A leitura dinâmica serve a quem lê textos densos: a pausa por trecho (frase/parágrafo/página) é o que mitiga a perda de compreensão das velocidades altas, e as anotações no modo normal completam o ciclo.

## Plataformas
- **Android (prioridade):** TypeScript + PWA empacotada com Capacitor. Plugins nativos onde necessário (TTS, arquivos).
- **PC:** começa como PWA/site; pode virar app local depois. **[A DEFINIR: site vs. app local]**
- Um só código TypeScript; núcleo (extrator, segmentador, motores de leitura) independente de interface.
- Desempenho no celular é prioridade: pré-processar uma vez, cache, streaming, workers, e fazer o trabalho "pesado" do nosso lado sempre que possível.

## Funcionalidades já decididas
- **Biblioteca** de livros, adicionar PDF, progresso, busca, sumário (bookmarks/títulos), fonte configurável.
- **Temas (A-023):** quatro paletas com nomes traduzíveis — **Dia**, **Tarde** (padrão), **Noite** e **Meia-noite** (fundo preto puro, OLED); cores só por token em `ux/tokens.css`.
- **Seleção manual de páginas a pular** na leitura dinâmica (título, prefácio, considerações...), nunca automática.
- **Aba central de anotações:** todas as anotações com o nome do livro; tocar abre o trecho exato com a anotação aberta. **Exportação em Markdown.**
- **Tela de correção da extração** (juntar/separar parágrafos, marcar título, "ver original").
- **Régua de foco** (destaque da linha atual): **saiu do modo normal** (A-032).
- **Bionic Reading (nome evitado na UI, ex.: "Foco inicial")**: opcional, só no modo pacer da leitura dinâmica; **saiu do modo normal** (A-032) e **não** no palavra-por-palavra (conflita com ORP). Evidência de ganho é fraca; prioridade baixa.
- **Chunking multi-palavra:** descartado (quebra o raciocínio).
- Salvar posição ao sair; anotações e marcações salvas **imediatamente** (sobrevivem a fechamento forçado).
- Notas de rodapé: fora do fluxo da leitura dinâmica, acessíveis.
- A leitura padrão é o **mesmo PDF original** no celular e no PC (A-017); a página reconstruída fica restrita ao que a leitura dinâmica precisa.

## Estados de um livro na biblioteca (decisão do PO, 2026-10-04 · ADR-018 + ADR-019; leitura do OCR em A-020)
São **dois estados diferentes**, e a interface precisa distinguir os dois:
- **"sem texto: aguardando OCR"** — PDF escaneado **sem** camada de texto. O livro entra na biblioteca com esse selo e **o OCR começa sozinho na importação** (A-020): o card mostra "Processando texto · página X de Y"; com pelo menos uma página pronta ele abre para leitura (com nenhuma página pronta, aviso "Aguarde um momento").
- **"texto de OCR embutido: leitura com aviso"** — PDF escaneado **com** camada de texto de OCR já embutida (todo o texto invisível no PDF, `Tr 3`; nos manifests, feature `scanned-ocr-layer`). O livro **abre e é legível**, exibindo o aviso de que **o texto pode ter erros**; o extrator entrega `Book` com `warnings` contendo `ocr-text-layer`, confiança reduzida e **sem** negrito/itálico.
- Texto digital normal: sem nenhum selo, leitura comum.

## Fora do escopo inicial
Sincronização entre dispositivos, contas, EPUB como entrada, versão iOS.

## Documentos
`DESIGN.md` (regras de UX — ler primeiro em tarefa de interface) · `ux/` (TELAS-*.md por tela, `TEXTOS.md`, `tokens.css`) · `READING-MODES.md` (especificação dos 3 modos) · `OCR-FLOW.md` (fluxo do PDF escaneado: detectar → processar com progresso, E9-T04 — ainda no fluxo antigo de "perguntar antes"; alinhar com A-020, ver BACKLOG) · `ARCHITECTURE.md` · `ROADMAP.md` · `DECISIONS.md` · `OPEN-QUESTIONS.md` · `STATE.md`
