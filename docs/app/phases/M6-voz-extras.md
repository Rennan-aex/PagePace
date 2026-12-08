# M6 · Voz e extras

**Objetivo:** Ler em voz alta no Android com destaque e entregar os extras aprovados.
**Requisitos atendidos:** Voz padrão do Android, pacer-fade, avaliação do Bionic, exportação Markdown e definição de sincronização (A-032, A-055; pergunta 7).
**Depende de:** M2–M3, extrator E10. M5 para validar extras multiplataforma.
**Critério de saída da fase:** Ouvir um trecho no Android, mudar a velocidade e conferir destaque quando o motor fornece intervalos. Testar áudio sem intervalos. Exportar uma nota de teste para Markdown e validar os resultados das tarefas de extras. `pnpm verify` verde.

## Tarefas

### M6-T01 · Ponte da voz padrão
- **Status:** `todo`
- **Requisitos:** A-052, A-055.
- **Objetivo:** Ler um trecho com o TextToSpeech do Android.
- **Entradas / dependências:** M2-T02, S-A8(f), M0-D2; [TELAS-leitor-dinamico.md](../ux/TELAS-leitor-dinamico.md) §§1–3; [TELAS-notas-config.md](../ux/TELAS-notas-config.md) §3. Aplicar [DESIGN.md](../DESIGN.md).
- **Passos sugeridos:** Integrar ciclo de vida e eventos do motor · ligar velocidade, pausa e retomada · testar a voz local sem rede.
- **Aceite (verificável):** Ouvir um trecho offline no Redmi com voz local instalada. Ajuste de velocidade e parar funcionam; eventos de sessões canceladas são descartados.
- **Fora de escopo:** Kokoro, voz para Windows e destaque sincronizado.
- **Testes:** Teste de adaptador com motor simulado e execução no Redmi em modo avião.

### M6-T02 · Destaque sincronizado com voz
- **Status:** `todo`
- **Requisitos:** A-032, A-055.
- **Objetivo:** Destacar o intervalo que o motor está falando.
- **Entradas / dependências:** M6-T01; [TELAS-leitor-dinamico.md](../ux/TELAS-leitor-dinamico.md) §§1–4. Aplicar [DESIGN.md](../DESIGN.md).
- **Passos sugeridos:** Mapear onRangeStart para posição · tratar grupos de palavras · restaurar estado ao parar.
- **Aceite (verificável):** Com intervalos, destaque acompanha palavra ou grupo. Ao faltar intervalo, o áudio segue. Pausar limpa o destaque ativo.
- **Fora de escopo:** Estimativas de tempo para motores sem intervalos.
- **Testes:** Testes de intervalo, ausência de evento e cancelamento. Conferir visualmente com uma voz compatível.

### M6-T03 · Pacer-fade
- **Status:** `todo`
- **Requisitos:** A-032; marco M6.
- **Objetivo:** Adicionar pacer-fade como modo de exibição da leitura dinâmica.
- **Entradas / dependências:** M2-T04; [TELAS-leitor-dinamico.md](../ux/TELAS-leitor-dinamico.md) §§1, 3–4 e [TELAS-notas-config.md](../ux/TELAS-notas-config.md) §3. Aplicar [DESIGN.md](../DESIGN.md).
- **Passos sugeridos:** Definir o comportamento visual da transição · ligar o modo ao relógio existente · verificar redução de animações.
- **Aceite (verificável):** Pacer-fade preserva palavra, ritmo e posição ao trocar de modo. Reduzir animações usa transição sem fade.
- **Fora de escopo:** Bionic e voz.
- **Testes:** Testes de troca de modo e ritmo. Checklist visual no celular com palavras curtas e longas.

### M6-T04 · Avaliar Bionic e letra de foco
- **Status:** `todo`
- **Requisitos:** A-032; pergunta 7.
- **Objetivo:** Validar se Bionic pode ser oferecido no pacer sem prejudicar a letra de foco.
- **Entradas / dependências:** M6-T03; [TELAS-leitor-dinamico.md](../ux/TELAS-leitor-dinamico.md) §§3–4. Aplicar [DESIGN.md](../DESIGN.md).
- **Passos sugeridos:** Montar variações com e sem letra de foco · comparar em trechos com palavras curtas e longas · registrar resultado e incluir opção se aprovada.
- **Aceite (verificável):** Comparação com o ORP documentada e decisão sobre Bionic registrada. Se aprovado, a opção preserva a posição da letra de foco.
- **Fora de escopo:** Bionic no leitor PDF.
- **Testes:** Conferência no celular com a letra de foco ligada e desligada. Teste de posicionamento se a opção entrar.

### M6-T05 · Exportar notas para Markdown
- **Status:** `todo`
- **Requisitos:** A-019, A-031.
- **Objetivo:** Gerar um arquivo de notas portátil a partir da biblioteca local.
- **Entradas / dependências:** M3-T04; [TELAS-notas-config.md](../ux/TELAS-notas-config.md) §§1–2. Aplicar [DESIGN.md](../DESIGN.md).
- **Passos sugeridos:** Mapear nota, referência de página e citação · formatar e salvar localmente · validar abertura do arquivo.
- **Aceite (verificável):** Exportar duas notas de livros diferentes preserva títulos, texto e referência de página. Cancelar a gravação preserva os dados.
- **Fora de escopo:** Envio automático, conta ou nuvem.
- **Testes:** Teste com caracteres especiais e notas vazias. Abrir a exportação gerada no dispositivo.

### M6-T06 · Definir sincronização
- **Status:** `todo`
- **Requisitos:** A-031, A-053; marco M6.
- **Objetivo:** Escolher com o PO o escopo da sincronização.
- **Entradas / dependências:** M5-T04 e M6-T05; [TELAS-notas-config.md](../ux/TELAS-notas-config.md) §§3–4. Aplicar [DESIGN.md](../DESIGN.md).
- **Passos sugeridos:** Listar dados candidatos e limites · desenhar casos de conflito, remoção e perda de rede · registrar decisão e quebrar eventual implementação em tarefas.
- **Aceite (verificável):** Decisão explícita identifica dados, forma de transportar, resolução de conflito e o que a pessoa pode escolher. Se aprovada, plano inclui teste offline e restauração entre dois dispositivos.
- **Fora de escopo:** Implementar conta, servidor ou copiar arquivos antes da decisão.
- **Testes:** Revisão dos casos de alteração simultânea, exclusão e perda de conexão com o PO.

## Checklist manual do PO ao fim da fase

- [ ] Testar voz local em modo avião, pausa e retomada. Comparar modos visuais e abrir Markdown exportado.

## Riscos

- Nem todo motor do Android envia intervalos. Sincronização exige revisão com o PO sobre dados, privacidade e conflitos, considerando a biblioteca local de A-031.
