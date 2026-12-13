# Arquitetura do app

O M0 definiu a arquitetura a partir de protótipos no Redmi. O app começa no M1. Os pacotes do extrator, do esquema e do segmentador já existem no monorepo.

```mermaid
flowchart LR
    Origem["Seletor / Abrir com / Compartilhar"] --> Copia["Cópia local do PDF"]
    Copia --> Extrator["Adaptador de extração e worker"]
    Extrator --> Book["Book · @pagepace/schema"]
    Book --> Cache["Cache local"]
    Cache --> UI["Biblioteca, leitura dinâmica e correções"]
    Copia --> Visualizador["Adaptador do leitor de PDF"]
    Visualizador --> Ponte["Página, posição, texto e retângulos"]
    Ponte --> UI
    UI <--> DB["SQLite"]
```

## Camadas e fronteiras

| Camada | Responsabilidade |
|---|---|
| Interface | HTML, CSS e TypeScript com Vite, sem biblioteca de UI (A-047). Componentes da biblioteca, leitor dinâmico, painel de seleção, notas e configurações. Usar [DESIGN.md](DESIGN.md), [tokens.css](ux/tokens.css) e [TEXTOS.md](ux/TEXTOS.md). |
| Núcleo de leitura | TypeScript portável. O segmentador fornece frases e palavras. O leitor separa divisão de trechos, ritmo proporcional, paginação da leitura dinâmica e exibição da palavra. Os testes do núcleo rodam sem tela. |
| Extração | O adaptador alimenta `@pagepace/extractor` via PDF.js em worker. A aplicação consome o `Book` de `@pagepace/schema`. A UI recebe dados estruturados. A interpretação do PDF para extração fica no extrator, separada da renderização do original pelo adaptador visual. |
| Leitor do original | Android: `PdfRenderer` em Kotlin para rolagem, zoom e seleção. Passa eventos da página ao TypeScript, que mantém os fluxos de nota, destaque e Dinâmico. Windows: revalidar o visualizador em PDF.js no M5. |
| Plataforma | Capacitor no Android, XML para integração com o sistema e Kotlin onde a API nativa é necessária (renderização, recebimento de PDFs, borda de gesto quando necessário e voz). Usar recursos do Capacitor para voltar e barras. No Windows, isolar arquivos e banco em adaptadores do programa local. |

## PDF, seleção e plano B

- O PDF padrão mantém páginas originais, rolagem contínua, janela de páginas e zoom até 4×. A troca só do visualizador foi o plano B de A-033, acionado pela A-042 após os problemas de zoom e seleção da versão web. A-037 descreve leitura por intervalos de bytes no caminho PDF.js, onde suportado. A cópia Android chega ao visualizador nativo pelo adaptador de arquivos.
- A leitura padrão do app usa `PdfViewerActivity` (M3-T01, A-088), num processo próprio (`:pdf`), não exportada e restrita às cópias privadas de `files/pdfs`. Uma falha do motor de PDF derruba só esse processo; a biblioteca segue aberta.
- Compatibilidade (A-043, A-088): visualização, rolagem e pinça até 4× usam só `PdfRenderer` de API 21, iguais em Android 8 a 15. A seleção por `PdfRenderer.Page.selectContent` existe só no Android 15 (API 35); antes dele, o toque longo não seleciona nada (M3-T02 registra o comportamento visível). PDF.js segue como referência de comparação. Qualquer ampliação da seleção exige medição e decisão registrada (A-042/A-043).
- A ponte entrega página de base 1, texto e retângulos em pontos do PDF com origem superior esquerda. A anotação guarda geometria no espaço da página sem rotação, texto citado, estilo e conteúdo da nota (A-019). O `Anchor` do esquema serve à leitura dinâmica. Anotar grava imediatamente. O Dinâmico por trecho pode ler o texto selecionado sem `Book` e preserva a posição salva (A-028).
- A leitura dinâmica retoma pelo trecho ou palavra, com coordenada de bloco e palavra. O visualizador retoma por página e posição na página. Alternar modos preserva a referência de página. O paginador próprio atende ao modo Páginas da leitura dinâmica (A-029).

## Armazenamento e importação

1. Receber do seletor, de Abrir com ou de Compartilhar. Gravar uma cópia na pasta permanente do app e registrar o livro após concluir a gravação. Tratar falta de espaço e cancelar descartando a cópia parcial (A-056). Título, autor e tags são dados da biblioteca.
2. Guardar metadados, tags, posições, anotações, ajustes e caixas de OCR em SQLite. Manter o `Book` completo em cache local e as correções do usuário separadas da saída extraída. O plugin usado no protótipo foi `@capacitor-community/sqlite` (A-031/A-044). IndexedDB fica como alternativa avaliada se a integração SQLite se tornar inviável, com nova comparação e decisão antes de migrar.
3. Extrair por etapas fora da interface, preservar o PDF local para retomada e publicar o cache completo após sucesso. Repetir o ensaio de extração com rolagem no M3. A S-A4 registrou 373,7 ms/página no Phobos em extração isolada e pico de 633,8 MB junto da rolagem com PDF.js. Comparar com os orçamentos existentes (150 ms/página e 300 MB somados) e mitigar antes de liberar a operação simultânea. A M3-T06 reprovou a simultânea com o leitor Kotlin (398/555 MB) e a extração passou a rodar só com a biblioteca visível (A-093). Desde a A-094, o app usa limite por parte: 500 MB para o leitor e 500 MB para a extração. O teto do leitor isolado com escaneado é 500 MB (A-036).
4. M4 implementa OCR no aparelho em português e inglês e usa caixas de palavras para seleção. Tesseract.js em WebAssembly foi medido na S-A6. A escolha para lote e a necessidade de serviço em segundo plano seguem abertas até medir escala 1, descarte de páginas sem texto e o custo real de um livro inteiro (A-041, A-052 e pergunta 17).

## Windows e voz

- **M5:** programa instalado no Windows com banco e arquivos locais, reaproveitando interface e núcleo TypeScript. Avaliar Tauri primeiro e Electron se o motor web ou a integração local impedir o aceite. Validar instalação, atualização, recuperação e uso sem rede (A-053).
- **M6:** usar a voz padrão do Android pelo `TextToSpeech`. Aplicar o destaque conforme os intervalos de `onRangeStart`, inclusive grupos de palavras. Quando o motor omitir os intervalos, manter o áudio sem destaque sincronizado (A-055).

## Evidências do M0

- [S-A1 · Casca](spikes/S-A1-casca.md) · [S-A2 · Render](spikes/S-A2-render-pdf.md) · [S-A3 · Seleção](spikes/S-A3-selecao.md) · [S-A4 · Extração](spikes/S-A4-extrator.md)
- [S-A5 · Armazenamento](spikes/S-A5-armazenamento.md) · [S-A6 · OCR](spikes/S-A6-ocr.md) · [S-A7 · Ritmo](spikes/S-A7-jitter.md) · [S-A8 · Integração](spikes/S-A8-integracao.md)
- [Decisões técnicas](DECISIONS.md) · [Planejamento M1–M6](ROADMAP.md)
