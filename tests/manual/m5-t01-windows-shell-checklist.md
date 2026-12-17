# Checklist manual: casca do Windows (M5-T01)

No PC com Windows 10 ou 11, com o instalador `PagePace_0.28.42_x64-setup.exe` (gerado por `pnpm --filter @pagepace/desktop build`).

## Instalar e abrir
- [ ] Dê dois cliques no instalador. Ele não pede senha de administrador e termina sozinho.
- [ ] Abra o PagePace pelo menu Iniciar. A janela abre laranja por um instante e logo mostra o primeiro uso (Idioma e Paleta).
- [ ] Escolha o idioma e a paleta: a janela muda na hora. Termine o primeiro uso: aparece a Biblioteca (aba Início).
- [ ] Feche e abra de novo: o idioma e a paleta escolhidos continuam.

## Sem internet
- [ ] Desligue o Wi-Fi (ou tire o cabo). Abra o PagePace: tudo do item anterior funciona igual.

## Máquina sem WebView2 (se houver uma, por exemplo um Windows 10 antigo sem atualizações)
- [ ] Com internet, rode o instalador: ele baixa e instala o WebView2 e depois abre o PagePace.
- [ ] Sem internet, o instalador avisa que não conseguiu baixar o WebView2 (limitação registrada na A-106).

## Desinstalar
- [ ] Em Configurações > Aplicativos, desinstale o PagePace: ele some do menu Iniciar.
