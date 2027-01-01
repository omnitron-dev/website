---
id: "pt-br/omnitron/flows"
slug: "/pt-br/docs/omnitron/flows"
title: "Fluxos de eventos"
description: "Observe um host, modele decisões e envie uma notificação, uma tarefa de manutenção revisada ou trabalho para um membro do Studio."
locale: "pt-br"
canonicalId: "omnitron/flows"
canonicalSha256: "5eb0ca80671f4dff"
---

# Fluxos de eventos {#event-flows}

Um fluxo transforma uma observação em uma decisão no controlador responsável pelo espaço de trabalho. Um administrador pode desenhá-lo em **Fluxos**. Um líder do Studio pode propor o mesmo grafo em uma sala de equipe. Ambos abrem no mesmo editor, com o mesmo catálogo de componentes, validador e prévia com evento de exemplo.

:::info{title="Prévia interativa"}
Teste o monitor de disco abaixo com um evento de exemplo antes de ativar um fluxo em um host.
:::

O ponto de entrada público `@omnitron-dev/omnitron/flows` expõe os tipos de grafo, a validação, o registro e o avaliador de prévia usados pelo editor. Uma prévia calcula os nós visitados e os efeitos propostos. A ativação autoriza o controlador a entregá-los. [Índice da API](../reference/api-index.mdx)

## Crie um monitor de espaço em disco {#disk-space}

Comece com o modelo de espaço em disco. Escolha um volume no controlador, defina o intervalo e informe um limite baixo e um limite de recuperação mais alto. As saídas padrão registram uma notificação local quando o espaço fica baixo e outra na recuperação.

O exemplo gravado abaixo entra no estado baixo quando cai abaixo de 10 GiB e se recupera em 12 GiB. Percorra as observações para ver quando uma ação deve ocorrer. As amostras foram avaliadas pelo motor de fluxos do Omnitron.

<DiskFlowTrace hydrate="visible" locale="pt-br" />

```mermaid
flowchart LR
  Disk["Disk sample"] --> Test{"Free space"}
  Test -->|low| Incident["Notify the operator"]
  Test -->|recovered| Clear["Notify recovery"]
  Test -->|low| Task["Assign a Studio member"]
```

Escolha a origem, informe um evento de exemplo e inspecione as conexões destacadas. A prévia lista os dados e os efeitos que chegariam a cada destino. Salve o rascunho, confira o espaço de trabalho de destino e ative a revisão analisada. O controlador registra as observações e entregas subsequentes em seu histórico local. Um operador de projeto pode visualizar a prévia de uma proposta da equipe e usar **Enviar para revisão do administrador** para compartilhar a definição com os administradores deste controlador. O projeto e a stack determinam onde o rascunho aparece e quais ações ele pode acionar. O operador recebe um recibo dessa revisão. A sala privada, as conversas com provedores e os conectores permanecem com a equipe. Um administrador abre o rascunho enviado no espaço de trabalho de destino e o revisa antes da ativação.

## Escolha uma ação {#actions}

| Componente | Resultado |
| --- | --- |
| Notificação local | Registra uma notificação visível ao operador no espaço de trabalho do fluxo. |
| Atribuir uma tarefa do Studio | Envia a atribuição configurada para a equipe e o membro específicos. A entrega identifica o turno resultante. |
| Solicitar revisão de pipeline | Prepara a revisão de pipeline selecionada para inspeção por um administrador. |
| Executar pipeline de release aprovado | Inicia o pipeline de manutenção fixado do projeto usando etapas locais delimitadas de release. Leituras de disco e mensagens recebidas nunca viram parâmetros de comando. |

Para automatizar a limpeza, primeiro publique e qualifique uma tarefa de manutenção do projeto que saiba quais dados pertencem a ela. Vincule o pipeline de release local e a revisão dela ao ramo de espaço baixo. Um segundo sinal durante o mesmo intervalo de espaço baixo mantém o incidente aberto. A próxima limpeza se torna elegível após a recuperação e uma nova queda. Um administrador pode pausar o fluxo e inspecionar entregas individuais. [Execução e recuperação de pipelines](./automation.md)

## Conecte uma origem de eventos {#sources}

Uma origem manual aceita uma entrada de teste. Uma origem de eventos recebidos seleciona um tipo de evento. Clientes Netron autenticados enviam um evento para uma ativação específica, e o controlador pode observar eventos ao vivo do ciclo de vida das stacks em seu espaço de trabalho. Um controlador offline perde transmissões locais. A contrapressão antes da admissão é informada pelo controlador. A origem de disco lê os bytes disponíveis no sistema de arquivos usando a conta do sistema operacional do controlador.

Um evento identifica seu nó de origem, seu tipo e seus valores nomeados. Use **Selecionar campos** para restringir os dados que chegam a uma saída. Cada ramo pode agir de forma independente. O controlador confirma em conjunto os IDs do evento processado, da condição e da entrega. Repetir o mesmo evento enviado retorna o recibo original. Alterar seu conteúdo sob a mesma identidade gera um conflito.

## Monitore uma malha a partir de um controlador {#mesh}

Escolha **Nó registrado** como origem de disco. Selecione o nó no registro da frota e o ponto de montagem exato informado pelo daemon dele. A revisão vincula o identificador do nó, o endpoint de gerenciamento e a chave de host SSH aprovada. Uma leitura nova e autenticada leva o ID do nó, o ponto de montagem e os bytes disponíveis para o grafo. O controlador que ativou o fluxo é dono dos limites, notificações e recibos de entrega.

