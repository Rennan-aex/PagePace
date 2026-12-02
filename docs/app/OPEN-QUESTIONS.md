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
11. **Critérios do S-A2 (render do PDF):** — **CONFIRMADOS pelo PO em 2026-12-02:** 1ª página até 2 s, pico até 450 MB no PDF de imagens, **LIMITE 95% dos quadros abaixo de 50 ms (reprova) e META 95% abaixo de 34 ms (só registrar)**; plano B acima de 600 MB ou travadas recorrentes acima de 200 ms.
12. **Biblioteca de UI:** nenhuma, Preact, Solid ou Svelte — decidir no S-A7 por medição (tamanho do bundle, tempo de montagem e jitter do leitor dinâmico).
13. **Copiar o PDF para o armazenamento do app ou só referenciar o arquivo de origem?** Copiar dobra o espaço ocupado por cada livro (bibliotecas grandes pagam o dobro) e independe do arquivo original continuar no lugar; referenciar economiza espaço, mas exige permissão persistente de leitura (S-A8e) e o arquivo pode sumir. Decisão na tarefa **M0-D3**, com o custo de espaço medido no S-A5.
14. **O WebView do Android não renderiza PDF — como o S-A1 cumpre o aceite "PDF aberto no app"?** O spike provou no Redmi (WebView 157.0.8103.50): iframe e navegação em tela cheia ficam em branco, embora o servidor do Capacitor responda `200 application/pdf` (limitação confirmada em ionic-team/capacitor#7076; não é bug do Capacitor nem do spike). O aceite do S-A1 exige a soma de memória "validada com um PDF aberto no app". Opções: **(a) pdf.js mínimo no spike** para exibir a página de amostra — recomendado, pois o app já vai usar pdf.js (A-017, versão pinada no extrator), mas encosta no S-A2; **(b) validar a soma sem PDF agora e repetir com PDF no S-A2** — mexe no aceite do S-A1; **(c) plugin nativo de PDF** — dependência nova e arquitetura nova. Depois de responder, a medição final do S-A1 e o relatório fecham.

Respondidas nas ADRs: figuras/recorte no modo normal (A-017 — a leitura padrão passou a ser o PDF original) e Bionic/régua de foco no modo normal (A-032).
