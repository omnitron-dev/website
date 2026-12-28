---
id: "pt-br/omnitron/flows"
slug: "/pt-br/docs/omnitron/flows"
title: "Fluxos de eventos"
description: "Observe um host, modele decisões e envie uma notificação, uma tarefa de manutenção revisada ou trabalho para um membro do Studio."
locale: "pt-br"
canonicalId: "omnitron/flows"
canonicalSha256: "25a9a6b25f3f7b9b"
---

# Fluxos de eventos {#event-flows}

Um fluxo transforma uma observação em uma decisão no controlador que detém o workspace. Um administrador pode desenhá-lo em **Flows**. Um líder do Studio pode propor o mesmo grafo em uma sala de equipe. Ambos abrem no mesmo editor, com o mesmo catálogo de componentes, validador e pré-visualização com evento de exemplo.

:::info{title="Pré-visualização interativa"}
Experimente o monitor de disco abaixo com um evento de exemplo antes de ativar um fluxo em um host.
:::

O ponto de entrada público `@omnitron-dev/omnitron/flows` expõe os tipos de grafo, a validação, o registro e o avaliador de pré-visualização usados pelo editor. Uma pré-visualização calcula os nós visitados e os efeitos propostos. A ativação autoriza o controlador a entregá-los. [Índice da API](../reference/api-index.mdx)

## Crie um monitor de espaço em disco {#disk-space}

Comece pelo modelo de espaço em disco. Escolha um volume no controlador, defina o intervalo e informe um limite inferior e um limite superior de recuperação. As saídas padrão registram uma notificação local quando o espaço fica baixo e outra na recuperação.

O exemplo gravado abaixo entra no estado baixo abaixo de 10 GiB e se recupera em 12 GiB. Navegue pelas observações para ver quando uma ação é necessária. As amostras foram avaliadas pelo motor de fluxos do Omnitron.

<DiskFlowTrace hydrate="visible" locale="pt-br" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Escolha a fonte, insira um evento de exemplo e inspecione as conexões destacadas. A pré-visualização lista os dados e os efeitos que seriam enviados a cada destino. Salve o rascunho, confira o workspace de destino e ative a revisão analisada. O controlador registra as observações e entregas subsequentes em seu histórico local. Um operador de projeto pode pré-visualizar uma proposta da equipe e usar **Submit for administrator review** para compartilhar sua definição com os administradores deste controlador. O projeto e a stack determinam onde o rascunho aparece e quais ações ele pode acionar. O operador recebe um recibo dessa revisão. A sala privada, as conversas com provedores e os conectores permanecem com a equipe. Um administrador abre o rascunho enviado no workspace de destino e o revisa antes da ativação.

## Escolha uma ação {#actions}

| Componente | Resultado |
| --- | --- |
| Notificação local | Registra uma notificação visível para o operador no workspace do fluxo. |
| Atribuir uma tarefa do Studio | Envia a atribuição configurada para a equipe e o membro específicos. A entrega identifica o turno resultante. |
| Solicitar revisão de pipeline | Prepara a revisão do pipeline selecionada para inspeção por um administrador. |
| Executar pipeline de release aprovado | Inicia o pipeline de manutenção do projeto fixado usando etapas locais de release delimitadas. Leituras de disco e mensagens recebidas nunca se tornam parâmetros de comando. |

Para automatizar a limpeza, primeiro publique e qualifique uma tarefa de manutenção do projeto que saiba quais dados ela possui. Vincule seu pipeline de release local e a revisão à ramificação de espaço baixo. Um segundo sinal durante o mesmo intervalo de pouco espaço mantém o incidente aberto. A próxima limpeza se torna elegível após a recuperação e uma nova queda. Um administrador pode pausar o fluxo e inspecionar entregas individuais. [Execução e recuperação de pipelines](./automation.md)

## Conecte uma fonte de eventos {#sources}

Uma fonte manual aceita uma entrada de teste. Uma fonte de eventos recebidos seleciona um tipo de evento. Clientes Netron autenticados enviam um evento para uma ativação específica, e o controlador pode observar eventos ao vivo do ciclo de vida da stack em seu workspace. Um controlador offline perde transmissões locais. A contrapressão antes da admissão é relatada pelo controlador. A fonte de disco lê os bytes disponíveis no sistema de arquivos sob a conta do sistema operacional do controlador.

Um evento identifica seu nó de origem, tipo e valores nomeados. Use **Select fields** para restringir os dados encaminhados a um destino. Cada ramificação pode atuar de forma independente. O controlador confirma juntos o evento processado, a condição e os IDs de entrega. Repetir o mesmo evento enviado retorna o recibo original. Alterar seu conteúdo mantendo a mesma identidade gera um conflito.

## Monitore uma malha a partir de um controlador {#mesh}

