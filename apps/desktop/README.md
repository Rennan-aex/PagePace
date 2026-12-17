# Programa do PagePace para Windows (M5)

Casca local do PagePace no Windows feita com [Tauri 2](https://v2.tauri.app/) (A-053, A-106). A janela mostra a mesma interface do app Android (`apps/reader/dist`) no motor web do sistema, o WebView2 (Edge). Nesta etapa (M5-T01) ela só abre o primeiro uso, a biblioteca e as configurações: importar PDF, banco e arquivos locais chegam na M5-T02.

## O que é preciso no PC (uma vez)

- Node e pnpm do projeto.
- Rust (`rustup`, toolchain `stable-x86_64-pc-windows-msvc`).
- Build Tools do Visual Studio 2022 com "Desenvolvimento para desktop com C++" (compilador MSVC e Windows 11 SDK).
- WebView2: já vem no Windows 11 e no Windows 10 atualizado.

## Montar o instalador

No PowerShell, na raiz do repositório:

```powershell
pnpm install --frozen-lockfile
pnpm --filter @pagepace/desktop build
```

`build` roda `scripts/prepare-shell.mjs` (cor de abertura e nome vindos de `docs/app/ux/tokens.css` e `TEXTOS.md`, e o ícone desenhado a partir dos mesmos tokens), monta a interface do leitor e compila. O instalador sai em `apps/desktop/src-tauri/target/release/bundle/nsis/PagePace_<versão>_x64-setup.exe`. Ele instala só para o usuário atual (sem pedir administrador) e, se faltar o WebView2, baixa o instalador da Microsoft (precisa de internet só nesse caso).

## Teste de abertura

```powershell
pnpm --filter @pagepace/desktop smoke
```

Abre o programa compilado com `--probe`, espera a interface desenhar e confere: versão do WebView2, leitor desenhado na janela, `localStorage`, escrita e leitura na pasta de dados do app (`%APPDATA%\com.pagepace.desktop`) e página servida de dentro do programa (`http://tauri.localhost`). A política de conteúdo (CSP) bloqueia qualquer endereço de fora, então a casca não depende de internet. Os testes do Rust: `cargo test` em `apps/desktop/src-tauri`.

Checklist manual em máquina limpa: [`tests/manual/m5-t01-windows-shell-checklist.md`](../../tests/manual/m5-t01-windows-shell-checklist.md).
