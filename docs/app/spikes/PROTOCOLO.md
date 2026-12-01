# Protocolo de medição dos spikes do app (M0)

Vale para todos os relatórios `S-A*.md` desta pasta. Método reaproveitado do `docs/extractor/spikes/S4-performance.md` (§4.1 e §8) e da E8-T04 (`tests/manual/android-performance-checklist.md`).

## 1. Aparelho e estado
- **Aparelho:** Redmi Note 13, Android 15, Wi-Fi (mesma rede do PC quando for servir arquivo).
- **WebView:** anotar a versão exata antes da primeira medição: `adb shell dumpsys webviewupdate` (mostra o pacote e a versão do WebView atualizado).
- **Estado do aparelho, em toda rodada:** em repouso (nenhum app nosso aberto além do teste, sem atualizações em segundo plano) e **carregando** (no carregador, bateria ≥ 50%). Anotar a bateria no início e no fim.
- **Números do PC não valem como critério.** Servem só para orientar o que medir; a aprovação é sempre pelo número do aparelho (regra da ADR-092).

## 2. Memória (adb)
- O `performance.memory` do WebView é grosseiro (S4 §4.1) — **não usar**. O medidor oficial é:
  `adb shell dumpsys meminfo <pacote-do-app> | Select-String "TOTAL PSS"` (em kB).
- **3 amostras ociosas** antes de começar (registrar as três) e um laço amostrando a cada 200 ms durante a tarefa (Ctrl+C para parar), anotando o **maior** `TOTAL PSS` (pico).
- Critério de memória do projeto: **300 MB** no celular (ARCHITECTURE decisão 8, ADR-092); cada spike pode propor teto próprio (ex.: S-A2: 450 MB / plano B acima de 600 MB).

## 3. Tempo e quadros
- **3 rodadas** de cada medição; reportar **mediana e p95** (nunca a melhor rodada).
- Primeira rodada é fria (abertura/compilação); registrar separadamente e informar se foi incluída na mediana.
- Quadros lentos: medir o tempo de frame durante a rolagem/leitura (pelo menos: total de quadros, p95 e o pior quadro). Critérios em ms, por relatório.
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
5. **Se a sessão for cortada pelo limite de tokens:** o `docs/app/STATE.md` (bloco Handoff) diz o **ponto exato de retomada** — o que está feito, o que falta e o próximo comando.
