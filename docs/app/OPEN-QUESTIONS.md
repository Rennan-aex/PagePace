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
11. **Critérios do S-A2 (render do PDF):** confirmar com o PO os valores propostos — 1ª página até 2 s, pico até 450 MB no PDF de imagens, **LIMITE 95% dos quadros abaixo de 50 ms (reprova) e META 95% abaixo de 34 ms (só registrar)**; plano B acima de 600 MB ou travadas recorrentes acima de 200 ms.
12. **Biblioteca de UI:** nenhuma, Preact, Solid ou Svelte — decidir no S-A7 por medição (tamanho do bundle, tempo de montagem e jitter do leitor dinâmico).
13. **Copiar o PDF para o armazenamento do app ou só referenciar o arquivo de origem?** Copiar dobra o espaço ocupado por cada livro (bibliotecas grandes pagam o dobro) e independe do arquivo original continuar no lugar; referenciar economiza espaço, mas exige permissão persistente de leitura (S-A8e) e o arquivo pode sumir. Decisão registrada em M0-D1, com o custo de espaço medido no S-A5.

Respondidas nas ADRs: figuras/recorte no modo normal (A-017 — a leitura padrão passou a ser o PDF original) e Bionic/régua de foco no modo normal (A-032).
