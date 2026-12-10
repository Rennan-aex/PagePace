# M1 · Base do app

**Objetivo:** Instalar no Android e abrir a lista de capítulos de um PDF N1 importado.
**Requisitos atendidos:** Biblioteca, cópia do PDF original, extração por etapas, cache e temas (A-021–A-023, A-031, A-047, A-056).
**Depende de:** M0-ARQ e extrator E1–E3.
**Critério de saída da fase:** No Redmi, importar um N1 com sumário e abrir a lista esperada. Fechar o app, mover o PDF de origem e reabrir offline com os mesmos dados. O cancelamento e a falta de espaço não deixam registros nem arquivos parciais. `pnpm verify` verde.

## Tarefas

### M1-T01 · Casca Android e temas
- **Status:** `done`
- **Requisitos:** A-023, A-030, A-034, A-047.
- **Objetivo:** Instalar o app-base e abrir uma tela inicial.
- **Entradas / dependências:** M0-ARQ, S-A1; [TELAS-notas-config.md](../ux/TELAS-notas-config.md) §§5–6. Aplicar [DESIGN.md](../DESIGN.md).
- **Passos sugeridos:** Configurar workspace, Vite e Capacitor · ligar tokens e catálogo · gerar APK de depuração.
- **Aceite (verificável):** APK instala no Redmi, abre em modo avião e alterna quatro temas. `pnpm verify` verde.
- **Fora de escopo:** Banco e seleção de PDFs.
- **Testes:** Validação dos tokens em `pnpm check:design` e instalação fria manual.
- **Checklist de aceite (Redmi, 2026-12-08):**
  - [x] APK instalado e tela inicial aberta com o app fechado, em modo avião e com Wi-Fi desligado.
  - [x] Apenas a abertura do Android foi observada antes da tela inicial, conforme A-060.
  - [x] Dia, Tarde, Noite e Meia-noite selecionados. Fundo e marcador conferidos na tela para cada tema.
  - [x] Meia-noite manteve o fundo preto puro ao fechar e reabrir.
  - [x] `pnpm verify`, incluindo `pnpm check:design`, e `pnpm eval --ci` passaram.

### M1-T02 · Persistência da biblioteca
- **Status:** `done`
- **Requisitos:** A-031, A-056.
- **Objetivo:** Salvar o registro do livro e publicar seu cache local.
- **Entradas / dependências:** M1-T01, S-A5; [TELAS-biblioteca.md](../ux/TELAS-biblioteca.md) §§4–5. Aplicar [DESIGN.md](../DESIGN.md).
- **Passos sugeridos:** Criar interface de persistência · aplicar migração SQLite · publicar cache após gravação completa.
- **Aceite (verificável):** Registro e Book sobrevivem à reabertura. Falha de escrita mantém os dados anteriores consistentes.
- **Fora de escopo:** Interface de busca e OCR.
- **Testes:** Integração com banco vazio/reaberto e falhas injetadas. Conferência no Redmi.
- **Validação:**
  - [x] O banco vazio foi migrado. O registro e o `Book` reaparecem ao reabrir.
  - [x] Falhas de arquivo e SQLite preservam a versão anterior nos testes de integração.
  - [x] No Redmi, o registro e o conteúdo sintético reapareceram após encerrar o processo e reabrir, mesmo após uma atualização rejeitada pelo SQLite.

