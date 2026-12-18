# Roadmap do app (macro)

| Marco | Objetivo | Depende do extrator | Critério de saída |
|---|---|---|---|
| **M0** Spikes e arquitetura | Spikes S-A1..A8, incluindo no Redmi: **render e seleção do PDF.js** (memória só com páginas visíveis), **OCR por página** e **armazenamento**; decidir PC (site vs. local) e TTS; detalhar arquitetura e planejamento das fases M1–M6 | E1 | Relatórios + ADRs; planos de fase M1–M6 escritos |
| **M1** Casca do app | Projeto TS + Capacitor, biblioteca, adicionar PDF → extrair (streaming) → salvar `Book`; temas | E1–E3 | Importar um PDF N1 e ver sua lista de capítulos |
| **M2** Leitura dinâmica (celular) | Tela de preparação, palavra por palavra com ORP e ritmo proporcional, trechos frase/parágrafo/página, controles, pausa com contexto e trilha interativa, configurações, salvar posição, pular páginas | E1–E4, SEG | Ler um livro N1 inteiro no Android com pausas por trecho; checklist manual |
| **M3** Leitor PDF + anotações | Leitor padrão com o PDF original, seleção nativa com a barra Destacar/Nota/Dinâmico, anotações ancoradas, autosave, aba de anotações, tela de correção | E5, E7 | Ler no PDF, anotar, fechar à força, reabrir sem perder nada |
| **REV** (extrator) Revisão completa | Rever e testar todas as funções do extrator, corrigir e aperfeiçoar; paratexto fora do Dinâmico. 1ª etapa: análise profunda e plano (ADR-119 do extrator) | E0–E10, SEG | Extrator revisto, livro com página de créditos começa o Dinâmico no texto |
| **M4** OCR no aparelho | OCR automático na importação (pt/en), progresso e cancelamento, camada de texto para seleção (A-020). Decidir a solução em lote após medir no M4 (A-041) | E9 | PDF escaneado processa sozinho e vira selecionável |
| **M5** Windows | Programa local, com Tauri como primeiro candidato (A-053). PDF original, contexto inferior na dinâmica, atalhos e notas ao passar o ponteiro | M2, M3 | Instalar e usar os dois modos de leitura e anotações offline no Windows |
| **M5D** Telas do PC e fidelidade do celular | Planejar e prototipar as telas do PC; deixar o celular o mais próximo do protótipo e desenhar em HTML as telas sem quadro (A-109); implementar as telas do PC (A-108) | M5 | Celular conferido contra o protótipo e telas novas aprovadas; telas do PC aprovadas, implementadas e conferidas no Windows |
| **M6** Voz e extras | Voz padrão do Android com destaque e velocidade (A-055), pacer-fade, avaliação de Bionic, exportação Markdown de anotações e definição da sincronização | M3, E10 | Ler em voz alta com destaque quando a voz informar os intervalos |

Planos com tarefas e critérios de saída: [M0](phases/M0-spikes.md), [M1](phases/M1-app-base.md), [M2](phases/M2-leitura-dinamica.md), [M3](phases/M3-leitor-pdf-notas.md), [M4](phases/M4-ocr.md), [M5](phases/M5-windows.md), [M5D](phases/M5D-telas-pc.md) e [M6](phases/M6-voz-extras.md).
