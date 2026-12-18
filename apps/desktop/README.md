# Programa do PagePace para Windows (M5)

Casca local do PagePace no Windows feita com [Tauri 2](https://v2.tauri.app/) (A-053, A-106). A janela mostra a mesma interface do app Android (`apps/reader/dist`) no motor web do sistema, o WebView2 (Edge). Desde a M5-T02 (A-107) ela importa PDFs, guarda a biblioteca, o texto extraído e as notas no PC e funciona sem internet. Desde a M5-T03 (A-110) abre os dois leitores: o PDF original, desenhado na própria página com o PDF.js (seleção, destaques, notas com balão ao passar o ponteiro, atalhos de teclado), e o Dinâmico com o "contexto abaixo". O OCR no Windows tem validação própria.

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

## Onde ficam os dados

Tudo na pasta do app, `%APPDATA%\com.pagepace.desktop`:

- `pagepace_library.db`: banco SQLite (livros, etiquetas, progresso, posição, correções e notas), com as mesmas tabelas e migrações do Android (`apps/reader/src/library/storage.ts`).
- `pdfs/<sha256>.pdf`: a cópia de cada PDF importado. Depois de importar, o arquivo original pode ser movido ou apagado.
- `books/<sha256>.<0|1>.json`: o texto extraído (`Book`), gravado inteiro antes de o banco apontar para ele.

O Rust (`src-tauri/src/library.rs` e `import.rs`) só leva SQL e arquivos ao disco; o resto é o mesmo código do Android. A página lê os PDFs pelo protocolo `asset` do Tauri, liberado só para a pasta `pdfs`.

## Teste de abertura e da biblioteca

```powershell
pnpm --filter @pagepace/desktop smoke
```

Abre o programa compilado com `--probe` duas vezes, numa pasta de teste descartável (nunca na biblioteca do usuário). Na primeira, importa um PDF gerado pelo próprio teste. Depois apaga o original e abre de novo. Confere: versão do WebView2, leitor desenhado na janela, `localStorage`, página servida de dentro do programa (`http://tauri.localhost`), endereços de fora bloqueados pela CSP, livro, metadados, texto extraído e PDF de volta, e a busca e o filtro das Notas com 5.000 notas em até 100 ms. Por fim, numa terceira pasta, importa um livro de 300 páginas com uma imagem em cada uma e, ainda durante a importação, abre os leitores (`desktop-reader-probe.ts`): primeira página em até 2 s, rolagem por todas as páginas com no máximo 8 páginas desenhadas, seleção, destaque, nota, balão da nota por ponteiro, atalhos, Esc, "Ir para o trecho" e o Dinâmico com o contexto abaixo. Os testes do Rust: `cargo test` em `apps/desktop/src-tauri`.

Checklist manual em máquina limpa: [`tests/manual/m5-t01-windows-shell-checklist.md`](../../tests/manual/m5-t01-windows-shell-checklist.md).
