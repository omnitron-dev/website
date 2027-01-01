---
id: "pt-br/omnitron/flows"
slug: "/pt-br/docs/omnitron/flows"
title: "Fluxos de eventos"
description: "Observe um host, modele decisões e envie uma notificação, uma tarefa de manutenção revisada ou trabalho para um membro do Studio."
locale: "pt-br"
canonicalId: "omnitron/flows"
canonicalSha256: "9f19e2166849aab7"
---

# Fluxos de eventos {#event-flows}

Um fluxo transforma uma observação em uma decisão no controlador que detém o espaço de trabalho. Um administrador pode desenhá-lo em **Fluxos**. Um líder do Studio pode propor o mesmo grafo em uma sala da equipe. Ambos abrem no mesmo editor, com o mesmo catálogo de componentes, validador e pré-visualização de eventos de exemplo.

:::info{title="Pré-visualização interativa"}
Experimente o monitor de disco abaixo com um evento de exemplo antes de ativar um fluxo em um host.
:::

O ponto de entrada público `@omnitron-dev/omnitron/flows` expõe os tipos de grafo, a validação, o registro e o avaliador de pré-visualização usados pelo editor. Uma pré-visualização calcula os nós visitados e os efeitos propostos. A ativação autoriza o controlador a entregá-los. [Índice da API](../reference/api-index.mdx)

## Crie um monitor de espaço em disco {#disk-space}

Comece pelo modelo de espaço em disco. Escolha um volume no controlador, defina o intervalo e informe um limite inferior e um limite de recuperação mais alto. As saídas padrão registram uma notificação local quando o espaço fica baixo e outra na recuperação.

O exemplo gravado abaixo entra no estado baixo abaixo de 10 GiB e se recupera em 12 GiB. Navegue pelas observações para ver quando uma ação é necessária. As amostras foram avaliadas pelo motor de fluxos da Omnitron.

<DiskFlowTrace hydrate="visible" locale="pt-br" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Escolha a origem, insira um evento de exemplo e inspecione as conexões destacadas. A pré-visualização lista os dados e os efeitos que chegariam a cada destino. Salve o rascunho, confira o espaço de trabalho de destino e ative sua revisão avaliada. O controlador registra as observações e entregas subsequentes em seu histórico local. Um operador do projeto pode pré-visualizar uma proposta da equipe e usar **Enviar para revisão do administrador** para compartilhar sua definição com os administradores deste controlador. O projeto e a stack determinam onde o rascunho aparece e quais ações ele pode acionar. O operador recebe um recibo para essa revisão. A sala privada, as conversas com provedores e os conectores permanecem com a equipe. Um administrador abre o rascunho enviado no espaço de trabalho de destino e o revisa antes da ativação.

## Escolha uma ação {#actions}

| Componente | Resultado |
| --- | --- |
| Notificação local | Registra uma notificação visível para o operador no espaço de trabalho do fluxo. |
| Atribuir uma tarefa do Studio | Envia a atribuição configurada para a equipe e o membro específicos. A entrega identifica o turno resultante. |
| Solicitar revisão de pipeline | Prepara a revisão de pipeline selecionada para que um administrador a inspecione. |
| Executar pipeline de release aprovado | Inicia o pipeline de manutenção fixado do projeto usando etapas locais de release delimitadas. Leituras de disco e mensagens recebidas nunca se tornam parâmetros de comando. |

Para automatizar a limpeza, primeiro publique e qualifique uma tarefa de manutenção do projeto que saiba quais dados ela possui. Vincule seu pipeline de release local e sua revisão ao ramo de espaço baixo. Um segundo sinal durante o mesmo intervalo de pouco espaço mantém o incidente aberto. A próxima limpeza só se torna elegível após a recuperação e uma nova queda. Um administrador pode pausar o fluxo e inspecionar entregas individuais. [Execução e recuperação de pipelines](./automation.md)

