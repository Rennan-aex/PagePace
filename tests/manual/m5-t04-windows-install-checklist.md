# Checklist manual: instalar, atualizar e restaurar no Windows (M5-T04)

No PC com Windows. Use um PDF público com texto (não escaneado). O instalador sai de `pnpm --filter @pagepace/desktop build` em `apps/desktop/src-tauri/target/release/bundle/nsis/`.

## Instalação limpa e sem internet
- [ ] Rode o instalador `PagePace_<versão>_x64-setup.exe`. Ele não pede administrador e termina com o PagePace no menu Iniciar.
- [ ] Desligue a internet (Wi-Fi e cabo). Abra o PagePace, importe o PDF, abra a leitura padrão e o Dinâmico, crie um destaque e uma nota.
- [ ] Feche e abra o programa de novo, ainda sem internet: o livro, a nota e a página em que você parou continuam lá.

## Cópia de segurança
- [ ] Em **Configurações › Aplicativo**, clique em **Fazer cópia de segurança** e escolha uma pasta (por exemplo, Documentos). O aviso embaixo diz "Cópia salva em …" e a pasta "PagePace cópia AAAA-MM-DD" aparece lá.
- [ ] Mude alguma coisa: renomeie o livro, apague a nota e troque a paleta.
- [ ] Clique em **Restaurar cópia de segurança** e escolha a pasta "PagePace cópia …". A janela "Restaurar esta cópia?" mostra quantos livros e notas a cópia tem. Clique em **Restaurar**.
- [ ] O programa recarrega com o nome antigo do livro, a nota de volta, a paleta de antes e a mesma página do PDF.
- [ ] Clique em **Restaurar cópia de segurança** e escolha uma pasta qualquer (que não seja cópia): aparece "Esta pasta não é uma cópia do PagePace." e nada muda.

## Atualização por cima
- [ ] Com livros e notas no programa, rode o instalador de uma versão mais nova (ou o mesmo de novo). Ao abrir, livros, notas, posição e configurações continuam iguais.

## Desinstalar
- [ ] Desinstale pelo Windows (**Configurações › Aplicativos**) sem marcar a opção de apagar os dados. Instale de novo: a biblioteca volta. Para começar do zero, marque a opção de apagar os dados ao desinstalar.
