---
sidebar_position: 6
id: "pt-br/omnitron/services-reference"
slug: "/pt-br/docs/omnitron/services-reference"
title: "Referência de serviços"
description: "Todos os serviços RPC expostos pelo daemon — nomes, métodos e papéis."
locale: "pt-br"
canonicalId: "omnitron/services-reference"
canonicalSha256: "bca68d059464b655"
---

# Referência de serviços {#services-reference}

Consulte o ID do serviço e a contagem de métodos públicos da [fonte indexada](../reference/api-index.mdx) abaixo. Os papéis, as restrições de transporte e os módulos habilitados determinam quais chamadas um cliente pode fazer. Um administrador local e um par registrado usam serviços diferentes para revisar uma transferência de fluxo. [Autenticação do daemon](./daemon.md#auth-flow)

Verifique esta página novamente a partir da raiz do repositório do site, substituindo o caminho de exemplo
pelo seu checkout do código-fonte do Omni obtido separadamente:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

A verificação lê cada classe de serviço e seus próprios métodos `@Public` do daemon e do serviço de integridade importado do Titan e, em seguida, os compara com a tabela. Consulte as
[instruções de checkout do código-fonte](../community/contributing.md#work-on-the-documentation).

## Índice rápido {#quick-index}

| Arquivo | ID do serviço (Netron) | Métodos | Controle de papel (típico) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | leitura do plano de controle (status); admin Unix local (endereço de controle e publicação do Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (permissões efetivas) + admin (contas) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + sessão humana ativa / CLI local confiável |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (leitura + próprios comprovantes de leitura) + operator (alteração) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | misto (5 allowAnonymous; 2 autenticados) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (leitura) + admin (alteração) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (histórico) + operator (implantação/reversão) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (inscrição, cancelamento de inscrição, estatísticas) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Leituras de viewer, inventário e retenções de posicionamento de operator (`drainNode`/`resumeNode`), liberação offline de admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operadores visualizam prévias de grafos e enviam propostas de sala. Administradores gerenciam ativações, entregas e comprovantes de leitura. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | O administrador prepara, convida, revoga, entrega e verifica o comprovante do controlador receptor. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identidade de serviço registrada e admissão de transferência para sondagem e comprovante do par. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Inventário e observações de armazenamento de viewer, controle de contêineres de operator, admissão de armazenamento do plano de controle, ações restritas de host e gateway |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer para consultas e estatísticas de logs, `service_role` para `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Inventário de viewer, operações de pacote de operator, reparo de admin, simulados e transições do sistema |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Cada operação verifica sua identidade registrada, assinatura ou prova específica da cerimônia. [Recuperação de proprietário](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sessão humana ativa / CLI local confiável |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Leituras e revisões de viewer, inicializações/paradas de operator, administrador gerencia registros, recargas locais de gateway, migrações de release preparadas, migrações aditivas revisadas do PostgreSQL e protocolo de destinatário de credenciais de máquina |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventário de viewer, prévia de testes, logs, build e atestação de operator, limpeza e substituições de admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrador da instância pelo socket Unix local privado. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Ações de sala de operator, ferramentas com escopo de turno e adaptadores conectados localmente. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Leituras do plano de controle, reparo restrito e operações de simulado exclusivas de máquina |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (leitura); operator/admin (ingestão) |

A participação no cluster é exposta em controladores, workers e daemons autônomos:

| Arquivo | ID do serviço (Netron) | Métodos | Controle de papel |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | leituras autenticadas e renúncia do administrador |

Além do supervisor principal:

| Arquivo | ID do serviço | Métodos | Controle de papel |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | misto — consulte [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

O daemon expõe sua fachada de métricas protegida por papéis e importa o serviço de integridade do Titan:

| Arquivo | ID do serviço | Métodos | Controle de papel |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Leituras de viewer/plano de controle (incluindo `getStorageStatus`); `flush` de operator/plano de controle; `cleanup` e `evictApp` de admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` e `ready` públicos, 5 métodos detalhados exigem acesso de leitura ao plano de controle |

`OmnitronMetrics` exige autorização para todos os métodos. Use `omnitron doctor` para verificar quais métodos de diagnóstico um daemon específico expõe a uma conexão não autenticada. Ele relata a exposição observada como `auth.anonymous-surface`.

## Convenção de nomenclatura {#naming-convention}

A maioria dos IDs de serviço usa o formato PascalCase `Omnitron<Subsystem>` sem
sufixo de versão. `Health@1.0.0` é a exceção e não será
renomeado: o ID é o formato versionado próprio do Netron, declarado por
`@omnitron-dev/titan-health` para toda aplicação que importa o
módulo; portanto, não cabe ao omnitron alterá-lo. Consulte-o com o sufixo
incluído.

## O que `availableServices` lista {#what-availableservices-lists}

Quando uma chamada `query_interface` falha, o daemon registra os IDs que realmente possui.
Essa lista é um **superconjunto** desta página: aplicações gerenciadas registram
seus próprios serviços no mesmo registro do Netron. Uma aplicação pode
registrar `TransformWorker` junto aos próprios serviços do daemon.
Um nome nessa lista não comprova que se trata de um serviço do daemon, e sua ausência
nesta página não indica uma lacuna.

Consulte os serviços usando o mecanismo padrão de interface do Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

A CLI e a aplicação web fazem exatamente isso nos bastidores. As interfaces
de cliente tipadas são publicadas a partir do subcaminho `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); outros serviços podem ser consultados
sem tipagem via `queryInterface(serviceId)`.

## Resumo por serviço {#per-service-summary}

Cada subseção lista os métodos que você pode chamar diretamente. Para obter os
tipos completos de parâmetro e retorno, consulte `src/services/<name>.rpc-service.ts`
e os tipos de `src/shared/dto/` que ele importa.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Regras de alerta e entrega para limites definidos pelo operador (métrica
excede o valor, aplicação travou N vezes, etc.).

| Método | Efeito |
| ------ | ------ |
| `getRules()` | Todas as regras de alerta |
| `createRule(...)` | Definir uma nova regra |
| `updateRule({id, expectedRevision?, ...})` | Atualizar parcialmente uma regra (o `expectedRevision` opcional protege contra edições simultâneas) |
| `deleteRule({id, expectedRevision?})` | Excluir uma regra (`AlertRuleTarget` com `expectedRevision` opcional) |
| `getEvents({ruleId?, status?, limit?})` | Eventos de alertas disparados |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Marcar como reconhecido |
| `getActiveAlerts({limit?, inboxFor?})` | Alertas ativos e não resolvidos no momento (passe `inboxFor` para projetar o estado de leitura por usuário) |
| `markNotificationsRead({inboxFor, ids})` | Persistir comprovantes de leitura da caixa de alertas por usuário (`viewer`+) |
| `getSummary()` | Contagens agregadas (abertos / reconhecidos / resolvidos) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autenticação de usuários, gerenciamento de sessões e emissão de JWT.

| Método | Efeito |
| ------ | ------ |
| `signIn(credentials)` | Iniciar uma sessão; retorna o JWT e o ID da sessão |
| `validateToken({token})` | Verificar um JWT; retorna as claims |
| `validateSession({sessionId})` | Verificar um ID de sessão |
| `refreshSession({sessionId})` | Renovar a expiração da sessão |
| `signOut({sessionId})` | Encerrar a sessão |
| `getActiveSessions()` | Listar as próprias sessões ativas do chamador |
| `changePassword({oldPassword, newPassword})` | Alteração de senha por autoatendimento |

`signIn`, `validateToken`, `validateSession`, `refreshSession` e
`signOut` são todos `allowAnonymous` (o ID da sessão ou o token é a
credencial). `getActiveSessions` e `changePassword` são
`@Public({ auth: true })` — qualquer chamador autenticado, operando sobre
sua própria identidade (sem exigência de admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Backup, restauração e agendamento de bancos de dados.

| Método | Efeito |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Backup avulso de um banco de dados |
| `createArtifactBackup({project, stack, kind, bucket?})` | Capturar `storage-objects` (bucket explícito) ou `tor-keys` de uma stack |
| `createAllBackups(...)` | Fazer backup de todos os bancos de dados registrados |
| `createFullBackup(...)` | Backup completo, incluindo estado fora do banco de dados |
| `listBackups({database?})` | Listar os backups disponíveis |
| `restoreBackup({backupId, operationId?})` | Restaurar a partir de um backup |
| `deleteBackup({backupId})` | Excluir um arquivo de backup |
| `setSchedule({database, cron})` | Configurar backups recorrentes |
| `getSchedule({database})` | Ler o agendamento atual |
| `listSchedules()` | Todos os agendamentos configurados |
| `getBackupStatus()` | Orçamento efetivo de transferência de banco de dados, resultados de agendamentos, próximas execuções e cobertura de stacks |
| `removeSchedule({database})` | Excluir um agendamento |
| `listOperations()` | Comprovantes pendentes de backup e restauração, incluindo backups desconhecidos revisados |
| `getOperation({id})` | Consultar um comprovante de operação retido ou `null` quando ausente |
| `cancelOperation({id, revision})` | Solicitar o cancelamento da revisão exata da operação revisada |
| `reconcileOperation({id, revision})` | Inspecionar evidências de execução retidas após a perda de propriedade do backend; nunca repetir o efeito |
| `acknowledgeUnknownBackup({id, revision, reason})` | Registrar a decisão de um administrador de permitir um novo backup, preservando o resultado desconhecido e a restrição de restauração; disponível a partir da versão 0.4.13 |

Acionado pelos comandos `omnitron backup`. As leituras (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) exigem
`viewer`; toda alteração exige `admin`.

Um ID de operação identifica uma única tentativa;
reutilizá-lo não executa o backup ou a restauração novamente. Leia o comprovante mais recente
antes do cancelamento ou da reconciliação: uma revisão alterada é recusada. O cancelamento
pode retornar `cancelling` ou `unknown` enquanto a conclusão não for confirmada e não
desfaz gravações no banco de dados já aplicadas por uma restauração. A reconciliação observa o
recurso de execução registrado; ela não pode inferir sucesso a partir de um processo ausente nem
reexecutar uma operação não confirmada. A revisão administrativa registra o ator autenticado
e a revisão exata; ela não certifica um arquivo nem interrompe um executor. Consulte
[revisão de backup desconhecido](./cli.md#backup-unknown-review) para ver a admissão online/offline
e o requisito de runtime compatível.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Acesso de compatibilidade aos registros legados de operação por aplicação.

| Método | Efeito |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Recusa: use o fluxo de implantação de release/stack |
| `rollback({app, deployedBy?})` | Recusa antes de qualquer mutação; selecione a release anterior pelo fluxo do stack |
| `getHistory({app?, limit?})` | Registros legados de operação retidos; os rótulos não são evidência de artefato |
| `listDeployableApps()` | Lista vazia: nenhum executor de artefato por aplicação está instalado |

Os rótulos históricos de estratégia são mantidos como solicitações registradas, não como evidência de um rollout implementado.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Descoberta de alvos gerenciados pelo Omnitron em Docker e SSH.

| Método | Efeito |
| ------ | ------ |
| `discoverContainers()` | Varre o Docker local |
| `discoverNodes({hosts})` | Varre via SSH os hosts informados |
| `scanAll()` | Varredura combinada |

Usado por `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Barramento de eventos entre processos sobre o Netron. A aplicação web se inscreve aqui para
atualizações da interface em tempo real.

| Método | Efeito |
| ------ | ------ |
| `subscribe({channels, ...})` | Registra um assinante; retorna `subscriberId` |
| `unsubscribe()` | Descarta a assinatura pertencente à conexão chamadora |
| `getStats()` | Contagem de assinantes |

Os três métodos admitem visualizadores. A publicação é interna ao daemon.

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

Operações de frota entre nós: registrar nós, drenar e definir funções.

| Método | Efeito |
| ------ | ------ |
| `listNodes()` | Todos os nós registrados |
| `getNode({nodeId})` | Inspeciona um nó |
| `getSummary()` | Saúde / contagens agregadas |
| `registerNode(registration)` | Adiciona um nó à frota |
| `removeNode({nodeId})` | Remove o nó |
| `setRole({nodeId, role})` | Promove / rebaixa um nó |
| `drainNode({nodeId})` | Aplica um bloqueio de posicionamento de endpoints (`{ success, drainRevision }`); os processos em execução permanecem ativos |
| `resumeNode({nodeId, drainRevision})` | Remove um bloqueio de posicionamento quando o nó apresentar heartbeat recente (`<= 30s`) e `drainRevision` correspondente (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Remove um bloqueio de posicionamento em um nó offline e o marca como offline (`admin`) |

As leituras (`listNodes`, `getNode`, `getSummary`) exigem `viewer`;
as atualizações de inventário e bloqueios de posicionamento (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
exigem `operator`; `releaseOfflineNode` requer `admin`. O agendador registra o liveness local em relação ao próprio registro.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Sondas ativas de saúde — executam verificações HTTP / TCP / banco de dados sob demanda.

| Método | Efeito |
| ------ | ------ |
| `checkApp({appName, port?})` | Verifica uma aplicação |
| `checkApps()` | Verifica todas as aplicações |
| `checkInfrastructure()` | Verifica Postgres / Redis / etc. |
| `checkAll()` | Relatório completo de saúde da plataforma |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventário de infraestrutura provisionada, controle de contêineres e ingress pertencente ao host.

| Método | Efeito |
| ------ | ------ |
| `getState()` | Estado completo da infraestrutura (contêineres, variáveis de ambiente, redes) |
| `listContainers()` | Todos os contêineres gerenciados |
| `getConnectionInfo({service})` | Host / porta / credenciais resolvidos para um serviço lógico |
| `getContainerLogs({container, tail?})` | Exibe o final dos logs de um contêiner |
| `startContainer({container, expectedContainerId?})` | Inicia um contêiner gerenciado (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Para um contêiner gerenciado (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Remove um contêiner gerenciado (`ManagedContainerTarget`) |
| `reviewStack` | Inspeciona a infraestrutura de um stack existente para preservação sem reconciliá-la |
| `provisionStack` / `inspectHostServices` | Reconcilia ou inspeciona a infraestrutura no host executor |
| `observeHostStartup` | Consulta periodicamente unidades selecionadas do host sem ler linhas de comando, logs ou credenciais |
| `selectGatewayModule` | Verifica e seleciona o módulo Lua revisado em um gateway retido sob a parada do destinatário |
| `configureHostIngress` / `getHostIngress` | Configura a propriedade do ingress ou lê o estado configurado/observado |
| `checkHostIngress` / `validateHostIngress` | Inspeciona a alteração proposta e valida as entradas de publicação |
| `applyHostIngress` / `removeHostIngress` | Publica ou remove o ingress de um proprietário com verificações de geração |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Restaura um proprietário ou reverte uma tomada de controle usando a geração esperada |
| `recoverHostIngress` | Recupera uma publicação de ingress interrompida |
| `observeStorage` / `storageActivity` | Lê margens locais de armazenamento, limites de montagem e reservas ativas/pausadas de lotes de armazenamento (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Inspeciona, reserva, envia e liquida tickets limitados de lotes de armazenamento do controlador (`CONTROL_PLANE_ROLES`) |

Visualizadores podem ler o inventário e os logs. Iniciar, parar e remover contêineres
requer um operador ou administrador. Detalhes de conexão, provisionamento, inspeção
de host e seleção de gateway admitem operadores, administradores e máquinas autenticadas.
Configuração de ingress, reversão de tomada de controle e recuperação requerem `admin`
ou `service_role`. Uma credencial de serviço concede acesso apenas aos métodos que a admitem.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integração com Kubernetes.

| Método | Efeito |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Lista pods |
| `getPod({name, namespace?})` | Um pod |
| `deletePod({name, namespace?})` | Exclui um pod |
| `getPodLogs({name, namespace?, tail?})` | Exibe o final dos logs |
| `listDeployments({namespace?})` | Lista deployments |
| `scaleDeployment({name, replicas, namespace?})` | Escala |
| `restartDeployment({name, namespace?})` | Reinício gradual (rolling restart) |
| `listServices({namespace?})` | Lista serviços |
| `execInPod({pod, command, namespace?})` | Executa um comando no pod |

Acionado por `omnitron k8s ...`. Todos os métodos exigem `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Consulta + streaming de logs.

| Método | Efeito |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra logs |
| `getLogStats()` | Estatísticas de tamanho de log + rotação por aplicação |
| `getIngestionStats()` | Totais ingeridos / descartados e profundidade do buffer |
| `streamLogs({app?, level?, search?, tail?, since?})` | Últimas `tail` entradas, da mais antiga para a mais recente (padrão 100) |
| `readLocalLaunchLogs({app, ...})` | Lê arquivos locais de inicialização stdout/stderr (`service_role`) |

`omnitron logs` chama `queryLogs` ou `streamLogs`. Observe que o filtro
de texto completo é `search`, não `grep`, e `streamLogs` é uma consulta
por polling — ela retorna uma página encerrada no instante atual e não mantém
uma assinatura aberta.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Use `OmnitronNodes` para verificar uma máquina registrada, inspecionar seu histórico de saúde ou gerenciar seu software. Consulte [Entrega e recuperação no Linux](./cluster.md#linux-system-delivery) para ver a ordem das operações.

| Categoria de método | Métodos |
| ------------------- | ------- |
| Inventário | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Verificações | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Histórico | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Diversos | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Daemon remoto | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Malha e telemetria | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Reparo histórico (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operações de bundle | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Simulação de entrega de alertas](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Recuperação de estágio passivo | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Entrega e ativação do sistema | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| Atualizações | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Rollout de backend gerenciado | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Inclui o mecanismo da barra de uptime que a aplicação web usa para desenhar
barras de disponibilidade em verde/amarelo/vermelho.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automação com Xec e shell, compartilhada entre Console, CLI e MCP local. A partir do Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` e os IDs de execução estáveis gerados pelo chamador compartilham um único contrato durável de execução. Todos os métodos exigem `admin`; uma sessão humana é revalidada na fronteira do serviço. Mutações precisam registrar uma intenção de auditoria antes de surtir efeito.

| Método | Efeito |
| ------ | ------ |
| `createPipeline(definition)` | Define um pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Substitui condicionalmente a definição revisada, preservando seu ID e histórico de execuções |
| `getPipeline({id})` | Lê um pipeline, sua revisão e a capacidade de atualização condicional |
| `listPipelines()` | Lista todas as definições registradas |
| `listWorkspace({project, stack?, limit?})` | Retorna as definições e os resumos históricos de execução para o workspace selecionado. As definições usam seus alvos atuais e as execuções usam os alvos registrados na admissão. |
| `deletePipeline({id})` | Exclui um pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Persiste uma solicitação estável sem executá-la |
| `startRun({runId, expectedDigest, params?})` | Reivindica a solicitação revisada uma vez ou recupera seu recibo existente |
| `resumeRun({runId, expectedDigest, params?})` | Continua o checkpoint revisado, preservando o trabalho concluído e bloqueando efeitos incertos |
| `reconcileRun({runId})` | Inspeciona recibos remotos de inicialização sem disparo, mantendo a convergência do alvo ou o resultado desconhecido |
| `executePipeline({runId, id, expectedRevision, params?})` | Prepara e inicia por meio do mesmo contrato estável de ID de execução |
| `cancelRun({runId})` | Solicita o cancelamento e aguarda a execução gerenciada |
| `getRunStatus({runId})` | Uma execução com saída e diagnósticos limitados por etapa |
| `listRuns({pipelineId?, limit?})` | Resumos históricos limitados; exclui saída de etapas e parâmetros |
| `inspectPhysicalRestore({project, stack, ...})` | Inspeciona um ensaio de restauração física do PostgreSQL e suas evidências registradas |

Consulte [Automação com Xec](./automation.md) para ver limites de execução, revisão de alterações, cancelamento e recuperação de falhas. Uma etapa `kind: "release"` carrega um `PipelineReleaseTarget`: projeto registrado, stack, aplicação, identidade do artefato produtor e ponto de entrada compilado relativo ao pacote. O proprietário residente verificado fornece o executável. Os registros por tentativa `PipelineReleaseExecution` mantêm as evidências observadas da instalação e do proprietário separadas da definição salva. Consulte [etapas de release fixadas](./automation.md#execute-a-pinned-release). Um processo filho não é um sandbox para código não confiável de agentes.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` é exclusivo para administradores:
ele captura declarações de bootstrap em processos-filho limitados e persiste o
último snapshot bem-sucedido. Ele retorna `refreshed` e `failures` por aplicação,
mantendo os metadados anteriores em caso de falha. As leituras `getTopology` e
`getTopologyWorkspace` reportam a origem da declaração, o horário da captura e
avisos de cobertura sem importar código de bootstrap. Veja
[cobertura de declarações](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` é uma operação explícita de visualização. Ela compara hashes e contagens de bytes dos arquivos retidos com o catálogo de releases, reporta pontos de entrada instalados modificados e metadados de build do framework, e nunca cria recibos de inicialização. Sua contraparte no nó, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, aceita chaves canônicas de inventário do proprietário e admite leitores humanos além de identidades autenticadas de serviço do cluster. Ambas são somente leitura, limitadas e ausentes do polling de status. Veja [evidências de release](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` é uma operação de visualização. Ela retorna
verificações de pré-requisitos com carimbo de data/hora, alterações planejadas e
cobertura não verificada explícita sem provisionar nem importar bootstraps de
aplicações. Os nomes de configuração importados são resolvidos para o mesmo escopo
de execução do Start; o relatório preserva os nomes públicos de projeto e stack.
Leitores simultâneos compartilham a mesma inspeção em andamento. Veja
[prontidão antes da inicialização](./console.md#stacks).

O registro de projetos e stacks expõe verificações de release, operações de conta, propriedade da infraestrutura e recibos de ciclo de vida por nó.

| Categoria de método | Métodos |
| ------------------- | ------- |
| Projetos | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplicações e topologia do projeto | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Workspace de destino | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventário de stacks | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Ciclo de vida | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Propriedade da infraestrutura | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Configuração do host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Contas da stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Parada e retomada no destinatário | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Roteamento e transferência no destinatário | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Alocação | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Preparação de releases | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migração e recuperação | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Implantação | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` e `migrateRelease` (exclusivos para administradores) revisam e executam migrações locais de release preparadas usando vínculos retidos do PostgreSQL com registros por programa (rejeitados por `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (exclusivo para administradores) vincula contadores de tentativa de uso único do controlador para o envio retomável de releases, e `checkRelease`/`deployReviewedRelease` aceitam `applicationChange` (`{ add }` ou `{ returnOf }`) sob `infrastructure: 'preserve'`.

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
é exclusivo para administradores. Sem `review`, ele gera uma prévia de recarga local
do gateway da árvore de trabalho para uma única alteração em `lua/*.lua` entre
dois commits Git distintos de 40 caracteres, comparando o checkout montado com o
contêiner preservado (`operation: 'reload'` ou `'adopt'`). Passar `retainedStop`
(o UUID v4 em minúsculas da parada `--keep-infrastructure` atual concluída em
uma stack local desabilitada) revisa um gateway de checkout frio sem iniciar
aplicações (`savedStart: null`, `launch: 'separate-review-required'`). Passar o
digest `review` SHA-256 de 64 caracteres retornado aplica exatamente essa
transição e audita `project.infrastructure.reload-gateway` (incluindo
`retainedStop` quando presente) sem registrar caminhos locais, conteúdo de
arquivos ou observações de workers.

`reviewGatewayPreparation` e `retryPublishedApplications` (ambos exclusivos para
administradores) coordenam a recuperação revisada após uma recusa de upload direto
para o gateway. `reviewGatewayPreparation` verifica ambas as árvores de aplicação
instaladas, o seletor direto, a geração servida e as evidências da recusa sob um
lease de host, retornando `{ gatewayReview }`. Passar `gatewayReview` para
`retryPublishedApplications` executa uma única nova tentativa apenas para arquivos
estáticos, sem reinstalar aplicações, alterar o seletor nem recarregar o gateway.

`updateProject({ name, path })` altera o local registrado preservando o nome do
projeto, o histórico de registro, as configurações de stacks habilitadas e o
namespace do workspace. O nome base do diretório não é uma solicitação de
renomeação. Pare as stacks em execução ou em inicialização antes de mover o
projeto para outro diretório de release. A configuração é recarregada a partir do
novo caminho na próxima inicialização. Um caminho rejeitado mantém o registro
inalterado. Use um diretório de release imutável para atualizações; um link
simbólico `current` mutável pode, caso contrário, fazer com que as definições de
processo e as identidades de pacotes instalados fiquem divergentes.

Papéis: todas as leituras (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) exigem
`viewer`; `startStack`, `stopStack` e `resumeInstalledStack` exigem `operator`; o
CRUD de projetos (`addProject`, `updateProject`, `removeProject`) e o CRUD de
stacks (`createStack`, `deleteStack`) exigem `admin`. As mutações de destino
(`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) também exigem `admin`.
Elas persistem a intenção de destino, não a configuração executável de
implantação. Veja o [contrato de workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` e
`stopStack({ project, stack, review?, keepInfrastructure? })` compartilham o mesmo
modo booleano estrito. Quando omitido ou `false`, os contêineres da stack são
removidos após a parada das aplicações; quando `true`, eles e sua propriedade são
preservados. Strings, números e `null` são inválidos. O modo faz parte do digest
de revisão, do plano do nó e da permissão assinada do cluster; alterná-lo invalida
a revisão. Um recibo de retenção confirmado registra `keepInfrastructure: true`,
`keptContainers` e uma lista `removedContainers` vazia. O campo público
`stopOperation.keepInfrastructure` preserva o modo selecionado entre recargas da
página e do backend. A retenção mantém a seleção de release, mas desabilita a
inicialização automática das aplicações, exatamente como uma parada completa. Ela
não adiciona um caminho de execução exclusivo para administradores nem concede
permissão de mutação a um `viewer`.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD de segredos criptografados.

| Método | Efeito |
| ------ | ------ |
| `get({key})` | Descriptografar e ler o valor |
| `set({key, value})` | Criptografar e armazenar |
| `delete({key})` | Excluir |
| `list()` | Listar chaves (valores ocultos) |
| `generate({key, bytes?, encoding?})` | Gerar e armazenar um segredo aleatório sem retornar seu texto em claro |
| `copy({from, to})` | Copiar um segredo entre chaves do cofre sem expor seu texto em claro |

Sempre restrito ao papel `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sincronização de estado entre daemons (serviço a serviço, usada no modo cluster).

| Método | Efeito |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Coletar dados pendentes de sincronização |
| `issueAlertDrill()` | Enfileirar um incidente de teste marcado no worker para o controlador autenticado |
| `inspectAlertDrill(ticket)` | Ler as evidências do worker referentes ao ticket original. Ambos os métodos de teste exigem `service_role`. |
| `ackDrained({ids})` | Confirmar o recebimento do que o chamador absorveu de forma durável |
| `getSyncStatus()` | Estado atual da sincronização |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Ler uma página limitada de métricas históricas retidas; identidade de administrador ou de serviço |
| `acknowledgeReconciliation({proofs})` | Liquidar evidências retidas em relação a provas de banco de dados vinculadas ao payload (apenas identidade de serviço) |

`drainBuffer` e `readUnverifiedMetrics` aceitam administradores e máquinas autenticadas. Apenas `service_role` pode confirmar um lote coletado ou liquidar evidências históricas. Administradores inspecionam e reparam registros por meio de `OmnitronNodes.reconcileNodeMetrics` no controlador. A inspeção é o padrão. Passe `restore: true` para reparar. O controlador vincula cada lote à sua conexão de nó autenticada. Todos os papéis de leitura do Console e a máquina autenticada podem chamar `getSyncStatus`.

A replicação em produção usa a conexão de malha autenticada do master para coletar
lotes de `drainBuffer` de cada slave. O master ingere um lote antes de chamar
`ackDrained`; as entradas pendentes permanecem disponíveis para nova tentativa até
serem confirmadas. Entradas rejeitadas permanecem pendentes. Entradas descartadas
permanentemente são registradas como erros e confirmadas explicitamente.

Inspecione as entradas pendentes, a última confirmação, a acessibilidade do nó e
os logs da malha ao diagnosticar a replicação. Uma leitura indisponível significa
estado desconhecido, não uma fila vazia.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventário do host.

| Método | Efeito |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | CPU, memória, pontos de montagem, interfaces externas, contêineres e daemon em execução do host. Uma leitura atualizada (`fresh`) aguarda uma única coleta compartilhada quando o snapshot em cache envelheceu; passe `{ fresh: true, section: 'disks' }` para um `DiskSnapshot` leve. |

A aplicação web usa isso para o card de informações do host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Método | Papel | Efeito |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Estatísticas de relay para leitores autorizados e pares de máquina no master |
| `previewReset({ scope })` | `admin` | Pré-visualização dos tamanhos das tabelas afetadas (`TelemetryResetPreview`) e emissão de um UUID de revisão de uso único válido por 2 minutos |
| `resetHistory({ scope, review })` | `admin` | Verificação da revisão vinculada, truncamento da(s) tabela(s) selecionada(s) e confirmação do recibo de auditoria `telemetry.reset` em uma única transação (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Consulta ao `TelemetryResetResult` confirmado (ou `null`) após a perda de uma resposta de confirmação |

Workers usam o protocolo autenticado `OmnitronSync` para replicação de logs e
métricas; um controlador confirma os dados gravados (consulte
[evidência de replicação](./cluster.md)).

As operações de redefinição exigem um controlador PostgreSQL com armazenamento
de auditoria habilitado (workers/slaves e daemons apenas com SQLite as
rejeitam). Cada revisão é vinculada a `userId`, `sessionId` e `scope`
(`'metrics' | 'logs' | 'both'`) do chamador, além da identidade do banco de
dados e da tabela (`oid` e `pg_relation_filenode`), expira após 120 segundos e é
consumida antes do início da execução no banco de dados.

DTOs compartilhados e type guards em tempo de execução são exportados de
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` e `isTelemetryResetResult`.
Consulte [`omnitron telemetry reset`](./cli.md#telemetry-reset) e
[Redefinição do histórico de telemetria](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controladores, workers e daemons autônomos informam sua participação. Um controlador inscrito também informa sua lease do PostgreSQL.

| Método | Efeito |
| --- | --- |
| `getClusterState()` | Autoridade, motivo, época durável, atualidade da lease, líder observado e contagem de pares |
| `stepDown()` | Rebaixamento local e liberação da época deste controlador |
| `isLeader()` | Indica se este nó mantém uma lease recente confirmada |

Todas as leituras exigem viewer/operator/admin ou uma identidade de serviço do
plano de controle. O step-down exige um administrador. Os antigos métodos
anônimos de votação e heartbeat foram removidos. Uma observação de lease não é
um fence para efeitos remotos; consulte [coordenação de cluster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Ingestão e consulta de traces distribuídos.

| Método | Efeito |
| ------ | ------ |
| `ingestSpan(span)` | Envio de um único span |
| `ingestBatch({spans})` | Envio de vários spans |
| `getTrace({traceId})` | Um trace |
| `queryTraces(filter)` | Filtro por serviço / operação / duração / tags / intervalo de tempo |
| `getServiceMap()` | Topologia derivada de chamadas entre serviços |

## Resumo dos papéis de autenticação {#auth-role-recap}

| Papel       | Membros                            | Capacidade típica |
| ----------- | ---------------------------------- | ----------------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspeção somente leitura |
| `operator`  | `operator`, `admin`                | Ciclo de vida e escalonamento |
| `admin`     | Apenas `admin`                     | Execução arbitrária, automação, SSH, desligamento, segredos, alterações de papel |
| anônimo     | qualquer pessoa com acesso ao socket | `ping` e endpoints públicos de entrada/sessão |

Métodos no mesmo serviço podem variar em papel:
- `OmnitronAuth.signIn` é anônimo;
  `OmnitronAuth.getActiveSessions` exige qualquer chamador autenticado
  (`@Public({ auth: true })`), operando sobre a própria identidade do chamador
  — sem restrição a administradores.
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
utilitários compartilhados do plano de controle, incluindo
`isLostRpcAcknowledgement` (diferenciando perda ambígua de transporte de
rejeição RPC confirmada), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` e
`projectStarterOptions`.

### Declarações de bootstrap somente para requisições — `defineRequestOnly` {#define-request-only}

Quando um artefato de bootstrap selado precisa aceitar requisições em um
deslocamento de porta enquanto adia tarefas em segundo plano com efeitos
colaterais até a verificação explícita, exporte sua definição com
`defineRequestOnly(input, spec)` de `@omnitron-dev/omnitron`
(`RequestOnlyDefinition`, `RequestOnlySpec`). Ele filtra módulos exclusivos de
segundo plano sem portas de escuta ou topologia exposta, aplica
`spec.portOffset` e sela os hooks de ciclo de vida para que leitores de
metadados e proprietários comuns de processo não iniciem acidentalmente workers
adiados.

## Antipadrões {#anti-patterns}

- **Chamar métodos de mutação pelo plano TCP público sem RBAC.** Métodos de
  nível operator alteram o estado da aplicação — exponha-os apenas atrás de
  autenticação adequada.
- **Chamadas de longa duração via RPC.** Alguns métodos (deploy, restauração de
  backup) podem levar minutos — prefira padrões fire-and-forget (inicie a
  execução; consulte o status periodicamente) em vez de manter a RPC aberta por
  muito tempo.
- **Enviar telemetria não autenticada para o daemon.** Workers gerenciados
  mantêm as entradas de replicação em sua outbox. Monitore a entrega por meio
  do nó registrado e de seus recibos de persistência.
- **Tratar `OmnitronSync` como uma API pública.** Trata-se de infraestrutura
  interna entre daemons. Seu formato pode mudar entre versões sem aviso
  prévio.

## Serviços de release e auditoria {#release-and-audit-services}

`OmnitronRelease` fornece `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`,
`attestOnNode` e `deployments`. Operadores podem usar `previewTests` para
inspecionar a seleção de testes na revisão solicitada do projeto antes de
iniciar o build. `prune` (somente admin) aceita um escopo `project` opcional,
protege seleções ativas de stacks (`selectedRelease`, `launchConfirmation`,
`deploymentOperation.release`/`rollbackRelease` e evidências de workers ou
consumidores) junto ao histórico de auditoria, rejeita o `apply: true` legado e
exige o digest hexadecimal de 64 caracteres `review` retornado por sua
pré-visualização antes de excluir artefatos. A execução de builds e o estado de
artefatos são separados do histórico de deploys. Consulte
[Releases e verificação](./releases.md) para conhecer o fluxo de trabalho.

`OmnitronAudit` expõe `available` e `list`, ambos restritos a administradores.
Verifique a disponibilidade antes de interpretar resultados vazios como prova
de que nenhuma operação ocorreu. A trilha de auditoria registra quem solicitou
alterações no plano de controle e seus resultados.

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


## Serviços do workspace de arquivos {#file-workspace-services}

| Arquivo | ID do serviço | Métodos | Restrição de papel |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sessão humana ativa / CLI local confiável |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identidade de serviço autenticada da malha |

`OmnitronFiles` é a API de administrador exclusiva do master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Cada chamada revalida a autoridade humana; mutações e leituras de conteúdo exigem intenção de auditoria.

`OmnitronFileNode.invoke` é executado em cada nó e aceita o protocolo tipado de arquivos v1 apenas para pares de serviço autenticados do plano de controle. Ele implementa acesso ao sistema operacional, staging privado e recibos duráveis de gravação. Ele não é um proxy RPC de navegador ou de aplicação. Consulte [Workspace de arquivos](./files.md).


As operações de parada, retomada, roteamento e transferência de
responsabilidade no destinatário em `OmnitronProject` aceitam apenas uma
credencial de máquina autenticada. `stopStack` e `resumeInstalledStack` as
coordenam em nome de um operador. Os nós verificam a propriedade e a admissão
antes de aplicar o efeito. Seus recibos duráveis ficam disponíveis para o
controlador após uma interrupção de transporte.

`OmnitronProject` também coordena migrações aditivas revisadas do PostgreSQL
por meio de seis métodos (`planPreservedMigration`,
`preservedMigrationEnrollment`, `reviewPreservedMigration`,
`applyPreservedMigration`, `preservedMigrationStatus`,
`receivePreservedMigration`), delegando o fencing de escritores e a persistência
durável de resultados ao serviço local independente via socket Unix
`OmnitronPreservedDataOwner` do destinatário (`serveMigrationDataOwner` de
`@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` também expõe
`markNotificationsRead` (e `inboxFor` em `notifications`) junto com
`OmnitronAlerts.markNotificationsRead` para sincronizar recibos de leitura da
caixa de entrada privada via Netron (`daemon.inbox_changed`). Mutações de
contêiner em `OmnitronInfra` aceitam `ManagedContainerTarget`
(`expectedContainerId`) para que uma ação obsoleta não atue sobre um contêiner
recriado. Consulte
[Migrações aditivas revisadas do PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Veja também {#see-also}

- [Daemon](./daemon.md) — o serviço `OmnitronDaemon` e o modelo de autenticação
- [Arquitetura](./architecture.md) — onde esses serviços ficam
- [CLI](./cli.md) — a maioria dos comandos corresponde diretamente a um método aqui
- [Console](./console.md) — a aplicação web usa os mesmos serviços
