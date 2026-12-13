# Protocolo de medição dos spikes do app (M0)

Vale para todos os relatórios `S-A*.md` desta pasta. Método reaproveitado do `docs/extractor/spikes/S4-performance.md` (§4.1 e §8) e da E8-T04 (`tests/manual/android-performance-checklist.md`).

## 1. Aparelho e estado
- **Aparelho:** Redmi Note 13, Android 15, Wi-Fi (mesma rede do PC quando for servir arquivo).
- **WebView:** anotar a versão exata antes da primeira medição: `adb shell dumpsys webviewupdate` (mostra o pacote e a versão do WebView atualizado).
- **Estado do aparelho, em toda rodada:** em repouso (nenhum app nosso aberto além do teste, sem atualizações em segundo plano) e **carregando** (no carregador, bateria ≥ 50%). Anotar a bateria no início e no fim.
- **Números do PC não valem como critério.** Servem só para orientar o que medir; a aprovação é sempre pelo número do aparelho (regra da ADR-092).

## 2. Memória (adb)
- O `performance.memory` do WebView é grosseiro (S4 §4.1) — **não usar**.
- **O WebView roda a página num processo separado**, então o `dumpsys meminfo <pacote-do-app>` pode **não** incluir o heap do PDF.js. O medidor oficial é **somar o `TOTAL PSS` de todos os processos do app**:
  1. listar os processos: `adb shell ps -A | Select-String "<pacote-do-app>"` **e** `adb shell ps -A | Select-String webview` — anotar todos os PIDs (o processo principal do app e o do WebView; se aparecer mais algum com o pacote, soma também);
  2. para **cada** PID: `adb shell dumpsys meminfo <pid> | Select-String "TOTAL PSS"` (em kB);
  3. a **soma** desses `TOTAL PSS` é a memória do teste. **Registrar no relatório quais processos foram somados** (PID + nome de cada um).
- **3 amostras ociosas** antes de começar (registrar as três, já somadas) e um laço amostrando **a cada 1 s** durante a tarefa (Ctrl+C para parar), anotando o **maior** soma de `TOTAL PSS` (pico). Não é 200 ms: cada `dumpsys meminfo` demora mais que isso e o laço mais rápido atrasaria a própria medição.
- **Complemento (sem substituir o `dumpsys`):** no PC, `chrome://inspect` → *Performance monitor* da página inspecionada, anotando no pico o **heap JS** e o **número de nós de DOM** — separa o que é da página do que é do restante do processo.
- Critério de memória do app desde a A-094: **limite por parte** (leitor de PDF 500 MB, extração 500 MB), somando os processos do app. Antes era o critério do projeto: **300 MB** no celular (ARCHITECTURE decisão 8, ADR-092), avaliados **sobre a soma dos processos**; cada spike pode propor teto próprio (ex.: S-A2: 450 MB / plano B acima de 600 MB).

## 3. Tempo e quadros
- **3 rodadas** de cada medição; reportar **mediana e pior das 3** (nunca a melhor rodada). **Não** se reporta p95 com 3 amostras; p95 só entra quando o próprio laço mede **≥ 100 quadros/palavras** na rodada (aí sim se calcula p95 daqueles).
- Quadros medidos pelo Android: `adb shell dumpsys gfxinfo <pacote> reset` **antes** da rodada e `adb shell dumpsys gfxinfo <pacote> framestats` **depois**; conferir os dois contra os **deltas de `requestAnimationFrame` medidos dentro da página** — se divergirem, registrar os dois números e a causa provável.
- Anotar a **taxa de atualização da tela** da rodada (`adb shell settings get system peak_refresh_rate` e o Hz real visto no `dumpsys display`): os critérios em ms (34, 50) só se entendem com ela.
- Do período medido registrar, no mínimo: **total de quadros, mediana, pior das 3 rodadas e o pior quadro**; os critérios em ms ficam por relatório (ex.: S-A2).
- Primeira rodada é fria (abertura/compilação); registrar separadamente e informar se foi incluída na mediana.
- **OCR com bateria (S-A6):** rodar o serviço **nas duas configurações do HyperOS** e anotar o que o PO precisou configurar em cada uma — (a) **ajuste de bateria padrão** do HyperOS (pode matar o serviço em segundo plano) e (b) **sem restrições** (Ajustes → Aplicativos → app → Bateria → Sem restrições). Registrar no relatório qual delas aguentou a rodada inteira.
- Bateria baixa trava o CPU (E8-T04: 17% deu números conservadores); por isso o item 1 exige carga.

## 4. Formato do relatório `S-A*.md` (até 120 linhas)
Sem tabelas largas — o PO cola o relatório inteiro no chat. Máximo de 4 colunas por tabela; prefira listas.

```markdown
# S-A<n> · <título> · <data>
**Resumo** (5 linhas, no máximo)
1. O que foi medido.
2. Número principal (mediana/pico).
3. Contra o critério: passou ou não.
4. Limite importante / risco.
5. Decisão proposta.

## Método (3–6 linhas: aparelho, WebView, rodadas, como mediu)
## Resultado contra o critério
## Limitações (o que NÃO foi medido)
## Decisão proposta (para o PO; vira ADR se aceita)
```

## 5. Regras dos spikes (invioláveis)
1. **Corpus:** público só pelo `corpus/manifest.yaml`; privado só pela pasta `CORPUS_PRIVATE_DIR`. Citar PDFs privados **pelo id do manifest**.
2. **Nunca copiar PDF para o repositório** (o `pnpm check:no-pdf` reprova); nem texto de obra nos relatórios, issues ou commits — **no máximo 10 palavras** seguidas; **nunca** título ou autor de obra privada (use o id).
3. **Toda dependência nova** (npm, plugin de Capacitor, binário) passa pela auditoria de licenças antes de instalar: **só MIT, Apache, BSD, ISC** (ADR-006; GPL e AGPL bloqueadas), **versão exata** pinada, licença + tamanho anotados no relatório; depois, entrada em `DECISIONS.md`.
4. **Não mexer em `packages/`** — spikes do app ficam em `apps/spikes/s-aN-*/` (código descartável, sem PDF) e os dados/prints ficam no workspace privado (`CORPUS_PRIVATE_DIR`).
5. **Fora do workspace do pnpm:** cada spike vive em `apps/spikes/s-aN-*/`, **dois níveis abaixo da raiz**, e os globas do `pnpm-workspace.yaml` (`packages/*` e `apps/*`) alcançam só um nível — então **nenhum spike é pacote do workspace** (a pasta `apps/spikes/` também não tem `package.json`). Cada spike tem o **seu próprio `package.json` e o seu `pnpm-lock.yaml`** dentro da pasta dele: instalar **sempre** na pasta do spike, e **nunca** rodar `pnpm add`/`pnpm install` na raiz por causa de um spike — o `pnpm-lock.yaml` da raiz não pode mudar.
6. **Nunca commitar chave de assinatura:** `.jks`, `.keystore`, `key.properties` e equivalentes ficam fora do git (já cobertos pelo `.gitignore` de `apps/spikes`); APK e AAB também não entram no repositório — o app distribuído é entregue por outro canal, nunca pelo git.
7. **Se a sessão for cortada pelo limite de tokens:** o `docs/app/STATE.md` (bloco Handoff) diz o **ponto exato de retomada** — o que está feito, o que falta e o próximo comando.