### M1-T03 · Receber e copiar PDFs
- **Status:** `done`
- **Requisitos:** A-052, A-056.
- **Objetivo:** Copiar o PDF recebido para a pasta permanente.
- **Entradas / dependências:** M1-T02, S-A8; [TELAS-biblioteca.md](../ux/TELAS-biblioteca.md) §4. Aplicar [DESIGN.md](../DESIGN.md).
- **Passos sugeridos:** Receber seletor e intents · copiar por etapas e publicar ao concluir · tratar erros e cancelar.
- **Aceite (verificável):** Seletor, Abrir com e Compartilhar produzem cópias válidas. Origem removida não impede reabertura. Falha e cancelamento limpam a cópia parcial.
- **Fora de escopo:** Extrair conteúdo ou pedir acesso persistente à origem.
- **Testes:** Integração com fontes e falhas simuladas. Repetir os três caminhos no Redmi.
- [x] Seletor, Abrir com e Compartilhar receberam três PDFs no Redmi.
- [x] Após apagar as origens e reiniciar o app, os três registros apontaram para cópias privadas idênticas às origens.
- [x] Leitura interrompida e cancelamento descartaram os arquivos parciais nos testes Android. Falha ao salvar no banco removeu a cópia no teste de integração.

### M1-T04 · Extração por etapas e capítulos
- **Status:** `done`
- **Requisitos:** A-021, A-031, A-045.
- **Objetivo:** Gerar e reabrir o Book de um PDF com texto.
- **Entradas / dependências:** M1-T03, S-A4; [TELAS-biblioteca.md](../ux/TELAS-biblioteca.md) §§4–5. Aplicar [DESIGN.md](../DESIGN.md).
- **Passos sugeridos:** Ligar o extrator ao worker · encaminhar progresso e erros · salvar o Book e mostrar os capítulos.
- **Aceite (verificável):** Um N1 com sumário apresenta a lista esperada após importar e reiniciar offline. Registrar ms/página e pico de memória.
- **Fora de escopo:** OCR, rolagem do leitor e ajustes de heurística.
- **Testes:** Teste com PDF público autorizado e comparação de capítulos. Medição no Redmi.
- [x] PDF N1 Rebus (99 páginas) com 23 entradas no sumário, incluindo os oito capítulos esperados. Teste automatizado conferiu a ordem dos capítulos e a reabertura do Book.
- [x] No Redmi, o PDF importado na M1-T03 foi extraído e seu sumário reabriu após encerrar o processo em modo avião, com Wi-Fi desligado e sem nova extração.
- [x] Medição no Redmi: 3.561 ms de extração (36,0 ms/página), pico amostrado de 319,4 MB (311.921 KiB de PSS do app e do renderizador WebView, 25 amostras). O pico ficou acima de 300 MB (A-045). Medição com rolagem fica em M3.

### M1-T05 · Primeiro uso e catálogo
- **Status:** `done`
- **Requisitos:** A-021–A-025.
- **Objetivo:** Organizar livros importados e achar um título na biblioteca.
- **Entradas / dependências:** M1-T04; [TELAS-biblioteca.md](../ux/TELAS-biblioteca.md) §§1–6; [TELAS-notas-config.md](../ux/TELAS-notas-config.md) §§3–4. Aplicar [DESIGN.md](../DESIGN.md).
- **Passos sugeridos:** Ligar primeiro uso, vazio e lista · editar título, autor e tags · ligar busca, filtros, ordem e exclusão.
- **Aceite (verificável):** Busca encontra título, autor e tag. Selecionar duas tags exige ambas. Remover um livro libera seus arquivos locais.
- **Fora de escopo:** Modos de leitura e OCR.
- **Testes:** Testes de busca, filtros e exclusão. Checklist de primeiro uso e renomear no celular.
- [x] Busca por título, autor e tag. Duas tags exigem ambas. Busca e filtro permanecem ao fechar o painel.
- [x] Primeiro uso aplica as paletas e só aparece uma vez. Metadados editados sobrevivem à reabertura.
- [x] Excluir e cancelar importação removem a cópia privada e os caches. Os PDFs de origem continuam no aparelho.

## Checklist manual do PO ao fim da fase

- [ ] Importar pelo seletor, Abrir com e Compartilhar. Reabrir o mesmo livro offline e percorrer os quatro temas.

## Riscos

- Memória da S-A4 acima do orçamento. Medir extração isolada e deixar o ensaio simultâneo com rolagem para a integração do M3.