Escolha **Enrolled node** como a fonte de disco. Selecione o nó no registro da frota e o ponto de montagem exato informado pelo daemon dele. A revisão vincula o identificador do nó, o endpoint de gerenciamento e a chave de host SSH aprovada. Uma leitura recente e autenticada leva o ID do nó, o ponto de montagem e os bytes disponíveis para dentro do grafo. O controlador que ativou o fluxo detém seus limites, notificações e recibos de entrega.

Um par desconectado, um ponto de montagem ausente ou uma chave de host alterada aparece como um erro de fonte. O estado anterior do limite permanece ativo até que uma amostra válida chegue. Substituir o registro ou alterar sua identidade confiável exige uma nova revisão. Vários fluxos no mesmo controlador compartilham um snapshot do par durante uma rodada de amostragem.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

Abra **Recent events** em um fluxo salvo para ver **Sampling interrupted** e **Sampling resumed**. A primeira observação com falha abre uma lacuna. Falhas repetidas mantêm essa lacuna aberta. Quando um controlador reinicia após pular um intervalo, o histórico também identifica o prazo perdido. A próxima medição válida orienta a decisão. Valores históricos dentro de uma lacuna são desconhecidos.

Posicione um monitor de disco e seu pipeline de limpeza qualificado no próprio controlador do volume quando a limpeza precisar continuar durante uma partição de rede. Para supervisão centralizada, selecione o par inscrito como fonte e mantenha as notificações no controlador do operador. A implantação na frota e a recuperação têm seus próprios recibos específicos por alvo. Cada sala do Studio e diário de fluxo tem um controlador proprietário. [Arquitetura de nós e frota](./architecture.md)

Para permitir que um segundo controlador seja proprietário de um fluxo de notificação manual, envie a ele um rascunho inativo para revisão local. O administrador de destino decide se deve ativá-lo. [Envie um fluxo para outro controlador](./studio.md#peer-flow-review)

## Estenda um controlador {#components}

Cada componente declara sua versão, campos e portas de saída. Desenvolvedores podem instalar um pacote JSON delimitado de componentes em `$OMNITRON_HOME/flow-components.json` (pertencente à conta do daemon, sem permissões de escrita para grupo ou outros usuários; até `64` componentes) e carregá-lo na inicialização do controlador:

```json
{
  "version": 1,
  "components": [
    {
      "name": "disk.reserve",
      "version": 1,
      "title": "Disk reserve",
      "fields": [
        { "name": "below", "type": "number", "required": true },
        { "name": "rearmAt", "type": "number", "required": true }
      ],
      "steps": [
        { "use": "transform.pick@1", "bind": { "fields": ["freeBytes"] } },
        { "use": "logic.threshold@1", "bind": { "field": "freeBytes", "below": "$field:below", "rearmAt": "$field:rearmAt" } }
      ]
    }
  ]
}
```

Componha as transformações de campos integradas e uma decisão final opcional. O componente resultante aparece no editor visual e no catálogo MCP do líder. Sua impressão digital contribui para a revisão analisada do fluxo.

Por exemplo, o componente **Disk reserve** acima seleciona `freeBytes` e aplica um limite com valores mínimo e de recuperação definidos pelo operador. Ele expõe as mesmas portas **low** e **recovered** em todos os projetos. Um pacote malformado gera um diagnóstico enquanto os componentes integrados permanecem disponíveis. O registro versionado também está disponível para hosts personalizados por meio de `@omnitron-dev/omnitron/flows`.

Por RPC, `OmnitronFlows` expõe `submitProposal({ project, threadId, proposalId })` para encaminhar propostas do Studio aos administradores de projeto, `list` paginado por cursor e `markNotificationsRead` (com `inboxFor` em `notifications`) para sincronizar recibos de leitura por usuário junto com `OmnitronAlerts`. Ao reverter um controlador para um release selado mais antigo, certifique-se primeiro de que as transferências de fluxos ativos e os registros mais recentes do diário sejam compatíveis com o runtime de destino. [Trabalhe com uma equipe do Studio](./studio.md#team-room)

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

| Exportação | Papel |
| --- | --- |
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | Constrói o monitor de disco padrão de quatro nós (`host.disk@1` → `logic.threshold@1` → duas ramificações `output.notify@1`) |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | Valida a estrutura, o limite de nós (`maxFlowNodes = 64`), a aciclicidade e os esquemas de campos por componente |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | Compila um índice de adjacência uma vez ou executa uma pré-visualização única retornando `{ state, visited, traversed, effects }` |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | Valida a identidade do evento/limites de dados escalares (máximo de 32 chaves, 16 KiB) e verifica tipos de eventos reservados do daemon (`host.disk.sample`, `mesh.disk.sample`, `stack.started`, `stack.stopped`, `flow.source.unavailable`, `flow.source.resumed`) |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | Registram componentes versionados personalizados (`name@version`) e inspecionam os descritores de nós disponíveis (`FlowNodeDescriptor`) |
