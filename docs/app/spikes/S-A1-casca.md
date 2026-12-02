# S-A1 · Toolchain e casca · 2026-12-02

**Resumo**
1. O que foi medido: casca Vite + TypeScript + Capacitor no Redmi — abertura a frio (3 rodadas), versão do WebView, lista de processos do app e soma da memória dos processos.
2. Número principal: abertura a frio **mediana 1221 ms** (pior 1327 ms); soma preliminar da memória (app aberto, **sem PDF**): **198,6 MB**.
3. Contra o critério: APK instala e abre ✓, abertura e WebView registrados ✓, comando da soma validado com os PIDs ✓ — **falta** só a validação "com PDF aberto" (bloqueada na OQ 14).
4. Limite importante: o **WebView do Android não renderiza PDF** (iframe e tela cheia ficam em branco); bateria esteve em 37–41% (PROTOCOLO §1 pedia ≥ 50%).
5. Decisão proposta: fechar o S-A1 com **pdf.js mínimo** no spike para a validação com PDF (OQ 14, opção a); a casca está aprovada como base do app.

## Método
- Aparelho: Redmi Note 13 (23129RA5FL), Android 15, USB carregando, tela a 60 Hz; WebView `com.google.android.webview` **157.0.8103.50** (`adb shell dumpsys webviewupdate`).
- Projeto em `apps/spikes/s-a1-casca/` (Vite 8.4.1 + TypeScript 5.9.3 + Capacitor 9.0.0 — auditados na A-034), lockfile próprio; APK debug gerado por Gradle e instalado por `adb install -r`.
- Página importa `docs/app/ux/tokens.css` (fonte única) e mostra os 4 temas; o fundo do cartão usa `--bg`, então a Meia-noite exibe **#000000** (correção pedida pelo PO, verificada pixel a pixel na captura).
- Abertura a frio: `adb shell am force-stop com.pagepace.casca` + `adb shell am start -W -n com.pagepace.casca/.MainActivity`, 3 rodadas; mediana e pior das 3 (PROTOCOLO §3).
- Processos e memória: `adb shell ps -A` filtrado por pacote e por `webview`; um `adb shell dumpsys meminfo <pid> | Select-String "TOTAL PSS"` por PID, 3 amostras ociosas com 1 s entre elas.

## Resultado contra o critério
**Cumprido**
- APK instala e abre no Redmi (launch COLD; captura confere os 4 temas).
- Abertura a frio (TotalTime, ms): **1327 · 1221 · 1206** → mediana **1221**, pior **1327**; a 1ª abertura pós-instalação foi 1668 ms (registrada à parte, fora da mediana). Bateria 40 → 40% nas rodadas.
- WebView: **157.0.8103.50** (versionCode 810305003, targetSdk 36).
- Processos do app (comandos exatos do PROTOCOLO §2):
  - `adb shell ps -A | Select-String "com.pagepace.casca"` → **12574** `com.pagepace.casca` (principal)
  - `adb shell ps -A | Select-String "webview"` → `webview_zygote` 3168 (fábrica compartilhada, **não** soma), sandboxed de **outros** apps 6730 / 7649 / 13122 / 27972 (**não** somam) e o **nosso** **12698** (apareceu ao abrir o app; dono confirmado no `dumpsys activity oom`: `12698 … <= Proc{12574:com.pagepace.casca}`)
  - soma oficial = **12574 + 12698**
- Comando exato da soma — validação preliminar (app aberto ocioso, **sem PDF**), `TOTAL PSS` em kB por PID:
  - amostra 1: 12574 = 137594 · 12698 = 58811 · **soma 196405 (191,8 MB)**
  - amostra 2: 12574 = 140639 · 12698 = 62680 · **soma 203319 (198,6 MB)**
  - amostra 3: 12574 = 140643 · 12698 = 62684 · **soma 203327 (198,6 MB)**

**Pendente**
- Validação da soma **com um PDF aberto no app** — bloqueada pela **OQ 14** (WebView não renderiza PDF; ver Limitações).

## Limitações
- **Sem PDF aberto:** iframe e navegação em tela cheia ficam em branco no WebView 157; o fetch do arquivo funciona (`200 application/pdf`, 976 bytes). É limitação conhecida do Android WebView (ionic-team/capacitor#7076), não defeito do spike.
- Bateria **37 → 41%** (carregando por USB), abaixo do ≥ 50% do PROTOCOLO §1 — números podem estar conservadores; repetir com carga maior se o PO julgar necessário.
- Não medido (fora do escopo do S-A1): quadros/`gfxinfo`, zoom, `chrome://inspect` (heap JS), rolagem.
- O APK é debug com keystore gerado na máquina; nenhum artefato de build nem chave está no git.

## Decisão proposta
- **Casca aprovada:** Vite + TS + Capacitor 9 no Redmi, página com os 4 temas do `tokens.css` (Meia-noite preto puro), APK instalável — toolchain pronta para os próximos spikes.
- **Para fechar o S-A1** (OQ 14): usar **pdf.js mínimo** (a versão já pinada do extrator) no spike só para exibir a página de amostra e repetir a soma com o PDF aberto — recomendado, pois é exatamente o caminho que o S-A2 vai usar; alternativa é validar sem PDF agora e repetir a medição no S-A2 (muda o aceite do S-A1).
