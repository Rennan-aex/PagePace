# Roadmap do app (macro)

| Marco | Objetivo | Depende do extrator | Critério de saída |
|---|---|---|---|
| **M0** Spikes e arquitetura | Spikes S-A1..A8, incluindo no Redmi: **render e seleção do PDF.js** (memória só com páginas visíveis), **OCR por página** e **armazenamento**; decidir PC (site vs. local) e TTS; detalhar arquitetura e planejamento das fases M1–M6 | E1 | Relatórios + ADRs; planos de fase M1–M6 escritos |
| **M1** Casca do app | Projeto TS + Capacitor, biblioteca, adicionar PDF → extrair (streaming) → salvar `Book`; temas | E1–E3 | Importar um PDF N1 e ver sua lista de capítulos |
| **M2** Leitura dinâmica (celular) | Tela de preparação, palavra por palavra com ORP e ritmo proporcional, trechos frase/parágrafo/página, controles, pausa, configurações, salvar posição, pular páginas | E1–E4, SEG | Ler um livro N1 inteiro no Android com pausas por trecho; checklist manual |
| **M3** Leitor PDF + anotações | Leitor padrão com o PDF original, seleção nativa com a barra Destacar/Nota/Dinâmico, anotações ancoradas, autosave, aba de anotações, tela de correção | E5, E7 | Ler no PDF, anotar, fechar à força, reabrir sem perder nada |
| **M4** OCR no aparelho | OCR automático na importação (pt/en), progresso e cancelamento, camada de texto para seleção (A-020) | E9 | PDF escaneado processa sozinho e vira selecionável |
| **M5** PC | PDF original no PC, contexto inferior na dinâmica, atalhos, hover de anotações | M2, M3 | Paridade de funcionalidades no PC |
| **M6** Voz e extras | TTS com destaque da palavra e velocidade, avaliar voz local; pacer-fade, Bionic opcional no pacer, exportação Markdown de anotações, sincronização | M3, E10 | Ler em voz alta com destaque no Android |

Cada marco será quebrado em fases e tarefas atômicas (mesmo formato do extrator) no M0.
