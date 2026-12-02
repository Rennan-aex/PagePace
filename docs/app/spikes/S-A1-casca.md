# S-A1 · Toolchain e casca · 2026-12-02

**Resumo**
1. O que foi medido: casca Vite + TypeScript + Capacitor no Redmi — abertura a frio (3 rodadas), versão do WebView, processos do app e soma da memória, agora **com o PDF aberto** (renderizado por pdf.js).
2. Número principal: abertura a frio **mediana 1209 ms** (pior 1405 ms); memória com PDF aberto **227 MB** (soma dos 2 processos, estável em 3 amostras).
3. Contra o critério: APK instala e abre ✓, abertura e WebView registrados ✓, **soma validada com PDF aberto** ✓ — S-A1 cumprido.
4. Limite importante: o WebView do Android não renderiza PDF por si só; usamos pdf.js mínimo (opção 1A da OQ 14). Bateria 37–44% (PROTOCOLO §1 pedia ≥ 50%).
5. Decisão proposta: casca aprovada como base do app; o S-A2 pode começar.

## Método
- Aparelho: Redmi Note 13 (23129RA5FL), Android 15, USB carregando, tela a 60 Hz; WebView `com.google.android.webview` **157.0.8103.50** (`adb shell dumpsys webviewupdate`).
- Projeto em `apps/spikes/s-a1-casca/` (Vite 8.4.1 + TypeScript 5.9.3 + Capacitor 9.0.0, A-034), lockfile próprio; APK debug gerado por Gradle e instalado com `adb install -r`.
- Página importa `docs/app/ux/tokens.css` e mostra os 4 temas; o fundo do cartão usa `--bg`, então a Meia-noite exibe **#000000** (correção pedida pelo PO, verificada pixel a pixel na captura).
- O PDF de amostra é gerado por script (976 bytes, nunca versionado) e renderizado com **pdfjs-dist 6.4.299** — a versão pinada do extrator, Apache-2.0 (opção 1A da OQ 14, escolhida pelo PO em 2026-12-02).
- Abertura a frio: `adb shell am force-stop com.pagepace.casca` + `adb shell am start -W -n com.pagepace.casca/.MainActivity`, 3 rodadas; mediana e pior das 3 (PROTOCOLO §3).
- Memória: `adb shell ps -A` filtrado por pacote e por `webview`, dono de cada PID confirmado no `dumpsys activity oom`; um `adb shell dumpsys meminfo <pid> | Select-String "TOTAL PSS"` por PID, 3 amostras com 1 s entre elas.

## Resultado contra o critério
**Cumprido**
- APK instala e abre no Redmi (launch COLD; captura confere os 4 temas e a página do PDF renderizada).
- Abertura a frio — build final com pdf.js (TotalTime, ms): **1405 · 1206 · 1209** → mediana **1209**, pior **1405**; a 1ª abertura pós-instalação foi 2776 ms (registro à parte, fora da mediana). Build anterior, sem pdf.js: 1327/1221/1206 — mesmo patamar. Bateria 44% nas rodadas.
- WebView: **157.0.8103.50** (versionCode 810305003, targetSdk 36).
- Processos do app com o PDF aberto (comandos exatos do PROTOCOLO §2):
  - `adb shell ps -A | Select-String "com.pagepace.casca"` → **15766** `com.pagepace.casca` (principal)
  - `adb shell ps -A | Select-String "webview"` → `webview_zygote` 3168 (fábrica compartilhada, **não** soma), sandboxed de **outros** apps 6730 / 7649 / 13122 / 16429 / 27972 (dono de cada um confirmado no oom, **não** somam) e o **nosso** **16103** (`u0a420i58 <= Proc{15766:com.pagepace.casca}`)
  - soma oficial = **15766 + 16103**
- Soma com **PDF aberto** (pdf.js com a página 1 no ar, ocioso), `TOTAL PSS` em kB por PID:
  - amostra 1: 15766 = 151210 · 16103 = 81302 · **soma 232512 (227,1 MB)**
  - amostra 2: 15766 = 151126 · 16103 = 81302 · **soma 232428 (227,0 MB)**
  - amostra 3: 15766 = 151130 · 16103 = 81302 · **soma 232432 (227,0 MB)**
- Referência sem PDF (build anterior, app aberto sem render): 196405 / 203319 / 203327 kB — no máximo 198,6 MB.

## Limitações
- O PDF é uma página gerada localmente, não um livro do corpus; o S-A2 repete as medições com os PDFs reais.
- Bateria **37 → 44%** (carregando por USB), abaixo do ≥ 50% do PROTOCOLO §1 — os números podem estar conservadores.
- Não medido (fora do escopo do S-A1): quadros/`gfxinfo`, zoom, `chrome://inspect` (heap JS), rolagem.
- APK debug com keystore gerado na máquina; nenhum artefato de build, chave ou PDF está no git.

## Decisão proposta
- **Casca aprovada:** Vite + TS + Capacitor 9 + pdf.js no Redmi — toolchain pronta para os próximos spikes.
- O WebView do Android não renderiza PDF sozinho (ionic-team/capacitor#7076): no app, PDF será aberto por **pdf.js** (A-017), comportamento confirmado no aparelho.
