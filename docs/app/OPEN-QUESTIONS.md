# Perguntas em aberto (app)

1. **PC: site (PWA) ou app local?** Decidir na tarefa M0-D1 (plano `phases/M0-spikes.md`).
2. **Armazenamento:** SQLite (proposta A-031) ou IndexedDB? Confirmar no spike S-A5 no Redmi.
3. **TTS:** motor padrão basta? Vale Piper/Kokoro? Como obter timing por palavra? (evidência em S-A8f; decisão em M0-D2)
4. **Parâmetros de ritmo:** pesos por tamanho de palavra/pontuação e valores padrão. Precisa de testes de uso.
5. **Paginação "Páginas" da leitura dinâmica:** quando uma página termina no meio de uma frase, parar ali ou na próxima frase completa? (Decidido que a página é a do PagePace; falta definir esse corte.)
6. **Licença do projeto** e disponibilidade do nome PagePace.
7. **Conflito ORP × Bionic no pacer:** testar com uso real antes de oferecer o Bionic.
8. **Quando criar o tipo `Annotation` no `@pagepace/schema` (versão menor 1.3.0, A-019)?** Antes do M3 ou junto da primeira tela que grava destaque/nota?
9. **Seleção que atravessa a quebra de página** no leitor de PDF: como ancorar a anotação quando o trecho ocupa duas páginas? (`ux/LACUNAS.md`)
10. **Estado de OCR no leitor:** onde mostrar o progresso, e como cancelar e retomar o OCR durante a leitura? (`ux/LACUNAS.md`)
11. **Critérios do S-A2 (render do PDF):** — **CONFIRMADOS pelo PO em 2026-12-02:** 1ª página até 2 s, pico até 450 MB no PDF de imagens, **LIMITE 95% dos quadros abaixo de 50 ms (reprova) e META 95% abaixo de 34 ms (só registrar)**; plano B acima de 600 MB ou travadas recorrentes acima de 200 ms. **Medido em 2026-12-03** (`spikes/S-A2-render-pdf.md`): 1ª página 646 ms ✓, LIMITE e META passaram (p95 16,8 ms), **pico da rolagem 472 MB acima dos 450 MB** → vira a OQ 15; plano B não acionado.
12. **Biblioteca de UI:** nenhuma, Preact, Solid ou Svelte — decidir no S-A7 por medição (tamanho do bundle, tempo de montagem e jitter do leitor dinâmico).
13. **Copiar o PDF para o armazenamento do app ou só referenciar o arquivo de origem?** Copiar dobra o espaço ocupado por cada livro (bibliotecas grandes pagam o dobro) e independe do arquivo original continuar no lugar; referenciar economiza espaço, mas exige permissão persistente de leitura (S-A8e) e o arquivo pode sumir. Decisão na tarefa **M0-D3**, com o custo de espaço medido no S-A5.
14. ~~**O WebView do Android não renderiza PDF — como o S-A1 cumpre o aceite "PDF aberto no app"?**~~ **Respondida em 2026-12-02, opção 1A (escolhida pelo PO): pdf.js mínimo no spike.** O `pdfjs-dist` 6.4.299 (a versão pinada do extrator, Apache-2.0, A-034) renderizou a página de amostra no Redmi ("render ok — página 1/1") e a soma de memória foi validada com o PDF aberto (relatório S-A1). Contexto: iframe e navegação em tela cheia ficam em branco no WebView 157.0.8103.50, embora o servidor do Capacitor responda `200 application/pdf` (limitação confirmada em ionic-team/capacitor#7076; não é bug do Capacitor nem do spike).
15. **Teto de memória do leitor de PDF (OQ 11, medição do S-A2):** a rolagem de 100 páginas do PDF escaneado ficou em **472 MB (mediana) / 480 MB (pior)** — acima dos 450 MB confirmados, mas **muito abaixo dos 600 MB do plano B** (que não acionou). Escolher: **(a)** aceitar **teto de 500 MB** para PDF escaneado, com registro em `DECISIONS.md`; **(b)** pedir **mitigação antes de fechar a A-033** (limitar o cache de páginas/imagens do PDF.js e repetir a medição com os scripts já prontos). Detalhes e números: `spikes/S-A2-render-pdf.md`.

Respondidas nas ADRs: figuras/recorte no modo normal (A-017 — a leitura padrão passou a ser o PDF original) e Bionic/régua de foco no modo normal (A-032).