Um par desconectado, um ponto de montagem ausente ou uma chave de host alterada aparece como erro de origem. O estado anterior do limite permanece inalterado até que chegue uma amostra válida. Substituir o registro ou alterar sua identidade confiável exige uma nova revisão. Vários fluxos no mesmo controlador compartilham um snapshot de par durante uma rodada de coleta. Em pares Linux, `mesh.disk@1` mede `/` por meio da chamada fixada `OmnitronInfra.inspectHostServices` (verificando `/etc/os-release` ancorado ao ponto de montagem `/`) e lê pontos de montagem que não são raiz usando a chamada leve `OmnitronSystemInfo.getSnapshot({ fresh: true, section: 'disks' })`.

```mermaid
flowchart LR
  Disk["Volume on enrolled peer"] -->|Authenticated observation| Reader["Workspace controller"]
  Team["Private Studio room"] -->|Submit graph for review| Draft["Project draft"]
  Human["Administrator"] -->|Approve revision| Draft
  Draft --> Reader
  Reader --> Journal["Observation and delivery history"]
  Reader --> Effect["Notification or approved local action"]
```

Abra **Eventos recentes** em um fluxo salvo para ver **Amostragem interrompida** e **Amostragem retomada**. A primeira observação com falha abre uma lacuna. Falhas repetidas mantêm essa lacuna aberta. Quando um controlador reinicia depois de perder um intervalo, o histórico também registra o prazo perdido. A próxima medição válida orienta a decisão. Valores históricos dentro de uma lacuna são desconhecidos.

Coloque um monitor de disco e seu pipeline de limpeza qualificado no próprio controlador do volume quando a limpeza precisar continuar durante uma partição de rede. Para supervisão centralizada, selecione o par registrado como origem e mantenha as notificações no controlador do operador. A implantação e a recuperação da frota têm seus próprios recibos específicos por destino. Cada sala do Studio e cada diário de fluxo tem um único controlador proprietário. [Arquitetura de nós e frotas](./architecture.md)

Para deixar que um segundo controlador seja dono de um fluxo de notificação manual, envie a ele um rascunho inativo para revisão local. O administrador de destino decide se vai ativá-lo. [Enviar um fluxo para outro controlador](./studio.md#peer-flow-review)

## Estenda um controlador {#components}

Cada componente declara sua versão, seus campos e suas portas de saída. Desenvolvedores podem instalar um pacote JSON delimitado de componentes em `$OMNITRON_HOME/flow-components.json` (pertencente à conta do daemon, sem permissões de gravação para grupo ou outros; até `64` componentes) e carregá-lo na inicialização do controlador:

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

Componha as transformações de campo integradas e uma decisão final opcional. O componente resultante aparece no editor humano e no catálogo MCP do líder. Sua impressão digital contribui para a revisão analisada do fluxo.

Por exemplo, o componente **Reserva de disco** acima seleciona `freeBytes` e aplica um limite com valores de piso e de recuperação definidos pelo operador. Ele expõe as mesmas portas **baixo** e **recuperado** em todos os projetos. Um pacote malformado gera um diagnóstico enquanto os componentes integrados permanecem disponíveis. O registro versionado também fica disponível para hosts personalizados por meio de `@omnitron-dev/omnitron/flows`.

Por RPC, `OmnitronFlows` expõe `submitProposal({ project, threadId, proposalId })` para encaminhar propostas do Studio aos administradores do projeto, `list` com paginação por cursor e `markNotificationsRead` (com `inboxFor` em `notifications`) para sincronizar recibos de leitura por usuário junto com `OmnitronAlerts`. Ao reverter um controlador para uma release selada anterior, garanta primeiro que as transferências de fluxo ativas e os registros mais recentes do diário sejam compatíveis com o runtime de destino. [Trabalhar com uma equipe do Studio](./studio.md#team-room)

## API programática de fluxos — `@omnitron-dev/omnitron/flows` {#programmatic-flow-api}

Valide, compile e visualize fluxos offline sem iniciar um daemon usando
`@omnitron-dev/omnitron/flows` (os grafos suportam até `maxFlowNodes` = `64`
nós acíclicos e `128` arestas):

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
| `diskSpaceFlow(path, below, rearmAt, intervalMs?)` | Constrói o monitor padrão de disco com quatro nós (`host.disk@1` → `logic.threshold@1` → dois ramos `output.notify@1`) |
| `validateFlow(value, registry?)` / `checkFlowConfig(component, value)` | Confere a estrutura, a quantidade máxima de nós (`maxFlowNodes = 64`), a aciclicidade e os esquemas de campos de cada componente |
| `compileFlow(definition, registry?)` / `evaluateFlow(definition, event, state?, registry?)` | Compila um índice de adjacência uma única vez ou executa uma prévia de execução única retornando `{ state, visited, traversed, effects }` |
| `validateFlowEvent(event)` / `isNativeFlowEvent(type)` | Confere o ID, os campos de origem/tipo e as restrições para valores escalares no evento (até 32 chaves, 16 KiB), além de checar os tipos reservados pelo daemon (`host.disk.sample`, `mesh.disk.sample`, `stack.started`, `stack.stopped`, `flow.source.unavailable`, `flow.source.resumed`) |
| `FlowRegistry` / `defaultFlowRegistry` / `flowCatalog` | Registra componentes versionados personalizados (`name@version`) e inspeciona os descritores de nós disponíveis (`FlowNodeDescriptor`) |
