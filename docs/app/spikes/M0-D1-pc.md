# M0-D1 — Versão para PC

**Proposta de 2026-12-08, aguardando escolha na pergunta 1.** Começar no Windows com um programa local. Avaliar Tauri primeiro no M5, com Electron como alternativa se o motor web do Windows ou a integração local impedir o cumprimento dos critérios. A interface e o núcleo TypeScript podem ser reaproveitados. O acesso aos arquivos e ao banco fica em adaptadores da plataforma.

## Evidências do Android

- **S-A4 · Extração e leitura.** O pico chegou a 633,8 MB com rolagem e extração simultâneas no teste com PDF.js. O cache persistiu 245 MB na rodada. Medir leitura e importação juntas no PC antes de prometer desempenho. [Relatório S-A4](S-A4-extrator.md)
- **S-A5 · Biblioteca.** SQLite ficou abaixo de 14 ms na busca e em até 8,2 ms no filtro. A busca por varredura no IndexedDB chegou a 160,4 ms. A-031 escolheu SQLite para os dados da biblioteca e cache local para o conteúdo completo dos livros. Um índice no navegador ou SQLite compilado para a web exigiriam validação própria. [Relatório S-A5](S-A5-armazenamento.md)
- **S-A6 · OCR (reconhecimento de texto em imagens).** A mediana padrão foi de cerca de 19 s por página no Redmi. O número descreve aquele aparelho e aquela configuração. A decisão sobre OCR em lote fica no M4. [Relatório S-A6](S-A6-ocr.md)

## Opções para o PC

| Opção | Vantagem | Custo ou condição |
|---|---|---|
| **A · Site instalável (PWA)** | Acesso por link, instalação opcional e atualização pela web. Pode abrir e funcionar sem internet após preparar os recursos locais. | Banco e arquivos ficam sujeitos à cota e às regras do navegador. Validar a busca, a retenção se o pedido de persistência for negado e a recuperação por exportação. [Microsoft Edge](https://learn.microsoft.com/en-us/microsoft-edge/progressive-web-apps/how-to/offline) · [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria) |
| **B · Programa local** | SQLite e arquivos na pasta de dados do app, com acesso por seletor do Windows. Tauri usa o motor web do sistema e oferece integração com SQLite. | Distribuir e manter um instalador e testar atualização sem perda de dados. Tauri depende do WebView2. Electron inclui Chromium e Node.js, com manutenção das versões distribuídas junto com o programa. [Tauri · instalador](https://v2.tauri.app/distribute/windows-installer/) · [Tauri · SQLite](https://v2.tauri.app/plugin/sql/) · [Electron](https://www.electronjs.org/docs/latest/tutorial/security/) |

## Critérios para validar no M5

1. **Uso sem internet e privacidade.** Após a preparação inicial, reiniciar o PC sem rede, abrir um PDF local, ler e guardar uma anotação. Religar a rede e conferir que a importação e a leitura não enviam o PDF nem as anotações.
2. **Arquivos e recuperação.** Abrir PDFs pelo seletor e testar o acesso após reabrir o app, conforme a escolha da M0-D3. Conferir que os metadados, as anotações e a posição sobrevivem à atualização e podem ser restaurados a partir de uma cópia de segurança. Para a PWA, testar também a negativa de persistência e a falta de espaço.
3. **Desempenho.** Usar a carga de 5.000 notas do S-A5 e verificar busca e filtro em até 100 ms. Nos PDFs públicos de teste, medir tempo até a primeira página, pico de memória durante extração com rolagem e fluidez. Identificar o PC e a versão do motor web ao registrar resultados.
4. **Distribuição.** Para o programa, testar a instalação no Windows com e sem WebView2 disponível e a abertura após a atualização. Se Tauri falhar por limitação do motor web ou da integração, repetir o caso no Electron e registrar o custo de distribuição antes de decidir. Se o acesso por link se tornar prioritário, reconsiderar a PWA pelos mesmos critérios de dados e desempenho.

A pausa com contexto e a trilha interativa ficam no M2 (A-050). O formato do PC só será registrado como decisão após a resposta à pergunta 1.
