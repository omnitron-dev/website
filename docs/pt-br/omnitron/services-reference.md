---
sidebar_position: 6
id: "pt-br/omnitron/services-reference"
slug: "/pt-br/docs/omnitron/services-reference"
title: "Referência de serviços"
description: "Todos os serviços RPC expostos pelo daemon — nomes, métodos e papéis."
locale: "pt-br"
canonicalId: "omnitron/services-reference"
canonicalSha256: "a162dfba300fcc2b"
---

# Referência de serviços {#services-reference}

Consulte abaixo o ID do serviço e a contagem de métodos públicos para o [código-fonte indexado](../reference/api-index.mdx). Papéis, restrições de transporte e módulos habilitados determinam quais chamadas um cliente pode fazer. Um administrador local e um par registrado usam serviços diferentes para revisar uma transferência de fluxo. [Autenticação do daemon](./daemon.md#auth-flow)

Verifique novamente esta página a partir da raiz do repositório do site, substituindo o caminho de exemplo
pelo seu checkout separado do código-fonte do Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

A verificação lê cada classe de serviço e seus próprios métodos `@Public` do daemon e do serviço de integridade importado do Titan e, em seguida, os compara com a tabela. Consulte as
[instruções de checkout do código-fonte](../community/contributing.md#work-on-the-documentation).

## Índice rápido {#quick-index}

| Arquivo | ID do serviço (Netron) | Métodos | Controle de papel (típico) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | leitura do plano de controle (status); admin local via Unix (endereço de controle e publicação do Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (permissões efetivas) + admin (contas) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + sessão humana ativa / CLI local confiável |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (leitura + próprios recibos de leitura) + operator (alteração) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | misto (5 allowAnonymous; 2 autenticados) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (leitura) + admin (alteração) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (histórico) + operator (deploy/rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (inscrição, cancelamento de inscrição, estatísticas) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Leituras de viewer e alterações de inventário de operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operadores visualizam prévias de grafos e enviam propostas de sala. Administradores gerenciam ativações, entregas e recibos de leitura. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | O administrador prepara, convida, revoga, entrega e verifica o recibo do controlador destinatário. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identidade de serviço registrada e admissão de transferência para sonda de par e recibo. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Inventário de viewer, controle de contêineres de operator, ações restritas de host e gateway |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer para consultas de logs e estatísticas, `service_role` para `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Inventário de viewer, operações de pacote de operator, reparo de admin, simulações e transições do sistema |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Cada operação verifica sua identidade registrada, assinatura ou prova específica da cerimônia. [Recuperação do proprietário](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sessão humana ativa / CLI local confiável |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Leituras e revisões de viewer, inicializações/paradas de operator, administrador gerencia registros, recarregamentos locais de gateway, migrações aditivas revisadas de PostgreSQL e protocolo de destinatário de credenciais de máquina |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventário de viewer, prévia de testes, logs, build e atestação de operator, limpeza e substituições de admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrador da instância pelo socket Unix local privado. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Ações de sala de operator, ferramentas com escopo de turno e adaptadores conectados localmente. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Leituras do plano de controle, reparo restrito e operações de simulação exclusivas para máquina |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (leitura); operator/admin (ingestão) |

A participação no cluster é exposta em controladores, workers e daemons autônomos:

| Arquivo | ID do serviço (Netron) | Métodos | Controle de papel |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | leituras autenticadas e renúncia de administrador |

Além do supervisor principal:

| Arquivo | ID do serviço | Métodos | Controle de papel |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | misto — veja [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

O daemon expõe sua fachada de métricas protegida por papéis e importa o serviço de integridade do Titan:

| Arquivo | ID do serviço | Métodos | Controle de papel |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Leituras de viewer/plano de controle (incluindo `getStorageStatus`); `flush` de operator/plano de controle; `cleanup` e `evictApp` de admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` e `ready` públicos; 5 métodos detalhados exigem acesso de leitura do plano de controle |

`OmnitronMetrics` exige autorização para todos os métodos. Use `omnitron doctor` para verificar quais métodos de diagnóstico um daemon específico expõe a uma conexão não autenticada. Ele relata a exposição observada como `auth.anonymous-surface`.

## Convenção de nomenclatura {#naming-convention}

A maioria dos IDs de serviço usa o formato PascalCase `Omnitron<Subsystem>` sem
sufixo de versão. `Health@1.0.0` é a exceção e não será
renomeado: o ID usa a forma versionada própria do Netron, declarada por
`@omnitron-dev/titan-health` para todas as aplicações que importam o
módulo, portanto não cabe ao Omnitron alterá-lo. Consulte-o com o sufixo
incluído.

## O que `availableServices` lista {#what-availableservices-lists}

Quando uma chamada `query_interface` falha, o daemon registra em log os IDs que possui.
Essa lista é um **superconjunto** desta página: aplicações gerenciadas registram
seus próprios serviços no mesmo registro do Netron. Uma aplicação pode
registrar `TransformWorker` ao lado dos próprios serviços do daemon.
Um nome nessa lista não é evidência de um serviço do daemon, e sua ausência
nesta página não é evidência de uma lacuna.

Consulte serviços pelo mecanismo padrão de interface do Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

A CLI e o aplicativo web fazem exatamente isso nos bastidores. Interfaces de cliente
tipadas são publicadas a partir do subcaminho `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); outros serviços podem ser consultados
sem tipagem via `queryInterface(serviceId)`.

## Resumo por serviço {#per-service-summary}

Cada subseção lista os métodos que você pode chamar diretamente. Para obter os tipos completos
de parâmetro e retorno, consulte `src/services/<name>.rpc-service.ts`
e os tipos de `src/shared/dto/` que ele importa.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Regras de alerta e entrega para limites definidos pelo operador (métrica
excede valor, app travou N vezes, etc.).

| Método | Efeito |
| ------ | ------ |
| `getRules()` | Todas as regras de alerta |
| `createRule(...)` | Define uma nova regra |
| `updateRule({id, expectedRevision?, ...})` | Atualiza parcialmente uma regra (`expectedRevision` opcional protege contra edições concorrentes) |
| `deleteRule({id, expectedRevision?})` | Remove uma regra (`AlertRuleTarget` com `expectedRevision` opcional) |
| `getEvents({ruleId?, status?, limit?})` | Eventos de alerta disparados |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Marca como reconhecido |
| `getActiveAlerts({limit?, inboxFor?})` | Alertas ativos no momento e não resolvidos (passe `inboxFor` para projetar o estado de leitura por usuário) |
| `markNotificationsRead({inboxFor, ids})` | Persiste recibos de leitura da caixa de entrada de alertas por usuário (`viewer`+) |
| `getSummary()` | Contagens agregadas (abertos / reconhecidos / resolvidos) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autenticação de usuário, gerenciamento de sessões, emissão de JWT.

| Método | Efeito |
| ------ | ------ |
| `signIn(credentials)` | Inicia uma sessão; retorna JWT + ID da sessão |
| `validateToken({token})` | Verifica um JWT; retorna as claims |
| `validateSession({sessionId})` | Verifica um ID de sessão |
| `refreshSession({sessionId})` | Renova a expiração da sessão |
| `signOut({sessionId})` | Encerra a sessão |
| `getActiveSessions()` | Lista as próprias sessões ativas do chamador |
| `changePassword({oldPassword, newPassword})` | Alteração de senha por autoatendimento |

`signIn`, `validateToken`, `validateSession`, `refreshSession` e
`signOut` são todos `allowAnonymous` (o ID da sessão / token é a
credencial). `getActiveSessions` e `changePassword` são
`@Public({ auth: true })` — qualquer chamador autenticado, operando sobre
sua própria identidade (sem restrição a admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Backup, restauração e agendamento de bancos de dados.

| Método | Efeito |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Backup pontual de um banco de dados |
| `createArtifactBackup({project, stack, kind, bucket?})` | Captura `storage-objects` (bucket explícito) ou `tor-keys` de uma stack |
| `createAllBackups(...)` | Faz backup de todos os bancos de dados registrados |
| `createFullBackup(...)` | Backup completo incluindo estado não pertencente a bancos de dados |
| `listBackups({database?})` | Lista os backups disponíveis |
| `restoreBackup({backupId, operationId?})` | Restaura a partir de um backup |
| `deleteBackup({backupId})` | Remove um arquivo de backup |
| `setSchedule({database, cron})` | Configura backups recorrentes |
| `getSchedule({database})` | Lê o agendamento atual |
| `listSchedules()` | Todos os agendamentos configurados |
| `getBackupStatus()` | Orçamento efetivo de transferência de banco de dados, resultados de agendamento, próximas execuções e cobertura de stack |
| `removeSchedule({database})` | Remove um agendamento |
| `listOperations()` | Recibos pendentes de backup e restauração, incluindo backups desconhecidos revisados |
| `getOperation({id})` | Lê um recibo de operação retido ou `null` quando ausente |
| `cancelOperation({id, revision})` | Solicita o cancelamento da revisão exata da operação revisada |
| `reconcileOperation({id, revision})` | Inspeciona evidências de execução retidas após a perda de propriedade do backend; nunca reproduz o efeito novamente |
| `acknowledgeUnknownBackup({id, revision, reason})` | Registra a decisão de um administrador de permitir um novo backup enquanto preserva o resultado desconhecido e a restrição de restauração; disponível a partir da versão 0.4.13 |

Acionado pelos comandos `omnitron backup`. Leituras (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) exigem
`viewer`; toda alteração exige `admin`.

Um ID de operação identifica uma tentativa;
reutilizá-lo não executa o backup nem a restauração novamente. Leia o recibo mais recente
antes do cancelamento ou da reconciliação: uma revisão alterada é recusada. O cancelamento
pode retornar `cancelling` ou `unknown` enquanto a conclusão não for confirmada e não
desfaz gravações em banco de dados já aplicadas por uma restauração. A reconciliação observa o
recurso de execução registrado; ela não pode inferir sucesso a partir de um processo ausente nem
reproduzir novamente uma operação não confirmada. A revisão administrativa registra o ator autenticado
e a revisão exata; ela não certifica um arquivo compactado nem interrompe um executor. Consulte
[revisão de backup desconhecido](./cli.md#backup-unknown-review) para admissão online/offline
e o requisito de runtime compatível.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Acesso de compatibilidade a registros legados de operações por aplicação.

| Método | Efeito |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Recusa: use o fluxo de implantação de release/stack |
| `rollback({app, deployedBy?})` | Recusa antes de qualquer mutação; selecione a release anterior pelo fluxo de stack |
| `getHistory({app?, limit?})` | Registros legados de operações retidos; rótulos não são evidência de artefato |
| `listDeployableApps()` | Lista vazia: nenhum executor de artefato por aplicação está instalado |

Rótulos históricos de estratégia são retidos como solicitações registradas, não como evidência de um rollout implementado.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Descoberta de alvos gerenciados pelo Omnitron em Docker e SSH.

| Método | Efeito |
| ------ | ------ |
| `discoverContainers()` | Faz varredura no Docker local |
| `discoverNodes({hosts})` | Faz varredura via SSH nos hosts informados |
| `scanAll()` | Varredura combinada |

Usado por `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Barramento de eventos entre processos sobre Netron. O webapp se inscreve aqui para
atualizações ao vivo na interface.

| Método | Efeito |
| ------ | ------ |
| `subscribe({channels, ...})` | Registra um assinante; retorna `subscriberId` |
| `unsubscribe()` | Encerra a assinatura pertencente à conexão chamadora |
| `getStats()` | Contagem de assinantes |

Todos os três métodos aceitam visualizadores (`viewer`). A publicação é interna ao daemon.

Constantes de canais tipados e payloads de eventos são exportados de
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

Operações de frota entre nós: registrar nós, drenar cargas e definir papéis.

| Método | Efeito |
| ------ | ------ |
| `listNodes()` | Todos os nós registrados |
| `getNode({nodeId})` | Inspeciona um nó |
| `getSummary()` | Saúde agregada / contagens |
| `registerNode(registration)` | Adiciona um nó à frota |
| `removeNode({nodeId})` | Remove |
| `setRole({nodeId, role})` | Promove / rebaixa um nó |
| `drainNode({nodeId})` | Drena as cargas de trabalho de um nó |

Leituras (`listNodes`, `getNode`, `getSummary`) exigem permissão de `viewer`;
mutações (`registerNode`, `removeNode`, `setRole`, `drainNode`) exigem
`operator`. O agendador registra a atividade local em seu próprio registro.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Sondas ativas de saúde — executa verificações HTTP / TCP / banco de dados sob demanda.

| Método | Efeito |
| ------ | ------ |
| `checkApp({appName, port?})` | Sonda uma aplicação |
| `checkApps()` | Sonda todas as aplicações |
| `checkInfrastructure()` | Sonda Postgres / Redis / etc. |
| `checkAll()` | Relatório completo de saúde da plataforma |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventário de infraestrutura provisionada, controle de contêineres e ingress pertencente ao host.

| Método | Efeito |
| ------ | ------ |
| `getState()` | Estado completo da infraestrutura (contêineres, variáveis de ambiente, redes) |
| `listContainers()` | Todos os contêineres gerenciados |
| `getConnectionInfo({service})` | Host / porta / credenciais resolvidos para um serviço lógico |
| `getContainerLogs({container, tail?})` | Exibe as últimas linhas de log de um contêiner |
| `startContainer({container, expectedContainerId?})` | Inicia um contêiner gerenciado (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Para um contêiner gerenciado (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Remove um contêiner gerenciado (`ManagedContainerTarget`) |
| `reviewStack` | Inspeciona a infraestrutura de uma stack existente para preservação sem reconciliá-la |
| `provisionStack` / `inspectHostServices` | Reconcilia ou inspeciona a infraestrutura no host em execução |
| `observeHostStartup` | Consulta unidades selecionadas do host sem ler linhas de comando, logs ou credenciais |
| `selectGatewayModule` | Verifica e seleciona o módulo Lua revisado em um gateway retido sob a parada do destinatário |
| `configureHostIngress` / `getHostIngress` | Configura a propriedade do ingress ou lê o estado configurado/observado |
| `checkHostIngress` / `validateHostIngress` | Inspeciona a alteração proposta e valida as entradas de publicação |
| `applyHostIngress` / `removeHostIngress` | Publica ou remove o ingress de um proprietário com verificações de geração |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Restaura um proprietário ou reverte uma tomada de controle usando a geração esperada |
| `recoverHostIngress` | Recupera uma publicação de ingress interrompida |

Visualizadores (`viewer`) podem ler o inventário e os logs. Iniciar, parar e remover contêineres
exige um operador (`operator`) ou administrador (`admin`). Detalhes de conexão, provisionamento, inspeção
de host e seleção de gateway admitem operadores, administradores e máquinas
autenticadas. Configuração de ingress, reversão de tomada de controle e recuperação exigem `admin`
ou `service_role`. Uma credencial de serviço concede apenas os métodos que a admitem.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integração com Kubernetes.

| Método | Efeito |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Lista pods |
| `getPod({name, namespace?})` | Obtém um pod |
| `deletePod({name, namespace?})` | Exclui um pod |
| `getPodLogs({name, namespace?, tail?})` | Exibe as últimas linhas de log |
| `listDeployments({namespace?})` | Lista deployments |
| `scaleDeployment({name, replicas, namespace?})` | Escala |
| `restartDeployment({name, namespace?})` | Reinício gradual (rolling restart) |
| `listServices({namespace?})` | Lista serviços |
| `execInPod({pod, command, namespace?})` | Executa comando no pod |

Acionado por `omnitron k8s ...`. Todos os métodos exigem `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Consulta e streaming de logs.

| Método | Efeito |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra logs |
| `getLogStats()` | Tamanho de logs e estatísticas de rotação por aplicação |
| `getIngestionStats()` | Totais ingeridos / descartados e profundidade do buffer |
| `streamLogs({app?, level?, search?, tail?, since?})` | Últimas `tail` entradas, da mais antiga para a mais recente (padrão 100) |
| `readLocalLaunchLogs({app, ...})` | Lê arquivos locais de stdout/stderr de inicialização (`service_role`) |

`omnitron logs` chama `queryLogs` ou `streamLogs`. Observe que o
filtro de texto completo é `search`, não `grep`, e `streamLogs` faz uma
consulta pontual (poll) — ele retorna uma página terminando no momento atual, sem manter uma
assinatura aberta.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Use `OmnitronNodes` para verificar uma máquina registrada, inspecionar seu histórico de saúde ou gerenciar seu software. Consulte [Entrega e recuperação no Linux](./cluster.md#linux-system-delivery) para ver a ordem das operações.

| Categoria de método | Métodos |
| ------------------- | ------- |
| Inventário | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Verificações | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Histórico | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Diversos | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Daemon remoto | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh e telemetria | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Reparo histórico (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operações de pacote | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Simulação de entrega de alertas](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Recuperação de estágio passivo | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Entrega e ativação do sistema | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Atualizações | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Rollout de backend gerenciado | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Inclui o mecanismo da barra de disponibilidade (uptime bar) que o webapp usa para desenhar
barras de disponibilidade em verde/amarelo/vermelho.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automação Xec e shell, compartilhada por Console, CLI e MCP local. A partir do Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` e IDs de execução estáveis gerados pelo chamador compartilham um único contrato de execução durável. Todos os métodos exigem `admin`; uma sessão humana é revalidada na fronteira do serviço. Mutações devem registrar uma intenção de auditoria antes de entrar em vigor.

| Método | Efeito |
| ------ | ------ |
| `createPipeline(definition)` | Define um pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Substitui condicionalmente a definição revisada, preservando seu ID e histórico de execuções |
| `getPipeline({id})` | Lê um pipeline, sua revisão e capacidade de atualização condicional |
| `listPipelines()` | Lista todas as definições registradas |
| `listWorkspace({project, stack?, limit?})` | Retorna as definições e resumos históricos de execuções para o workspace selecionado. As definições usam seus alvos atuais e as execuções usam os alvos registrados na admissão. |
| `deletePipeline({id})` | Exclui um pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Persiste uma solicitação estável sem executá-la |
| `startRun({runId, expectedDigest, params?})` | Reivindica a solicitação revisada uma única vez ou recupera seu recibo existente |
| `resumeRun({runId, expectedDigest, params?})` | Continua a partir do ponto de verificação revisado, preservando o trabalho concluído e bloqueando efeitos incertos |
| `reconcileRun({runId})` | Inspeciona recibos remotos de inicialização sem despacho, mantendo a convergência do alvo ou resultado desconhecido |
| `executePipeline({runId, id, expectedRevision, params?})` | Prepara e inicia usando o mesmo contrato de ID de execução estável |
| `cancelRun({runId})` | Solicita cancelamento e aguarda a execução em posse |
| `getRunStatus({runId})` | Uma execução com saída limitada por etapa e diagnósticos |
| `listRuns({pipelineId?, limit?})` | Resumos limitados de histórico; exclui saída por etapa e parâmetros |
| `inspectPhysicalRestore({project, stack, ...})` | Inspeciona um ensaio de restauração física do PostgreSQL e suas evidências registradas |

Consulte [Automação Xec](./automation.md) para ver limites de execução, revisão de alterações, cancelamento e recuperação de falhas. Uma etapa `kind: "release"` carrega um `PipelineReleaseTarget`: projeto registrado, stack, aplicação, identidade do artefato produtor e ponto de entrada compilado relativo ao pacote. O proprietário residente verificado fornece o executável. Registros `PipelineReleaseExecution` por tentativa mantêm as evidências observadas de instalação e proprietário separadas da definição salva. Consulte [etapas de release fixadas](./automation.md#execute-a-pinned-release). Um processo filho não é um sandbox para código de agente não confiável.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` é restrito a administradores (`admin`): ele captura declarações de bootstrap em processos filhos limitados e persiste o último snapshot bem-sucedido. Ele retorna `refreshed` e `failures` por aplicação, mantendo os metadados anteriores em caso de falha. As operações de visualização `getTopology` e `getTopologyWorkspace` informam a origem da declaração, o horário da captura e avisos de cobertura sem importar código de bootstrap. Consulte [cobertura de declarações](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` é uma operação explícita de visualização (`viewer`). Ela compara hashes de arquivos retidos e contagens de bytes com o catálogo de releases, relata pontos de entrada instalados modificados e metadados de build do framework, e nunca cria recibos de inicialização. Sua contraparte no nó, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, aceita chaves canônicas de inventário do proprietário e admite leitores humanos além de identidades de serviço autenticadas do cluster. Ambas são somente leitura, limitadas e ausentes do polling de status. Consulte [evidência de release](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` é uma operação de visualização (`viewer`). Ela retorna verificações de pré-requisitos com carimbo de data e hora, alterações planejadas e cobertura explicitamente não verificada sem provisionar nem importar bootstraps de aplicação. Nomes de configuração importados são resolvidos para o mesmo escopo de runtime que o Start; o relatório preserva os nomes públicos do projeto e da stack. Leitores simultâneos compartilham uma inspeção em andamento. Consulte [prontidão antes da inicialização](./console.md#stacks).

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

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
é restrito a administradores (`admin`). Sem `review`, ele pré-visualiza uma recarga local do gateway na árvore de trabalho para uma única alteração em `lua/*.lua` entre dois commits Git distintos de 40 caracteres, comparando com o checkout montado e o contêiner preservado (`operation: 'reload'` ou `'adopt'`). Passar `retainedStop` (o UUID v4 em minúsculas da parada `--keep-infrastructure` concluída atual em uma stack local desativada) revisa um gateway de checkout a frio sem iniciar aplicações (`savedStart: null`, `launch: 'separate-review-required'`). Passar o digest `review` SHA-256 de 64 caracteres retornado aplica exatamente essa transição e audita `project.infrastructure.reload-gateway` (incluindo `retainedStop` quando presente) sem registrar caminhos locais, conteúdo de arquivos ou observações de workers.

`reviewGatewayPreparation` e `retryPublishedApplications` (ambos restritos a administradores) coordenam a recuperação revisada após uma recusa de upload direto para o gateway. `reviewGatewayPreparation` verifica ambas as árvores de aplicações instaladas, o seletor direto, a geração em serviço e a evidência de recusa sob uma concessão (lease) de host, retornando `{ gatewayReview }`. Passar `gatewayReview` para `retryPublishedApplications` realiza uma única nova tentativa somente estática sem reinstalar aplicações, alterar o seletor ou recarregar o gateway.

`updateProject({ name, path })` altera o local registrado preservando o nome do projeto, o histórico de registro, as configurações de stacks habilitadas e o namespace do workspace. O nome base do diretório não é uma solicitação de renomeação. Pare as stacks em execução ou em inicialização antes de redirecionar um projeto para um diretório de release diferente. A configuração é recarregada a partir do novo caminho na próxima inicialização. Um caminho rejeitado mantém o registro inalterado. Use um diretório de release imutável para atualizações; caso contrário, um link simbólico `current` mutável pode fazer com que as definições de processo e as identidades dos pacotes instalados entrem em desacordo.

Papéis: todas as leituras (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) exigem `viewer`; `startStack`, `stopStack` e `resumeInstalledStack` exigem `operator`; o CRUD de projetos (`addProject`, `updateProject`, `removeProject`) e o CRUD de stacks (`createStack`, `deleteStack`) exigem `admin`. As mutações de destino (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) também exigem `admin`. Elas persistem a intenção de destino, não a configuração executável de implantação. Consulte o [contrato do workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` e `stopStack({ project, stack, review?, keepInfrastructure? })` compartilham o mesmo modo booleano estrito. Quando omitido ou `false`, remove os contêineres da stack após a parada das aplicações; `true` os mantém junto com sua propriedade. Strings, números e `null` são inválidos. O modo faz parte do digest de revisão, do plano do nó e da permissão assinada do cluster; alterná-lo invalida a revisão. Um recibo de retenção confirmado registra `keepInfrastructure: true`, `keptContainers` e uma lista `removedContainers` vazia. O campo público `stopOperation.keepInfrastructure` preserva o modo selecionado entre recarregamentos de página e de backend. A retenção preserva a seleção de release, mas desativa a inicialização automática de aplicações, assim como uma parada completa. Ela não adiciona um caminho de execução exclusivo para administradores nem concede permissão de mutação a um `viewer`.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD de segredos criptografados.

| Método | Efeito |
| ------ | ------ |
| `get({key})` | Descriptografa e lê um segredo |
| `set({key, value})` | Criptografa e armazena |
| `delete({key})` | Remove |
| `list()` | Lista chaves (valores ocultos) |
| `generate({key, bytes?, encoding?})` | Gera e armazena um segredo aleatório sem retornar seu texto simples |
| `copy({from, to})` | Copia um segredo entre chaves do cofre sem expor seu texto simples |

Sempre restrito ao papel `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sincronização de estado entre daemons (serviço para serviço, usada no modo cluster).

| Método | Efeito |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Coleta dados de sincronização pendentes |
| `issueAlertDrill()` | Enfileira um incidente de teste marcado no worker para o controlador autenticado |
| `inspectAlertDrill(ticket)` | Lê as evidências do worker para o ticket original. Ambos os métodos de simulado exigem `service_role`. |
| `ackDrained({ids})` | Confirma o que o chamador recebeu de forma durável |
| `getSyncStatus()` | Estado atual da sincronização |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Lê uma página limitada de métricas históricas retidas; identidade de administrador ou de serviço |
| `acknowledgeReconciliation({proofs})` | Liquida evidências retidas em comparação com provas de banco de dados vinculadas ao payload (somente identidade de serviço) |

`drainBuffer` e `readUnverifiedMetrics` aceitam administradores e máquinas autenticadas. Apenas `service_role` pode confirmar um lote drenado ou liquidar evidências históricas. Administradores inspecionam e reparam registros por meio de `OmnitronNodes.reconcileNodeMetrics` no controlador. A inspeção é o padrão. Passe `restore: true` para reparar. O controlador vincula cada lote à sua conexão de nó autenticada. Todos os papéis de leitura do Console e a máquina autenticada podem chamar `getSyncStatus`.

A replicação em produção usa a conexão de malha autenticada do mestre para coletar lotes de `drainBuffer` de cada escravo. O mestre ingere um lote antes de chamar `ackDrained`; entradas pendentes permanecem disponíveis para nova tentativa até serem confirmadas. Entradas rejeitadas permanecem pendentes. Entradas descartadas permanentemente são registradas como erros e confirmadas explicitamente.

Inspecione as entradas pendentes, a última confirmação, a alcançabilidade dos nós e os logs da malha ao diagnosticar a replicação. Uma leitura indisponível é desconhecida, não um backlog vazio.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventário do host.

| Método | Efeito |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | CPU do host, memória, pontos de montagem, interfaces externas, contêineres e daemon em execução. Uma leitura atualizada aguarda uma coleta compartilhada quando o snapshot em cache envelheceu. |

A aplicação web usa isso para o cartão de informações do host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Método | Papel | Efeito |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Estatísticas de retransmissão para leitores autorizados e pares de máquina no nó mestre |
| `previewReset({ scope })` | `admin` | Pré-visualiza os tamanhos das tabelas afetadas (`TelemetryResetPreview`) e emite um UUID de revisão de uso único válido por 2 minutos |
| `resetHistory({ scope, review })` | `admin` | Verifica a revisão vinculada, trunca a(s) tabela(s) selecionada(s) e confirma o recibo de auditoria `telemetry.reset` em uma única transação (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Consulta o `TelemetryResetResult` confirmado (ou `null`) após uma resposta de confirmação perdida |

Os workers usam o protocolo autenticado `OmnitronSync` para replicação de logs e
métricas; um controlador confirma os dados gravados (consulte
[evidências de replicação](./cluster.md)).

As operações de redefinição exigem um controlador PostgreSQL com armazenamento de auditoria habilitado
(workers/réplicas e daemons somente SQLite as rejeitam). Cada revisão é vinculada ao
`userId` e `sessionId` do chamador, ao `scope` (`'metrics' | 'logs' | 'both'`) e à
identidade do banco de dados/tabela (`oid` e `pg_relation_filenode`), expira após 120
segundos e é consumida antes do início da execução no banco de dados.

DTOs compartilhados e type guards em tempo de execução são exportados de
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` e `isTelemetryResetResult`.
Consulte [`omnitron telemetry reset`](./cli.md#telemetry-reset) e
[Redefinindo o histórico de telemetria](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controladores, workers e daemons autônomos reportam sua participação. Um controlador inscrito também reporta sua concessão (lease) do PostgreSQL.

| Método | Efeito |
| --- | --- |
| `getClusterState()` | Autoridade, motivo, época durável, atualização da concessão, líder observado e contagem de pares |
| `stepDown()` | Rebaixa localmente e libera a época deste controlador |
| `isLeader()` | Indica se este nó detém uma concessão recente confirmada |

Todas as leituras exigem um papel de viewer/operator/admin ou uma identidade de serviço do plano de controle.
A renúncia (`stepDown`) exige um administrador. Os antigos métodos
anônimos de votação e heartbeat foram removidos. Uma observação de concessão não
atua como cerca (fence) para efeitos remotos; consulte [coordenação de cluster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Ingestão e consulta de rastreamentos distribuídos.

| Método | Efeito |
| ------ | ------ |
| `ingestSpan(span)` | Envia um único span |
| `ingestBatch({spans})` | Envia vários spans |
| `getTrace({traceId})` | Obtém um rastreamento |
| `queryTraces(filter)` | Filtra por serviço / duração / status / intervalo de tempo |
| `getServiceMap()` | Topologia derivada de chamadas entre serviços |

## Resumo dos papéis de autenticação {#auth-role-recap}

| Papel       | Membros                            | Capacidade típica |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspeção somente leitura |
| `operator`  | `operator`, `admin`                | Ciclo de vida + escala |
| `admin`     | Somente `admin`                    | Execução arbitrária, automação, SSH, desligamento, segredos, alterações de papel |
| anônimo     | qualquer pessoa com acesso ao socket | `ping` e endpoints públicos de login/sessão |

Métodos no mesmo serviço podem variar em papel:
- `OmnitronAuth.signIn` é anônimo;
  `OmnitronAuth.getActiveSessions` exige qualquer chamador autenticado
  (`@Public({ auth: true })`), operando na própria identidade do chamador
  — sem exigir permissão de administrador.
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

O mesmo código funciona contra um daemon remoto apenas trocando a URL
(`tcp://server:9700`).

### Declarações de inicialização somente requisição — `defineRequestOnly` {#define-request-only}

Quando um artefato de inicialização selado precisa aceitar requisições em um deslocamento de porta ajustado
enquanto adia tarefas em segundo plano com efeitos colaterais até uma verificação explícita,
exporte sua definição com `defineRequestOnly(input, spec)` de
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Ele
filtra módulos exclusivos de segundo plano sem portas de escuta ou topologia exposta,
aplica `spec.portOffset` e sela os hooks de ciclo de vida para que leitores de metadados e
proprietários de processos comuns não iniciem workers adiados acidentalmente.

## Antipadrões {#anti-patterns}

- **Chamar métodos mutáveis no plano TCP público sem
  RBAC.** Métodos de nível de operador alteram o estado da aplicação — exponha-os apenas
  atrás de autenticação adequada.
- **Chamadas de longa duração via RPC.** Alguns métodos (deploy, restauração de
  backup) podem levar minutos — prefira padrões fire-and-forget
  (inicie a execução; consulte o status) em vez de manter uma RPC aberta por muito tempo.
- **Enviar telemetria não autenticada ao daemon.** Workers gerenciados retêm entradas de replicação em sua caixa de saída. Monitore a entrega por meio do nó registrado e de seus recibos de persistência.
- **Tratar `OmnitronSync` como uma API pública.** Trata-se de infraestrutura interna entre
  daemons. O formato pode mudar entre versões sem aviso
  prévio.

## Serviços de release e auditoria {#release-and-audit-services}

`OmnitronRelease` fornece `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` e
`deployments`. Os operadores podem usar `previewTests` para inspecionar uma seleção de testes na
revisão do projeto solicitada antes de iniciar uma compilação. A execução de compilações e o estado dos artefatos são separados do histórico de
implantações. Consulte [Releases e verificação](./releases.md) para ver o fluxo de trabalho.

`OmnitronAudit` expõe `available` e `list`, ambos restritos a administradores.
Verifique a disponibilidade antes de interpretar um resultado vazio como prova de que nenhuma
operação ocorreu. A trilha de auditoria registra quem solicitou alterações no plano de controle
e seus resultados.

## Administração do Console e SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Consulte [Acesso ao Console](./access.md) para transações, auditoria e revogação.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Consulte [Workspace SSH](./terminal.md) para propriedade, verificação de host e E/S binária limitada. Ambos os serviços são registrados em um nó mestre; eles não são APIs de gerenciamento de usuários de aplicação.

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
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identidade de serviço autenticada na malha |

`OmnitronFiles` é a API de administrador exclusiva do nó mestre: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Cada chamada revalida a autoridade humana; mutações e leituras de conteúdo exigem intenção de auditoria.

`OmnitronFileNode.invoke` é executado em cada nó e aceita o protocolo de arquivos tipado v1 apenas para pares de serviço do plano de controle autenticados. Ele implementa acesso ao sistema operacional, preparação privada (staging) e recibos de gravação duráveis. Não é um proxy RPC de navegador ou aplicação. Consulte [Workspace de arquivos](./files.md).


As operações de parada, retomada, roteamento e transferência de controle do destinatário em `OmnitronProject` aceitam apenas uma credencial de máquina autenticada.
`stopStack` e `resumeInstalledStack` coordenam essas operações em nome de um operador.
Os nós verificam a propriedade e a admissão antes de aplicar um efeito. Seus recibos
duráveis ficam disponíveis ao controlador após uma interrupção de transporte.

`OmnitronProject` também coordena migrações aditivas revisadas do PostgreSQL
por meio de seis métodos (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), delegando o cercamento de escrita (writer
fencing) e a persistência durável de resultados ao serviço local independente em
socket Unix `OmnitronPreservedDataOwner` do destinatário (`serveMigrationDataOwner`
de `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` expõe
adicionalmente `markNotificationsRead` (e `inboxFor` em `notifications`) junto a
`OmnitronAlerts.markNotificationsRead` para sincronizar recibos privados de leitura da caixa de entrada
via Netron (`daemon.inbox_changed`). Mutações de contêiner em
`OmnitronInfra` aceitam `ManagedContainerTarget` (`expectedContainerId`) para que uma
ação obsoleta não possa atuar sobre um contêiner recriado. Consulte
[Migrações aditivas revisadas do PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Veja também {#see-also}

- [Daemon](./daemon.md) — o serviço `OmnitronDaemon` + modelo de autenticação
- [Arquitetura](./architecture.md) — onde esses serviços residem
- [CLI](./cli.md) — a maioria dos comandos mapeia diretamente para um método aqui
- [Console](./console.md) — a aplicação web usa os mesmos serviços
