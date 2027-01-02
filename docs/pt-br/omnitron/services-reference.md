---
sidebar_position: 6
id: "pt-br/omnitron/services-reference"
slug: "/pt-br/docs/omnitron/services-reference"
title: "Referência de serviços"
description: "Cada serviço RPC exposto pelo daemon — nomes, métodos e papéis."
locale: "pt-br"
canonicalId: "omnitron/services-reference"
canonicalSha256: "fed6ccf779dcd643"
---

# Referência de serviços {#services-reference}

Consulte abaixo o id de serviço e a contagem de métodos públicos para o [código-fonte indexado](../reference/api-index.mdx). Papéis, restrições de transporte e módulos habilitados determinam quais chamadas um cliente pode fazer. Um administrador local e um peer inscrito usam serviços diferentes para revisar uma transferência de fluxo. [Autenticação do daemon](./daemon.md#auth-flow)

Verifique esta página novamente a partir da raiz do repositório do site, substituindo o caminho de exemplo
pelo seu checkout separado do código-fonte do Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

A verificação lê cada classe de serviço e seus próprios métodos `@Public` do daemon e do serviço de integridade importado do Titan, comparando-os em seguida com a tabela. Consulte as
[instruções de checkout do código-fonte](../community/contributing.md#work-on-the-documentation).

## Índice rápido {#quick-index}

| Arquivo | Id de serviço (Netron) | Métodos | Controle de papel (típico) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | leitura do plano de controle (status); administrador Unix local (endereço de controle e publicação do Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (permissões efetivas) + admin (contas) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + sessão humana ativa / CLI local confiável |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (leitura + próprios recibos de leitura) + operator (mutação) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | misto (5 allowAnonymous; 2 autenticados) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (leitura) + admin (mutação) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (histórico) + operator (implantação/rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (subscribe, unsubscribe, stats) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Leituras de viewer, inventário de operator e retenções de posicionamento (`drainNode`/`resumeNode`), liberação offline de admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operators visualizam grafos e enviam propostas de sala. Administradores gerenciam ativações, entregas e recibos de leitura. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | O administrador prepara, convida, revoga, entrega e verifica o recibo do controlador receptor. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identidade de serviço inscrita e admissão de transferência para sonda e recibo de peer. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 28 | Inventário e observações de armazenamento de viewer, controle de contêiner de operator, admissão de armazenamento do plano de controle e proteções de recusa, ações restritas de host e gateway |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer para consultas de logs e estatísticas, `service_role` para `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 57 | Inventário de viewer, operações de pacote de operator, reparo de admin, simulações, transições de sistema, revalidação de preparação e atualizações de par do gerenciador de usuários Linux |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Cada operação verifica sua identidade inscrita, assinatura ou prova específica da cerimônia. [Recuperação de proprietário](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sessão humana ativa / CLI local confiável |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Leituras de viewer e revisões de parada; ciclo de vida de operator, revisões de início e verificações de versão; administrador gerencia registros, revisões de host/migração/posicionamento, recarregamentos locais de gateway, migrações de versão preparadas, migrações aditivas revisadas de PostgreSQL e protocolo de destinatário de credencial de máquina |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventário de viewer, pré-visualização de testes de operator, logs, build e atestação, poda e substituições de admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrador da instância sobre o socket Unix local privado. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Ações de sala de operator, ferramentas com escopo de turno e adaptadores conectados localmente. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Leituras do plano de controle, reparo restrito e operações de simulação exclusivas de máquina |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (leitura); operator/admin (ingestão) |

A participação no cluster é exposta em controladores, workers e daemons autônomos:

| Arquivo | Id de serviço (Netron) | Métodos | Controle de papel |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | leituras autenticadas e renúncia de administrador |

Além do supervisor principal:

| Arquivo | Id de serviço | Métodos | Controle de papel |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | misto — veja [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

O daemon expõe sua fachada de métricas protegida por papel e importa o serviço de integridade do Titan:

| Arquivo | Id de serviço | Métodos | Controle de papel |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Leituras de viewer/plano de controle (incluindo `getStorageStatus`); `flush` de operator/plano de controle; `cleanup` e `evictApp` de admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` e `ready` públicos; 5 métodos detalhados exigem acesso de leitura do plano de controle |

`OmnitronMetrics` exige autorização para todos os métodos. Use `omnitron doctor` para verificar quais métodos de diagnóstico um daemon específico expõe a uma conexão não autenticada. Ele relata a exposição observada como `auth.anonymous-surface`.

## Convenção de nomenclatura {#naming-convention}

A maioria dos ids de serviço usa o formato PascalCase `Omnitron<Subsystem>` sem
sufixo de versão. `Health@1.0.0` é a exceção e não será
renomeado: o id é a forma versionada própria do Netron, declarada por
`@omnitron-dev/titan-health` para cada aplicação que importa o
módulo, portanto não cabe ao omnitron alterá-lo. Consulte-o com o sufixo
incluído.

## O que `availableServices` lista {#what-availableservices-lists}

Quando um `query_interface` falha, o daemon registra em log os ids que ele possui.
Essa lista é um **superconjunto** desta página: aplicações gerenciadas registram
seus próprios serviços no mesmo registro do Netron. Uma aplicação pode
registrar `TransformWorker` ao lado dos próprios serviços do daemon.
Um nome nessa lista não é evidência de um serviço do daemon, e sua ausência
nesta página não é evidência de uma lacuna.

Consulte serviços por meio do mecanismo de interface padrão do Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

A CLI e a aplicação web fazem exatamente isso nos bastidores. Interfaces
de cliente tipadas para os serviços do daemon são publicadas a partir de
`@omnitron-dev/omnitron/dto/services` (incluindo `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`,
entre outras); serviços IPC internos privados do daemon/guardian em sockets Unix
locais dedicados (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) não são expostos no barramento público do daemon.

## Resumo por serviço {#per-service-summary}

Cada subseção lista os métodos que você pode chamar diretamente. Para obter os tipos completos
de parâmetros e retorno, consulte `src/services/<name>.rpc-service.ts`
e os tipos de `src/shared/dto/` que ele importa.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Regras de alerta e entrega para limites definidos pelo operador (métrica
excede valor, aplicativo falhou N vezes, etc.).

| Método | Efeito |
| ------ | ------ |
| `getRules()` | Todas as regras de alerta |
| `createRule(...)` | Define uma nova regra |
| `updateRule({id, expectedRevision?, ...})` | Atualiza parcialmente uma regra (`expectedRevision` opcional protege contra edições simultâneas) |
| `deleteRule({id, expectedRevision?})` | Remove uma regra (`AlertRuleTarget` com `expectedRevision` opcional) |
| `getEvents({ruleId?, status?, limit?})` | Eventos de alertas disparados |
| `acknowledgeAlert({alertId})` | Marca como reconhecido (quem reconhece é obtido da sessão autenticada) |
| `getActiveAlerts({limit?, inboxFor?})` | Alertas atualmente ativos e não resolvidos (passe `inboxFor` para projetar o estado de leitura por usuário) |
| `markNotificationsRead({inboxFor, ids})` | Persiste confirmações de leitura da caixa de entrada de alertas por usuário (`viewer`+) |
| `getSummary()` | Contagens agregadas (abertos / reconhecidos / resolvidos) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autenticação de usuários, gerenciamento de sessões, emissão de JWT.

| Método | Efeito |
| ------ | ------ |
| `signIn(credentials)` | Inicia uma sessão; retorna JWT + ID da sessão |
| `validateToken({token})` | Verifica um JWT; retorna as claims |
| `validateSession({sessionId})` | Verifica um ID de sessão |
| `refreshSession({sessionId})` | Renova a expiração da sessão |
| `signOut({sessionId})` | Encerra a sessão |
| `getActiveSessions()` | Lista as sessões ativas do próprio chamador |
| `changePassword({oldPassword, newPassword})` | Alteração de senha por autoatendimento |

`signIn`, `validateToken`, `validateSession`, `refreshSession` e
`signOut` são todos `allowAnonymous` (o ID da sessão / token é a
credencial). `getActiveSessions` e `changePassword` são
`@Public({ auth: true })` — qualquer chamador autenticado, operando sobre
sua própria identidade (sem restrição de administrador).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Backup, restauração e agendamento de bancos de dados.

| Método | Efeito |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Backup pontual de um banco de dados |
| `createArtifactBackup({project, stack, kind, bucket?})` | Captura `storage-objects` (bucket explícito) ou `tor-keys` de uma stack |
| `createAllBackups(...)` | Faz backup de todos os bancos de dados registrados |
| `createFullBackup(...)` | Backup completo incluindo estado fora do banco de dados |
| `listBackups({database?})` | Lista os backups disponíveis |
| `restoreBackup({backupId, operationId?})` | Restaura a partir de um backup |
| `deleteBackup({backupId})` | Remove um arquivo de backup |
| `setSchedule({database, cron})` | Configura backups recorrentes |
| `getSchedule({database})` | Lê o agendamento atual |
| `listSchedules()` | Todos os agendamentos configurados |
| `getBackupStatus()` | Orçamento efetivo de transferência de banco de dados, resultados de agendamentos, próximas execuções e cobertura de stacks |
| `removeSchedule({database})` | Remove um agendamento |
| `listOperations()` | Recibos pendentes de backup e restauração, incluindo backups desconhecidos revisados |
| `getOperation({id})` | Lê o recibo de uma operação retida, ou `null` quando ausente |
| `cancelOperation({id, revision})` | Solicita o cancelamento da revisão exata da operação revisada |
| `reconcileOperation({id, revision})` | Inspeciona evidências de execução retidas após perda de titularidade pelo backend; nunca reproduz o efeito novamente |
| `acknowledgeUnknownBackup({id, revision, reason})` | Registra a decisão de um administrador para permitir um novo backup mantendo o resultado desconhecido e a restrição de restauração; disponível a partir da versão 0.4.13 |

Acionado pelos comandos `omnitron backup`. Leituras (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) exigem
`viewer`; toda mutação requer `admin`.

Um ID de operação identifica uma única tentativa;
reutilizá-lo não executa o backup ou a restauração novamente. Leia o recibo mais recente
antes do cancelamento ou da reconciliação: uma revisão alterada é recusada. O cancelamento
pode retornar `cancelling` ou `unknown` enquanto a conclusão não for confirmada, e não
desfaz gravações no banco de dados já aplicadas por uma restauração. A reconciliação observa o
recurso de execução registrado; ela não pode inferir sucesso a partir de um processo ausente nem
reexecutar uma operação não confirmada. A revisão administrativa registra o ator autenticado
e a revisão exata; ela não certifica um arquivo compactado nem interrompe um executor. Consulte
[revisão de backup desconhecido](./cli.md#backup-unknown-review) para admissão online/offline
e o requisito de runtime compatível.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Acesso de compatibilidade a registros legados de operação por aplicativo.

| Método | Efeito |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Recusa: use o fluxo de trabalho de implantação de release/stack |
| `rollback({app, deployedBy?})` | Recusa antes de qualquer mutação; selecione a release anterior pelo fluxo de trabalho da stack |
| `getHistory({app?, limit?})` | Registros legados de operação retidos; rótulos não constituem evidência de artefato |
| `listDeployableApps()` | Lista vazia: nenhum executor de artefatos por aplicativo está instalado |

Rótulos históricos de estratégia são retidos como solicitações registradas, não como evidência de uma implantação executada.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Descoberta de alvos gerenciados pelo Omnitron via Docker e SSH.

| Método | Efeito |
| ------ | ------ |
| `discoverContainers()` | Faz varredura no Docker local |
| `discoverNodes({hosts})` | Faz varredura via SSH nos hosts informados |
| `scanAll()` | Varredura combinada |

Usado por `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Barramento de eventos entre processos sobre Netron. O aplicativo web se inscreve aqui para
atualizações em tempo real na interface.

| Método | Efeito |
| ------ | ------ |
| `subscribe({channels, ...})` | Registra um assinante; retorna `subscriberId` |
| `unsubscribe()` | Encerra a assinatura pertencente à conexão chamadora |
| `getStats()` | Quantidade de assinantes |

Todos os três métodos admitem visualizadores (`viewer`). A publicação é interna ao daemon.

Constantes de canal tipadas e payloads de eventos são exportados de
`@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS` — incluindo `DAEMON_EVENTS.INBOX_CHANGED` =
`'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
`'omnitron:event'`, além dos tipos `DaemonEvent<T>` e `EventChannel`):

```typescript
import {
  APP_EVENTS,
  ALERT_EVENTS,
  DAEMON_EVENT_TASK,
  type DaemonEvent,
  type EventChannel,
} from '@omnitron-dev/omnitron/dto/events';

const channels: EventChannel[] = [
  APP_EVENTS.STARTED,
  APP_EVENTS.CRASHED,
  ALERT_EVENTS.FIRED,
];

function handleDaemonEvent(event: DaemonEvent) {
  if (event.channel === ALERT_EVENTS.FIRED) {
    console.warn(`[${DAEMON_EVENT_TASK}]`, event.data);
  }
}
```

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

Operações de frota entre nós: registrar nós, drenar e definir papéis.

| Método | Efeito |
| ------ | ------ |
| `listNodes()` | Todos os nós registrados |
| `getNode({nodeId})` | Inspeciona um nó |
| `getSummary()` | Saúde e contagens agregadas |
| `registerNode(registration)` | Adiciona um nó à frota |
| `removeNode({nodeId})` | Remove |
| `setRole({nodeId, role})` | Promove / rebaixa um nó |
| `drainNode({nodeId})` | Aplica uma retenção de posicionamento de endpoint (`{ success, drainRevision }`); processos em execução permanecem ativos |
| `resumeNode({nodeId, drainRevision})` | Remove uma retenção de posicionamento quando o nó tem heartbeat recente (`<= 30s`) e `drainRevision` correspondente (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Remove uma retenção de posicionamento em um nó offline e o marca como offline (`admin`) |

Leituras (`listNodes`, `getNode`, `getSummary`) exigem `viewer`;
atualizações de inventário e retenções de posicionamento (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
exigem `operator`; `releaseOfflineNode` requer `admin`. O agendador registra a vivacidade local em seu próprio registro.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Sondas ativas de integridade — executam verificações HTTP / TCP / banco de dados sob demanda.

| Método | Efeito |
| ------ | ------ |
| `checkApp({appName, port?})` | Sonda um aplicativo |
| `checkApps()` | Sonda todos os aplicativos |
| `checkInfrastructure()` | Sonda Postgres / Redis / etc. |
| `checkAll()` | Relatório completo de saúde da plataforma |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventário de infraestrutura provisionada, controle de contêineres e ingress pertencente ao host.

| Método | Efeito |
| ------ | ------ |
| `getState()` | Estado completo da infraestrutura (contêineres, ambiente, redes) |
| `listContainers({owner?}?)` | Todos os contêineres gerenciados (filtro `owner` opcional) |
| `getConnectionInfo({service, project?, stack?})` | Host / porta / credenciais resolvidos para um serviço lógico |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Exibe as linhas finais dos logs de um contêiner |
| `startContainer({container, expectedContainerId?})` | Inicia um contêiner gerenciado (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Para um contêiner gerenciado (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Remove um contêiner gerenciado (`ManagedContainerTarget`) |
| `reviewStack` | Inspeciona uma infraestrutura de stack existente para preservação sem reconciliá-la |
| `provisionStack` / `inspectHostServices` | Reconcilia ou inspeciona a infraestrutura no host em execução |
| `observeHostStartup` | Consulta unidades selecionadas do host sem ler linhas de comando, logs ou credenciais |
| `selectGatewayModule` | Verifica e seleciona o módulo Lua revisado em um gateway retido sob a parada do destinatário |
| `configureHostIngress` / `getHostIngress` | Configura a titularidade do ingress ou lê o estado configurado/observado |
| `checkHostIngress` / `validateHostIngress` | Inspeciona a alteração proposta e valida as entradas de publicação |
| `applyHostIngress` / `removeHostIngress` | Publica ou remove o ingress de um proprietário com verificações de geração |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Restaura um proprietário ou reverte uma tomada de controle usando a geração esperada |
| `recoverHostIngress` | Recupera uma publicação de ingress interrompida |
| `observeStorage` / `storageActivity` | Lê margens de armazenamento local, limites de montagem (`readyDecline?`) e reservas de lote de armazenamento ativas/pausadas (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `guardStorageDecline` / `reserveStorage` / `submitStorage` / `settleStorage` | Inspeciona, protege recusas não aprovadas, reserva, envia e liquida tickets limitados de lote de armazenamento do controlador (`CONTROL_PLANE_ROLES`); `storageStatus(scope)` aceita IDs opcionais de snapshot `declineId` e `headroom` (`StorageStatusRequest`) e informa `headroom`, `declineCheck`, `declineGuard`, `lastDeclineGuard` e `declineAfterMs`; `guardStorageDecline` impede que um controlador obsoleto aceite uma segunda gravação após uma recusa não aprovada; oferece suporte a `observedSettlement: true`, vinculação de `jobVersion` / `withdrawalDigest` (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), `settleStorage({ ticket, outcome, snapshot?, recovery? })` atualizado pós-gravação e retirada não reivindicada via `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` |

Visualizadores (`viewer`) podem ler o inventário e os logs. Iniciar, parar e remover contêineres
requer um operador ou administrador. Detalhes de conexão, provisionamento, inspeção de host
e seleção de gateway admitem operadores, administradores e máquinas autenticadas.
Configuração de ingress, reversão de tomada de controle e recuperação requerem `admin`
ou `service_role`. Uma credencial de serviço concede apenas os métodos que a admitem.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integração com Kubernetes.

| Método | Efeito |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Listar pods |
| `getPod({name, namespace?})` | Um pod |
| `deletePod({name, namespace?})` | Excluir pod |
| `getPodLogs({name, namespace?, tail?})` | Logs recentes |
| `listDeployments({namespace?})` | Listar deployments |
| `scaleDeployment({name, replicas, namespace?})` | Escalar |
| `restartDeployment({name, namespace?})` | Reinício gradual |
| `listServices({namespace?})` | Listar serviços |
| `execInPod({pod, command, namespace?})` | Executar comando no pod |

Acionado por `omnitron k8s ...`. Todos os métodos exigem `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Consulta e streaming de logs.

| Método | Efeito |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtrar logs |
| `getLogStats()` | Estatísticas de tamanho e rotação de logs por aplicativo |
| `getIngestionStats()` | Totais ingeridos / descartados e profundidade do buffer |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Últimas `tail` entradas, da mais antiga para a mais nova (padrão 100) |
| `readLocalLaunchLogs({handles, ...})` | Paginar linhas do banco de dados `logs` local do destinatário (`nodeId IS NULL`) para handles confirmados e janela de inicialização (`service_role`) |

`omnitron logs` chama `queryLogs` ou `streamLogs`. Observe que o
filtro de texto completo é `search`, não `grep`, e `streamLogs` faz
polling — ele retorna uma página que termina no momento atual, sem manter uma
assinatura aberta.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Use `OmnitronNodes` para verificar uma máquina registrada, inspecionar seu histórico de integridade ou gerenciar seu software. Consulte [Entrega e recuperação no Linux](./cluster.md#linux-system-delivery) para ver a ordem das operações.

| Categoria de método | Métodos |
| ------------------- | ------- |
| Inventário | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Verificações | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Histórico | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Diversos | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Daemon remoto | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Malha e telemetria | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Reparo histórico (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operações de pacote (bundle) | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Simulação de entrega de alertas](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Recuperação passiva de estágio | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Entrega e ativação do sistema | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `revalidateSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Atualizações de par do gerenciador de usuários (admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Atualizações | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Rollout de backend gerenciado | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (expondo `preflightSelectionRevision` em `KernelRolloutTarget`) |

Inclui o mecanismo da barra de disponibilidade que o aplicativo web usa para desenhar
as barras verdes, amarelas e vermelhas de disponibilidade.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automação com Xec e shell, compartilhada pelo Console, CLI e MCP local. A partir do Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` e IDs de execução estáveis gerados pelo chamador compartilham um único contrato de execução durável. Todos os métodos exigem `admin`; uma sessão humana é revalidada na fronteira do serviço. As mutações devem registrar uma intenção de auditoria antes de entrarem em vigor.

| Método | Efeito |
| ------ | ------ |
| `createPipeline(definition)` | Definir um pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Substituir condicionalmente a definição revisada, preservando seu ID e histórico de execuções |
| `getPipeline({id, workspace?})` | Ler um pipeline, sua revisão e a capacidade de atualização condicional |
| `listPipelines(query?)` | Listar definições registradas (consulta opcional de paginação/filtro) |
| `listWorkspace({project, stack?, limit?})` | Retornar as definições e os resumos históricos de execução do workspace selecionado. As definições usam seus alvos atuais e as execuções usam os alvos registrados na admissão. |
| `deletePipeline({id})` | Descartar um pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Persistir uma solicitação estável sem executá-la |
| `startRun({runId, expectedDigest, params?})` | Reivindicar a solicitação revisada uma vez ou recuperar seu recibo existente |
| `resumeRun({runId, expectedDigest, params?})` | Continuar o checkpoint revisado, preservando o trabalho concluído e bloqueando efeitos incertos |
| `reconcileRun({runId})` | Inspecionar recibos de inicialização remota sem despacho, mantendo a convergência de destino ou resultado desconhecido |
| `executePipeline({runId, id, expectedRevision, params?})` | Preparar e iniciar pelo mesmo contrato de ID de execução estável |
| `cancelRun({runId})` | Solicitar cancelamento e aguardar a execução própria, retornando `{ success, status?, unconfirmed? }` |
| `getRunStatus({runId})` | Uma execução com saída limitada por etapa, `remoteOutcome?: 'completed' \| 'unconfirmed'` e diagnósticos |
| `listRuns({pipelineId?, limit?})` | Resumos de histórico limitados; exclui a saída das etapas e os parâmetros |
| `inspectPhysicalRestore({project, stack, ...})` | Inspecionar um ensaio de restauração física do PostgreSQL e suas evidências registradas |

Consulte [Automação com Xec](./automation.md) para limites de execução, revisão de versões, cancelamento e recuperação de falhas. Uma etapa `kind: "release"` carrega um `PipelineReleaseTarget`: projeto registrado, stack, aplicativo, identidade do artefato produtor e entrada compilada relativa ao pacote. O proprietário residente verificado fornece o executável. Os registros `PipelineReleaseExecution` por tentativa mantêm as evidências observadas de instalação e proprietário separadas da definição salva. Consulte [etapas de release fixadas](./automation.md#execute-a-pinned-release). Um processo filho não é um sandbox para código de agente não confiável.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` é exclusivo para administradores (`admin`): ele captura declarações de bootstrap em processos filhos delimitados e persiste o último snapshot bem-sucedido. Ele retorna `refreshed` e `failures` por aplicação, mantendo os metadados anteriores em caso de falha. As operações de visualização `getTopology` e `getTopologyWorkspace` relatam a origem da declaração, o horário da captura e os avisos de cobertura sem importar código de bootstrap. Consulte [cobertura de declarações](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` é uma operação explícita de visualização (`viewer`). Ela compara hashes de arquivos retidos e contagens de bytes com o catálogo de releases, relata pontos de entrada instalados modificados e metadados de build de framework, e nunca cria recibos de inicialização. Sua contraparte de nó, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, aceita chaves canônicas de inventário do proprietário e admite leitores humanos além de identidades de serviço de cluster autenticadas. Ambas são somente leitura, delimitadas e ausentes da sondagem de status. Consulte [evidências de release](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` é uma operação de visualização (`viewer`). Ela retorna verificações de pré-requisitos com registro de data e hora, alterações planejadas e cobertura explícita não verificada sem provisionar ou importar bootstraps de aplicação. Os nomes de configuração importados resolvem para o mesmo escopo de runtime que o Start; o relatório mantém os nomes públicos do projeto e da stack. Leitores simultâneos compartilham uma inspeção em andamento. Consulte [prontidão antes do início](./console.md#stacks).

O registro de projetos e stacks expõe verificações de release, operações de conta, propriedade de infraestrutura e recibos de ciclo de vida por nó.

| Categoria de método | Métodos |
| ------------------- | ------- |
| Projetos | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplicações e topologia do projeto | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Workspace de destino | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventário de stacks | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Ciclo de vida | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Propriedade de infraestrutura | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Configuração de host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Contas da stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Parada e retomada no destinatário | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Roteamento e handoff no destinatário | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Posicionamento | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Preparação de release | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migração e recuperação | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Implantação | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` e `migrateRelease` (exclusivos para `admin`) revisam e executam migrações de release locais preparadas contra bindings PostgreSQL retidos com registros por programa (rejeitados por `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (exclusivo para `admin`) vincula contadores de tentativas de uso único no controlador para despacho de release retomável, `checkRelease`/`deployReviewedRelease` aceitam `applicationChange` (`{ add }` ou `{ returnOf }`) sob `infrastructure: 'preserve'`, e `stackMaintenance` também oferece suporte a ações revisadas de manutenção de pares de usuários `'review' | 'hold' | 'verify' | 'release'` com `userHold` (retornando `UserMaintenanceReceipt` e `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` é exclusivo para `admin`. Sem `review`, ele pré-visualiza uma recarga de gateway em árvore de trabalho local para uma única alteração `lua/*.lua` entre dois commits Git distintos de 40 caracteres em relação ao checkout montado e ao contêiner preservado (`operation: 'reload'` ou `'adopt'`). Passar `retainedStop` (o UUID v4 em minúsculas da parada `--keep-infrastructure` concluída atual em uma stack local desabilitada) revisa um gateway de checkout frio sem iniciar aplicações (`savedStart: null`, `launch: 'separate-review-required'`). Passar o digest `review` SHA-256 de 64 caracteres retornado aplica exatamente essa transição e audita `project.infrastructure.reload-gateway` (incluindo `retainedStop` quando presente) sem registrar caminhos locais, conteúdos de arquivo ou observações de worker.

`reviewGatewayPreparation` e `retryPublishedApplications` (ambos exclusivos para `admin`) coordenam a recuperação revisada após um upload direto de gateway recusado. `reviewGatewayPreparation` verifica ambas as árvores de aplicações instaladas, o seletor direto, a geração em atendimento e as evidências de recusa sob uma concessão de host, retornando `{ gatewayReview }`. Passar `gatewayReview` para `retryPublishedApplications` realiza uma única nova tentativa somente estática sem reinstalar aplicações, alterar o seletor ou recarregar o gateway.

`updateProject({ name, path })` altera o local registrado mantendo o nome do projeto, o histórico de registro, as configurações de stacks habilitadas e o namespace do workspace. O nome base do diretório não constitui uma solicitação de renomeação. Interrompa quaisquer stacks em execução ou em inicialização antes de apontar o projeto para um diretório de release diferente. A configuração é recarregada a partir do novo caminho na próxima inicialização. Um caminho rejeitado mantém o registro inalterado. Use um diretório de release imutável para atualizações; caso contrário, um symlink `current` mutável pode fazer com que as definições de processo e as identidades de pacotes instalados entrem em desacordo.

Papéis: todas as leituras (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) exigem `viewer`; `startStack`, `stopStack` e `resumeInstalledStack` exigem `operator`; o CRUD de projetos (`addProject`, `updateProject`, `removeProject`) e o CRUD de stacks (`createStack`, `deleteStack`) exigem `admin`. As mutações de destino (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) também exigem `admin`. Elas persistem a intenção de destino, não a configuração executável de implantação. Consulte o [contrato do workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` e `stopStack({ project, stack, review?, keepInfrastructure? })` compartilham o mesmo modo booleano estrito. Omitido ou `false` remove os contêineres da stack após a parada das aplicações; `true` os mantém junto com sua propriedade. Strings, números e `null` são inválidos. O modo faz parte do digest de revisão, do plano do nó e da permissão assinada do cluster; alterná-lo invalida a revisão. Um recibo de retenção confirmado registra `keepInfrastructure: true`, `keptContainers` e uma lista `removedContainers` vazia. O campo público `stopOperation.keepInfrastructure` carrega o modo selecionado entre recarregamentos de página e de backend. A retenção preserva a seleção de release, mas desabilita a inicialização automática de aplicações, exatamente como uma parada completa. Ela não adiciona um caminho de execução exclusivo para administradores nem concede permissão de mutação a um `viewer`.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD de segredos criptografados.

| Método | Efeito |
| ------ | ------ |
| `get({key})` | Descriptografa e lê um segredo |
| `set({key, value})` | Criptografa e armazena |
| `delete({key})` | Remove |
| `list()` | Lista as chaves (valores ocultos) |
| `generate({key, bytes?, encoding?})` | Gera e armazena um segredo aleatório sem retornar seu texto simples |
| `copy({from, to})` | Copia um segredo entre chaves do cofre sem expor seu texto simples |

Sempre protegido pelo papel `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sincronização de estado entre daemons (serviço para serviço, usada no modo cluster).

| Método | Efeito |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Busca dados de sincronização pendentes |
| `issueAlertDrill()` | Enfileira um incidente de teste marcado no worker para o controlador autenticado |
| `inspectAlertDrill(ticket)` | Lê evidências do worker para o ticket original. Ambos os métodos de simulação exigem `service_role`. |
| `ackDrained({ids, receipt?})` | Confirma o que o chamador recebeu de forma durável |
| `getSyncStatus()` | Estado atual da sincronização |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Lê uma página limitada de métricas históricas retidas; identidade de administrador ou de serviço |
| `acknowledgeReconciliation({proofs})` | Liquida evidências retidas contra provas de banco de dados vinculadas ao payload (apenas identidade de serviço) |

`drainBuffer` e `readUnverifiedMetrics` aceitam administradores e máquinas autenticadas. Apenas `service_role` pode confirmar um lote drenado ou liquidar evidências históricas. Administradores inspecionam e reparam registros por meio de `OmnitronNodes.reconcileNodeMetrics` no controlador. A inspeção é o padrão. Passe `restore: true` para reparo. O controlador vincula cada lote à sua conexão de nó autenticada. Todos os papéis de leitura do Console e a máquina autenticada podem chamar `getSyncStatus`.

A replicação em produção usa a conexão de malha autenticada do master para extrair lotes de `drainBuffer` de cada slave. O master ingere um lote antes de chamar `ackDrained`; entradas pendentes permanecem disponíveis para novas tentativas até serem confirmadas. Entradas rejeitadas permanecem pendentes. Entradas descartadas permanentemente são registradas como erros e confirmadas explicitamente.

Inspecione as entradas pendentes, a última confirmação, a acessibilidade do nó e os logs da malha ao diagnosticar a replicação. Uma leitura indisponível é desconhecida, não uma fila pendente vazia.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventário do host.

| Método | Efeito |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | CPU, memória, montagens, interfaces externas, contêineres e daemon em execução do host. Uma leitura recente aguarda uma coleta compartilhada quando o snapshot em cache envelheceu; passe `{ fresh: true, section: 'disks' }` para um `DiskSnapshot` leve. |

O aplicativo web usa isso para o cartão de informações do host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Método | Papel | Efeito |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Estatísticas de retransmissão para leitores autorizados e pares de máquina no master |
| `previewReset({ scope })` | `admin` | Visualiza os tamanhos das tabelas afetadas (`TelemetryResetPreview`) e emite um UUID de revisão de uso único válido por 2 minutos |
| `resetHistory({ scope, review })` | `admin` | Verifica a revisão vinculada, trunca a(s) tabela(s) selecionada(s) e confirma o recibo de auditoria `telemetry.reset` em uma única transação (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Consulta o `TelemetryResetResult` confirmado (ou `null`) após uma resposta de confirmação perdida |

Os workers usam o protocolo autenticado `OmnitronSync` para replicação de logs e
métricas; um controlador confirma os dados gravados (consulte
[evidência de replicação](./cluster.md)).

As operações de redefinição exigem um controlador PostgreSQL com armazenamento de
auditoria habilitado (workers/slaves e daemons somente SQLite as rejeitam). Cada
revisão é vinculada ao `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`)
do chamador e à identidade do banco de dados/tabela (`oid` e `pg_relation_filenode`),
expira após 120 segundos e é consumida antes do início da execução no banco de dados.

DTOs compartilhados e type guards em tempo de execução são exportados de
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` e `isTelemetryResetResult`.
Consulte [`omnitron telemetry reset`](./cli.md#telemetry-reset) e
[Redefinindo o histórico de telemetria](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controladores, workers e daemons independentes relatam sua participação. Um controlador inscrito também relata sua concessão (lease) do PostgreSQL.

| Método | Efeito |
| --- | --- |
| `getClusterState()` | Autoridade, motivo, época durável, atualidade da concessão, líder observado e contagem de pares |
| `stepDown()` | Rebaixa localmente e libera a época deste controlador |
| `isLeader()` | Indica se este nó detém uma concessão recente confirmada |

Todas as leituras exigem viewer/operator/admin ou uma identidade de serviço do plano
de controle. O rebaixamento (`stepDown`) exige um administrador. Os antigos métodos
anônimos de voto e heartbeat foram removidos. A observação de uma concessão não atua
como cerca (fence) para efeitos remotos; consulte [coordenação de cluster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Ingestão e consulta de rastreamentos distribuídos.

| Método | Efeito |
| ------ | ------ |
| `ingestSpan(span)` | Envia um único span |
| `ingestBatch({spans})` | Envia vários |
| `getTrace({traceId})` | Um rastreamento |
| `queryTraces(filter)` | Filtra por serviço / operação / duração / tags / intervalo de tempo |
| `getServiceMap()` | Topologia derivada de chamadas entre serviços |

## Resumo dos papéis de autenticação {#auth-role-recap}

| Papel       | Membros                            | Capacidade típica |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspeção somente leitura |
| `operator`  | `operator`, `admin`                | Ciclo de vida + escalonamento |
| `admin`     | Apenas `admin`                     | Execução arbitrária, automação, SSH, desligamento, segredos, alterações de papel |
| anônimo     | qualquer um com acesso ao socket   | `ping` e endpoints públicos de login/sessão |

Métodos no mesmo serviço podem variar quanto ao papel exigido:
- `OmnitronAuth.signIn` é anônimo;
  `OmnitronAuth.getActiveSessions` exige qualquer chamador autenticado
  (`@Public({ auth: true })`), operando sobre a própria identidade do chamador
  — não é restrito a administradores.
- `OmnitronProject.listProjects` é de nível `viewer`;
  `OmnitronProject.startStack` é de nível `operator`; `OmnitronProject.deleteStack`
  é de nível `admin`.

## Consultando um serviço a partir do seu código {#querying-a-service-from-your-code}

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';
import type {
  IProjectRpcService,
  IOmnitronDeployService,
} from '@omnitron-dev/omnitron/dto/services';

// `Netron` takes a logger — pass your application's, or
// `createNullLogger()` to discard Netron's own output. `create` also
// starts it, which `connect` requires.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('unix://~/.omnitron/daemon.sock');

const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();

const deploy = await peer.queryInterface<IOmnitronDeployService>('OmnitronDeploy');
const legacyOperations = await deploy.getHistory({ app: 'sample/test/api', limit: 20 });
```

O mesmo código funciona contra um daemon remoto trocando a URL
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` também exporta auxiliares
compartilhados do plano de controle, incluindo `isLostRpcAcknowledgement` (que distingue
a perda ambígua de transporte de uma rejeição RPC confirmada), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` e
`projectStarterOptions`.

### Declarações de bootstrap somente para requisições — `defineRequestOnly` {#define-request-only}

Quando um artefato de bootstrap selado precisa aceitar requisições em um deslocamento
de porta ajustado enquanto adia tarefas em segundo plano com efeitos colaterais até
uma verificação explícita, exporte sua definição com `defineRequestOnly(input, spec)`
de `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Ele filtra
módulos exclusivos de segundo plano sem portas de escuta ou topologia exposta,
aplica `spec.portOffset` e sela os hooks de ciclo de vida para que leitores de metadados
e proprietários de processos comuns não iniciem acidentalmente workers adiados.

## Antipadrões {#anti-patterns}

- **Chamar métodos mutáveis no plano TCP público sem RBAC.** Métodos de nível
  `operator` alteram o estado da aplicação — exponha-os apenas atrás de autenticação
  adequada.
- **Chamadas de longa duração via RPC.** Alguns métodos (deploy, restauração de
  backup) podem levar minutos — prefira padrões fire-and-forget (inicie a execução;
  consulte o status) em vez de manter uma chamada RPC aberta por muito tempo.
- **Enviar telemetria não autenticada ao daemon.** Workers gerenciados retêm entradas de replicação em sua outbox. Monitore a entrega por meio do nó registrado e de seus recibos de persistência.
- **Tratar o `OmnitronSync` como uma API pública.** Trata-se de infraestrutura interna
  de comunicação entre daemons. Seu formato pode mudar entre versões sem aviso prévio.

## Serviços de release e auditoria {#release-and-audit-services}

`OmnitronRelease` fornece `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` e
`deployments`. Operadores podem usar `previewTests` para inspecionar uma seleção de
testes na revisão solicitada do projeto antes de iniciar um build; tanto `projectCommit`
quanto `testBase` aceitam OIDs Git SHA-1 de 40 caracteres ou SHA-256 de 64 caracteres em
letras minúsculas completos e devem compartilhar o mesmo formato de objeto. `prune`
(apenas admin) aceita um escopo opcional `project`, protege seleções de stack ativas
(`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`
e evidências de worker ou consumidor) junto com o histórico de auditoria, rejeita o
parâmetro legado `apply: true` e exige o resumo hexadecimal de 64 caracteres `review`
retornado por sua pré-visualização antes de excluir artefatos. No armazenamento privado
de releases padrão do controlador (quando `OMNITRON_RELEASES_DIR` não está definido e
nenhum build está ativo ou na fila), implantações de aplicação confirmadas também
aposentam automaticamente arquivos obsoletos não referenciados da aplicação, preservando
alvos de rollback, caminhos de gateway `statics/`, identidade do manifesto e logs de
preparação (registrando entradas de auditoria `release.retention.archived` ou
`release.retention.deferred`). A execução de builds e o estado de artefatos são
separados do histórico de implantações. Consulte [Releases e verificação](./releases.md)
para ver o fluxo de trabalho.

`OmnitronAudit` expõe `available` e `list`, ambos restritos a administradores.
Verifique a disponibilidade antes de interpretar um resultado vazio como prova de que
nenhuma operação ocorreu. A trilha de auditoria registra quem solicitou alterações no
plano de controle e seus resultados.

## Administração do Console e SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Consulte [Acesso ao Console](./access.md) para transações, auditoria e revogação.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Consulte [Workspace SSH](./terminal.md) para propriedade, verificação de host e E/S binária limitada. Ambos os serviços são registrados em um master; eles não são APIs de gerenciamento de usuários de aplicação.

## Métodos adicionais de serviços do daemon {#additional-daemon-service-methods}

| Serviço | Métodos públicos |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submit`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `workspace`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `review`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Serviços de workspace de arquivos {#file-workspace-services}

| Arquivo | ID do serviço | Métodos | Controle de acesso |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sessão humana ativa / CLI local confiável |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 2 | identidade de serviço autenticada na malha |

`OmnitronFiles` é a API de administrador exclusiva do master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Cada chamada revalida a autoridade humana; mutações e leituras de conteúdo exigem intenção de auditoria.

`OmnitronFileNode` é executado em cada nó e expõe `invoke` (o protocolo tipado de arquivos v1 para acesso ao sistema operacional, staging privado e recibos duráveis de gravação) e `confirmArchiveRetirement` (aviso ao receptor exclusivo de slave verificando arquivos de transferência aposentados após a promoção confirmada de release) exclusivamente para pares de serviço autenticados do plano de controle (`service_role`). Ele não é um proxy RPC de navegador ou aplicação. Consulte [Workspace de arquivos](./files.md).


As operações de parada, retomada, roteamento e transferência de responsabilidade do destinatário em `OmnitronProject` aceitam apenas uma credencial de máquina autenticada.
`stopStack` e `resumeInstalledStack` as coordenam em nome de um operador.
Os nós verificam a propriedade e a admissão antes de aplicar um efeito. Seus recibos
duráveis ficam disponíveis para o controlador após uma interrupção de transporte.

`OmnitronProject` também coordena migrações aditivas revisadas do PostgreSQL por
meio de seis métodos (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), delegando o isolamento
de escritores (writer fencing) e a persistência durável de resultados ao serviço local
independente via socket Unix `OmnitronPreservedDataOwner` do destinatário
(`serveMigrationDataOwner` de `@omnitron-dev/omnitron/recovery-review`).
`OmnitronFlows` também expõe `markNotificationsRead` (e `inboxFor` em `notifications`)
ao lado de `OmnitronAlerts.markNotificationsRead` para sincronizar recibos privados
de leitura da caixa de entrada pelo Netron (`daemon.inbox_changed`). Mutações de
contêineres em `OmnitronInfra` aceitam `ManagedContainerTarget` (`expectedContainerId`)
para que uma ação obsoleta não possa atuar sobre um contêiner recriado. Consulte
[Migrações aditivas revisadas do PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Veja também {#see-also}

- [Daemon](./daemon.md) — o serviço `OmnitronDaemon` + modelo de autenticação
- [Arquitetura](./architecture.md) — onde esses serviços residem
- [CLI](./cli.md) — a maioria dos comandos mapeia diretamente para um método aqui
- [Console](./console.md) — a aplicação web usa os mesmos serviços