## Conecte uma origem de eventos {#sources}

Uma origem manual aceita uma entrada de teste. Uma origem de eventos recebidos seleciona um tipo de evento. Clientes Netron autenticados enviam um evento para uma ativação específica, e o controlador pode observar eventos do ciclo de vida da stack em tempo real no seu espaço de trabalho. Um controlador offline perde transmissões locais. A contrapressão antes da admissão é reportada pelo controlador. A origem de disco lê os bytes disponíveis no sistema de arquivos sob a conta do sistema operacional do controlador.

Um evento identifica seu nó de origem, tipo e valores nomeados. Use **Selecionar campos** para restringir quais dados alcançam um destino. Cada ramificação pode atuar de forma independente. O controlador confirma em conjunto o evento processado, a condição e os IDs de entrega. Reenviar o mesmo evento submetido retorna o recibo original. Alterar seu conteúdo sob a mesma identidade gera um conflito.

## Monitore uma malha a partir de um controlador {#mesh}

Escolha **Nó registrado** como a origem de disco. Selecione o nó no registro da frota e o ponto de montagem exato reportado pelo seu daemon. A revisão vincula o identificador do nó, o endpoint de gerenciamento e a chave de host SSH aprovada. Uma leitura recente e autenticada leva o ID do nó, o ponto de montagem e os bytes disponíveis para dentro do grafo. O controlador que ativou o fluxo é o responsável por seus limites, notificações e recibos de entrega.

Um par desconectado, um ponto de montagem ausente ou uma chave de host alterada aparece como um erro de origem. O estado de limite anterior permanece ativo até que uma amostra válida chegue. Substituir o registro ou alterar sua identidade confiável exige uma nova revisão. Vários fluxos no mesmo controlador compartilham um snapshot do par durante uma passagem de amostragem. Em pares Linux, `mesh.disk@1` mede `/` por meio de `OmnitronInfra.inspectHostServices` fixado (verificando `/etc/os-release` ancorado na montagem `/`) e lê montagens que não são raiz via `OmnitronSystemInfo.getSnapshot({ fresh: true, section: 'disks' })` leve.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

Abra **Eventos recentes** em um fluxo salvo para ver **Amostragem interrompida** e **Amostragem retomada**. A primeira observação com falha abre uma lacuna. Falhas repetidas mantêm essa lacuna aberta. Quando um controlador reinicia após pular um intervalo, o histórico também identifica o prazo perdido. A próxima medição válida orienta a decisão. Os valores históricos dentro de uma lacuna são desconhecidos.

Posicione um monitor de disco e seu pipeline de limpeza qualificado no próprio controlador do volume quando a limpeza precisar continuar durante uma partição de rede. Para supervisão central, selecione o par registrado como origem e mantenha as notificações no controlador do operador. A implantação e a recuperação na frota têm seus próprios recibos específicos de destino. Cada sala do Studio e diário de fluxo tem um único controlador proprietário. [Arquitetura de nós e frota](./architecture.md)

