<div align="center">

# 📖 PagePace

### PDF entra, texto fluido sai

*O PagePace reconstrói um PDF como um documento estruturado e fluido — parágrafos, títulos, notas e estilos. A leitura padrão mostra a página do PDF original; a leitura dinâmica lê esse texto extraído como fluido.*

[**Read in English**](README.md)

<!-- hero image goes here -->

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-%3E%3D24-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-9.15.0-F69220?style=for-the-badge&logo=pnpm&logoColor=white)
![Vitest](https://img.shields.io/badge/Vitest-6E9F18?style=for-the-badge&logo=vitest&logoColor=white)
![Biome](https://img.shields.io/badge/Biome-60A5FA?style=for-the-badge&logo=biome&logoColor=white)
![pdf.js](https://img.shields.io/badge/pdf.js-6.4.299-FF6B6B?style=for-the-badge)
![Vite](https://img.shields.io/badge/Vite-8.4.1-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Capacitor](https://img.shields.io/badge/Capacitor-9.0.0-119EFF?style=for-the-badge&logo=capacitor&logoColor=white)
![Kotlin](https://img.shields.io/badge/Kotlin-7F52FF?style=for-the-badge&logo=kotlin&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?style=for-the-badge&logo=sqlite&logoColor=white)
![tesseract.js](https://img.shields.io/badge/tesseract.js-7.0.0-4B8BBE?style=for-the-badge)

![CI](https://github.com/Rennan-aex/PagePace/actions/workflows/ci.yml/badge.svg?branch=main)
![Licença: MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)
![extrator: completo](https://img.shields.io/badge/extractor-complete-brightgreen?style=flat-square)
![app: Android, próximo M4](https://img.shields.io/badge/app-Android%20%C2%B7%20M4%20next-yellow?style=flat-square)

</div>

---

## 📑 Índice

| | |
|---|---|
| [🎯 O problema](#-o-problema) | [📈 Qualidade](#-qualidade) |
| [🏗️ Arquitetura](#️-arquitetura) | [📁 Estrutura do repositório](#-estrutura-do-repositório) |
| [⚡ Começo rápido](#-começo-rápido) | [🗺️ Roadmap](#️-roadmap) |
| [🖥️ A linha de comando](#️-a-linha-de-comando) | [🛠️ Como é feito](#️-como-é-feito) |
| [📚 Documentação](#-documentação) | [🙏 Agradecimentos](#-agradecimentos) |
| [📱 O app](#-o-app) | |

---

## 🎯 O problema

PDFs são feitos para impressão, não para leitura profunda. No celular é pior: zoom, arrastar, perder o lugar. A tabela abaixo mostra o que dá errado numa página de PDF e o que o extrator faz a respeito hoje.

| 🔴 O PDF como foi impresso | ✅ O que o PagePace faz |
|---|---|
| **Páginas fixas** — cada página é uma tela de tamanho fixo; no celular o texto fica minúsculo ou cortado | O texto vira blocos tipados em ordem de leitura; a geometria da página sobrevive só como metadado `origin`, então o texto pode fluir para qualquer tela (a leitura dinâmica do app usa isso) |
| **Colunas** — duas ou três colunas são lidas linha a linha, atravessando a calha, na ordem errada | Até três colunas são detectadas por página e lidas na ordem de leitura correta |
| **Notas no rodapé** — as notas ficam no pé da página, longe da chamada que aponta para elas | Blocos `footnote` são ligados à sua chamada (`anchor` e `noteRef`) |
| **Hifenização** — palavras são quebradas por hífen na quebra de linha, e parágrafos são cortados na virada de página | Junções entre páginas remontam palavras hifenizadas e parágrafos; hifens genuínos de palavras compostas são preservados |
| **Cabeçalhos repetidos** — títulos correntes, rodapés e números de página se repetem dentro do fluxo do texto | Regiões repetidas são removidas do fluxo, e regiões laterais ficam fora do corpo |

> [!NOTE]
> **Estado atual:** o extrator (`packages/extractor`, fases E0–E10) e o segmentador (`packages/segmenter`, fase SEG) estão completos e testados. O app de leitura para Android (`apps/reader`) cobre os marcos M1 a M3: biblioteca, leitura padrão do PDF original, leitor dinâmico, destaques e notas, e correção do texto. O próximo é o M4, OCR no aparelho. Veja [📱 O app](#-o-app).

> [!IMPORTANT]
> **Nenhum PDF com direitos autorais neste repositório.** Os PDFs públicos de teste são baixados por um script, nunca versionados; os únicos PDFs versionados são os dois artigos do SciELO em CC BY 4.0, em `corpus/vendored/`. Livros com direitos autorais ficam **fora** do repositório, na pasta indicada por `CORPUS_PRIVATE_DIR`. Nunca anexe um PDF com direitos autorais nem o texto dele a um commit, issue ou pull request.

---

## 📱 O app

O app de leitura fica em [`apps/reader`](apps/reader/README.md). Hoje ele roda no **Android**, funciona sem internet e não pede conta: livros, notas e posições ficam no aparelho.

| Área | O que já funciona |
|---|---|
| **Biblioteca** | Adicionar PDF pelo botão +, por "Abrir com" ou por "Compartilhar"; o app guarda uma cópia própria do arquivo. Ao importar, a janela de título sugere o título lido nas primeiras páginas (ou o nome do arquivo), com autor e tags opcionais. Os cards mostram capa, progresso de leitura e o estado da extração. Busca, filtros por tag e por status, ordenação, renomear, detalhes e excluir. |
| **Leitura padrão** | A página do PDF original, desenhada por um visualizador nativo em **Kotlin** (`PdfRenderer` do Android, num processo próprio): rolagem contínua, pinça até 4×, toque duplo e campo da página. A seleção de texto nativa abre uma barra embaixo com Destacar, Nota e Dinâmico. |
| **Leitor dinâmico** | Palavra por palavra com velocidade e ritmo ajustáveis, letra de foco opcional, trechos por frase, parágrafo ou página, pausa com contexto, trilha de progresso interativa, retomada por trecho ou por palavra, páginas puladas e leitura dinâmica de um trecho selecionado. |
| **Destaques e notas** | Marca-texto, meia marca, sublinhado ou só a nota, em várias cores, salvos na hora e desenhados na página ao reabrir. A aba Notas busca em todas as notas e volta ao trecho; cada livro tem sua lista de Destaques; editar e excluir com Desfazer. |
| **Correção do texto** | "Corrigir texto" no ⋮ do livro: juntar e separar parágrafos, marcar título ou parágrafo, tirar um bloco do Dinâmico, Desfazer e "Ver original", que abre o PDF e sublinha as linhas daquele trecho. As correções ficam guardadas à parte do `Book` extraído. |
| **Extrator no aparelho** | O extrator deste repositório roda dentro do app, num Web Worker com pdf.js, só enquanto a biblioteca está na tela. O `Book` fica em cache local, então reabrir um livro não extrai de novo. |
| **Configurações** | Quatro paletas (Dia, Tarde, Noite, Meia-noite), português ou inglês, reduzir efeitos, velocidade padrão, contagem e "Perguntar o título ao importar". |

O que ainda falta:

- **M4 · OCR no aparelho.** Hoje um PDF escaneado (sem camada de texto) entra na biblioteca, mas o card avisa que ele não tem texto selecionável. O M4 inicia o OCR sozinho na importação, em português e inglês, deixa ler as páginas já prontas, mostra "Processando texto · página X de Y" e torna o texto reconhecido selecionável. O motor e o serviço em segundo plano estão sendo medidos agora (M4-T01). O fluxo planejado está em [docs/app/OCR-FLOW.md](docs/app/OCR-FLOW.md).
- **M5 · Windows.** Programa local com arquivos e banco no computador; Tauri é o primeiro candidato, Electron a alternativa.
- **M6 · Voz e extras.** Voz padrão do Android com destaque da palavra quando a voz informar o tempo, pacer-fade, avaliação do Bionic, exportação Markdown das anotações e a decisão sobre sincronização.

Como montar e instalar o app no Android: [apps/reader/README.md](apps/reader/README.md).

---

## 🏗️ Arquitetura

As sete camadas do extrator — cada uma uma função pura com tipos explícitos, testável sozinha com fixtures pequenas:

```mermaid
flowchart LR
    subgraph ENTRADA["📥 Entrada"]
        PDF["📄 Bytes do PDF"]
        OCR["🔍 Adaptador OCR<br/><i>opcional</i>"]
        ING["1️⃣ Ingestão<br/>pdf.js"]
    end

    subgraph PIPELINE["⚙️ Pipeline"]
        NRM["2️⃣ Normalização<br/>Unicode, ligaduras, espaços"]
        LAY["3️⃣ Layout<br/>linhas, colunas, ordem"]
        SEM["4️⃣ Semântica<br/>blocos tipados"]
        STY["5️⃣ Estilos inline<br/>runs"]
    end

    subgraph SAIDA["📤 Saída"]
        JOIN["6️⃣ Junção entre páginas<br/>parágrafos, hífens, notas"]
        OUT["7️⃣ Saída<br/>modelo Book"]
        READ["📖 app · CLI · eval"]
    end

    PDF --> ING
    OCR -.-> ING
    ING --> NRM --> LAY --> SEM --> STY --> JOIN --> OUT --> READ

    classDef entrada fill:#1f6feb,color:#fff,stroke:#164a9c
    classDef pipeline fill:#8250df,color:#fff,stroke:#5a2ca0
    classDef saida fill:#2da44e,color:#fff,stroke:#1a7f37
    class PDF,OCR,ING entrada
    class NRM,LAY,SEM,STY pipeline
    class JOIN,OUT,READ saida
```

O `Book` é o contrato entre o extrator e todo o resto: blocos tipados com IDs estáveis, estilos inline, origem na página, confiança e flags. Detalhes: [docs/extractor/ARCHITECTURE.md](docs/extractor/ARCHITECTURE.md) e [docs/extractor/SCHEMA.md](docs/extractor/SCHEMA.md).

---

## ⚡ Começo rápido

Requisitos: **Node >= 24** (a versão exata está em [`.nvmrc`](.nvmrc)) e **pnpm 9.15.0** (fixado no campo `packageManager` do [`package.json`](package.json)).

```bash
pnpm install --frozen-lockfile
pnpm corpus:fetch   # a primeira execução baixa os PDFs públicos de teste
pnpm verify         # typecheck, lint, formato, testes, checagem de PDF e orçamento de docs
```

O corpus público está descrito em [corpus/README.md](corpus/README.md); a pasta privada é opcional.

---

## 🖥️ A linha de comando

```bash
pnpm --silent pagepace inspect corpus/vendored/n3-pt-scielo-wittgenstein.pdf --pages 2-2
```

O relatório abaixo são as 12 primeiras linhas de uma execução real:

```text
Arquivo: corpus/vendored/n3-pt-scielo-wittgenstein.pdf
Páginas medidas: 11 de 11
Itens de texto: 967
Páginas no relatório: 2
Corpo (moda ponderada): 12.00 pt
Entrelinha típica: 14.40 pt
Margens: topo 34.76 pt · direita 56.51 pt · base 37.21 pt · esquerda 56.69 pt
Largura de coluna: 482.19 pt

== Página 2 (7 bloco(s)) ==
[p1-b0-16717eaf] paragraph · páginas 2 · confiança 0.90 · flags: nenhuma
Descartes, instado por objetores, esclarecia a função metódica da dúvida através de uma analogia bastante eloquente: "Se vós tivésseis um cesto de maçãs dentre as quais várias estivessem podres, contaminando assim as restantes, o que fazer senão esvaziá-lo todo e, tomando cada maçã, uma a uma, recolocar as boas no cesto e jogar fora as más?" (Respostas às sétimas objeções, p. 324). Ou seja, a ideia é que o ceticismo epistemológico cumpre uma espécie de função profilática, funcionando como um filtro que é útil para separar o que é verdadeiro e certo do que é falso e duvidoso.
```

O `extract` imprime o `Book` inteiro em JSON. O trecho abaixo é de uma execução real, cortado em 15 linhas, mostrando o fim de um bloco e o começo do seguinte:

```bash
pnpm --silent pagepace extract corpus/vendored/n3-pt-scielo-wittgenstein.pdf > book.json
```

```json
        "originalPageLabel": "1"
      },
      "confidence": 0.9,
      "flags": []
    },
    {
      "id": "p0-b0-645288ef",
      "kind": "heading",
      "level": 1,
      "runs": [
        {
          "text": "Artigo",
          "bold": true,
          "sup": true
        }
```

A saída da linha de comando é em **português**. "Wittgenstein e o ceticismo", de Daniel Temp, *Filosofia Unisinos* 27(1) (2026), e27103, DOI [10.4013/fsu.2026.271.03](https://doi.org/10.4013/fsu.2026.271.03) — © dos autores, licenciado em [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). O arquivo é uma cópia byte a byte em `corpus/vendored/`; detalhes em [THIRD_PARTY.md](THIRD_PARTY.md).

> [!TIP]
> Use `pnpm --silent` para esconder o aviso do pnpm, para que só o relatório ou o JSON chegue ao terminal.

> [!WARNING]
> Um PDF sem camada de texto é recusado pelo caminho padrão (`ScannedPdfError`). O OCR é opcional: `pnpm pagepace extract arquivo.pdf --ocr` usa o adaptador Tesseract. Texto vindo de uma camada de OCR embutida é extraído com confiança reduzida e um aviso, porque os caracteres podem estar errados.

---

## 📈 Qualidade

O `pnpm eval` mede o extrator contra documentos gabarito. Esta é a saída de uma execução real só com o corpus público (sem pasta privada configurada) — exatamente o que um clone novo reproduz:

```text
PagePace evaluation - 16 documents (16 public, 0 private), 12 with golden, 12 measured

By level (mean of the measured documents)
level  documents  measured  text_cer (mean)  style_f1 (mean)
-----  ---------  --------  ---------------  ---------------
N1             5         4           0.0000           1.0000
N2             6         5           0.0000           1.0000
N3             5         3           0.0000           0.9983
```

- **Testes golden** são arquivos JSON de saída esperada (`corpus/golden/*.golden.json`) para documentos cuja especificação *é* a verdade — os 13 PDFs sintéticos `syn-*`, gerados por `pnpm corpus:synthetic`. Toda métrica compara a extração com eles.
- **Baseline e a regra de não regressão:** [packages/eval/baseline.json](packages/eval/baseline.json) registra o valor aceito de cada métrica por documento. O `pnpm eval --ci` (rodado pelo CI em todo pull request) **falha se qualquer métrica piorar mais que 0,002**.
- Uma piora deliberada exige uma ADR em [docs/extractor/DECISIONS.md](docs/extractor/DECISIONS.md) e uma atualização explícita do baseline. Todas as outras métricas são `1,0000` nos 12 documentos medidos, exceto `style_f1` em `syn-n3-en-quotes` (`0,9950`), que define a média do N3 em `0,9983`.

---

## 📁 Estrutura do repositório

```text
PagePace/
├── 📦 packages/            pacotes do workspace
│   ├── schema/             o contrato de dados: RawDocument, Book, Anchor, Overlay
│   ├── extractor/          o pipeline de sete camadas, de PDF a Book
│   ├── segmenter/          frases e palavras determinísticas, pt e en
│   ├── eval/               runner do corpus, métricas e o portão do baseline
│   └── cli/                pagepace extract · inspect · explain-page · eval
├── 📱 apps/
│   ├── reader/             o app de leitura para Android: interface em TypeScript, Capacitor, visualizador em Kotlin
│   └── spikes/             protótipos do M0 do leitor e das integrações do Android
├── 📚 corpus/              manifest, gabaritos, frases, PDFs CC BY versionados
├── 📖 docs/                planejamento, fases, ADRs e o processo de trabalho
├── 🧪 tests/manual/        checklists visuais que um humano roda ao fechar cada marco
├── 🤖 .opencode/           skills (receitas reutilizáveis) para os agentes de IA
├── ⚙️ scripts/             pequenos utilitários do repositório
└── 🔧 .github/             workflow do CI, modelos de issue e de pull request
```

---

## 🗺️ Roadmap

- [x] **Extrator** — fases E0–E10 fechadas: sete camadas, blocos tipados, estilos inline, junções entre páginas, notas, confiança e flags
- [x] **Segmentador** — fase SEG fechada: frases e palavras determinísticas para português e inglês
- [x] **M0 · Protótipos e arquitetura.** Experimentos no Android, decisões de armazenamento, PDF, Windows e voz, e planos de M1 a M6.
- [x] **M1 · Base do Android.** Biblioteca, paletas, cópia local do PDF, extração por etapas e cache do livro.
- [x] **M2 · Leitura dinâmica.** Palavra por palavra com ritmo ajustável, trechos por frase, parágrafo ou página, pausa com contexto, trilha interativa e retomada.
- [x] **M3 · PDF original e anotações.** Visualizador nativo em Kotlin, zoom e seleção, destaques, notas e correções do texto extraído. Os checklists manuais do PO no celular ainda estão abertos.
- [ ] **M4 · OCR no aparelho.** OCR automático na importação, progresso, cancelamento e seleção em PDF escaneado. O motor do lote é escolhido depois das medições do M4.
- [ ] **M5 · Windows.** Programa instalado com arquivos e banco locais, atalhos e controles de leitura para computador.
- [ ] **M6 · Voz e extras.** Voz padrão do Android com destaque quando houver informação de tempo, pacer-fade, avaliação do Bionic, exportação Markdown e a decisão sobre sincronização.

Cada marco do app tem tarefas e critérios de saída no [roadmap do app](docs/app/ROADMAP.md).

---

## 🛠️ Como é feito

| Onde | Tecnologias |
|---|---|
| **Extrator e linha de comando** | TypeScript, Node.js e pnpm. O pdf.js lê o PDF. O tesseract.js oferece OCR opcional na linha de comando (`--ocr`). O zod valida o contrato de dados. Vitest e Biome para testes e verificação do código. |
| **App Android** | HTML, CSS e TypeScript sem biblioteca de interface, montados pelo Vite e empacotados pelo **Capacitor** 9. O **Kotlin** desenha o PDF original com o `PdfRenderer` do Android e cuida do zoom, da seleção e das marcas desenhadas. O **SQLite** (`@capacitor-community/sqlite`) guarda biblioteca, tags, anotações, posições e correções; o `Book` e a cópia do PDF ficam em arquivos locais. O extrator roda num Web Worker com pdf.js. |
| **Ainda a escolher** | M4: o motor do OCR em lote e o serviço em segundo plano. O **tesseract.js** em WebAssembly foi medido no protótipo S-A6 e é a proposta atual; o Tesseract nativo em Kotlin é a alternativa. M5: Tauri primeiro, Electron como alternativa. M6: a voz padrão do Android pelo `TextToSpeech`. |

As fronteiras entre o extrator, a interface e as integrações do Android estão na [arquitetura do app](docs/app/ARCHITECTURE.md); os motivos estão nas [decisões do app](docs/app/DECISIONS.md).

| Pilar | Na prática | Onde |
|---|---|---|
| **ADRs** | Toda escolha entre alternativas, dependência ou troca aceita é registrada, então quem continua lê o *porquê*, não um palpite | [docs/extractor/DECISIONS.md](docs/extractor/DECISIONS.md) |
| **Portões de CI** | Lint, formato, typecheck, a suíte de testes inteira, a checagem de PDF, o orçamento de docs, `pnpm eval --ci` (portão de regressão das métricas) e `pnpm bench --ci` (alarme de velocidade e memória) | [.github/workflows/ci.yml](.github/workflows/ci.yml) |
| **Métricas** | Mudanças na extração só são aceitas se a avaliação do corpus não regredir além da tolerância de 0,002 | [docs/extractor/EVALUATION.md](docs/extractor/EVALUATION.md) |

O processo está em [docs/WORKFLOW.md](docs/WORKFLOW.md): tarefas pequenas e atômicas, teste primeiro quando possível, `pnpm verify` verde, pull request, squash merge. Regras para contribuir: [CONTRIBUTING.md](CONTRIBUTING.md).

---

## 📚 Documentação

Tudo em `docs/` é escrito em português. A tabela abaixo aponta cada mapa.

<details>
<summary><b>📖 Mapa da documentação</b></summary>

| Eu quero… | Leia |
|---|---|
| Entender o projeto | [docs/extractor/PROJECT.md](docs/extractor/PROJECT.md) |
| Entender o extrator | [docs/extractor/ARCHITECTURE.md](docs/extractor/ARCHITECTURE.md), [docs/extractor/SCHEMA.md](docs/extractor/SCHEMA.md) |
| Ver o plano | [docs/extractor/ROADMAP.md](docs/extractor/ROADMAP.md), fases em `docs/extractor/phases/` |
| Ver como a qualidade é medida | [docs/extractor/EVALUATION.md](docs/extractor/EVALUATION.md), [corpus/README.md](corpus/README.md) |
| Ver por que as decisões foram tomadas | [docs/extractor/DECISIONS.md](docs/extractor/DECISIONS.md) (registro de ADRs) |
| Entender o processo de trabalho | [docs/WORKFLOW.md](docs/WORKFLOW.md), [AGENTS.md](AGENTS.md) |
| Entender o plano do app | [docs/app/PROJECT.md](docs/app/PROJECT.md), [docs/app/ROADMAP.md](docs/app/ROADMAP.md), [docs/app/STATE.md](docs/app/STATE.md) |
| Montar o app no Android | [apps/reader/README.md](apps/reader/README.md) |
| Contribuir | [CONTRIBUTING.md](CONTRIBUTING.md) |

Comece em [docs/README.md](docs/README.md).

</details>

<details>
<summary><b>⚠️ Limitações conhecidas</b></summary>

- Blocos `figure`, `table` e `equation` são detectados e guardados como **placeholders** (sem runs) — o conteúdo deles ainda não é reconstruído.
- Um PDF **sem camada de texto** falha no caminho padrão (`ScannedPdfError`); o OCR é um adaptador de ingestão opcional (`ingestOcrFlow`, `pagepace extract --ocr`).
- Texto vindo de uma **camada de OCR embutida** é extraído com confiança reduzida e um aviso.
- Por enquanto o **app de leitura** roda só no Android (Windows é o M5). A seleção de texto no PDF original precisa do Android 15 ou mais novo.
- O app **ainda não tem OCR**: um PDF escaneado entra na biblioteca, mas não pode ser lido como texto até o M4.

</details>

<details>
<summary><b>🗂️ Mapa do repositório</b></summary>

| Caminho | O que é |
|---|---|
| `packages/` | `schema` (o contrato), `extractor`, `segmenter`, `eval`, `cli` |
| `apps/` | `reader/`, o app de leitura para Android ([como montar](apps/reader/README.md)), e `spikes/`, os protótipos do M0 |
| `corpus/` | documentos de teste: manifest, gabaritos, PDFs CC BY versionados (PDFs públicos são baixados, nunca versionados) |
| `docs/` | documentação de planejamento e processo, em português |
| `scripts/` | pequenos utilitários do repositório (orçamento de docs, política de e-mail, assets do pdf.js) |
| `tests/manual/` | checklists visuais que um humano roda ao fim de cada marco |
| `.opencode/` | skills (receitas reutilizáveis) para os agentes de IA que trabalham aqui |
| `.github/` | workflow do CI, modelos de issue e de pull request |

</details>

---

## 🙏 Agradecimentos

- [pdf.js](https://mozilla.github.io/pdf.js/) (Apache-2.0) — ingestão do PDF, roda no navegador e no Node.
- [tesseract.js](https://github.com/naptha/tesseract.js) (Apache-2.0) — adaptador do motor de OCR.
- [Capacitor](https://capacitorjs.com/) (MIT) — roda a interface web do app no Android.
- [@capacitor-community/sqlite](https://github.com/capacitor-community/sqlite) (MIT) — o banco local do app.
- [zod](https://zod.dev/) (MIT) — validação em tempo de execução do contrato de dados.
- [Source Serif 4](https://adobe-fonts.github.io/source-serif/) (SIL OFL 1.1) — fontes de teste usadas pela suíte de testes.
- Daniel Temp e Milene Consenso Tonetto, autores dos dois artigos do SciELO em CC BY 4.0 usados como fixtures de teste.

Licenças e atribuições de tudo que vive ou é distribuído com este repositório: [THIRD_PARTY.md](THIRD_PARTY.md).

---

**PagePace** · [Licença MIT](LICENSE) · 2026
