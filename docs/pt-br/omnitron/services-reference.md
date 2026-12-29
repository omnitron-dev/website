---
sidebar_position: 6
id: "pt-br/omnitron/services-reference"
slug: "/pt-br/docs/omnitron/services-reference"
title: "Referência de serviços"
description: "Todos os serviços RPC expostos pelo daemon — nomes, métodos e papéis."
locale: "pt-br"
canonicalId: "omnitron/services-reference"
canonicalSha256: "ecea13d294b35ed3"
---

# Referência de serviços {#services-reference}

Consulte o ID do serviço e a contagem de métodos públicos para o [código-fonte indexado](../reference/api-index.mdx) abaixo. Papéis, restrições de transporte e módulos habilitados determinam quais chamadas um cliente pode fazer. Um administrador local e um par inscrito usam serviços diferentes para revisar uma transferência de fluxo. [Autenticação do daemon](./daemon.md#auth-flow)

Verifique esta página novamente a partir da raiz do repositório do site, substituindo o caminho de exemplo
pelo seu checkout separado do código-fonte do Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

A verificação lê cada classe de serviço e seus próprios métodos `@Public` do daemon e do serviço de integridade importado do Titan e, em seguida, compara-os com a tabela. Consulte as
[instruções de checkout do código-fonte](../community/contributing.md#work-on-the-documentation).

## Índice rápido {#quick-index}

| Arquivo | ID do serviço (Netron) | Métodos | Restrição de papel (típica) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | leitura do plano de controle (status); admin Unix local (endereço de controle e publicação do Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (permissões efetivas) + admin (contas) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + sessão humana ativa / CLI local confiável |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (leitura + próprias confirmações de leitura) + operator (mutação) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | mista (5 allowAnonymous; 2 autenticados) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (leitura) + admin (mutação) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (histórico) + operator (implantação/reversão) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (inscrição, cancelamento de inscrição, estatísticas) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Leituras por viewer e alterações de inventário por operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operadores pré-visualizam grafos e enviam propostas de sala. Administradores gerenciam ativações, entregas e confirmações de leitura. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | O administrador prepara, convida, revoga, entrega e verifica o recibo do controlador receptor. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identidade de serviço inscrita e admissão de transferência para sonda e recibo entre pares. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Inventário por viewer, controle de contêineres por operator e ações restritas de host e gateway |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer para consultas e estatísticas de log, `service_role` para `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Inventário por viewer, operações de pacote por operator, reparo por admin, simulações e transições do sistema |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Cada operação verifica sua identidade inscrita, assinatura ou prova específica da cerimônia. [Recuperação do proprietário](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sessão humana ativa / CLI local confiável |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Leituras e revisões por viewer, inicialização/parada por operator, administrador gerencia registros, recarregamentos do gateway local, migrações aditivas revisadas do PostgreSQL e protocolo de destinatário de credenciais de máquina |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventário por viewer, pré-visualização de teste, logs, compilação e atestação por operator, poda e sobrescritas por admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrador da instância pelo soquete Unix local privado. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Ações de sala por operador, ferramentas com escopo de turno e adaptadores conectados localmente. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Leituras do plano de controle, reparo restrito e operações de simulação exclusivas para máquinas |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (leitura); operator/admin (ingestão) |

A participação no cluster é exposta em controladores, workers e daemons autônomos:

| Arquivo | ID do serviço (Netron) | Métodos | Restrição de papel |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | leituras autenticadas e renúncia de liderança por administrador |

Além do supervisor principal:

| Arquivo | ID do serviço | Métodos | Restrição de papel |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | mista — consulte [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

O daemon expõe sua fachada de métricas protegida por papel e importa o serviço de integridade do Titan:

| Arquivo | ID do serviço | Métodos | Restrição de papel |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Leituras por viewer/plano de controle (incluindo `getStorageStatus`); `flush` por operator/plano de controle; `cleanup` e `evictApp` por admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` e `ready` públicos; 5 métodos detalhados exigem acesso de leitura ao plano de controle |

`OmnitronMetrics` exige autorização para todos os métodos. Use `omnitron doctor` para verificar quais métodos de diagnóstico um daemon específico expõe a uma conexão não autenticada. Ele reporta a exposição observada como `auth.anonymous-surface`.

## Convenção de nomenclatura {#naming-convention}

A maioria dos IDs de serviço usa o formato PascalCase `Omnitron<Subsystem>` sem
sufixo de versão. `Health@1.0.0` é a exceção, e não vai
ser renomeado: o ID é a própria forma versionada do Netron, declarada por
`@omnitron-dev/titan-health` para toda aplicação que importa o
módulo, portanto não cabe ao Omnitron alterá-lo. Consulte-o com o sufixo
incluído.

## O que `availableServices` lista {#what-availableservices-lists}

Quando uma chamada `query_interface` falha, o daemon registra em log os IDs que possui.
Essa lista é um **superconjunto** desta página: aplicações gerenciadas registram
seus próprios serviços no mesmo registro do Netron. Uma aplicação pode
registrar `TransformWorker` junto aos serviços do próprio daemon.
Um nome nessa lista não é evidência de um serviço do daemon, e sua ausência
nesta página não é evidência de uma lacuna.

Consulte serviços por meio do mecanismo padrão de interfaces do Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

A CLI e o aplicativo web fazem exatamente isso por baixo dos panos. Interfaces de cliente
tipadas são publicadas a partir do subcaminho `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); outros serviços podem ser consultados
sem tipagem via `queryInterface(serviceId)`.

## Resumo por serviço {#per-service-summary}

Cada subseção lista os métodos que você pode chamar diretamente. Para ver os tipos completos de
parâmetros e retorno, consulte `src/services/<name>.rpc-service.ts`
e os tipos em `src/shared/dto/` que ele importa.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Regras de alerta e entrega para limites definidos pelo operador (métrica
excede o valor, aplicativo caiu N vezes etc.).

| Método | Efeito |
| ------ | ------ |
| `getRules()` | Todas as regras de alerta |
| `createRule(...)` | Definir uma nova regra |
| `updateRule({id, expectedRevision?, ...})` | Atualizar parcialmente uma regra (`expectedRevision` opcional protege contra edições concorrentes) |
| `deleteRule({id, expectedRevision?})` | Excluir uma regra (`AlertRuleTarget` com `expectedRevision` opcional) |
| `getEvents({ruleId?, status?, limit?})` | Eventos de alerta disparados |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Marcar como reconhecido |
| `getActiveAlerts({limit?, inboxFor?})` | Alertas ativos e não resolvidos no momento (passe `inboxFor` para projetar o estado de leitura por usuário) |
| `markNotificationsRead({inboxFor, ids})` | Persistir confirmações de leitura da caixa de entrada de alertas por usuário (`viewer`+) |
| `getSummary()` | Contagens agregadas (abertos / reconhecidos / resolvidos) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autenticação de usuário, gerenciamento de sessões e emissão de JWT.

| Método | Efeito |
| ------ | ------ |
| `signIn(credentials)` | Iniciar uma sessão; retorna o JWT e o ID da sessão |
| `validateToken({token})` | Verificar um JWT; retorna as claims |
| `validateSession({sessionId})` | Verificar um ID de sessão |
| `refreshSession({sessionId})` | Renovar a expiração da sessão |
| `signOut({sessionId})` | Encerrar a sessão |
| `getActiveSessions()` | Listar as sessões ativas do próprio chamador |
| `changePassword({oldPassword, newPassword})` | Alteração de senha por autoatendimento |

`signIn`, `validateToken`, `validateSession`, `refreshSession` e
`signOut` são todos `allowAnonymous` (o ID de sessão / token é a
credencial). `getActiveSessions` e `changePassword` são
`@Public({ auth: true })` — qualquer chamador autenticado, operando sobre
a própria identidade (sem restrição de administrador).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Backup, restauração e agendamento de banco de dados.

| Método | Efeito |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Backup pontual de um banco de dados |
| `createArtifactBackup({project, stack, kind, bucket?})` | Capturar `storage-objects` (bucket explícito) ou `tor-keys` de uma stack |
| `createAllBackups(...)` | Fazer backup de todos os bancos de dados registrados |
| `createFullBackup(...)` | Backup completo incluindo estado fora do banco de dados |
| `listBackups({database?})` | Listar backups disponíveis |
| `restoreBackup({backupId, operationId?})` | Restaurar a partir de um backup |
| `deleteBackup({backupId})` | Excluir um arquivo de backup |
| `setSchedule({database, cron})` | Configurar backups recorrentes |
| `getSchedule({database})` | Ler o agendamento atual |
| `listSchedules()` | Todos os agendamentos configurados |
| `getBackupStatus()` | Orçamento efetivo de transferência de banco de dados, resultados de agendamento, próximas execuções e cobertura de stacks |
| `removeSchedule({database})` | Excluir um agendamento |
| `listOperations()` | Recibos pendentes de backup e restauração, incluindo backups desconhecidos revisados |
| `getOperation({id})` | Ler um recibo de operação retido, ou `null` quando ausente |
| `cancelOperation({id, revision})` | Solicitar o cancelamento da revisão exata da operação revisada |
| `reconcileOperation({id, revision})` | Inspecionar evidências de execução retidas após perda de propriedade do backend; nunca reexecutar o efeito |
| `acknowledgeUnknownBackup({id, revision, reason})` | Registrar a decisão de um administrador de permitir um novo backup preservando o resultado desconhecido e a restrição de restauração; disponível a partir da versão 0.4.13 |

Acionado pelos comandos `omnitron backup`. As leituras (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) exigem
`viewer`; toda mutação exige `admin`.

Um ID de operação identifica uma única tentativa;
reutilizá-lo não executa o backup nem a restauração novamente. Leia o recibo mais recente
antes do cancelamento ou da reconciliação: uma revisão alterada é recusada. O cancelamento
pode retornar `cancelling` ou `unknown` enquanto a conclusão não for confirmada e não
desfaz gravações no banco de dados já aplicadas por uma restauração. A reconciliação observa o
recurso de execução registrado; ela não pode inferir sucesso a partir de um processo ausente nem
reexecutar uma operação não confirmada. A revisão administrativa registra o ator autenticado
e a revisão exata; ela não certifica um arquivo nem interrompe um executor. Consulte
[revisão de backup desconhecido](./cli.md#backup-unknown-review) para ver a admissão online/offline
e o requisito de runtime compatível.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Acesso de compatibilidade a registros legados de operações por aplicação.

| Método | Efeito |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Recusa: use o fluxo de implantação de release/stack |
| `rollback({app, deployedBy?})` | Recusa antes de qualquer mutação; selecione a release anterior pelo fluxo da stack |
| `getHistory({app?, limit?})` | Registros legados de operações retidos; os rótulos não constituem evidência de artefato |
| `listDeployableApps()` | Lista vazia: nenhum executor de artefatos por aplicação está instalado |

Os rótulos históricos de estratégia são mantidos como solicitações registradas, não como evidência de um rollout implementado.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Descoberta de alvos gerenciados pelo Omnitron em Docker e SSH.

| Método | Efeito |
| ------ | ------ |
| `discoverContainers()` | Varrer o Docker local |
| `discoverNodes({hosts})` | Varrer os hosts informados via SSH |
| `scanAll()` | Varredura combinada |

Usado por `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Barramento de eventos entre processos sobre Netron. O webapp assina aqui para
atualizações da interface em tempo real.

| Método | Efeito |
| ------ | ------ |
| `subscribe({channels, ...})` | Registrar um assinante; retorna `subscriberId` |
| `unsubscribe()` | Encerrar a assinatura pertencente à conexão chamadora |
| `getStats()` | Contagem de assinantes |

Os três métodos admitem visualizadores. A publicação é interna ao daemon.

Constantes de canal tipadas e payloads de evento são exportados de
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
| `getNode({nodeId})` | Inspecionar um nó |
| `getSummary()` | Saúde agregada / contagens |
| `registerNode(registration)` | Adicionar um nó à frota |
| `removeNode({nodeId})` | Remover |
| `setRole({nodeId, role})` | Promover / rebaixar um nó |
| `drainNode({nodeId})` | Drenar cargas de trabalho de um nó |

Leituras (`listNodes`, `getNode`, `getSummary`) exigem `viewer`;
mutações (`registerNode`, `removeNode`, `setRole`, `drainNode`)
exigem `operator`. O agendador registra o status de atividade (liveness) local em seu próprio registro.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Sondas ativas de saúde — executa verificações de HTTP / TCP / banco de dados sob demanda.

| Método | Efeito |
| ------ | ------ |
| `checkApp({appName, port?})` | Sondar uma aplicação |
| `checkApps()` | Sondar todas as aplicações |
| `checkInfrastructure()` | Sondar Postgres / Redis / etc. |
| `checkAll()` | Relatório completo de saúde da plataforma |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventário de infraestrutura provisionada, controle de contêineres e ingress pertencente ao host.

| Método | Efeito |
| ------ | ------ |
| `getState()` | Estado completo da infraestrutura (contêineres, variáveis de ambiente, redes) |
| `listContainers()` | Todos os contêineres gerenciados |
| `getConnectionInfo({service})` | Host / porta / credenciais resolvidos para um serviço lógico |
| `getContainerLogs({container, tail?})` | Ler as últimas linhas de log de um contêiner |
| `startContainer({container, expectedContainerId?})` | Iniciar um contêiner gerenciado (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Parar um contêiner gerenciado (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Excluir um contêiner gerenciado (`ManagedContainerTarget`) |
| `reviewStack` | Inspecionar a infraestrutura de uma stack existente para preservação sem reconciliá-la |
| `provisionStack` / `inspectHostServices` | Reconciliar ou inspecionar a infraestrutura no host em execução |
| `observeHostStartup` | Consultar periodicamente as unidades selecionadas do host sem ler linhas de comando, logs ou credenciais |
| `selectGatewayModule` | Verificar e selecionar o módulo Lua revisado em um gateway mantido sob a parada do destinatário |
| `configureHostIngress` / `getHostIngress` | Configurar a propriedade do ingress ou ler o estado configurado/observado |
| `checkHostIngress` / `validateHostIngress` | Inspecionar a alteração proposta e validar as entradas de publicação |
| `applyHostIngress` / `removeHostIngress` | Publicar ou remover o ingress de um proprietário com verificações de geração |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Restaurar um proprietário ou reverter uma tomada de controle usando a geração esperada |
| `recoverHostIngress` | Recuperar uma publicação de ingress interrompida |

Visualizadores podem ler inventário e logs. Iniciar, parar e remover contêineres
exige um operador ou administrador. Detalhes de conexão, provisionamento, inspeção
do host e seleção de gateway admitem operadores, administradores e máquinas
autenticadas. Configuração de ingress, reversão de tomada de controle e recuperação exigem
`admin` ou `service_role`. Uma credencial de serviço concede apenas os métodos que a admitem.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integração com Kubernetes.

| Método | Efeito |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Listar pods |
| `getPod({name, namespace?})` | Um pod |
| `deletePod({name, namespace?})` | Excluir pod |
| `getPodLogs({name, namespace?, tail?})` | Ler as últimas linhas de log |
| `listDeployments({namespace?})` | Listar deployments |
| `scaleDeployment({name, replicas, namespace?})` | Escalar |
| `restartDeployment({name, namespace?})` | Reinicialização gradual (rolling restart) |
| `listServices({namespace?})` | Listar serviços |
| `execInPod({pod, command, namespace?})` | Executar comando no pod |

Acionado por `omnitron k8s ...`. Todos os métodos exigem `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Consulta e streaming de logs.

| Método | Efeito |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtrar logs |
| `getLogStats()` | Tamanho dos logs e estatísticas de rotação por aplicação |
| `getIngestionStats()` | Totais ingeridos / descartados e profundidade do buffer |
| `streamLogs({app?, level?, search?, tail?, since?})` | Últimas `tail` entradas, da mais antiga para a mais recente (padrão 100) |
| `readLocalLaunchLogs({app, ...})` | Ler arquivos locais de inicialização stdout/stderr (`service_role`) |

`omnitron logs` chama `queryLogs` ou `streamLogs`. Observe que o
filtro de texto completo é `search`, não `grep`, e `streamLogs` funciona por
polling — ele retorna uma página que termina no instante atual, sem manter uma
assinatura aberta.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Use `OmnitronNodes` para verificar uma máquina registrada, inspecionar seu histórico de saúde ou gerenciar seu software. Consulte [Entrega e recuperação no Linux](./cluster.md#linux-system-delivery) para a ordem das operações.

| Categoria de métodos | Métodos |
| --------------- | ------- |
| Inventário | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Verificações | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Histórico | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Diversos | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Daemon remoto | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Malha e telemetria | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Reparo histórico (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operações de bundle | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Simulação de entrega de alertas](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Recuperação passiva de estágio | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Entrega e ativação do sistema | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Atualizações | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Rollout gerenciado do backend | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Inclui o mecanismo de barra de uptime usado pelo webapp para desenhar
barras de disponibilidade verdes/amarelas/vermelhas.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automação Xec e shell, compartilhada pelo Console, CLI e MCP local. A partir do Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` e IDs de execução estáveis gerados pelo chamador compartilham um único contrato durável de execução. Todos os métodos exigem `admin`; uma sessão humana é revalidada na fronteira do serviço. Mutações devem registrar uma intenção de auditoria antes de produzir efeito.

| Método | Efeito |
| ------ | ------ |
| `createPipeline(definition)` | Definir um pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Substituir condicionalmente a definição revisada, preservando seu ID e histórico de execuções |
| `getPipeline({id})` | Consultar um pipeline, sua revisão e a capacidade de atualização condicional |
| `listPipelines()` | Listar todas as definições registradas |
| `listWorkspace({project, stack?, limit?})` | Retornar as definições e os resumos históricos de execução para o workspace selecionado. As definições usam seus alvos atuais e as execuções usam os alvos registrados na admissão. |
| `deletePipeline({id})` | Descartar um pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Persistir uma solicitação estável sem executá-la |
| `startRun({runId, expectedDigest, params?})` | Reivindicar uma única vez a solicitação revisada ou recuperar seu recibo existente |
| `resumeRun({runId, expectedDigest, params?})` | Continuar o checkpoint revisado, preservando o trabalho concluído e bloqueando efeitos incertos |
| `reconcileRun({runId})` | Inspecionar recibos de inicialização remotos sem efetuar despacho, mantendo a convergência do alvo ou o resultado desconhecido |
| `executePipeline({runId, id, expectedRevision, params?})` | Preparar e iniciar pelo mesmo contrato de ID de execução estável |
| `cancelRun({runId})` | Solicitar cancelamento e aguardar a execução vinculada |
| `getRunStatus({runId})` | Uma execução com saída e diagnósticos limitados por etapa |
| `listRuns({pipelineId?, limit?})` | Resumos limitados do histórico; exclui saída e parâmetros das etapas |
| `inspectPhysicalRestore({project, stack, ...})` | Inspecionar um ensaio de restauração física do PostgreSQL e suas evidências registradas |

Consulte [Automação Xec](./automation.md) para limites de execução, análise de revisões, cancelamento e recuperação de falhas. Uma etapa `kind: "release"` carrega um `PipelineReleaseTarget`: projeto registrado, stack, aplicação, identidade do artefato produtor e ponto de entrada compilado relativo ao pacote. O proprietário residente verificado fornece o executável. Registros `PipelineReleaseExecution` por tentativa mantêm as evidências observadas da instalação e do proprietário separadas da definição salva. Consulte [etapas de release fixadas](./automation.md#execute-a-pinned-release). Um processo filho não é um sandbox para código de agente não confiável.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` é restrito a administradores: captura declarações de bootstrap em processos filhos limitados e persiste o último snapshot bem-sucedido. Retorna `refreshed` e `failures` por aplicação, mantendo os metadados anteriores em caso de falha. As leituras de `viewer` (`getTopology` e `getTopologyWorkspace`) reportam a origem da declaração, o horário da captura e os avisos de cobertura sem importar código de bootstrap. Consulte [cobertura de declarações](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` é uma operação explícita de `viewer`. Ela compara hashes dos arquivos retidos e contagens de bytes com o catálogo de releases, relata pontos de entrada instalados que foram modificados e metadados de build do framework, e nunca cria recibos de inicialização. Seu equivalente no nó, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, aceita chaves canônicas de inventário do proprietário e admite leitores humanos além de identidades autenticadas de serviço do cluster. Ambas são somente leitura, limitadas e ausentes do polling de status. Consulte [evidências de release](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` é uma operação de `viewer`. Ela retorna verificações de pré-requisitos com carimbo de data/hora, alterações planejadas e cobertura explícita não verificada, sem provisionar nem importar bootstraps de aplicação. Nomes de configuração importados são resolvidos para o mesmo escopo de runtime que Start; o relatório preserva os nomes públicos do projeto e da stack. Leitores simultâneos compartilham uma inspeção em andamento. Consulte [prontidão antes de iniciar](./console.md#stacks).

O registro de projetos e stacks expõe verificações de release, operações de conta, propriedade de infraestrutura e recibos de ciclo de vida por nó.

| Categoria de método | Métodos |
| ------------------- | ------- |
| Projetos | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplicações do projeto e topologia | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Workspace de destino | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventário de stacks | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Ciclo de vida | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Propriedade de infraestrutura | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Configuração do host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Contas da stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Parada e retomada no destinatário | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Roteamento e handoff no destinatário | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Posicionamento | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Preparação de release | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migração e recuperação | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Implantação | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` é restrito a administradores. Sem `review`, ele pré-visualiza a recarga do gateway da árvore de trabalho local para uma única alteração em `lua/*.lua` entre dois commits Git distintos de 40 caracteres, comparando o checkout montado e o contêiner preservado (`operation: 'reload'` ou `'adopt'`). Passar `retainedStop` (o UUID v4 em letras minúsculas da parada `--keep-infrastructure` concluída atualmente em uma stack local desabilitada) revisa um gateway de checkout frio sem iniciar aplicações (`savedStart: null`, `launch: 'separate-review-required'`). Passar o digest SHA-256 de 64 caracteres retornado em `review` aplica exatamente essa transição e audita `project.infrastructure.reload-gateway` (incluindo `retainedStop` quando presente), sem registrar caminhos locais, conteúdo de arquivos ou observações do worker.

`reviewGatewayPreparation` e `retryPublishedApplications` (ambas restritas a administradores) coordenam a recuperação revisada após uma recusa no upload direto do gateway. `reviewGatewayPreparation` verifica ambas as árvores de aplicação instaladas, o seletor direto, a geração em serviço e as evidências da recusa sob um lease do host, retornando `{ gatewayReview }`. Passar `gatewayReview` para `retryPublishedApplications` executa uma única nova tentativa apenas estática, sem reinstalar aplicações, alterar o seletor ou recarregar o gateway.

`updateProject({ name, path })` altera o local registrado preservando o nome do projeto, o histórico de registro, as configurações de stacks habilitadas e o namespace do workspace. O nome base do diretório não é uma solicitação de renomeação. Pare as stacks em execução ou em inicialização antes de mover o projeto para outro diretório de release. A configuração é recarregada a partir do novo caminho na próxima inicialização. Um caminho rejeitado mantém o registro inalterado. Use um diretório de release imutável para atualizações; um link simbólico `current` mutável pode, do contrário, fazer com que as definições de processo e as identidades dos pacotes instalados divirjam.

Papéis: todas as leituras (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) exigem `viewer`; `startStack`, `stopStack` e `resumeInstalledStack` exigem `operator`; o CRUD de projetos (`addProject`, `updateProject`, `removeProject`) e o CRUD de stacks (`createStack`, `deleteStack`) exigem `admin`. As mutações de destino (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) também exigem `admin`. Elas persistem a intenção de destino, não a configuração executável de implantação. Consulte o [contrato de workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` e `stopStack({ project, stack, review?, keepInfrastructure? })` compartilham o mesmo modo booleano estrito. Quando omitido ou `false`, os contêineres da stack são removidos após a parada das aplicações; `true` mantém os contêineres e sua propriedade. Strings, números e `null` são inválidos. O modo faz parte do digest de revisão, do plano do nó e da permissão assinada do cluster; alterná-lo invalida a revisão. Um recibo de retenção confirmado registra `keepInfrastructure: true`, `keptContainers` e uma lista `removedContainers` vazia. O campo público `stopOperation.keepInfrastructure` preserva o modo selecionado entre recarregamentos de página e de backend. A retenção mantém a seleção de release, mas desabilita a inicialização automática das aplicações, assim como uma parada completa. Ela não adiciona um caminho de execução restrito a administradores nem concede permissão de mutação a um `viewer`.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD de segredos criptografados.

| Método | Efeito |
| ------ | ------ |
| `get({key})` | Descriptografar e ler o segredo |
| `set({key, value})` | Criptografar e armazenar |
| `delete({key})` | Excluir |
| `list()` | Listar chaves (valores ocultos) |
| `generate({key, bytes?, encoding?})` | Gerar e armazenar um segredo aleatório sem retornar seu texto simples |
| `copy({from, to})` | Copiar um segredo entre chaves do cofre sem expor seu texto simples |

Sempre protegido pelo papel `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sincronização de estado entre daemons (serviço a serviço, usada no modo cluster).

| Método | Efeito |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Buscar dados de sincronização pendentes |
| `issueAlertDrill()` | Enfileirar um incidente de teste marcado no worker para o controlador autenticado |
| `inspectAlertDrill(ticket)` | Ler as evidências do worker referentes ao ticket original. Ambos os métodos de simulação exigem `service_role`. |
| `ackDrained({ids})` | Confirmar o que o chamador recebeu de forma durável |
| `getSyncStatus()` | Estado atual da sincronização |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Ler uma página limitada de métricas históricas retidas; administrador ou identidade de serviço |
| `acknowledgeReconciliation({proofs})` | Liquidar evidências retidas em relação a provas de banco de dados vinculadas ao payload (somente identidade de serviço) |

`drainBuffer` e `readUnverifiedMetrics` aceitam administradores e máquinas autenticadas. Somente `service_role` pode confirmar um lote drenado ou liquidar evidências históricas. Administradores inspecionam e reparam registros por meio de `OmnitronNodes.reconcileNodeMetrics` no controlador. A inspeção é o comportamento padrão. Passe `restore: true` para reparar. O controlador vincula cada lote à sua conexão de nó autenticada. Todos os papéis de leitura do Console e a máquina autenticada podem chamar `getSyncStatus`.

A replicação de produção usa a conexão autenticada em malha (mesh) do nó principal (master) para buscar lotes de `drainBuffer` de cada nó secundário (slave). O master ingere um lote antes de chamar `ackDrained`; as entradas pendentes permanecem disponíveis para nova tentativa até serem confirmadas. Entradas rejeitadas permanecem pendentes. Entradas descartadas permanentemente são registradas como erros e confirmadas explicitamente.

Inspecione as entradas pendentes, a última confirmação, a alcançabilidade do nó e os logs da malha ao diagnosticar a replicação. Uma leitura indisponível é desconhecida, não um backlog vazio.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventário do host.

| Método | Efeito |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | CPU, memória, pontos de montagem, interfaces externas, contêineres e daemon em execução do host. Uma leitura atualizada aguarda uma única coleta compartilhada quando o snapshot em cache fica desatualizado. |

A aplicação web usa isso para o cartão de informações do host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Método | Papel | Efeito |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Estatísticas de relay para leitores autorizados e pares de máquina no master |
| `previewReset({ scope })` | `admin` | Visualizar previamente os tamanhos das tabelas afetadas (`TelemetryResetPreview`) e emitir um UUID de revisão de uso único válido por 2 minutos |
| `resetHistory({ scope, review })` | `admin` | Verificar a revisão vinculada, truncar a(s) tabela(s) selecionada(s) e confirmar o recibo de auditoria `telemetry.reset` em uma única transação (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Consultar o `TelemetryResetResult` confirmado (ou `null`) após a perda de uma resposta de confirmação |

Os workers usam o protocolo autenticado `OmnitronSync` para replicação de logs e
métricas; um controlador acusa o recebimento dos dados confirmados (veja
[evidências de replicação](./cluster.md)).

As operações de redefinição exigem um controlador PostgreSQL com armazenamento
de auditoria habilitado (workers/slaves e daemons apenas com SQLite as
rejeitam). Cada revisão é vinculada a `userId`, `sessionId`, `scope`
(`'metrics' | 'logs' | 'both'`) do chamador e à identidade do banco de
dados/tabela (`oid` e `pg_relation_filenode`), expira após 120 segundos e é
consumida antes do início da execução no banco de dados.

Os DTOs compartilhados e os type guards em tempo de execução são exportados de
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` e `isTelemetryResetResult`.
Consulte [`omnitron telemetry reset`](./cli.md#telemetry-reset) e
[Redefinindo o histórico de telemetria](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controladores, workers e daemons autônomos relatam sua participação. Um controlador inscrito relata adicionalmente seu lease do PostgreSQL.

| Método | Efeito |
| --- | --- |
| `getClusterState()` | Autoridade, motivo, época durável, vigência do lease, líder observado e contagem de pares |
| `stepDown()` | Rebaixar localmente e liberar a época deste controlador |
| `isLeader()` | Se este nó detém um lease vigente confirmado |

Todas as leituras exigem viewer/operator/admin ou uma identidade de serviço do
plano de controle. O rebaixamento (step-down) exige um administrador. Os antigos
métodos anônimos de voto e heartbeat foram removidos. Uma observação de lease
não é uma barreira de isolamento (fence) para efeitos remotos; consulte
[coordenação de cluster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Ingestão e consulta de traces distribuídos.

| Método | Efeito |
| ------ | ------ |
| `ingestSpan(span)` | Enviar um único span |
| `ingestBatch({spans})` | Enviar vários |
| `getTrace({traceId})` | Um trace |
| `queryTraces(filter)` | Filtrar por serviço / operação / duração / tags / intervalo de tempo |
| `getServiceMap()` | Topologia derivada de chamadas entre serviços |

## Resumo de papéis de autenticação {#auth-role-recap}

| Papel       | Membros                            | Capacidade típica |
| ----------- | ---------------------------------- | ----------------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspeção somente leitura |
| `operator`  | `operator`, `admin`                | Ciclo de vida + escala |
| `admin`     | somente `admin`                    | Execução arbitrária, automação, SSH, desligamento, segredos, alterações de papel |
| anônimo     | qualquer pessoa com acesso ao socket | `ping` e endpoints públicos de login/sessão |

Os métodos do mesmo serviço podem variar de papel:
- `OmnitronAuth.signIn` é anônimo;
  `OmnitronAuth.getActiveSessions` exige qualquer chamador autenticado
  (`@Public({ auth: true })`), operando sobre a própria identidade do chamador
  — sem restrição a admin.
- `OmnitronProject.listProjects` é viewer;
  `OmnitronProject.startStack` é operator; `OmnitronProject.deleteStack`
  é admin.

## Consultando um serviço a partir do seu código {#querying-a-service-from-your-code}

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';
import type {
  IProjectRpcService,
  IDaemonService,
} from '@omnitron-dev/omnitron/dto/services';

// `Netron` takes a logger — pass your application's, or
// `createNullLogger()` to discard Netron's own output. `create` also
// starts it, which `connect` requires.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('unix://~/.omnitron/daemon.sock');

const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();

// Services without a published interface are queried untyped:
const deploy = await peer.queryInterface('OmnitronDeploy');
const legacyOperations = await deploy.getHistory({ app: 'sample/test/api', limit: 20 });
```

O mesmo código funciona em um daemon remoto trocando a URL
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` também exporta
auxiliares compartilhados do plano de controle, incluindo
`isLostRpcAcknowledgement` (distinguindo perda ambígua de transporte de
rejeição RPC confirmada), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` e
`projectStarterOptions`.

### Declarações de bootstrap somente para requisições — `defineRequestOnly` {#define-request-only}

Quando um artefato de bootstrap selado precisar aceitar requisições com um
deslocamento de porta aplicado enquanto adia tarefas em segundo plano com
efeitos colaterais até verificação explícita, exporte sua definição com
`defineRequestOnly(input, spec)` de `@omnitron-dev/omnitron`
(`RequestOnlyDefinition`, `RequestOnlySpec`). Ele filtra módulos exclusivos de
segundo plano sem portas de escuta ou topologia exposta, aplica
`spec.portOffset` e sela hooks de ciclo de vida para que leitores de metadados
e proprietários comuns de processo não possam iniciar acidentalmente workers
adiados.

## Antipadrões {#anti-patterns}

- **Chamar métodos de mutação no plano TCP público sem RBAC.** Métodos de nível
  operator alteram o estado da aplicação — exponha-os apenas atrás de
  autenticação adequada.
- **Chamadas de longa duração via RPC.** Alguns métodos (deploy, restauração de
  backup) podem levar minutos — prefira padrões fire-and-forget (inicie a
  execução; consulte o status) em vez de manter uma RPC aberta por muito tempo.
- **Enviar telemetria não autenticada para o daemon.** Workers gerenciados
  mantêm entradas de replicação em sua caixa de saída (outbox). Monitore a
  entrega por meio do nó registrado e de seus recibos de persistência.
- **Tratar `OmnitronSync` como uma API pública.** Trata-se de infraestrutura
  interna de daemon para daemon. O formato pode mudar entre versões sem aviso
  prévio.

## Serviços de release e auditoria {#release-and-audit-services}

`OmnitronRelease` fornece `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` e
`deployments`. Operadores podem usar `previewTests` para inspecionar uma seleção de testes na
revisão solicitada do projeto antes de iniciar um build. A execução de build e o estado dos artefatos são separados do histórico de
implantações. Consulte [Releases e verificação](./releases.md) para ver o fluxo de trabalho.

`OmnitronAudit` expõe `available` e `list`, ambos restritos a administradores.
Verifique a disponibilidade antes de interpretar um resultado vazio como prova de que nenhuma
operação ocorreu. A trilha de auditoria registra quem solicitou alterações no plano de
controle e seus resultados.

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
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submitEvent`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `list`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `adapters`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Serviços de workspace de arquivos {#file-workspace-services}

| Arquivo | ID do serviço | Métodos | Restrição de papel |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sessão humana ativa / CLI local confiável |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identidade autenticada de serviço mesh |

`OmnitronFiles` é a API de administração exclusiva do master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Cada chamada revalida a autoridade humana; mutações e leituras de conteúdo exigem intenção de auditoria.

`OmnitronFileNode.invoke` é executado em cada nó e aceita o protocolo tipado de arquivos v1 apenas para pares de serviço autenticados do plano de controle. Ele implementa acesso ao SO, staging privado e recibos duráveis de escrita. Não é um proxy RPC de navegador nem de aplicação. Consulte [Workspace de arquivos](./files.md).


As operações de parada, retomada, roteamento e transferência de responsabilidade
(handoff) no destinatário em `OmnitronProject` aceitam apenas uma credencial
de máquina autenticada. `stopStack` e `resumeInstalledStack` coordenam essas
operações em nome de um operador. Os nós verificam a propriedade e a admissão
antes de aplicar um efeito. Seus recibos duráveis ficam disponíveis para o
controlador após uma interrupção de transporte.

`OmnitronProject` também coordena migrações aditivas revisadas do PostgreSQL
por meio de seis métodos (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), delegando o
isolamento de escritores (writer fencing) e a persistência durável do resultado
ao serviço independente `OmnitronPreservedDataOwner` via socket Unix local do
destinatário (`serveMigrationDataOwner` de
`@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` também expõe
`markNotificationsRead` (e `inboxFor` em `notifications`) junto com
`OmnitronAlerts.markNotificationsRead` para sincronizar recibos de leitura da
caixa de entrada privada via Netron (`daemon.inbox_changed`). As mutações de
contêiner em `OmnitronInfra` aceitam `ManagedContainerTarget`
(`expectedContainerId`) para que uma ação desatualizada não possa atuar sobre
um contêiner recriado. Consulte
[Migrações aditivas revisadas do PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Veja também {#see-also}

- [Daemon](./daemon.md) — o serviço `OmnitronDaemon` + modelo de autenticação
- [Arquitetura](./architecture.md) — onde esses serviços residem
- [CLI](./cli.md) — a maioria dos comandos mapeia diretamente para um método aqui
- [Console](./console.md) — a aplicação web usa os mesmos serviços
