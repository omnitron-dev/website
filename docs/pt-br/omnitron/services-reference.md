---
sidebar_position: 6
id: "pt-br/omnitron/services-reference"
slug: "/pt-br/docs/omnitron/services-reference"
title: "Referência de serviços"
description: "Todos os serviços RPC expostos pelo daemon — nomes, métodos e papéis."
locale: "pt-br"
canonicalId: "omnitron/services-reference"
canonicalSha256: "1d214e0941c95b19"
---

# Referência de serviços {#services-reference}

Consulte o ID do serviço e a quantidade de métodos públicos para o [código-fonte indexado](../reference/api-index.mdx) abaixo. Papéis, restrições de transporte e módulos habilitados determinam quais chamadas um cliente pode fazer. Um administrador local e um par registrado usam serviços diferentes para revisar uma transferência de fluxo. [Autenticação do daemon](./daemon.md#auth-flow)

Verifique novamente esta página a partir da raiz do repositório do site, substituindo o caminho de exemplo
pelo seu checkout do código-fonte do Omni obtido separadamente:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

A verificação lê cada classe de serviço e seus próprios métodos `@Public` do daemon e do serviço de integridade importado do Titan e, em seguida, compara-os com a tabela. Consulte as
[instruções de checkout do código-fonte](../community/contributing.md#work-on-the-documentation).

## Índice rápido {#quick-index}

| Arquivo | ID do serviço (Netron) | Métodos | Controle de papel (típico) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | leitura do plano de controle (status); administrador Unix local (endereço de controle e publicação do Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | visualizador (permissões efetivas) + administrador (contas) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | administrador + sessão humana ativa / CLI local confiável |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | visualizador (leitura + próprios recibos de leitura) + operador (alteração) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | administrador |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | misto (5 allowAnonymous; 2 autenticados) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | visualizador (leitura) + administrador (alteração) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | visualizador (histórico) + operador (implantação/reversão) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | visualizador |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | visualizador (inscrição, cancelamento de inscrição e estatísticas) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Leituras por visualizador, inventário e bloqueios de posicionamento por operador (`drainNode`/`resumeNode`), liberação offline por administrador |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operadores pré-visualizam grafos e enviam propostas de sala. Administradores gerenciam ativações, entregas e recibos de leitura. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | O administrador prepara, convida, revoga, entrega e verifica o recibo do controlador receptor. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identidade de serviço registrada e admissão de transferência para sondagem e recibo entre pares. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | visualizador |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 31 | Inventário e observações de armazenamento para visualizador, controle de contêineres para operador, admissão de armazenamento no plano de controle, proteções de recusa/recuperação e confirmações de commit, ações restritas de host e gateway |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | administrador |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | visualizador para consultas e estatísticas de logs, `service_role` para `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 59 | Inventário para visualizador, operações de bundle para operador, reparo por administrador, exercícios simulados, instalação inicial limpa em Linux, transições de sistema, revalidação de preparação e atualizações do par do gerenciador de usuários do Linux |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Cada operação verifica sua identidade registrada, assinatura ou prova específica da cerimônia. [Recuperação de proprietário](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | administrador + sessão humana ativa / CLI local confiável |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Leituras e revisões de parada para visualizador; ciclo de vida, revisões de inicialização e verificações de release para operador; administrador gerencia registros, revisões de host/migração/posicionamento, recarregamentos do gateway local, migrações preparadas de release, migrações aditivas revisadas do PostgreSQL e protocolo de destinatário de credenciais de máquina |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventário para visualizador, pré-visualização de testes, logs, build e atestação para operador, limpeza e sobrescritas para administrador |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrador da instância por meio do socket Unix local privado. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Ações de sala para operador, ferramentas com escopo de turno e adaptadores conectados localmente. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | administrador |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Leituras do plano de controle, reparo restrito e operações de exercício simulado exclusivas para máquinas |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | visualizador |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | visualizador (leitura); operador/administrador (ingestão) |

A participação no cluster é exposta em controladores, workers e daemons autônomos:

| Arquivo | ID do serviço (Netron) | Métodos | Controle de papel |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | leituras autenticadas e renúncia de administrador (step-down) |

Além do supervisor principal:

| Arquivo | ID do serviço | Métodos | Controle de papel |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | misto — consulte [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

O daemon expõe sua fachada de métricas protegida por papéis e importa o serviço de integridade do Titan:

| Arquivo | ID do serviço | Métodos | Controle de papel |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Leituras por visualizador/plano de controle (incluindo `getStorageStatus`); `flush` por operador/plano de controle; `cleanup` e `evictApp` por administrador |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` e `ready` públicos, 5 métodos detalhados exigem acesso de leitura ao plano de controle |

`OmnitronMetrics` exige autorização para todos os métodos. Use `omnitron doctor` para verificar quais métodos de diagnóstico um daemon específico expõe a uma conexão não autenticada. Ele reporta a exposição observada como `auth.anonymous-surface`.

## Convenção de nomenclatura {#naming-convention}

A maioria dos IDs de serviço usa o formato PascalCase `Omnitron<Subsystem>`, sem
sufixo de versão. `Health@1.0.0` é a exceção e não será
renomeado: o ID usa a própria forma versionada do Netron, declarada por
`@omnitron-dev/titan-health` para todas as aplicações que importam o
módulo; portanto, não cabe ao omnitron alterá-lo. Consulte-o com o sufixo
incluído.

## O que `availableServices` lista {#what-availableservices-lists}

Quando uma chamada `query_interface` falha, o daemon registra os IDs disponíveis.
Essa lista é um **superconjunto** desta página: as aplicações gerenciadas registram
seus próprios serviços no mesmo registro do Netron. Uma aplicação pode
registrar `TransformWorker` junto aos próprios serviços do daemon.
Um nome nessa lista não comprova que se trata de um serviço do daemon, e sua ausência
nesta página não indica uma lacuna.

Consulte os serviços por meio do mecanismo de interface padrão do Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

A CLI e a aplicação web fazem exatamente isso nos bastidores. As interfaces de cliente
tipadas para os serviços do daemon são publicadas em
`@omnitron-dev/omnitron/dto/services` (incluindo `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`
e outras); serviços IPC internos privados do daemon/guardian em sockets Unix
locais dedicados (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) não são expostos no barramento público do daemon.

## Resumo por serviço {#per-service-summary}

Cada subseção lista os métodos que você pode chamar diretamente. Para obter
os tipos completos de parâmetros e retorno, consulte `src/services/<name>.rpc-service.ts`
e os tipos em `src/shared/dto/` que ele importa.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Regras de alerta e entrega para limites definidos pelo operador (métrica
que excede um valor, aplicação que caiu N vezes etc.).

| Método | Efeito |
| ------ | ------ |
| `getRules()` | Todas as regras de alerta |
| `createRule(...)` | Definir uma nova regra |
| `updateRule({id, expectedRevision?, ...})` | Atualizar parcialmente uma regra (`expectedRevision` opcional protege contra edições simultâneas) |
| `deleteRule({id, expectedRevision?})` | Excluir uma regra (`AlertRuleTarget` com `expectedRevision` opcional) |
| `getEvents({ruleId?, status?, limit?})` | Eventos de alertas disparados |
| `acknowledgeAlert({alertId})` | Marcar como reconhecido (quem reconhece é derivado da sessão autenticada) |
| `getActiveAlerts({limit?, inboxFor?})` | Alertas atualmente disparados e não resolvidos (passe `inboxFor` para projetar o estado de leitura por usuário) |
| `markNotificationsRead({inboxFor, ids})` | Persistir recibos de leitura da caixa de entrada de alertas por usuário (`viewer`+) |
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
| `getActiveSessions()` | Listar as sessões ativas do próprio chamador |
| `changePassword({oldPassword, newPassword})` | Alteração de senha por autoatendimento |

`signIn`, `validateToken`, `validateSession`, `refreshSession` e
`signOut` são todos `allowAnonymous` (o ID da sessão / token é a
credencial). `getActiveSessions` e `changePassword` são
`@Public({ auth: true })` — qualquer chamador autenticado, operando sobre
a própria identidade (sem restrição a administradores).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Backup, restauração e agendamento de bancos de dados.

| Método | Efeito |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Backup pontual de um banco de dados |
| `createArtifactBackup({project, stack, kind, bucket?})` | Capturar `storage-objects` (bucket explícito) ou `tor-keys` de uma stack |
| `createAllBackups(...)` | Fazer backup de todos os bancos de dados registrados |
| `createFullBackup(...)` | Backup completo incluindo o estado que não é de banco de dados |
| `listBackups({database?})` | Listar backups disponíveis |
| `restoreBackup({backupId, operationId?})` | Restaurar a partir de um backup |
| `deleteBackup({backupId})` | Excluir um arquivo de backup |
| `setSchedule({database, cron})` | Configurar backups recorrentes |
| `getSchedule({database})` | Ler o agendamento atual |
| `listSchedules()` | Todos os agendamentos configurados |
| `getBackupStatus()` | Orçamento efetivo de transferência de banco de dados, resultados de agendamentos, próximas execuções e cobertura de stacks |
| `removeSchedule({database})` | Excluir um agendamento |
| `listOperations()` | Recibos pendentes de backup e restauração, incluindo backups desconhecidos revisados |
| `getOperation({id})` | Ler um recibo de operação retido ou `null` quando ausente |
| `cancelOperation({id, revision})` | Solicitar o cancelamento da revisão exata da operação revisada |
| `reconcileOperation({id, revision})` | Inspecionar evidências de execução retidas após perda de propriedade pelo backend; nunca reexecuta o efeito |
| `acknowledgeUnknownBackup({id, revision, reason})` | Registrar a decisão de um administrador de permitir um novo backup enquanto preserva o resultado desconhecido e a restrição de restauração; disponível a partir da 0.4.13 |

Acionado pelos comandos `omnitron backup`. Leituras (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) exigem
`viewer`; todas as mutações exigem `admin`.

Um ID de operação identifica uma tentativa;
reutilizá-lo não executa o backup nem a restauração novamente. Leia o recibo mais recente
antes de cancelar ou reconciliar: uma revisão alterada é recusada. O cancelamento
pode retornar `cancelling` ou `unknown` enquanto a conclusão não for confirmada e não
desfaz gravações em banco de dados já aplicadas por uma restauração. A reconciliação observa o
recurso de execução registrado; ela não pode inferir sucesso a partir de um processo ausente nem
reexecutar uma operação não confirmada. A revisão administrativa registra o ator autenticado
e a revisão exata; ela não certifica um arquivo nem interrompe um executor. Consulte
[revisão de backup desconhecido](./cli.md#backup-unknown-review) para admissão online/offline
e o requisito de runtime compatível.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Acesso de compatibilidade a registros legados de operações por aplicação.

| Método | Efeito |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Recusa: use o fluxo de trabalho de implantação de release/stack |
| `rollback({app, deployedBy?})` | Recusa antes de qualquer mutação; selecione a release anterior pelo fluxo de trabalho da stack |
| `getHistory({app?, limit?})` | Registros legados de operações retidos; os rótulos não são evidência de artefato |
| `listDeployableApps()` | Lista vazia: nenhum executor de artefatos por aplicação está instalado |

Os rótulos históricos de estratégia são mantidos como solicitações registradas, não como evidência de um rollout implementado.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Descoberta de alvos gerenciados pelo Omnitron via Docker e SSH.

| Método | Efeito |
| ------ | ------ |
| `discoverContainers()` | Varrer o Docker local |
| `discoverNodes({hosts})` | Varrer os hosts informados via SSH |
| `scanAll()` | Varredura combinada |

Usado por `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Barramento de eventos entre processos sobre o Netron. A aplicação web se inscreve aqui para
receber atualizações ao vivo na interface.

| Método | Efeito |
| ------ | ------ |
| `subscribe({channels, ...})` | Registrar um assinante; retorna `subscriberId` |
| `unsubscribe()` | Encerrar a assinatura pertencente à conexão chamadora |
| `getStats()` | Contagem de assinantes |

Todos os três métodos admitem visualizadores (`viewer`). A publicação é interna ao daemon.

Constantes tipadas de canal e payloads de evento são exportados de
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
| `removeNode({nodeId})` | Excluir |
| `setRole({nodeId, role})` | Promover / rebaixar um nó |
| `drainNode({nodeId})` | Aplicar uma retenção de alocação de endpoints (`{ success, drainRevision }`); os processos em execução permanecem ativos |
| `resumeNode({nodeId, drainRevision})` | Limpar uma retenção de alocação quando o nó possuir um heartbeat recente (`<= 30s`) e `drainRevision` correspondente (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Limpar uma retenção de alocação em um nó offline e marcá-lo como offline (`admin`) |

Leituras (`listNodes`, `getNode`, `getSummary`) exigem `viewer`;
atualizações de inventário e retenções de alocação (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
exigem `operator`; `releaseOfflineNode` exige `admin`. O agendador registra o estado de atividade local (liveness) em seu próprio registro.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Sondagens ativas de saúde — executa verificações HTTP / TCP / banco de dados sob demanda.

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
| `listContainers({owner?}?)` | Todos os contêineres gerenciados (filtro `owner` opcional) |
| `getConnectionInfo({service, project?, stack?})` | Host / porta / credenciais resolvidos para um serviço lógico |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Exibir o final dos logs de um contêiner |
| `startContainer({container, expectedContainerId?})` | Iniciar um contêiner gerenciado (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Parar um contêiner gerenciado (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Excluir um contêiner gerenciado (`ManagedContainerTarget`) |
| `reviewStack` | Inspecionar a infraestrutura de uma stack existente para preservação sem reconciliá-la |
| `provisionStack` / `inspectHostServices` | Reconciliar ou inspecionar a infraestrutura no host executor |
| `observeHostStartup` | Consultar periodicamente unidades de host selecionadas sem ler linhas de comando, logs ou credenciais |
| `selectGatewayModule` | Verificar e selecionar o módulo Lua revisado em um gateway retido sob parada do destinatário |
| `configureHostIngress` / `getHostIngress` | Configurar a propriedade de ingress ou ler o estado configurado/observado |
| `checkHostIngress` / `validateHostIngress` | Inspecionar a alteração proposta e validar as entradas de publicação |
| `applyHostIngress` / `removeHostIngress` | Publicar ou excluir o ingress de um proprietário com verificações de geração |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Restaurar um proprietário ou reverter uma tomada de controle usando a geração esperada |
| `recoverHostIngress` | Recuperar uma publicação de ingress interrompida |
| `observeStorage` / `storageActivity` | Ler margens de armazenamento local, limites de montagem (`readyDecline?`, `commitReceipts?`) e reservas ativas/pausadas de lotes de armazenamento (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `guardStorageDecline` / `guardStorageRecovery` / `readStorageRecovery` / `reserveStorage` / `submitStorage` / `settleStorage` / `acknowledgeStorageCommit` | Inspecionar, proteger contra recusas não aprovadas e resguardar sessões exclusivas de recuperação, reservar, enviar, liquidar e confirmar recibos de commit retidos para tickets limitados de lotes de armazenamento do controlador (`CONTROL_PLANE_ROLES`); `storageStatus(scope)` aceita os parâmetros opcionais `declineId`, `headroom`, `commitKey` e `commitSuccessor` (`StorageStatusRequest`) e informa `headroom`, `declineCheck`, `declineGuard`, `lastDeclineGuard`, `declineAfterMs`, `recoveryPermitDigest`, `recoveryAcquiredMs`, `outstandingRetainCommit` e `commitReceipt`; `guardStorageDecline` impede que um controlador obsoleto aceite uma segunda gravação após uma recusa não aprovada; `guardStorageRecovery` / `readStorageRecovery` atribuem e liberam uma sessão de recuperação sucessora por escopo; `acknowledgeStorageCommit` libera um slot de liquidação retido com `retainCommit: true` após confirmação local; oferece suporte a `observedSettlement: true`, vinculação de `jobVersion` / `withdrawalDigest` (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), `settleStorage({ ticket, outcome, snapshot?, recovery? })` recente pós-gravação e retirada não reivindicada via `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` |

Visualizadores podem ler o inventário e os logs. Iniciar, parar e excluir contêineres
exige um operador ou administrador. Detalhes de conexão, provisionamento, inspeção do
host e seleção de gateway admitem operadores, administradores e máquinas
autenticadas. Configuração de ingress, reversão de tomada de controle e recuperação exigem `admin`
ou `service_role`. Uma credencial de serviço concede apenas os métodos que a admitem.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integração com Kubernetes.

| Método | Efeito |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Listar pods |
| `getPod({name, namespace?})` | Obter pod |
| `deletePod({name, namespace?})` | Excluir pod |
| `getPodLogs({name, namespace?, tail?})` | Ler as últimas linhas dos logs |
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
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtrar logs |
| `getLogStats()` | Tamanho dos logs por aplicativo e estatísticas de rotação |
| `getIngestionStats()` | Totais ingeridos / descartados e profundidade do buffer |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Últimas `tail` entradas, da mais antiga para a mais recente (padrão 100) |
| `readLocalLaunchLogs({handles, ...})` | Paginar linhas do banco de dados `logs` locais do destinatário (`nodeId IS NULL`) para handles confirmados e janela de inicialização (`service_role`) |

`omnitron logs` chama `queryLogs` ou `streamLogs`. Observe que o
filtro de texto completo é `search`, não `grep`, e `streamLogs` é um
poll — retorna uma página que termina no momento atual, sem manter
assinatura aberta.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Use `OmnitronNodes` para verificar o estado de uma máquina registrada, inspecionar seu histórico de integridade ou gerenciar seu software. Consulte [Entrega e recuperação no Linux](./cluster.md#linux-system-delivery) para consultar a ordem das operações.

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
| Recuperação passiva de estágio | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Instalação inicial do Linux (admin) | `installInitialNode({nodeId, id})`, `getInitialNodeInstall({nodeId})` (`InitialNodeInstall`; exige um build limpo do controlador e audita `node.initial.<phase>`) |
| Entrega e ativação do sistema | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `revalidateSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Atualizações de par do gerenciador de usuário (admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Atualizações de versão | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Rollout gerenciado de backend | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (expondo `preflightSelectionRevision` em `KernelRolloutTarget`) |

Inclui o mecanismo da barra de uptime que o webapp usa para desenhar
barras de disponibilidade verdes, amarelas e vermelhas.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automação de Xec e shell, compartilhada entre Console, CLI e MCP local. A partir do Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` e IDs de execução estáveis gerados pelo chamador compartilham um único contrato durável de execução. Todos os métodos exigem `admin`; uma sessão humana é revalidada no limite do serviço. Mutações devem registrar intenção de auditoria antes de surtir efeito.

| Método | Efeito |
| ------ | ------ |
| `createPipeline(definition)` | Definir pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Substituir condicionalmente a definição revisada, preservando seu ID e histórico de execuções |
| `getPipeline({id, workspace?})` | Ler pipeline, sua revisão e a capacidade de atualização condicional |
| `listPipelines(query?)` | Listar definições registradas (consulta opcional de paginação/filtro) |
| `listWorkspace({project, stack?, limit?})` | Retornar as definições e os resumos históricos de execução do workspace selecionado. As definições usam seus alvos atuais e as execuções usam os alvos registrados na admissão. |
| `deletePipeline({id})` | Excluir pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Persistir solicitação estável sem executá-la |
| `startRun({runId, expectedDigest, params?})` | Reivindicar a solicitação revisada uma única vez ou recuperar seu recibo existente |
| `resumeRun({runId, expectedDigest, params?})` | Continuar o ponto de verificação revisado, preservando o trabalho concluído e bloqueando efeitos incertos |
| `reconcileRun({runId})` | Inspecionar recibos de inicialização remotos sem despacho, mantendo a convergência do alvo ou o resultado desconhecido |
| `executePipeline({runId, id, expectedRevision, params?})` | Preparar e iniciar pelo mesmo contrato de ID de execução estável |
| `cancelRun({runId})` | Solicitar cancelamento e aguardar a execução sob posse, retornando `{ success, status?, unconfirmed? }` |
| `getRunStatus({runId})` | Uma execução com saída limitada por etapa, `remoteOutcome?: 'completed' \| 'unconfirmed'` e diagnósticos |
| `listRuns({pipelineId?, limit?})` | Resumos limitados do histórico; exclui saída e parâmetros das etapas |
| `inspectPhysicalRestore({project, stack, ...})` | Inspecionar ensaio de restauração física do PostgreSQL e suas evidências registradas |

Consulte [Automação com Xec](./automation.md) para limites de execução, análise de revisões, cancelamento e recuperação de falhas. Uma etapa `kind: "release"` carrega um `PipelineReleaseTarget`: projeto registrado, stack, aplicativo, identidade do artefato produtor e ponto de entrada compilado relativo ao pacote. O proprietário residente verificado fornece o executável. Os registros `PipelineReleaseExecution` por tentativa mantêm as evidências observadas de instalação e de proprietário separadas da definição salva. Consulte [etapas de release fixadas](./automation.md#execute-a-pinned-release). Um processo filho não é um sandbox para código de agente não confiável.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` é exclusivo para administradores: captura declarações de bootstrap em processos-filhos limitados e persiste o último snapshot bem-sucedido. Retorna `refreshed` e `failures` por aplicação, mantendo os metadados anteriores em caso de falha. No perfil `viewer`, `getTopology` e `getTopologyWorkspace` informam a origem da declaração, o horário da captura e avisos de cobertura sem importar código de bootstrap. Consulte [cobertura de declarações](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` é uma operação explícita de visualização. Compara hashes e contagens de bytes dos arquivos compactados retidos com o catálogo de releases, relata pontos de entrada instalados modificados e metadados de build do framework, e nunca cria recibos de inicialização. Seu equivalente no nó, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, aceita chaves canônicas de inventário do proprietário e admite leitores humanos além de identidades autenticadas de serviço do cluster. Ambos são somente leitura, limitados e ausentes do polling de status. Consulte [evidências de release](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` é uma operação de visualização. Retorna verificações de pré-requisitos com carimbo de data e hora, alterações planejadas e cobertura explicitamente não verificada sem provisionar nem importar bootstraps de aplicação. Nomes de configuração importados são resolvidos para o mesmo escopo de runtime que Start; o relatório preserva os nomes públicos do projeto e da stack. Leitores simultâneos compartilham uma inspeção em andamento. Consulte [prontidão antes da inicialização](./console.md#stacks).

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
| Contas de stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Parada e retomada no destinatário | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Roteamento e transferência no destinatário | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Alocação | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Preparação de release | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migração e recuperação | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Implantação | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` e `migrateRelease` (exclusivos para administradores) revisam e executam migrações locais de release preparadas usando bindings PostgreSQL retidos com ledgers por programa (rejeitados por `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (exclusivo para administradores) vincula contadores de tentativa de uso único do controlador para despacho retomável de release, `checkRelease`/`deployReviewedRelease` aceitam `applicationChange` (`{ add }` ou `{ returnOf }`) sob `infrastructure: 'preserve'`, e `stackMaintenance` também oferece suporte às ações revisadas de manutenção por par de usuários `'review' | 'hold' | 'verify' | 'release'` com `userHold` (retornando `UserMaintenanceReceipt` e `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` é exclusivo para administradores. Sem `review`, ele exibe uma prévia da recarga local do gateway da árvore de trabalho para uma única alteração em `lua/*.lua` entre dois commits Git distintos de 40 caracteres, comparando com o checkout montado e o contêiner preservado (`operation: 'reload'` ou `'adopt'`). Passar `retainedStop` (o UUID v4 em letras minúsculas da parada `--keep-infrastructure` concluída atual em uma stack local desabilitada) revisa um gateway de checkout a frio sem iniciar aplicações (`savedStart: null`, `launch: 'separate-review-required'`). Passar o digest SHA-256 de 64 caracteres retornado em `review` aplica exatamente essa transição e audita `project.infrastructure.reload-gateway` (incluindo `retainedStop` quando presente) sem registrar caminhos locais, conteúdo de arquivos ou observações do worker.

`reviewGatewayPreparation` e `retryPublishedApplications` (ambos exclusivos para administradores) coordenam a recuperação revisada após um envio direto recusado ao gateway. `reviewGatewayPreparation` verifica ambas as árvores de aplicações instaladas, o seletor direto, a geração em atendimento e as evidências de recusa sob um lease de host, retornando `{ gatewayReview }`. Passar `gatewayReview` para `retryPublishedApplications` executa uma única nova tentativa apenas estática, sem reinstalar aplicações, alterar o seletor ou recarregar o gateway.

`updateProject({ name, path })` altera o local registrado preservando o nome do projeto, o histórico de registro, as configurações de stacks habilitadas e o namespace do workspace. O nome base do diretório não constitui uma solicitação de renomeação. Pare stacks em execução ou inicialização antes de mover o projeto para outro diretório de release. A configuração é recarregada a partir do novo caminho na próxima inicialização. Um caminho rejeitado mantém o registro inalterado. Use um diretório de release imutável para atualizações; um link simbólico `current` mutável pode, de outro modo, fazer com que as definições de processo e as identidades dos pacotes instalados divirjam.

Perfis: todas as leituras (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) exigem `viewer`; `startStack`, `stopStack` e `resumeInstalledStack` exigem `operator`; o CRUD de projetos (`addProject`, `updateProject`, `removeProject`) e o CRUD de stacks (`createStack`, `deleteStack`) exigem `admin`. As mutações de destino (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) também exigem `admin`. Elas persistem a intenção de destino, não a configuração executável de implantação. Consulte o [contrato do workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` e `stopStack({ project, stack, review?, keepInfrastructure? })` compartilham o mesmo modo booleano estrito. Omitido ou `false` remove os contêineres da stack após a parada das aplicações; `true` os mantém junto com sua propriedade. Strings, números e `null` são inválidos. O modo faz parte do digest de revisão, do plano do nó e da permissão assinada do cluster; alterná-lo invalida a revisão. Um recibo de retenção confirmado registra `keepInfrastructure: true`, `keptContainers` e uma lista `removedContainers` vazia. O campo público `stopOperation.keepInfrastructure` preserva o modo selecionado entre recarregamentos de página e de backend. A retenção preserva a seleção de release, mas desabilita a inicialização automática de aplicações, assim como uma parada completa. Ela não adiciona um caminho de execução exclusivo para administradores nem concede permissão de mutação a um perfil `viewer`.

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

Sempre protegido pelo perfil `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sincronização de estado entre daemons (serviço a serviço, usada em modo de cluster).

| Método | Efeito |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Obtém dados de sincronização pendentes |
| `issueAlertDrill()` | Enfileira um incidente de teste marcado no worker para o controlador autenticado |
| `inspectAlertDrill(ticket)` | Lê as evidências do worker referentes ao ticket original. Ambos os métodos de simulação exigem `service_role`. |
| `ackDrained({ids, receipt?})` | Confirma o que o chamador já recebeu de forma durável |
| `getSyncStatus()` | Estado atual da sincronização |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Lê uma página limitada de métricas históricas retidas; exige administrador ou identidade de serviço |
| `acknowledgeReconciliation({proofs})` | Liquida evidências retidas com base em provas de banco de dados vinculadas ao payload (somente identidade de serviço) |

`drainBuffer` e `readUnverifiedMetrics` aceitam administradores e máquinas autenticadas. Somente `service_role` pode confirmar lotes drenados ou liquidar evidências históricas. Administradores inspecionam e reparam registros por meio de `OmnitronNodes.reconcileNodeMetrics` no controlador. A inspeção é o comportamento padrão. Passe `restore: true` para reparar. O controlador vincula cada lote à sua conexão de nó autenticada. Todos os perfis de leitura do Console e a máquina autenticada podem chamar `getSyncStatus`.

A replicação em produção usa a conexão de malha (mesh) autenticada do master para obter lotes de `drainBuffer` de cada slave. O master ingere um lote antes de chamar `ackDrained`; as entradas pendentes permanecem disponíveis para nova tentativa até serem confirmadas. Entradas rejeitadas permanecem pendentes. Entradas descartadas permanentemente são registradas como erros e confirmadas explicitamente.

Inspecione as entradas pendentes, a última confirmação, a acessibilidade dos nós e os logs da malha ao diagnosticar a replicação. Uma leitura indisponível significa estado desconhecido, não uma fila pendente vazia.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventário do host.

| Método | Efeito |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | CPU, memória, pontos de montagem, interfaces externas, contêineres e daemon em execução do host. Uma leitura atualizada aguarda uma única coleta compartilhada quando o snapshot em cache estiver desatualizado; passe `{ fresh: true, section: 'disks' }` para um `DiskSnapshot` leve. |

A aplicação web usa este método para o card de informações do host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Método | Papel | Efeito |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Estatísticas de relay para leitores autorizados e peers de máquina no master |
| `previewReset({ scope })` | `admin` | Pré-visualizar os tamanhos das tabelas afetadas (`TelemetryResetPreview`) e emitir um UUID de revisão de uso único válido por 2 minutos |
| `resetHistory({ scope, review })` | `admin` | Verificar a revisão vinculada, truncar a(s) tabela(s) selecionada(s) e confirmar o recibo de auditoria `telemetry.reset` em uma única transação (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Consultar o `TelemetryResetResult` confirmado (ou `null`) após a perda de uma resposta de confirmação |

Os workers usam o protocolo autenticado `OmnitronSync` para replicação de logs e
métricas; um controller confirma os dados gravados (veja
[evidência de replicação](./cluster.md)).

As operações de redefinição exigem um controller PostgreSQL com armazenamento de
auditoria habilitado (workers/slaves e daemons apenas com SQLite as rejeitam).
Cada revisão é vinculada a `userId`, `sessionId`, `scope`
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

Controllers, workers e daemons independentes relatam sua participação. Um controller registrado também relata seu lease do PostgreSQL.

| Método | Efeito |
| --- | --- |
| `getClusterState()` | Autoridade, motivo, época durável, atualidade do lease, líder observado e contagem de peers |
| `stepDown()` | Rebaixar localmente e liberar a época deste controller |
| `isLeader()` | Indica se este nó detém um lease atualizado e confirmado |

Todas as leituras exigem viewer/operator/admin ou uma identidade de serviço do
plano de controle. O step-down exige um administrador. Os antigos métodos
anônimos de votação e heartbeat foram removidos. Uma observação de lease não é
uma barreira de isolamento (fence) para efeitos remotos; veja
[coordenação de cluster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Ingestão e consulta de traces distribuídos.

| Método | Efeito |
| ------ | ------ |
| `ingestSpan(span)` | Enviar um único span |
| `ingestBatch({spans})` | Enviar vários spans |
| `getTrace({traceId})` | Um trace |
| `queryTraces(filter)` | Filtrar por serviço / operação / duração / tags / intervalo de tempo |
| `getServiceMap()` | Topologia derivada de chamadas de serviço |

## Resumo dos papéis de autenticação {#auth-role-recap}

| Papel       | Membros                            | Capacidade típica |
| ----------- | ---------------------------------- | ----------------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspeção somente leitura |
| `operator`  | `operator`, `admin`                | Ciclo de vida + escala |
| `admin`     | apenas `admin`                     | Execução arbitrária, automação, SSH, desligamento, segredos, alterações de papel |
| anônimo     | qualquer pessoa com acesso ao socket | `ping` e endpoints públicos de login/sessão |

Os métodos de um mesmo serviço podem variar em papel:
- `OmnitronAuth.signIn` é anônimo;
  `OmnitronAuth.getActiveSessions` exige qualquer chamador autenticado
  (`@Public({ auth: true })`), operando sobre a própria identidade do chamador
  — sem exigir papel de admin.
- `OmnitronProject.listProjects` exige viewer;
  `OmnitronProject.startStack` exige operator; `OmnitronProject.deleteStack`
  exige admin.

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
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` também exporta
auxiliares compartilhados do plano de controle, incluindo
`isLostRpcAcknowledgement` (distinguindo perda ambígua de transporte de uma
rejeição RPC confirmada), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` e
`projectStarterOptions`.

### Declarações de bootstrap somente para requisições — `defineRequestOnly` {#define-request-only}

Quando um artefato de bootstrap selado precisa aceitar requisições em um
deslocamento de porta enquanto adia tarefas em segundo plano com efeitos
colaterais até uma verificação explícita, exporte sua definição com
`defineRequestOnly(input, spec)` de `@omnitron-dev/omnitron`
(`RequestOnlyDefinition`, `RequestOnlySpec`). Ela filtra módulos exclusivos de
segundo plano sem portas de escuta ou topologia exposta, aplica
`spec.portOffset` e sela os hooks de ciclo de vida para que leitores de
metadados e proprietários comuns de processo não iniciem acidentalmente workers
adiados.

## Antipadrões {#anti-patterns}

- **Chamar métodos que alteram estado no plano TCP público sem
  RBAC.** Métodos de nível operator modificam o estado da aplicação — exponha-os
  apenas atrás de autenticação adequada.
- **Chamadas de longa duração via RPC.** Alguns métodos (deploy, restauração de
  backup) podem levar minutos — prefira padrões fire-and-forget (inicie a
  execução e consulte o status periodicamente) em vez de manter uma RPC aberta
  por muito tempo.
- **Enviar telemetria não autenticada para o daemon.** Workers gerenciados
  mantêm as entradas de replicação em sua caixa de saída (outbox). Monitore a
  entrega pelo nó registrado e por seus recibos de persistência.
- **Tratar `OmnitronSync` como uma API pública.** Trata-se de infraestrutura
  interna entre daemons. O formato pode mudar entre versões sem aviso prévio.

## Serviços de release e auditoria {#release-and-audit-services}

`OmnitronRelease` fornece `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` e
`deployments`. Os operadores podem usar `previewTests` para inspecionar uma
seleção de testes na revisão solicitada do projeto antes de iniciar um build;
tanto `projectCommit` quanto `testBase` aceitam OIDs Git completos em letras
minúsculas de 40 caracteres (SHA-1) ou 64 caracteres (SHA-256) e devem
compartilhar o mesmo formato de objeto. `prune` (somente para admin) aceita um
escopo `project` opcional, protege seleções de stack ativas (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` e
evidências de workers ou consumidores) junto com o histórico de auditoria,
rejeita o parâmetro legado `apply: true` e exige o digest hexadecimal `review`
de 64 caracteres retornado por sua pré-visualização antes de excluir artefatos.
No armazenamento privado padrão de releases do controller (quando
`OMNITRON_RELEASES_DIR` não está definido e não há builds ativos ou na fila),
implantações confirmadas de aplicações também aposentam automaticamente arquivos
obsoletos de aplicação sem referência, preservando alvos de rollback, caminhos
`statics/` do gateway, identidade do manifesto e logs de preparação
(registrando entradas de auditoria `release.retention.archived` ou
`release.retention.deferred`). A execução de builds e o estado dos artefatos
são separados do histórico de implantações. Veja
[Releases e verificação](./releases.md) para o fluxo de trabalho.

`OmnitronAudit` expõe `available` e `list`, ambos restritos a administradores.
Verifique a disponibilidade antes de interpretar um resultado vazio como prova
de que nenhuma operação ocorreu. A trilha de auditoria registra quem solicitou
alterações no plano de controle e seus resultados.

## Administração do Console e SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Veja [Acesso ao Console](./access.md) para transações, auditoria e revogação.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Veja [Workspace SSH](./terminal.md) para propriedade, verificação de host e E/S binária limitada. Ambos os serviços são registrados em um master; eles não são APIs de gerenciamento de usuários de aplicação.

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


## Serviços do workspace de arquivos {#file-workspace-services}

| Arquivo | ID do serviço | Métodos | Restrição de papel |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sessão humana ativa / CLI local confiável |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 2 | identidade de serviço autenticada na malha (mesh) |

`OmnitronFiles` é a API administrativa exclusiva do master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Cada chamada revalida a autoridade humana; mutações e leituras de conteúdo exigem intenção de auditoria.

`OmnitronFileNode` é executado em cada nó e expõe `invoke` (o protocolo tipado de arquivos v1 para acesso ao sistema operacional, staging privado e recibos duráveis de escrita) e `confirmArchiveRetirement` (notificação de recebimento exclusiva de slaves que verifica arquivos de transferência aposentados após a promoção confirmada de uma release) exclusivamente para peers de serviço autenticados do plano de controle (`service_role`). Ele não é um proxy RPC de navegador ou de aplicação. Veja [Workspace de arquivos](./files.md).


As operações de parada, retomada, roteamento e transferência (handoff) do
destinatário em `OmnitronProject` aceitam apenas uma credencial de máquina
autenticada. `stopStack` e `resumeInstalledStack` as coordenam em nome de um
operador. Os nós verificam a propriedade e a admissão antes de aplicar um
efeito. Seus recibos duráveis ficam disponíveis para o controller após uma
interrupção de transporte.

`OmnitronProject` também coordena migrações aditivas revisadas do PostgreSQL
por meio de seis métodos (`planPreservedMigration`,
`preservedMigrationEnrollment`, `reviewPreservedMigration`,
`applyPreservedMigration`, `preservedMigrationStatus`,
`receivePreservedMigration`), delegando o isolamento de gravadores (writer
fencing) e a persistência durável dos resultados ao serviço local independente
via socket Unix `OmnitronPreservedDataOwner` do destinatário
(`serveMigrationDataOwner` de `@omnitron-dev/omnitron/recovery-review`).
`OmnitronFlows` também expõe `markNotificationsRead` (e `inboxFor` em
`notifications`) ao lado de `OmnitronAlerts.markNotificationsRead` para
sincronizar recibos de leitura da caixa de entrada privada pelo Netron
(`daemon.inbox_changed`). As mutações de contêiner em `OmnitronInfra` aceitam
`ManagedContainerTarget` (`expectedContainerId`) para que uma ação obsoleta
não atue em um contêiner recriado. Veja
[Migrações aditivas revisadas do PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Veja também {#see-also}

- [Daemon](./daemon.md) — o serviço `OmnitronDaemon` + modelo de autenticação
- [Arquitetura](./architecture.md) — onde esses serviços residem
- [CLI](./cli.md) — a maioria dos comandos corresponde diretamente a um método daqui
- [Console](./console.md) — a aplicação web usa os mesmos serviços
