---
name: ui-task
description: Use em QUALQUER tarefa de UI do PagePace (tela, componente, texto ou cor). Lê DESIGN.md e só a seção da tela em TELAS-*.md, obriga cor/texto vindo dos arquivos oficiais e termina com o checklist de aceite e a lista do que o PO deve olhar no celular.
---

# Tarefa de UI

Antes de qualquer linha de interface, siga a seção **Interface** do AGENTS.md. Nada de improvisar cor, texto ou layout.

## Passos (nesta ordem)
1. Leia `docs/app/DESIGN.md` inteiro e **só a seção da sua tela** em `docs/app/ux/TELAS-*.md` — não abra as outras telas (leitura econômica).
2. **Cor:** somente tokens de `docs/app/ux/tokens.css`. **Texto visível:** somente `docs/app/ux/TEXTOS.md`. O portão `pnpm check:design` reprova contraste baixo e cor escrita fora dos tokens.
3. A spec não cobriu algo? Escolha a opção mais conservadora e registre em `docs/app/ux/LACUNAS.md` (o que faltava e o que você decidiu). Não invente comportamento novo.
4. Implemente, rode `pnpm verify` (verde) e `pnpm check:design` (verde).
5. Feche com o relatório final abaixo: checklist de aceite da tela marcado e a lista do que o PO deve olhar no celular.

## Relatório final de UI (obrigatório)

```
## Relatório de UI — <tarefa>
- **Telas tocadas:** docs/app/ux/TELAS-<tela>.md (+ quais)
- **Critérios de aceite:** N de N marcados (os não marcados: motivo)
- **Lacunas registradas:** docs/app/ux/LACUNAS.md — <resumo> (ou "nenhuma")
- **O que o PO deve olhar no celular:**
  1. <passo concreto, ex.: "abrir a tela X e conferir o botão Y">
  2. ...
```

O PO é iniciante: cada item do celular deve dizer onde olhar e o que está certo, em uma frase.
