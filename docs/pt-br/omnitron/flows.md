---
id: "pt-br/omnitron/flows"
slug: "/pt-br/docs/omnitron/flows"
title: "Fluxos de eventos"
description: "Observe um host, modele decisões e envie uma notificação, uma tarefa de manutenção revisada ou trabalho para um membro do Studio."
locale: "pt-br"
canonicalId: "omnitron/flows"
canonicalSha256: "92261f111f655c4a"
---

# Fluxos de eventos {#event-flows}

Um fluxo transforma uma observação em uma decisão no controlador que detém o workspace. Um administrador pode desenhá-lo em **Fluxos**. Um líder do Studio pode propor o mesmo grafo em uma sala de equipe. Ambos abrem no mesmo editor, com o mesmo catálogo de componentes, validador e pré-visualização de evento de amostra.

:::info{title="Disponibilidade"}
O Omnitron 0.4.15 traz o editor e o runtime do controlador. Experimente o monitor de disco abaixo com um evento de amostra antes de ativá-lo em um host.
:::

O ponto de entrada público `@omnitron-dev/omnitron/flows` expõe os tipos de grafo, a validação, o registro e o avaliador de pré-visualização usados pelo editor. Uma pré-visualização calcula os nós visitados e os efeitos propostos. A ativação autoriza o controlador a entregá-los. [Índice da API](../reference/api-index.mdx)

## Crie um monitor de espaço em disco {#disk-space}

Comece pelo modelo de espaço em disco. Escolha um volume no controlador, defina o intervalo e informe um limite baixo e um limite de recuperação mais alto. As saídas padrão registram uma notificação local quando o espaço fica baixo e outra na recuperação.

O exemplo gravado abaixo entra no estado baixo abaixo de 10 GiB e se recupera em 12 GiB. Navegue pelas observações para ver quando uma ação é necessária. As amostras foram avaliadas pelo motor de fluxos do Omnitron.

<DiskFlowTrace hydrate="visible" locale="pt-br" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Escolha a origem, informe um evento de amostra e inspecione as conexões destacadas. A pré-visualização lista os dados e os efeitos que chegariam a cada destino. Salve o rascunho, verifique o workspace de destino e ative sua revisão avaliada. O controlador registra as observações e entregas subsequentes em seu histórico local. Um operador do projeto pode pré-visualizar uma proposta da equipe e usar **Enviar para revisão do administrador** para compartilhar sua definição com os administradores deste controlador. O projeto e a stack determinam onde o rascunho aparece e quais ações ele pode direcionar. O operador recebe um recibo para essa revisão. A sala privada, as conversas com provedores e os conectores permanecem com a equipe. Um administrador abre o rascunho enviado no workspace de destino e o revisa antes da ativação.

## Escolha uma ação {#actions}

| Componente | Resultado |
| --- | --- |
| Notificação local | Registra uma notificação visível para o operador no workspace do fluxo. |
| Atribuir uma tarefa do Studio | Envia a atribuição configurada para a equipe e o membro específicos. A entrega identifica o turno resultante. |
| Solicitar revisão de pipeline | Prepara a revisão de pipeline selecionada para inspeção de um administrador. |
| Executar pipeline de release aprovado | Inicia o pipeline de manutenção de projeto fixado usando etapas locais de release delimitadas. Leituras de disco e mensagens recebidas nunca se tornam parâmetros de comando. |

Para automatizar a limpeza, primeiro publique e qualifique uma tarefa de manutenção do projeto que saiba de quais dados é proprietária. Vincule seu pipeline de release local e a revisão à ramificação de espaço baixo. Um segundo sinal durante o mesmo intervalo de pouco espaço mantém o incidente aberto. A próxima limpeza se torna elegível após a recuperação e uma nova queda. Um administrador pode pausar o fluxo e inspecionar entregas individuais. [Execução e recuperação de pipelines](./automation.md)

## Conecte uma origem de eventos {#sources}

Uma origem manual aceita uma entrada de teste. Uma origem de evento recebido seleciona um tipo de evento. Clientes Netron autenticados enviam um evento para uma ativação específica, e o controlador pode observar eventos do ciclo de vida de stacks em tempo real no seu workspace. Um controlador offline perde transmissões locais. A contrapressão antes da admissão é relatada pelo controlador. A origem de disco lê os bytes disponíveis no sistema de arquivos sob a conta do sistema operacional do controlador.

Um evento identifica seu nó de origem, tipo e valores nomeados. Use **Selecionar campos** para limitar os dados que chegam a uma saída. As ramificações podem atuar de forma independente. O controlador confirma juntos o evento processado, a condição e os IDs de entrega. Repetir o mesmo evento enviado retorna o recibo original. Alterar seu conteúdo sob a mesma identidade gera um conflito.

## Monitore uma malha a partir de um controlador {#mesh}

Escolha **Nó inscrito** como origem de disco. Selecione o nó no registro da frota e o ponto de montagem exato informado pelo seu daemon. A revisão vincula o identificador do nó, o endpoint de gerenciamento e a chave SSH de host aprovada. Uma leitura recente e autenticada leva o ID do nó, o ponto de montagem e os bytes disponíveis para o grafo. O controlador que ativou o fluxo detém seus limites, notificações e recibos de entrega.

Um par desconectado, um ponto de montagem ausente ou uma chave de host alterada aparece como um erro de origem. O estado de limite anterior permanece ativo até que uma amostra válida chegue. Substituir o registro ou alterar sua identidade confiável exige uma nova revisão. Múltiplos fluxos no mesmo controlador compartilham um snapshot de par durante uma passagem de amostragem.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

Abra **Eventos recentes** em um fluxo salvo para ver **Amostragem interrompida** e **Amostragem retomada**. A primeira observação com falha abre uma lacuna. Falhas repetidas mantêm essa lacuna aberta. Quando um controlador reinicia após pular um intervalo, o histórico também identifica o prazo perdido. A próxima medição válida orienta a decisão. Valores históricos dentro de uma lacuna são desconhecidos.

Posicione um monitor de disco e seu pipeline de limpeza qualificado no próprio controlador do volume quando a limpeza precisar continuar durante uma partição de rede. Para supervisão centralizada, selecione o par inscrito como origem e mantenha as notificações no controlador do operador. A implantação e a recuperação de frota têm seus próprios recibos específicos de destino. Cada sala do Studio e diário de fluxo tem um controlador proprietário. [Arquitetura de nós e frotas](./architecture.md)

Para permitir que um segundo controlador detenha um fluxo de notificação manual, envie a ele um rascunho inativo para revisão local. O administrador de destino decide se deseja ativá-lo. [Enviar um fluxo para outro controlador](./studio.md#peer-flow-review)

## Estenda um controlador {#components}

Cada componente declara sua versão, campos e portas de saída. Desenvolvedores podem instalar um pacote de componentes JSON delimitado em `$OMNITRON_HOME/flow-components.json` e carregá-lo na inicialização do controlador. Componha as transformações de campos integradas e uma decisão final opcional. O componente resultante aparece no editor humano e no catálogo MCP do líder. Sua impressão digital contribui para a revisão avaliada do fluxo.

Por exemplo, um componente **Reserva de disco** pode selecionar `freeBytes` e aplicar um limite com valores mínimos e de recuperação definidos pelo operador. Ele expõe as mesmas portas **low** e **recovered** em todos os projetos. Um pacote malformado gera um diagnóstico enquanto os componentes integrados permanecem disponíveis. O registro versionado também está disponível para hosts personalizados por meio de `@omnitron-dev/omnitron/flows`. [Trabalhe com uma equipe do Studio](./studio.md#team-room)
