# M5 · Programa para Windows

**Objetivo:** Instalar o programa local e validar a paridade de leitura e anotações.
**Requisitos atendidos:** Biblioteca local, leitor original, leitura dinâmica com contexto inferior, atalhos e notas (A-031, A-053, A-056).
**Depende de:** M1–M3 e relatório M0-D1. OCR no Windows e voz têm validações próprias.
**Critério de saída da fase:** Em instalação Windows limpa e offline após preparação, importar, ler nos dois modos, criar e recuperar uma nota. Com 5.000 notas, busca e filtro ≤100 ms. Atualizar preservando biblioteca, posição e notas e restaurar a partir de uma cópia de segurança. `pnpm verify` verde.

## Tarefas

### M5-T01 · Validar a casca do Windows
- **Status:** `done` (2026-12-17, A-106; Tauri 2 aprovado, Electron não precisou ser medido; checklist `tests/manual/m5-t01-windows-shell-checklist.md`)
- **Requisitos:** A-053.
- **Objetivo:** Testar Tauri no Windows e registrar a escolha da casca local.
- **Entradas / dependências:** M0-D1 e M1-T01; [TELAS-biblioteca.md](../ux/TELAS-biblioteca.md) §§1–2; [TELAS-notas-config.md](../ux/TELAS-notas-config.md) §6. Aplicar [DESIGN.md](../DESIGN.md).
- **Passos sugeridos:** Validar execução, WebView2 e acesso local · testar instalação com e sem WebView2 · comparar Electron se o caminho principal falhar.
- **Aceite (verificável):** Instalador abre a casca no Windows e registra versão do motor, funcionamento offline e limitações; alternativa medida quando acionada.
- **Fora de escopo:** Tela de leitura, OCR e voz.
- **Testes:** Teste de abertura no Windows e checklist em máquina limpa.

### M5-T02 · Ligar arquivos e banco locais
- **Status:** `done` (2026-12-17, A-107; `pnpm --filter @pagepace/desktop smoke` importa, apaga a fonte, reabre e mede 5.000 notas; checklist `tests/manual/m5-t02-windows-library-checklist.md`)
- **Requisitos:** A-031, A-053, A-056.
- **Objetivo:** Abrir e guardar livros e anotações na pasta de dados do Windows.
- **Entradas / dependências:** M5-T01 e M1-T02–T05; [TELAS-biblioteca.md](../ux/TELAS-biblioteca.md) §§2, 4–6; [TELAS-notas-config.md](../ux/TELAS-notas-config.md) §1. Aplicar [DESIGN.md](../DESIGN.md).
- **Passos sugeridos:** Adaptar seletor e caminhos locais · ligar SQLite e cache · medir busca e filtro.
- **Aceite (verificável):** PDF, Book e metadados reabrem offline após mover a fonte. Busca e filtro ≤100 ms com 5.000 notas.
- **Fora de escopo:** Sincronização e recursos próprios do Android.
- **Testes:** Integração com arquivos, banco e falha de disco. Medição local no Windows.

### M5-T03 · Leitores e controles de desktop
- **Status:** `done` (2026-12-18, A-110; `pnpm --filter @pagepace/desktop smoke` abre os dois leitores durante a importação de 300 páginas; checklist `tests/manual/m5-t03-windows-readers-checklist.md`)
- **Requisitos:** A-017, A-019, A-050, A-053.
- **Objetivo:** Abrir o original e a leitura dinâmica com controles adequados ao Windows.
- **Entradas / dependências:** M5-T02 e M3; [TELAS-leitor-pdf.md](../ux/TELAS-leitor-pdf.md) §§1–3; [TELAS-leitor-dinamico.md](../ux/TELAS-leitor-dinamico.md) §§1–3; [TELAS-notas-config.md](../ux/TELAS-notas-config.md) §1. Aplicar [DESIGN.md](../DESIGN.md).
- **Passos sugeridos:** Integrar visualizador original e seleção · ligar atalhos e contexto inferior · mostrar nota ao passar o ponteiro.
- **Aceite (verificável):** Ler nos dois modos, anotar e reabrir pelo trecho. Atalhos, contexto inferior e nota por ponteiro passam no checklist. Medir primeira página, rolagem e memória com importação.
- **Fora de escopo:** TTS para Windows e sincronização.
- **Testes:** Testes de atalhos e adaptadores. Conferir os leitores com teclado e mouse.

### M5-T04 · Instalação, atualização e recuperação
- **Status:** `done` (2026-12-18, A-111; `smoke` faz cópia e restauração e confere a rede; `update-check` instala, atualiza por cima e desinstala com identidade de teste; checklist `tests/manual/m5-t04-windows-install-checklist.md`)
- **Requisitos:** A-053, A-056.
- **Objetivo:** Verificar distribuição e continuidade dos dados locais.
- **Entradas / dependências:** M5-T03; [TELAS-biblioteca.md](../ux/TELAS-biblioteca.md) §§2, 5; [TELAS-notas-config.md](../ux/TELAS-notas-config.md) §§1, 4. Aplicar [DESIGN.md](../DESIGN.md).
- **Passos sugeridos:** Gerar instalador · atualizar uma instalação com dados · restaurar cópia de segurança e conferir atividade de rede.
- **Aceite (verificável):** Instalação e atualização preservam metadados, notas e posição. Recuperação restaura os dados. Importar e ler sem rede após instalação.
- **Fora de escopo:** Serviço online de cópia e implantação pública.
- **Testes:** Checklist em instalação limpa e atualização por cima da versão anterior.

## Checklist manual do PO ao fim da fase

- [ ] Executar checklist de instalação, funcionamento offline, atalhos, contexto inferior e atualização com um PDF público.

## Riscos

- Se Tauri falhar por limitação do motor web ou da integração, repetir o cenário em Electron e registrar os custos antes da escolha (A-053).