Para permitir que um segundo controlador seja o proprietário de um fluxo manual de notificações, envie a ele um rascunho inativo para revisão local. O administrador de destino decide se deve ativá-lo. [Enviar um fluxo para outro controlador](./studio.md#peer-flow-review)

## Estenda um controlador {#components}

Cada componente declara sua versão, seus campos e suas portas de saída. Desenvolvedores podem instalar um pacote JSON delimitado de componentes em `$OMNITRON_HOME/flow-components.json` (de propriedade da conta do daemon, sem permissões de escrita para grupo ou outros usuários; até `64` componentes) e carregá-lo na inicialização do controlador:

```json
{
  "version": 1,
  "components": [
    {
      "type": "operations.disk-reserve@1",
      "label": "Disk reserve",
      "fields": [
        { "key": "below", "label": "Low threshold (bytes)", "type": "number" },
        { "key": "rearmAt", "label": "Recovery threshold (bytes)", "type": "number" }
      ],
      "steps": [
        { "type": "data.select@1", "config": { "fields": ["freeBytes"] } },
        {
          "type": "logic.threshold@1",
          "config": { "field": "freeBytes" },
          "bind": { "below": "below", "rearmAt": "rearmAt" }
        }
      ]
    }
  ]
}
```

Combine as transformações de campo integradas e uma decisão final opcional. O componente resultante aparece no editor visual e no catálogo MCP do líder. Sua impressão digital contribui para a revisão avaliada do fluxo.

Por exemplo, o componente **Reserva de disco** acima seleciona `freeBytes` e aplica um limite com valores mínimos e de recuperação definidos pelo operador. Ele expõe as mesmas portas **low** e **recovered** em todos os projetos. Um pacote malformado gera um diagnóstico enquanto os componentes integrados permanecem disponíveis. O registro versionado também fica disponível para hosts personalizados por meio de `@omnitron-dev/omnitron/flows`.

Por RPC, `OmnitronFlows` expõe `submitProposal({ project, threadId, proposalId })` para encaminhar propostas do Studio aos administradores do projeto, `list` paginado por cursor e `markNotificationsRead` (com `inboxFor` em `notifications`) para sincronizar recibos de leitura por usuário junto com `OmnitronAlerts`. Ao reverter um controlador para uma release selada mais antiga, garanta primeiro que as transferências de fluxo ativas e os registros de diário mais recentes sejam compatíveis com o runtime de destino. [Trabalhe com uma equipe do Studio](./studio.md#team-room)

## API programática de fluxos — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

Valide, compile e pré-visualize fluxos offline sem iniciar um daemon usando `@omnitron-dev/omnitron/flows` (os grafos suportam até `maxFlowNodes` = `64` nós acíclicos e `128` arestas):

```typescript
import {
  diskSpaceFlow,
  validateFlow,
  compileFlow,
  evaluateFlow,
  validateFlowEvent,
  isNativeFlowEvent,
  defaultFlowRegistry,
  flowCatalog,
  checkFlowConfig,
  maxFlowNodes,
  type FlowEvent,
} from '@omnitron-dev/omnitron/flows';

const GiB = 1024 ** 3;
const flow = diskSpaceFlow('/', 10 * GiB, 12 * GiB, 60_000);
validateFlow(flow, defaultFlowRegistry);

const run = compileFlow(flow, defaultFlowRegistry);
const sample: FlowEvent = {
  id: 'sample-1',
  source: 'disk',
  type: 'host.disk.sample',
  data: { freeBytes: 8 * GiB, totalBytes: 100 * GiB },
};
validateFlowEvent(sample);

const preview = run(sample);
// preview.visited -> ['disk', 'threshold', 'low']
// preview.effects -> [{ nodeId: 'low', kind: 'notification', ... }]
// evaluateFlow(flow, sample, preview.state) evaluates one-shot with carried state.
```

| Exportação | Função |
| --- | --- |
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | Constrói o monitor de disco padrão de quatro nós (`host.disk@1` → `logic.threshold@1` → duas ramificações `output.notify@1`) |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | Verifica a estrutura, o limite de nós (`maxFlowNodes = 64`), a aciclicidade e os esquemas de campo por componente |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | Compila um índice de adjacência uma única vez ou executa uma pré-visualização avulsa retornando `{ state, visited, traversed, effects }` |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | Verifica as restrições de identificador e valores escalares do evento (máximo de 32 chaves e 16 KiB) e confere os tipos reservados de eventos do daemon (`host.disk.sample`, `mesh.disk.sample`, `stack.started`, `stack.stopped`, `flow.source.unavailable`, `flow.source.resumed`) |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | Registra componentes versionados personalizados (`name@version`) e inspeciona os descritores de nós disponíveis (`FlowNodeDescriptor`) |
