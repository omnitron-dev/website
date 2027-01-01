---
sidebar_position: 6
id: "pt-br/omnitron/services-reference"
slug: "/pt-br/docs/omnitron/services-reference"
title: "Referência de serviços"
description: "Todos os serviços RPC expostos pelo daemon — nomes, métodos e funções."
locale: "pt-br"
canonicalId: "omnitron/services-reference"
canonicalSha256: "5b6e7f2c8810ebd0"
---

# Referência de serviços {#services-reference}

Consulte o ID do serviço e a contagem de métodos públicos para o [código-fonte indexado](../reference/api-index.mdx) abaixo. Funções, restrições de transporte e módulos habilitados determinam quais chamadas um cliente pode fazer. Um administrador local e um peer registrado usam serviços diferentes para revisar uma transferência de fluxo. [Autenticação do daemon](./daemon.md#auth-flow)

Verifique novamente esta página a partir da raiz do repositório do site, substituindo o caminho de exemplo pelo seu checkout do código-fonte do Omni obtido separadamente:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

A verificação lê cada classe de serviço e seus próprios métodos `@Public` do daemon e do serviço de integridade importado do Titan e, em seguida, os compara com a tabela. Consulte as [instruções de checkout do código-fonte](../community/contributing.md#work-on-the-documentation).

## Índice rápido {#quick-index}

| Arquivo | ID do serviço (Netron) | Métodos | Restrição de função (típica) |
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
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Leituras por viewer, inventário e bloqueios de alocação por operator (`drainNode`/`resumeNode`), liberação offline por admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operadores visualizam grafos previamente e enviam propostas de sala. Administradores gerenciam ativações, entregas e recibos de leitura. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrador prepara, convida, revoga, entrega e verifica o recibo do controlador receptor. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identidade de serviço registrada e admissão de transferência para sonda e recibo do peer. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Inventário e observações de armazenamento por viewer, controle de contêineres por operator, admissão de armazenamento no plano de controle, ações restritas de host e gateway |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer para consultas e estatísticas de logs, `service_role` para `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Inventário por viewer, operações de pacote por operator, reparo, simulações e transições de sistema por admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Cada operação verifica sua identidade registrada, assinatura ou prova específica da cerimônia. [Recuperação de proprietário](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sessão humana ativa / CLI local confiável |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Leituras e revisões por viewer, inicializações/paradas por operator; administrador gerencia registros, recarregamentos do gateway local, migrações de release preparadas, migrações aditivas revisadas do PostgreSQL e protocolo de destinatário de credenciais de máquina |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventário por viewer, prévia de teste, logs, build e atestação por operator, poda e substituições por admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrador da instância pelo socket Unix local privado. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Ações de sala por operator, ferramentas com escopo de turno e adaptadores conectados localmente. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Leituras do plano de controle, reparo restrito e operações de simulação exclusivas de máquina |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (leitura); operator/admin (ingestão) |

A participação no cluster é exposta em controladores, workers e daemons autônomos:

| Arquivo | ID do serviço (Netron) | Métodos | Restrição de função |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | leituras autenticadas e renúncia (step-down) de administrador |

Além do supervisor principal:

| Arquivo | ID do serviço | Métodos | Restrição de função |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | misto — consulte [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

O daemon expõe sua fachada de métricas protegida por função e importa o serviço de integridade do Titan:

| Arquivo | ID do serviço | Métodos | Restrição de função |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Leituras de viewer/plano de controle (incluindo `getStorageStatus`); `flush` para operator/plano de controle; `cleanup` e `evictApp` para admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` e `ready` públicos; 5 métodos detalhados exigem acesso de leitura do plano de controle |

`OmnitronMetrics` exige autorização para todos os métodos. Use `omnitron doctor` para verificar quais métodos de diagnóstico um daemon específico expõe para uma conexão não autenticada. Ele relata a exposição observada como `auth.anonymous-surface`.

## Convenção de nomenclatura {#naming-convention}

A maioria dos IDs de serviço usa o formato PascalCase `Omnitron<Subsystem>` sem sufixo de versão. `Health@1.0.0` é a exceção e não será renomeado: o ID está no formato versionado próprio do Netron, declarado por `@omnitron-dev/titan-health` para toda aplicação que importa o módulo, portanto não cabe ao Omnitron alterá-lo. Consulte-o incluindo o sufixo.

## O que `availableServices` lista {#what-availableservices-lists}

Quando um `query_interface` falha, o daemon registra os IDs disponíveis. Essa lista é um **superconjunto** desta página: aplicações gerenciadas registram seus próprios serviços no mesmo registro do Netron. Uma aplicação pode registrar `TransformWorker` junto aos serviços próprios do daemon. Um nome nessa lista não comprova que se trata de um serviço do daemon, e sua ausência nesta página não indica uma lacuna.

Consulte os serviços usando o mecanismo padrão de interface do Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

A CLI e a aplicação web fazem exatamente isso internamente. Interfaces de cliente tipadas são publicadas a partir do subcaminho `@omnitron-dev/omnitron/dto/services` (`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`, `IInfraService`); outros serviços podem ser consultados sem tipagem via `queryInterface(serviceId)`.

## Resumo por serviço {#per-service-summary}

Cada subseção lista os métodos que você pode chamar diretamente. Para obter os tipos completos de parâmetros e retorno, consulte `src/services/<name>.rpc-service.ts` e os tipos em `src/shared/dto/` que ele importa.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Regras de alerta e entrega para limites definidos pelo operador (métrica excede valor, aplicação travou N vezes etc.).

| Método | Efeito |
| ------ | ------ |
| `getRules()` | Todas as regras de alerta |
| `createRule(...)` | Definir uma nova regra |
| `updateRule({id, expectedRevision?, ...})` | Atualizar parcialmente uma regra (o parâmetro opcional `expectedRevision` protege contra edições concorrentes) |
| `deleteRule({id, expectedRevision?})` | Excluir uma regra (`AlertRuleTarget` com `expectedRevision` opcional) |
| `getEvents({ruleId?, status?, limit?})` | Eventos de alerta disparados |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Marcar como reconhecido |
| `getActiveAlerts({limit?, inboxFor?})` | Alertas atualmente disparados e não resolvidos (passe `inboxFor` para projetar o estado de leitura por usuário) |
| `markNotificationsRead({inboxFor, ids})` | Persistir recibos de leitura da caixa de entrada de alertas por usuário (`viewer`+) |
| `getSummary()` | Contagens agregadas (abertos / reconhecidos / resolvidos) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autenticação de usuário, gerenciamento de sessões e emissão de JWT.

| Método | Efeito |
| ------ | ------ |
| `signIn(credentials)` | Iniciar uma sessão; retorna JWT + ID da sessão |
| `validateToken({token})` | Verificar um JWT; retorna as claims |
| `validateSession({sessionId})` | Verificar um ID de sessão |
| `refreshSession({sessionId})` | Renovar a expiração da sessão |
| `signOut({sessionId})` | Encerrar sessão |
| `getActiveSessions()` | Listar as próprias sessões ativas do chamador |
| `changePassword({oldPassword, newPassword})` | Alteração de senha por autoatendimento |

`signIn`, `validateToken`, `validateSession`, `refreshSession` e `signOut` são todos `allowAnonymous` (o ID da sessão / token é a credencial). `getActiveSessions` e `changePassword` são `@Public({ auth: true })` — qualquer chamador autenticado, operando sobre a própria identidade (sem restrição a admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Backup, restauração e agendamento de bancos de dados.

| Método | Efeito |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Backup pontual de um banco de dados |
| `createArtifactBackup({project, stack, kind, bucket?})` | Capturar `storage-objects` (bucket explícito) ou `tor-keys` de uma stack |
| `createAllBackups(...)` | Fazer backup de todos os bancos de dados registrados |
| `createFullBackup(...)` | Backup completo incluindo estado que não é de banco de dados |
| `listBackups({database?})` | Listar backups disponíveis |
| `restoreBackup({backupId, operationId?})` | Restaurar a partir de um backup |
| `deleteBackup({backupId})` | Excluir um arquivo de backup |
| `setSchedule({database, cron})` | Configurar backups recorrentes |
| `getSchedule({database})` | Ler o agendamento atual |
| `listSchedules()` | Todos os agendamentos configurados |
| `getBackupStatus()` | Orçamento efetivo de transferência de banco de dados, resultados dos agendamentos, próximas execuções e cobertura de stacks |
| `removeSchedule({database})` | Excluir um agendamento |
| `listOperations()` | Recibos pendentes de backup e restauração, incluindo backups desconhecidos revisados |
| `getOperation({id})` | Ler um recibo de operação retido ou `null` quando ausente |
| `cancelOperation({id, revision})` | Solicitar o cancelamento da revisão exata da operação revisada |
| `reconcileOperation({id, revision})` | Inspecionar evidências retidas de execução após a perda de propriedade do backend; nunca repetir o efeito |
| `acknowledgeUnknownBackup({id, revision, reason})` | Registrar a decisão de um administrador de permitir um novo backup mantendo o resultado desconhecido e a restrição de restauração; disponível a partir da versão 0.4.13 |

Acionado pelos comandos `omnitron backup`. As leituras (`listBackups`, `getSchedule`, `listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) exigem `viewer`; toda mutação exige `admin`.

Um ID de operação identifica uma única tentativa; reutilizá-lo não executa o backup ou a restauração novamente. Leia o recibo mais recente antes do cancelamento ou da reconciliação: uma revisão alterada é recusada. O cancelamento pode retornar `cancelling` ou `unknown` enquanto a conclusão não for confirmada e não desfaz gravações no banco de dados já aplicadas por uma restauração. A reconciliação observa o recurso de execução registrado; ela não pode inferir sucesso a partir de um processo ausente nem repetir uma operação não confirmada. A revisão administrativa registra o ator autenticado e a revisão exata; ela não certifica um arquivo nem interrompe um executor. Consulte [revisão de backup desconhecido](./cli.md#backup-unknown-review) para obter detalhes sobre admissão online/offline e o requisito de runtime compatível.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Acesso de compatibilidade a registros legados de operações por aplicação.

| Método | Efeito |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Recusa: use o fluxo de implantação de release/stack |
| `rollback({app, deployedBy?})` | Recusa antes de qualquer mutação; selecione a release anterior pelo fluxo de stack |
| `getHistory({app?, limit?})` | Registros legados de operações mantidos; rótulos não são evidência de artefato |
| `listDeployableApps()` | Lista vazia: nenhum executor de artefatos por aplicação está instalado |

Rótulos históricos de estratégia são mantidos como solicitações registradas, não como evidência de um rollout implementado.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Descoberta de alvos gerenciados pelo Omnitron em Docker e SSH.

| Método | Efeito |
| ------ | ------ |
| `discoverContainers()` | Examina o Docker local |
| `discoverNodes({hosts})` | Examina os hosts informados via SSH |
| `scanAll()` | Varredura combinada |

Usado por `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Barramento de eventos entre processos sobre Netron. A aplicação web assina aqui
para receber atualizações de interface em tempo real.

| Método | Efeito |
| ------ | ------ |
| `subscribe({channels, ...})` | Registra um assinante; retorna `subscriberId` |
| `unsubscribe()` | Encerra a assinatura pertencente à conexão chamadora |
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
| `getNode({nodeId})` | Inspeciona um nó |
| `getSummary()` | Saúde agregada / contagens |
| `registerNode(registration)` | Adiciona um nó à frota |
| `removeNode({nodeId})` | Remove o nó |
| `setRole({nodeId, role})` | Promove / rebaixa um nó |
| `drainNode({nodeId})` | Aplica uma retenção de posicionamento de endpoint (`{ success, drainRevision }`); processos em execução permanecem ativos |
| `resumeNode({nodeId, drainRevision})` | Limpa uma retenção de posicionamento quando o nó possui heartbeat recente (`<= 30s`) e `drainRevision` correspondente (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Limpa uma retenção de posicionamento em um nó offline e o marca como offline (`admin`) |

Leituras (`listNodes`, `getNode`, `getSummary`) exigem `viewer`;
atualizações de inventário e retenções de posicionamento (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
exigem `operator`; `releaseOfflineNode` requer `admin`. O agendador registra o estado de liveness local em seu próprio registro.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Sondas ativas de saúde — executa verificações de HTTP / TCP / banco de dados sob demanda.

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
| `getState()` | Estado completo da infraestrutura (contêineres, ambiente, redes) |
| `listContainers()` | Todos os contêineres gerenciados |
| `getConnectionInfo({service})` | Host / porta / credenciais resolvidos para um serviço lógico |
| `getContainerLogs({container, tail?})` | Exibe o final dos logs de um contêiner |
| `startContainer({container, expectedContainerId?})` | Inicia um contêiner gerenciado (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?})` | Para um contêiner gerenciado (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Remove um contêiner gerenciado (`ManagedContainerTarget`) |
| `reviewStack` | Inspeciona a infraestrutura de uma stack existente para preservação sem reconciliá-la |
| `provisionStack` / `inspectHostServices` | Reconcilia ou inspeciona a infraestrutura no host em execução |
| `observeHostStartup` | Consulta periodicamente unidades selecionadas do host sem ler linhas de comando, logs ou credenciais |
| `selectGatewayModule` | Verifica e seleciona o módulo Lua revisado em um gateway mantido sob a parada do destinatário |
| `configureHostIngress` / `getHostIngress` | Configura a propriedade do ingress ou lê o estado configurado/observado |
| `checkHostIngress` / `validateHostIngress` | Inspeciona a alteração proposta e valida as entradas de publicação |
| `applyHostIngress` / `removeHostIngress` | Publica ou remove o ingress de um proprietário com verificações de geração |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Restaura um proprietário ou reverte um takeover usando a geração esperada |
| `recoverHostIngress` | Recupera uma publicação de ingress interrompida |
| `observeStorage` / `storageActivity` | Lê margens locais de armazenamento, limites de montagem e reservas ativas/pausadas de lotes de armazenamento (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Inspeciona, reserva, envia e liquida tickets limitados de lote de armazenamento do controlador (`CONTROL_PLANE_ROLES`); oferece suporte a `observedSettlement: true` em `StorageBatch`/`StorageReservation` e liquidação recente pós-gravação via `settleStorage({ ticket, outcome, snapshot? })` |

Visualizadores podem ler inventário e logs. Iniciar, parar e remover contêineres
exige operador ou administrador. Detalhes de conexão, provisionamento,
inspeção do host e seleção de gateway admitem operadores, administradores e
máquinas autenticadas. Configuração de ingress, reversão de takeover e recuperação
requerem `admin` ou `service_role`. Uma credencial de serviço concede apenas os
métodos que a admitem.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integração com Kubernetes.

| Método | Efeito |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Lista pods |
| `getPod({name, namespace?})` | Obtém um pod |
| `deletePod({name, namespace?})` | Exclui um pod |
| `getPodLogs({name, namespace?, tail?})` | Exibe o final dos logs |
| `listDeployments({namespace?})` | Lista deployments |
| `scaleDeployment({name, replicas, namespace?})` | Escala |
| `restartDeployment({name, namespace?})` | Reinicialização gradual (rolling restart) |
| `listServices({namespace?})` | Lista serviços |
| `execInPod({pod, command, namespace?})` | Executa comando no pod |

Acionado por `omnitron k8s ...`. Todos os métodos requerem `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Consulta e streaming de logs.

| Método | Efeito |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtra logs |
| `getLogStats()` | Estatísticas de tamanho e rotação de logs por aplicação |
| `getIngestionStats()` | Totais ingeridos / descartados e profundidade do buffer |
| `streamLogs({app?, level?, search?, tail?, since?})` | Últimas `tail` entradas, da mais antiga para a mais recente (padrão 100) |
| `readLocalLaunchLogs({app, ...})` | Lê arquivos locais de inicialização stdout/stderr (`service_role`) |

`omnitron logs` chama `queryLogs` ou `streamLogs`. Observe que o filtro
de texto completo é `search`, não `grep`, e `streamLogs` funciona por
polling — retorna uma página encerrando no momento atual e não mantém uma
assinatura aberta.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Use `OmnitronNodes` para verificar uma máquina registrada, inspecionar seu histórico de saúde ou gerenciar seu software. Consulte [Entrega e recuperação do Linux](./cluster.md#linux-system-delivery) para ver a ordem das operações.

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
| Entrega e ativação do sistema | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| Atualizações | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Rollout de backend gerenciado | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Inclui o mecanismo de barra de uptime que a aplicação web usa para desenhar
barras de disponibilidade em verde/amarelo/vermelho.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automação com Xec e shell, compartilhada entre Console, CLI e MCP local. A partir do Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` e IDs de execução estáveis gerados pelo chamador compartilham um único contrato durável de execução. Todos os métodos requerem `admin`; uma sessão humana é revalidada na fronteira do serviço. Mutações precisam registrar uma intenção de auditoria antes de surtir efeito.

| Método | Efeito |
| ------ | ------ |
| `createPipeline(definition)` | Define um pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Substitui condicionalmente a definição revisada, preservando seu ID e histórico de execuções |
| `getPipeline({id})` | Lê um pipeline, sua revisão e sua capacidade de atualização condicional |
| `listPipelines()` | Lista todas as definições registradas |
| `listWorkspace({project, stack?, limit?})` | Retorna as definições e os resumos históricos de execução para o workspace selecionado. As definições usam seus alvos atuais e as execuções usam os alvos registrados na admissão. |
| `deletePipeline({id})` | Remove um pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Persiste uma solicitação estável sem executá-la |
| `startRun({runId, expectedDigest, params?})` | Reivindica a solicitação revisada uma única vez ou recupera seu recibo existente |
| `resumeRun({runId, expectedDigest, params?})` | Continua o ponto de verificação (checkpoint) revisado, preservando o trabalho concluído e bloqueando efeitos incertos |
| `reconcileRun({runId})` | Inspeciona recibos de inicialização remota sem despacho, mantendo a convergência do alvo ou o resultado desconhecido |
| `executePipeline({runId, id, expectedRevision, params?})` | Prepara e inicia por meio do mesmo contrato de ID de execução estável |
| `cancelRun({runId})` | Solicita cancelamento e aguarda a execução sob propriedade |
| `getRunStatus({runId})` | Uma execução com saída e diagnósticos limitados por etapa |
| `listRuns({pipelineId?, limit?})` | Resumos limitados do histórico; exclui saída das etapas e parâmetros |
| `inspectPhysicalRestore({project, stack, ...})` | Inspeciona um ensaio físico de restauração do PostgreSQL e suas evidências registradas |

Consulte [Automação com Xec](./automation.md) para limites de execução, análise de revisões, cancelamento e recuperação de falhas. Uma etapa `kind: "release"` carrega um `PipelineReleaseTarget`: projeto registrado, stack, aplicação, identidade do artefato produtor e ponto de entrada compilado relativo ao pacote. O proprietário residente verificado fornece o executável. Registros `PipelineReleaseExecution` por tentativa mantêm as evidências observadas de instalação e proprietário separadas da definição salva. Consulte [etapas de release fixada](./automation.md#execute-a-pinned-release). Um processo filho não é um sandbox para código de agente não confiável.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` é exclusivo para administradores: ele captura declarações de bootstrap em processos filhos com limites definidos e persiste o último snapshot bem-sucedido. Ele retorna `refreshed` e `failures` por aplicação, mantendo os metadados anteriores em caso de falha. As operações de visualização `getTopology` e `getTopologyWorkspace` informam a origem da declaração, o horário da captura e avisos de cobertura sem importar código de bootstrap. Consulte [cobertura de declarações](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` é uma operação explícita de visualização. Ela compara os hashes e as contagens de bytes dos arquivos mantidos com o catálogo de releases, relata pontos de entrada instalados modificados e metadados de build do framework, e nunca cria recibos de inicialização. Sua contraparte no nó, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, aceita chaves canônicas do inventário do proprietário e admite leitores humanos além de identidades autenticadas de serviço do cluster. Ambas são somente leitura, têm limites definidos e não fazem parte do polling de status. Consulte [evidências de release](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` é uma operação de visualização. Ela retorna verificações de pré-requisitos com carimbo de data/hora, alterações planejadas e cobertura explicitamente não verificada, sem provisionar nem importar bootstraps de aplicações. Nomes de configuração importados são resolvidos para o mesmo escopo de runtime que o Start; o relatório preserva os nomes públicos do projeto e da stack. Leitores simultâneos compartilham uma inspeção em andamento. Consulte [prontidão antes da inicialização](./console.md#stacks).

O registro de projetos e stacks expõe verificações de release, operações de conta, propriedade de infraestrutura e recibos de ciclo de vida por nó.

| Categoria de método | Métodos |
| ------------------- | ------- |
| Projetos | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplicações e topologia do projeto | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Workspace de destino | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventário de stacks | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Ciclo de vida | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Propriedade de infraestrutura | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Configuração do host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Contas da stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Parada e retomada no destinatário | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Roteamento e transferência no destinatário | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Alocação | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Preparação de releases | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migração e recuperação | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Implantação | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` e `migrateRelease` (exclusivos para administradores) revisam e executam migrações locais de release preparadas usando bindings PostgreSQL mantidos com ledgers por programa (rejeitados por `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (exclusivo para administradores) vincula contadores de tentativa de uso único do controller para despacho retomável de releases, e `checkRelease`/`deployReviewedRelease` aceitam `applicationChange` (`{ add }` ou `{ returnOf }`) sob `infrastructure: 'preserve'`.

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` é exclusivo para administradores. Sem `review`, ele apresenta uma prévia do recarregamento local do gateway a partir da árvore de trabalho para uma única alteração em `lua/*.lua` entre dois commits Git distintos de 40 caracteres, comparando o checkout montado e o contêiner preservado (`operation: 'reload'` ou `'adopt'`). Passar `retainedStop` (o UUID v4 em letras minúsculas da parada `--keep-infrastructure` atual já concluída em uma stack local desabilitada) revisa um gateway de checkout a frio sem iniciar aplicações (`savedStart: null`, `launch: 'separate-review-required'`). Passar o digest SHA-256 de 64 caracteres retornado em `review` aplica exatamente essa transição e registra a auditoria `project.infrastructure.reload-gateway` (incluindo `retainedStop` quando presente) sem gravar caminhos locais, conteúdo de arquivos ou observações de workers.

`reviewGatewayPreparation` e `retryPublishedApplications` (ambos exclusivos para administradores) coordenam a recuperação revisada após uma recusa de upload direto para o gateway. `reviewGatewayPreparation` verifica ambas as árvores de aplicações instaladas, o seletor direto, a geração em atendimento e as evidências da recusa sob um lease do host, retornando `{ gatewayReview }`. Passar `gatewayReview` para `retryPublishedApplications` executa uma única nova tentativa apenas de arquivos estáticos, sem reinstalar aplicações, alterar o seletor ou recarregar o gateway.

`updateProject({ name, path })` altera o local registrado preservando o nome do projeto, o histórico de registro, as configurações de stacks habilitadas e o namespace do workspace. O nome base do diretório não representa um pedido de renomeação. Pare stacks em execução ou em inicialização antes de migrar um projeto para outro diretório de release. A configuração é recarregada a partir do novo caminho na próxima inicialização. Um caminho rejeitado deixa o registro inalterado. Use um diretório de release imutável para atualizações; um link simbólico `current` mutável pode fazer com que as definições de processo e as identidades dos pacotes instalados divirjam.

Funções de acesso: todas as leituras (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) exigem `viewer`; `startStack`, `stopStack` e `resumeInstalledStack` exigem `operator`; o CRUD de projetos (`addProject`, `updateProject`, `removeProject`) e o CRUD de stacks (`createStack`, `deleteStack`) exigem `admin`. As mutações de destino (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) também exigem `admin`. Elas persistem a intenção de destino, não a configuração executável de implantação. Consulte o [contrato do workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` e `stopStack({ project, stack, review?, keepInfrastructure? })` compartilham o mesmo modo booleano estrito. Quando omitido ou `false`, remove os contêineres da stack após a parada das aplicações; quando `true`, mantém os contêineres e sua propriedade. Strings, números e `null` são inválidos. O modo faz parte do digest de revisão, do plano do nó e da permissão assinada do cluster; alterná-lo invalida a revisão. Um recibo de retenção confirmado registra `keepInfrastructure: true`, `keptContainers` e uma lista `removedContainers` vazia. O campo público `stopOperation.keepInfrastructure` preserva o modo selecionado entre recarregamentos de página e do backend. A retenção preserva a seleção de release, mas desabilita a inicialização automática das aplicações, exatamente como uma parada completa. Ela não cria um caminho de execução exclusivo para administradores nem concede permissão de mutação a um visualizador.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

CRUD de segredos criptografados.

| Método | Efeito |
| ------ | ------ |
| `get({key})` | Descriptografar e ler um segredo |
| `set({key, value})` | Criptografar e armazenar |
| `delete({key})` | Remover |
| `list()` | Listar chaves (valores ocultos) |
| `generate({key, bytes?, encoding?})` | Gerar e armazenar um segredo aleatório sem retornar seu texto simples |
| `copy({from, to})` | Copiar um segredo entre chaves do cofre sem expor seu texto simples |

Sempre restrito à função `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sincronização de estado entre daemons (serviço para serviço, usada no modo cluster).

| Método | Efeito |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Obter dados de sincronização pendentes |
| `issueAlertDrill()` | Enfileirar um incidente de teste marcado no worker para o controller autenticado |
| `inspectAlertDrill(ticket)` | Ler as evidências do worker referentes ao ticket original. Ambos os métodos de teste exigem `service_role`. |
| `ackDrained({ids})` | Confirmar o que o chamador já recebeu de forma durável |
| `getSyncStatus()` | Estado atual da sincronização |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Ler uma página limitada de métricas históricas mantidas; administrador ou identidade de serviço |
| `acknowledgeReconciliation({proofs})` | Consolidar evidências mantidas comparando-as com provas do banco de dados vinculadas ao payload (apenas identidade de serviço) |

`drainBuffer` e `readUnverifiedMetrics` aceitam administradores e máquinas autenticadas. Apenas `service_role` pode confirmar um lote drenado ou consolidar evidências históricas. Administradores inspecionam e reparam registros por meio de `OmnitronNodes.reconcileNodeMetrics` no controller. A inspeção é o comportamento padrão. Passe `restore: true` para reparo. O controller vincula cada lote à conexão autenticada do seu nó. Todas as funções de leitura do Console e a máquina autenticada podem chamar `getSyncStatus`.

A replicação em produção usa a conexão autenticada da rede mesh do master para obter lotes via `drainBuffer` de cada slave. O master ingere um lote antes de chamar `ackDrained`; as entradas pendentes permanecem disponíveis para nova tentativa até serem confirmadas. Entradas rejeitadas permanecem pendentes. Entradas descartadas permanentemente são registradas como erros e confirmadas de forma explícita.

Ao diagnosticar a replicação, inspecione as entradas pendentes, a última confirmação, a acessibilidade dos nós e os logs da mesh. Uma leitura indisponível indica estado desconhecido, não uma fila vazia.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventário do host.

| Método | Efeito |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | CPU do host, memória, pontos de montagem, interfaces externas, contêineres e daemon em execução. Uma leitura atualizada aguarda uma coleta compartilhada quando o snapshot em cache está expirado; passe `{ fresh: true, section: 'disks' }` para obter um `DiskSnapshot` leve. |

A aplicação web usa este serviço para o cartão de informações do host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Método | Papel | Efeito |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Estatísticas de relay para leitores autorizados e peers de máquina no master |
| `previewReset({ scope })` | `admin` | Visualizar os tamanhos das tabelas afetadas (`TelemetryResetPreview`) e emitir um UUID de revisão de uso único válido por 2 minutos |
| `resetHistory({ scope, review })` | `admin` | Verificar a revisão vinculada, truncar a(s) tabela(s) selecionada(s) e confirmar o recibo de auditoria `telemetry.reset` em uma única transação (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Consultar o `TelemetryResetResult` confirmado (ou `null`) após a perda de uma resposta de confirmação |

Os workers usam o protocolo autenticado `OmnitronSync` para replicação de logs e
métricas; um controlador confirma os dados efetivados (veja
[evidência de replicação](./cluster.md)).

As operações de redefinição exigem um controlador PostgreSQL com armazenamento
de auditoria habilitado (workers/slaves e daemons que usam apenas SQLite as
rejeitam). Cada revisão é vinculada a `userId`, `sessionId` e `scope`
(`'metrics' | 'logs' | 'both'`) do chamador e à identidade do banco de
dados/tabela (`oid` e `pg_relation_filenode`), expira após 120 segundos e é
consumida antes do início da execução no banco de dados.

DTOs compartilhados e type guards em tempo de execução são exportados de
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` e `isTelemetryResetResult`.
Veja [`omnitron telemetry reset`](./cli.md#telemetry-reset) e
[Redefinindo o histórico de telemetria](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controladores, workers e daemons autônomos informam sua participação. Um controlador registrado também informa seu lease do PostgreSQL.

| Método | Efeito |
| --- | --- |
| `getClusterState()` | Autoridade, motivo, época durável, atualidade do lease, líder observado e contagem de peers |
| `stepDown()` | Rebaixar localmente e liberar a época deste controlador |
| `isLeader()` | Se este nó mantém um lease recente confirmado |

Todas as leituras exigem viewer/operator/admin ou uma identidade de serviço do
plano de controle. O rebaixamento exige um administrador. Os antigos métodos
anônimos de votação e heartbeat foram removidos. Uma observação de lease não é
uma barreira (fence) para efeitos remotos; veja
[coordenação de cluster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Ingestão e consulta de traces distribuídos.

| Método | Efeito |
| ------ | ------ |
| `ingestSpan(span)` | Enviar um único span |
| `ingestBatch({spans})` | Enviar vários spans |
| `getTrace({traceId})` | Obter um trace |
| `queryTraces(filter)` | Filtrar por serviço / operação / duração / tags / intervalo de tempo |
| `getServiceMap()` | Topologia derivada de chamadas entre serviços |

## Resumo dos papéis de autenticação {#auth-role-recap}

| Papel       | Membros                            | Capacidade típica |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspeção somente leitura |
| `operator`  | `operator`, `admin`                | Ciclo de vida e escalonamento |
| `admin`     | somente `admin`                    | Execução arbitrária, automação, SSH, encerramento, segredos, alterações de papel |
| anônimo     | qualquer pessoa com acesso ao socket | `ping` e endpoints públicos de login/sessão |

Métodos no mesmo serviço podem variar em papel:
- `OmnitronAuth.signIn` é anônimo;
  `OmnitronAuth.getActiveSessions` exige qualquer chamador autenticado
  (`@Public({ auth: true })`), operando sobre a própria identidade do chamador
  — não restrito a admin.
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

O mesmo código funciona contra um daemon remoto trocando a URL
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` também exporta
auxiliares compartilhados do plano de controle, incluindo
`isLostRpcAcknowledgement` (que distingue perda ambígua de transporte de
rejeição RPC confirmada), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` e
`projectStarterOptions`.

### Declarações de bootstrap somente para requisições — `defineRequestOnly` {#define-request-only}

Quando um artefato de bootstrap selado precisa aceitar requisições em um
deslocamento de porta (port offset) ajustado enquanto adia tarefas em segundo
plano com efeitos colaterais até uma verificação explícita, exporte sua
definição com `defineRequestOnly(input, spec)` de `@omnitron-dev/omnitron`
(`RequestOnlyDefinition`, `RequestOnlySpec`). Ela filtra módulos exclusivos de
segundo plano sem portas de escuta ou topologia exposta, aplica
`spec.portOffset` e sela os hooks de ciclo de vida para que leitores de
metadados e proprietários comuns de processo não iniciem acidentalmente workers
adiados.

## Antipadrões {#anti-patterns}

- **Chamar métodos de mutação no plano TCP público sem RBAC.**
  Métodos de nível operator alteram o estado da aplicação — exponha-os apenas
  atrás de autenticação adequada.
- **Chamadas de longa duração via RPC.** Alguns métodos (deploy, restauração de
  backup) podem levar minutos — prefira padrões fire-and-forget (inicie a
  execução; consulte o status) em vez de manter uma RPC aberta por muito tempo.
- **Enviar telemetria não autenticada ao daemon.** Workers gerenciados retêm entradas de replicação em sua caixa de saída (outbox). Monitore a entrega por meio do nó registrado e de seus recibos de persistência.
- **Tratar `OmnitronSync` como uma API pública.** Trata-se de infraestrutura
  interna daemon a daemon. O formato pode mudar entre versões sem aviso prévio.

## Serviços de release e auditoria {#release-and-audit-services}

`OmnitronRelease` fornece `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`,
`attestOnNode` e `deployments`. Operadores podem usar `previewTests` para
inspecionar uma seleção de testes na revisão solicitada do projeto antes de
iniciar um build. `prune` (somente admin) aceita um escopo `project` opcional,
protege as seleções de stack ativas (`selectedRelease`, `launchConfirmation`,
`deploymentOperation.release`/`rollbackRelease` e evidências de worker ou
consumidor) junto com o histórico de auditoria, rejeita o legado `apply: true`
e exige o digest `review` hexadecimal de 64 caracteres retornado por sua
pré-visualização antes de excluir artefatos. A execução do build e o estado dos
artefatos são separados do histórico de implantação. Veja
[Releases e verificação](./releases.md) para o fluxo de trabalho.

`OmnitronAudit` expõe `available` e `list`, ambos restritos a administradores.
Verifique a disponibilidade antes de interpretar um resultado vazio como prova
de que nenhuma operação ocorreu. A trilha de auditoria registra quem solicitou
alterações no plano de controle e seus resultados.

## Administração do Console e SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Veja [Acesso ao Console](./access.md) para transações, auditoria e revogação.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Veja [Workspace SSH](./terminal.md) para propriedade, verificação de host e E/S binária limitada. Ambos os serviços são registrados em um master; não são APIs de gerenciamento de usuários da aplicação.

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

| Arquivo | ID do serviço | Métodos | Controle de papel |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sessão humana ativa / CLI local confiável |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identidade de serviço autenticada na malha (mesh) |

`OmnitronFiles` é a API de administrador exclusiva do master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Cada chamada revalida a autoridade humana; mutações e leituras de conteúdo exigem intenção de auditoria.

`OmnitronFileNode.invoke` é executado em cada nó e aceita o protocolo tipado de arquivos v1 apenas para peers de serviço autenticados do plano de controle. Ele implementa acesso ao SO, staging privado e recibos duráveis de escrita. Não é um proxy RPC de navegador nem de aplicação. Veja [Workspace de arquivos](./files.md).


As operações de parada, retomada, roteamento e transferência (handoff) do
destinatário em `OmnitronProject` aceitam apenas uma credencial de máquina
autenticada. `stopStack` e `resumeInstalledStack` as coordenam em nome de um
operador. Os nós verificam propriedade e admissão antes de aplicar um efeito.
Seus recibos duráveis ficam disponíveis para o controlador após uma interrupção
de transporte.

`OmnitronProject` também coordena migrações aditivas revisadas do PostgreSQL
por meio de seis métodos (`planPreservedMigration`,
`preservedMigrationEnrollment`, `reviewPreservedMigration`,
`applyPreservedMigration`, `preservedMigrationStatus`,
`receivePreservedMigration`), delegando o bloqueio (fencing) de escritores e a
persistência durável do resultado ao serviço local independente via socket Unix
`OmnitronPreservedDataOwner` do destinatário (`serveMigrationDataOwner` de
`@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` expõe adicionalmente
`markNotificationsRead` (e `inboxFor` em `notifications`) junto com
`OmnitronAlerts.markNotificationsRead` para sincronizar recibos de leitura da
caixa de entrada privada pelo Netron (`daemon.inbox_changed`). Mutações de
contêiner em `OmnitronInfra` aceitam `ManagedContainerTarget`
(`expectedContainerId`) para que uma ação obsoleta não possa atuar em um
contêiner recriado. Veja
[Migrações aditivas revisadas do PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Veja também {#see-also}

- [Daemon](./daemon.md) — o serviço `OmnitronDaemon` + modelo de autenticação
- [Arquitetura](./architecture.md) — onde esses serviços residem
- [CLI](./cli.md) — a maioria dos comandos corresponde diretamente a um método aqui
- [Console](./console.md) — a aplicação web usa os mesmos serviços
