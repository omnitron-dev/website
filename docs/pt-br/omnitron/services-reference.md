---
sidebar_position: 6
id: "pt-br/omnitron/services-reference"
slug: "/pt-br/docs/omnitron/services-reference"
title: "Referência de serviços"
description: "Todos os serviços RPC expostos pelo daemon — nomes, métodos e papéis."
locale: "pt-br"
canonicalId: "omnitron/services-reference"
canonicalSha256: "72e342486d11c7d8"
---

# Referência de serviços {#services-reference}

Consulte o ID do serviço e a contagem de métodos públicos na [fonte indexada](../reference/api-index.mdx) abaixo. Papéis, restrições de transporte e módulos habilitados determinam quais chamadas um cliente pode fazer. Um administrador local e um peer registrado usam serviços diferentes para revisar uma transferência de fluxo. [Autenticação do daemon](./daemon.md#auth-flow)

Verifique esta página novamente a partir da raiz do repositório do site, substituindo o caminho de exemplo
pelo seu checkout separado do código-fonte do Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

A verificação lê cada classe de serviço e seus próprios métodos `@Public` do daemon e do serviço de saúde importado do Titan e, em seguida, os compara com a tabela. Consulte as
[instruções de checkout do código-fonte](../community/contributing.md#work-on-the-documentation).

## Índice rápido {#quick-index}

| Arquivo | ID do serviço (Netron) | Métodos | Controle de papel (típico) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | leitura do plano de controle (status); admin Unix local (endereço de controle e publicação do Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | visualizador (permissões efetivas) + admin (contas) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + sessão humana ativa / CLI local confiável |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | visualizador (leitura + próprias confirmações de leitura) + operador (alteração) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | misto (5 allowAnonymous; 2 autenticados) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | visualizador (leitura) + admin (alteração) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | visualizador (histórico) + operador (deploy/rollback) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | visualizador |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | visualizador (inscrição, cancelamento de inscrição, estatísticas) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Leituras de visualizador, inventário e retenções de posicionamento de operador (`drainNode`/`resumeNode`), liberação offline de admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operadores pré-visualizam grafos e enviam propostas de sala. Administradores gerenciam ativações, entregas e confirmações de leitura. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | O administrador prepara, convida, revoga, entrega e verifica a confirmação do controlador receptor. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Identidade de serviço registrada e admissão de transferência para sondagem e confirmação de peer. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | visualizador |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Inventário e observações de armazenamento de visualizador, controle de contêineres de operador, admissão de armazenamento do plano de controle, ações restritas de host e gateway |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | visualizador para consultas de log e estatísticas, `service_role` para `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Inventário de visualizador, operações de pacote de operador, reparo de admin, simulações e transições de sistema |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Cada operação verifica sua identidade registrada, assinatura ou prova específica da cerimônia. [Recuperação do proprietário](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + sessão humana ativa / CLI local confiável |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Leituras de visualizador e revisões de parada; ciclo de vida de operador, revisões de início e verificações de release; o administrador gerencia registros, revisões de host/migração/posicionamento, recarregamentos locais de gateway, migrações de release preparadas, migrações aditivas revisadas do PostgreSQL e protocolo de destinatário de credencial de máquina |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inventário de visualizador, pré-visualização de testes de operador, logs, build e atestação, limpeza e substituições de admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrador da instância através do socket Unix local privado. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Ações de sala de operador, ferramentas com escopo de turno e adaptadores conectados localmente. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Leituras do plano de controle, reparo restrito e operações de simulação exclusivas para máquinas |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | visualizador |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | visualizador (leitura); operador/admin (ingestão) |

A participação no cluster é exposta em controladores, workers e daemons autônomos:

| Arquivo | ID do serviço (Netron) | Métodos | Controle de papel |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | leituras autenticadas e renúncia de administrador |

Além do supervisor principal:

| Arquivo | ID do serviço | Métodos | Controle de papel |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | misto — consulte [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

O daemon expõe sua fachada de métricas protegida por papel e importa o serviço de saúde do Titan:

| Arquivo | ID do serviço | Métodos | Controle de papel |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Leituras de visualizador/plano de controle (incluindo `getStorageStatus`); `flush` de operador/plano de controle; `cleanup` e `evictApp` de admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | `live` e `ready` públicos, 5 métodos detalhados exigem acesso de leitura ao plano de controle |

`OmnitronMetrics` exige autorização para todos os métodos. Use `omnitron doctor` para verificar quais métodos de diagnóstico um daemon específico expõe a uma conexão não autenticada. Ele relata a exposição observada como `auth.anonymous-surface`.

## Convenção de nomenclatura {#naming-convention}

A maioria dos IDs de serviço usa o formato PascalCase `Omnitron<Subsystem>` sem
sufixo de versão. `Health@1.0.0` é a exceção, e não será
renomeado: o ID é a própria forma versionada do Netron, declarada por
`@omnitron-dev/titan-health` para toda aplicação que importa o
módulo, portanto não cabe ao Omnitron alterá-lo. Consulte-o com o sufixo
incluído.

## O que `availableServices` lista {#what-availableservices-lists}

Quando uma chamada `query_interface` falha, o daemon registra os IDs que possui.
Essa lista é um **superconjunto** desta página: aplicações gerenciadas registram
seus próprios serviços no mesmo registro do Netron. Uma aplicação pode
registrar `TransformWorker` junto aos próprios serviços do daemon.
Um nome nessa lista não é evidência de um serviço do daemon, e sua ausência
desta página não é evidência de uma lacuna.

Consulte serviços através do mecanismo de interface padrão do Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

A CLI e a aplicação web fazem exatamente isso nos bastidores. Interfaces de cliente
tipadas para os serviços do daemon são publicadas a partir de
`@omnitron-dev/omnitron/dto/services` (incluindo `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`,
entre outras); serviços de IPC internos privados do daemon/guardian em sockets Unix
locais dedicados (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) não são expostos no barramento público do daemon.

## Resumo por serviço {#per-service-summary}

Cada subseção lista os métodos que você pode chamar diretamente. Para
os tipos completos de parâmetro e retorno, consulte `src/services/<name>.rpc-service.ts`
e os tipos de `src/shared/dto/` que ele importa.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Regras de alerta e entrega para limites definidos pelo operador (métrica
excede o valor, aplicativo travou N vezes, etc.).

| Método | Efeito |
| ------ | ------ |
| `getRules()` | Todas as regras de alerta |
| `createRule(...)` | Definir uma nova regra |
| `updateRule({id, expectedRevision?, ...})` | Atualizar parcialmente uma regra (`expectedRevision` opcional protege contra edições simultâneas) |
| `deleteRule({id, expectedRevision?})` | Excluir uma regra (`AlertRuleTarget` com `expectedRevision` opcional) |
| `getEvents({ruleId?, status?, limit?})` | Eventos de alerta disparados |
| `acknowledgeAlert({alertId})` | Marcar como reconhecido (quem reconhece é derivado da sessão autenticada) |
| `getActiveAlerts({limit?, inboxFor?})` | Alertas ativos no momento e não resolvidos (passe `inboxFor` para projetar o estado de leitura por usuário) |
| `markNotificationsRead({inboxFor, ids})` | Persistir recibos de leitura da caixa de entrada de alertas por usuário (`viewer`+) |
| `getSummary()` | Contagens agregadas (abertos / reconhecidos / resolvidos) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Autenticação de usuário, gerenciamento de sessão, emissão de JWT.

| Método | Efeito |
| ------ | ------ |
| `signIn(credentials)` | Iniciar uma sessão; retorna JWT + id da sessão |
| `validateToken({token})` | Verificar um JWT; retorna declarações (claims) |
| `validateSession({sessionId})` | Verificar um id de sessão |
| `refreshSession({sessionId})` | Renovar expiração da sessão |
| `signOut({sessionId})` | Encerrar sessão |
| `getActiveSessions()` | Listar as próprias sessões ativas do chamador |
| `changePassword({oldPassword, newPassword})` | Alteração de senha por autoatendimento |

`signIn`, `validateToken`, `validateSession`, `refreshSession` e
`signOut` são todos `allowAnonymous` (o id da sessão / token é a
credencial). `getActiveSessions` e `changePassword` são
`@Public({ auth: true })` — qualquer chamador autenticado, operando sobre
sua própria identidade (não restrito a administradores).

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
| `getSchedule({database})` | Ler agendamento atual |
| `listSchedules()` | Todos os agendamentos configurados |
| `getBackupStatus()` | Orçamento efetivo de transferência de banco de dados, resultados de agendamentos, próximas execuções e cobertura de stack |
| `removeSchedule({database})` | Excluir um agendamento |
| `listOperations()` | Recibos de backup e restauração pendentes, incluindo backups desconhecidos revisados |
| `getOperation({id})` | Ler um recibo de operação retido, ou `null` quando ausente |
| `cancelOperation({id, revision})` | Solicitar cancelamento da revisão exata da operação revisada |
| `reconcileOperation({id, revision})` | Inspecionar evidências de execução retidas após a perda de propriedade do backend; nunca reproduz o efeito |
| `acknowledgeUnknownBackup({id, revision, reason})` | Registrar a decisão de um administrador de permitir um novo backup enquanto preserva o resultado desconhecido e a restrição de restauração; disponível a partir da versão 0.4.13 |

Acionado pelos comandos `omnitron backup`. Leituras (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) exigem
`viewer`; toda mutação requer `admin`.

Um ID de operação identifica uma tentativa;
reutilizá-lo não executa o backup ou a restauração novamente. Leia o recibo mais recente
antes do cancelamento ou da reconciliação: uma revisão alterada é recusada. O cancelamento
pode retornar `cancelling` ou `unknown` enquanto a conclusão não for confirmada, e não
desfaz gravações no banco de dados já aplicadas por uma restauração. A reconciliação observa o
recurso de execução registrado; ela não pode inferir sucesso a partir de um processo ausente nem
reproduzir uma operação não confirmada. A revisão administrativa registra o ator autenticado
e a revisão exata; ela não certifica um arquivo nem interrompe um executor. Consulte
[revisão de backup desconhecido](./cli.md#backup-unknown-review) para admissão online/offline
e o requisito de runtime compatível.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Acesso de compatibilidade a registros de operação legados por aplicativo.

| Método | Efeito |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Recusa: use o fluxo de trabalho de implantação de release/stack |
| `rollback({app, deployedBy?})` | Recusa antes de qualquer mutação; selecione a release anterior pelo fluxo de trabalho da stack |
| `getHistory({app?, limit?})` | Registros de operação legados retidos; rótulos não são evidências de artefato |
| `listDeployableApps()` | Lista vazia: nenhum executor de artefato por aplicativo está instalado |

Rótulos históricos de estratégia são retidos como solicitações registradas, não como evidência de uma implantação implementada.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Descoberta de alvos gerenciados pelo Omnitron em Docker e SSH.

| Método | Efeito |
| ------ | ------ |
| `discoverContainers()` | Varrer o Docker local |
| `discoverNodes({hosts})` | Varrer os hosts fornecidos via SSH |
| `scanAll()` | Varredura combinada |

Usado por `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Barramento de eventos entre processos sobre Netron. O aplicativo web se inscreve aqui para
atualizações da interface em tempo real.

| Método | Efeito |
| ------ | ------ |
| `subscribe({channels, ...})` | Registrar um assinante; retorna `subscriberId` |
| `unsubscribe()` | Encerrar a assinatura pertencente à conexão chamadora |
| `getStats()` | Contagem de assinantes |

Todos os três métodos admitem viewers. A publicação é interna ao daemon.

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

Operações de frota entre nós: registrar nós, drenar, definir funções.

| Método | Efeito |
| ------ | ------ |
| `listNodes()` | Todos os nós registrados |
| `getNode({nodeId})` | Inspecionar um nó |
| `getSummary()` | Saúde / contagens agregadas |
| `registerNode(registration)` | Adicionar um nó à frota |
| `removeNode({nodeId})` | Remover |
| `setRole({nodeId, role})` | Promover / rebaixar um nó |
| `drainNode({nodeId})` | Colocar uma retenção de posicionamento de endpoint (`{ success, drainRevision }`); processos em execução permanecem ativos |
| `resumeNode({nodeId, drainRevision})` | Limpar uma retenção de posicionamento quando o nó possuir um heartbeat recente (`<= 30s`) e `drainRevision` correspondente (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Limpar uma retenção de posicionamento em um nó offline e marcá-lo como offline (`admin`) |

Leituras (`listNodes`, `getNode`, `getSummary`) exigem `viewer`;
atualizações de inventário e retenções de posicionamento (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
exigem `operator`; `releaseOfflineNode` requer `admin`. O agendador registra a atividade local em relação ao seu próprio registro.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Sondas ativas de integridade — executa verificações HTTP / TCP / DB sob demanda.

| Método | Efeito |
| ------ | ------ |
| `checkApp({appName, port?})` | Sondar um aplicativo |
| `checkApps()` | Sondar todos os aplicativos |
| `checkInfrastructure()` | Sondar Postgres / Redis / etc. |
| `checkAll()` | Relatório completo de integridade da plataforma |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inventário de infraestrutura provisionada, controle de contêineres e ingress de propriedade do host.

| Método | Efeito |
| ------ | ------ |
| `getState()` | Estado completo da infraestrutura (contêineres, env, redes) |
| `listContainers({owner?}?)` | Todos os contêineres gerenciados (filtro opcional `owner`) |
| `getConnectionInfo({service, project?, stack?})` | Host / porta / credenciais resolvidos para um serviço lógico |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Acompanhar as últimas linhas dos logs de um contêiner |
| `startContainer({container, expectedContainerId?})` | Iniciar um contêiner gerenciado (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Parar um contêiner gerenciado (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Excluir um contêiner gerenciado (`ManagedContainerTarget`) |
| `reviewStack` | Inspecionar uma infraestrutura de stack existente para preservação sem reconciliá-la |
| `provisionStack` / `inspectHostServices` | Reconciliar ou inspecionar a infraestrutura no host em execução |
| `observeHostStartup` | Consultar unidades de host selecionadas sem ler linhas de comando, logs ou credenciais |
| `selectGatewayModule` | Verificar e selecionar o módulo Lua revisado em um gateway retido sob a parada do destinatário |
| `configureHostIngress` / `getHostIngress` | Configurar a propriedade do ingress ou ler o estado configurado/observado |
| `checkHostIngress` / `validateHostIngress` | Inspecionar a alteração proposta e validar as entradas de publicação |
| `applyHostIngress` / `removeHostIngress` | Publicar ou remover o ingress de um proprietário com verificações de geração |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Restaurar um proprietário ou reverter uma tomada de controle usando a geração esperada |
| `recoverHostIngress` | Recuperar uma publicação de ingress interrompida |
| `observeStorage` / `storageActivity` | Ler margens de armazenamento local, limites de montagem e reservas de lote de armazenamento ativas/pausadas (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Inspecionar, reservar, enviar e liquidar tíquetes de lote de armazenamento de controlador limitados (`CONTROL_PLANE_ROLES`); oferece suporte a `observedSettlement: true` em `StorageBatch`/`StorageReservation` e liquidação pós-gravação recente via `settleStorage({ ticket, outcome, snapshot? })` |

Viewers podem ler inventário e logs. Iniciar, parar e remover contêineres
requer um operador ou administrador. Detalhes de conexão, provisionamento, inspeção
de host e seleção de gateway admitem operadores, administradores e máquinas
autenticadas. Configuração de ingress, reversão de tomada de controle e recuperação requerem `admin`
ou `service_role`. Uma credencial de serviço concede apenas os métodos que a admitem.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integração com Kubernetes.

| Método | Efeito |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Listar pods |
| `getPod({name, namespace?})` | Um pod |
| `deletePod({name, namespace?})` | Excluir pod |
| `getPodLogs({name, namespace?, tail?})` | Obter últimas linhas de log |
| `listDeployments({namespace?})` | Listar deployments |
| `scaleDeployment({name, replicas, namespace?})` | Escalar |
| `restartDeployment({name, namespace?})` | Reinicialização contínua |
| `listServices({namespace?})` | Listar serviços |
| `execInPod({pod, command, namespace?})` | Executar comando no pod |

Acionado por `omnitron k8s ...`. Todos os métodos exigem `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Consulta e streaming de logs.

| Método | Efeito |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtrar logs |
| `getLogStats()` | Estatísticas de tamanho de log + rotação por aplicação |
| `getIngestionStats()` | Totais ingeridos / descartados e profundidade do buffer |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Últimas `tail` entradas, da mais antiga para a mais recente (padrão 100) |
| `readLocalLaunchLogs({app, ...})` | Ler arquivos locais de inicialização stdout/stderr (`service_role`) |

`omnitron logs` chama `queryLogs` ou `streamLogs`. Observe que o
filtro de texto completo é `search`, não `grep`, e `streamLogs` faz
polling — ele retorna uma página encerrada no momento atual e não
mantém uma assinatura aberta.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Use `OmnitronNodes` para verificar uma máquina registrada, inspecionar seu histórico de integridade ou gerenciar seu software. Consulte [Entrega e recuperação no Linux](./cluster.md#linux-system-delivery) para ver a ordem das operações.

| Categoria de método | Métodos |
| ------------------- | ------- |
| Inventário | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Verificações | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Histórico | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Diversos | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Daemon remoto | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh e telemetria | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Reparo histórico (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operações de bundle | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Simulação de entrega de alertas](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Recuperação passiva de estágio | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Entrega e ativação do sistema | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| Atualizações | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Rollout gerenciado de backend | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Inclui o mecanismo de barra de uptime que a aplicação web usa para
desenhar barras de disponibilidade verde/amarela/vermelha.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automação com Xec e shell, compartilhada pelo Console, CLI e MCP local. A partir do Omnitron 0.4.13, `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` e IDs de execução estáveis gerados pelo chamador compartilham um único contrato de execução durável. Todos os métodos exigem `admin`; uma sessão humana é revalidada na fronteira do serviço. Mutações devem registrar uma intenção de auditoria antes de entrar em vigor.

| Método | Efeito |
| ------ | ------ |
| `createPipeline(definition)` | Definir um pipeline |
| `updatePipeline({id, definition, expectedRevision})` | Substituir condicionalmente a definição revisada, preservando seu ID e histórico de execuções |
| `getPipeline({id, workspace?})` | Ler um pipeline, sua revisão e capacidade de atualização condicional |
| `listPipelines(query?)` | Listar definições registradas (consulta opcional de paginação/filtro) |
| `listWorkspace({project, stack?, limit?})` | Retornar as definições e resumos históricos de execução do workspace selecionado. As definições usam seus alvos atuais e as execuções usam os alvos registrados na admissão. |
| `deletePipeline({id})` | Excluir um pipeline |
| `prepareRun({runId, id, expectedRevision, params?})` | Persistir uma solicitação estável sem executá-la |
| `startRun({runId, expectedDigest, params?})` | Reivindicar a solicitação revisada uma vez ou recuperar seu recibo existente |
| `resumeRun({runId, expectedDigest, params?})` | Continuar o checkpoint revisado, preservando o trabalho concluído e bloqueando efeitos incertos |
| `reconcileRun({runId})` | Inspecionar recibos de inicialização remotos sem despacho, mantendo a convergência de destino ou o resultado desconhecido |
| `executePipeline({runId, id, expectedRevision, params?})` | Preparar e iniciar pelo mesmo contrato de ID de execução estável |
| `cancelRun({runId})` | Solicitar cancelamento e aguardar a execução pertencente |
| `getRunStatus({runId})` | Uma execução com saída por etapa limitada e diagnósticos |
| `listRuns({pipelineId?, limit?})` | Resumos históricos limitados; exclui saída das etapas e parâmetros |
| `inspectPhysicalRestore({project, stack, ...})` | Inspecionar um ensaio de restauração física do PostgreSQL e suas evidências registradas |

Consulte [Automação com Xec](./automation.md) para limites de execução, revisão de revisões, cancelamento e recuperação de falhas. Uma etapa `kind: "release"` carrega um `PipelineReleaseTarget`: projeto registrado, stack, aplicação, identidade do artefato produtor e ponto de entrada compilado relativo ao pacote. O proprietário residente verificado fornece o executável. Registros `PipelineReleaseExecution` por tentativa mantêm as evidências observadas de instalação e proprietário separadas da definição salva. Consulte [etapas de release fixadas](./automation.md#execute-a-pinned-release). Um processo filho não é uma sandbox para código de agente não confiável.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` é exclusivo para administradores: ele captura declarações de bootstrap em processos filhos delimitados e persiste o último snapshot bem-sucedido. Ele retorna `refreshed` e `failures` por aplicação, mantendo os metadados anteriores em caso de falha. As operações de visualização `getTopology` e `getTopologyWorkspace` relatam a origem da declaração, o horário de captura e os avisos de cobertura sem importar código de bootstrap. Consulte [cobertura de declarações](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` é uma operação explícita de visualização (`viewer`). Ela compara hashes de arquivos retidos e contagens de bytes com o catálogo de releases, relata pontos de entrada instalados modificados e metadados de build do framework, e nunca cria recibos de inicialização. Sua contraparte no nó, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, aceita chaves canônicas de inventário do proprietário e admite leitores humanos além de identidades de serviço autenticadas do cluster. Ambas são somente leitura, delimitadas e ausentes do polling de status. Consulte [evidências de release](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` é uma operação de visualização (`viewer`). Ela retorna verificações de pré-requisitos com carimbo de data/hora, alterações planejadas e cobertura explícita não verificada, sem provisionar nem importar bootstraps de aplicações. Nomes de configuração importados são resolvidos para o mesmo escopo de runtime que o Start; o relatório preserva os nomes públicos do projeto e da stack. Leitores simultâneos compartilham uma inspeção em andamento. Consulte [prontidão antes de iniciar](./console.md#stacks).

O registro de projetos e stacks expõe verificações de release, operações de conta, titularidade de infraestrutura e recibos de ciclo de vida por nó.

| Categoria de método | Métodos |
| ------------------- | ------- |
| Projetos | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplicações e topologia do projeto | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Workspace de destino | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inventário de stacks | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Ciclo de vida | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Titularidade de infraestrutura | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Configuração de host | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Contas de stack | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Parada e retomada no destinatário | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Roteamento e handoff no destinatário | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Alocação | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Preparação de release | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migração e recuperação | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Implantação | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` e `migrateRelease` (exclusivos para administradores) revisam e executam migrações de release locais preparadas contra vínculos PostgreSQL retidos com registros por programa (rejeitados por `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (exclusivo para administradores) vincula contadores de tentativa de uso único no controlador para despacho retomável de release, e `checkRelease`/`deployReviewedRelease` aceitam `applicationChange` (`{ add }` ou `{ returnOf }`) sob `infrastructure: 'preserve'`.

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` é exclusivo para administradores. Sem `review`, ele pré-visualiza o recarregamento de um gateway de working tree local para uma única alteração em `lua/*.lua` entre dois commits Git distintos de 40 caracteres no checkout montado e no contêiner preservado (`operation: 'reload'` ou `'adopt'`). Passar `retainedStop` (o UUID v4 em minúsculas da parada `--keep-infrastructure` concluída atual em uma stack local desabilitada) revisa um gateway de checkout a frio sem iniciar aplicações (`savedStart: null`, `launch: 'separate-review-required'`). Passar o digest `review` SHA-256 de 64 caracteres retornado aplica exatamente essa transição e audita `project.infrastructure.reload-gateway` (incluindo `retainedStop`, quando presente) sem registrar caminhos locais, conteúdos de arquivos ou observações do worker.

`reviewGatewayPreparation` e `retryPublishedApplications` (ambos exclusivos para administradores) coordenam a recuperação revisada após uma recusa de envio direto ao gateway. `reviewGatewayPreparation` verifica ambas as árvores de aplicações instaladas, o seletor direto, a geração em atendimento e a evidência da recusa sob um lease de host, retornando `{ gatewayReview }`. Passar `gatewayReview` para `retryPublishedApplications` executa uma única nova tentativa somente estática sem reinstalar aplicações, alterar o seletor ou recarregar o gateway.

`updateProject({ name, path })` altera o local registrado preservando o nome do projeto, o histórico de registro, as configurações de stacks habilitadas e o namespace do workspace. O nome base do diretório não constitui uma solicitação de renomeação. Interrompa as stacks que estiverem rodando ou iniciando antes de trocar o diretório de release de um projeto. A configuração é recarregada a partir do novo caminho na próxima inicialização. Um caminho rejeitado mantém o registro inalterado. Utilize um diretório de release imutável para atualizações; caso contrário, um symlink `current` mutável pode fazer com que as definições de processo e as identidades dos pacotes instalados entrem em desacordo.

Papéis: todas as leituras (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) exigem `viewer`; `startStack`, `stopStack` e `resumeInstalledStack` exigem `operator`; o CRUD de projeto (`addProject`, `updateProject`, `removeProject`) e o CRUD de stack (`createStack`, `deleteStack`) exigem `admin`. Mutações de destino (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) também exigem `admin`. Elas persistem a intenção de destino, não a configuração executável de implantação. Consulte o [contrato do workspace](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` e `stopStack({ project, stack, review?, keepInfrastructure? })` compartilham o mesmo modo booleano estrito. Quando omitido ou `false`, os contêineres da stack são removidos após a parada das aplicações; `true` os mantém junto com sua titularidade. Strings, números e `null` são inválidos. O modo faz parte do digest da revisão, do plano do nó e da permissão assinada do cluster; alterná-lo invalida a revisão. Um recibo de retenção confirmado registra `keepInfrastructure: true`, `keptContainers` e uma lista `removedContainers` vazia. O campo público `stopOperation.keepInfrastructure` carrega o modo selecionado entre recarregamentos de página e do backend. A retenção preserva a seleção de release, mas desativa a inicialização automática das aplicações, assim como uma parada completa. Ela não adiciona um caminho de execução exclusivo para administradores nem concede permissão de mutação a um leitor (`viewer`).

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

Sempre restrito ao papel `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Sincronização de estado entre daemons (serviço a serviço, usada no modo cluster).

| Método | Efeito |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Obter dados de sincronização pendentes |
| `issueAlertDrill()` | Enfileirar um incidente de teste marcado no worker para o controlador autenticado |
| `inspectAlertDrill(ticket)` | Ler evidências do worker referentes ao ticket original. Ambos os métodos de simulação exigem `service_role`. |
| `ackDrained({ids, receipt?})` | Confirmar o que o chamador recebeu de forma durável |
| `getSyncStatus()` | Estado atual da sincronização |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Ler uma página delimitada de métricas históricas retidas; administrador ou identidade de serviço |
| `acknowledgeReconciliation({proofs})` | Liquidar evidências retidas contra provas de banco de dados vinculadas ao payload (somente identidade de serviço) |

`drainBuffer` e `readUnverifiedMetrics` aceitam administradores e máquinas autenticadas. Apenas `service_role` pode confirmar um lote drenado ou liquidar evidências históricas. Administradores inspecionam e reparam registros por meio de `OmnitronNodes.reconcileNodeMetrics` no controlador. A inspeção é o padrão. Passe `restore: true` para reparar. O controlador vincula cada lote à sua conexão de nó autenticada. Todos os papéis de leitura do Console e a máquina autenticada podem chamar `getSyncStatus`.

A replicação em produção usa a conexão de mesh autenticada do mestre para buscar lotes de `drainBuffer` de cada réplica (slave). O mestre ingere um lote antes de chamar `ackDrained`; entradas pendentes permanecem disponíveis para nova tentativa até serem confirmadas. Entradas rejeitadas permanecem pendentes. Entradas descartadas permanentemente são registradas como erros e confirmadas explicitamente.

Inspecione as entradas pendentes, a última confirmação, a acessibilidade dos nós e os logs da mesh ao diagnosticar a replicação. Uma leitura indisponível é desconhecida, não um backlog vazio.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inventário do host.

| Método | Efeito |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | CPU do host, memória, montagens, interfaces externas, contêineres e daemon em execução. Uma leitura atualizada aguarda uma coleta compartilhada quando o snapshot em cache envelheceu; passe `{ fresh: true, section: 'disks' }` para obter um `DiskSnapshot` leve. |

A aplicação web usa isso para o cartão de informações do host.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Método | Papel | Efeito |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Estatísticas de retransmissão para leitores autorizados e pares de máquina no master |
| `previewReset({ scope })` | `admin` | Visualizar os tamanhos das tabelas afetadas (`TelemetryResetPreview`) e emitir um UUID de revisão de uso único válido por 2 minutos |
| `resetHistory({ scope, review })` | `admin` | Verificar a revisão vinculada, truncar a(s) tabela(s) selecionada(s) e confirmar o recibo de auditoria `telemetry.reset` em uma única transação (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Consultar o `TelemetryResetResult` confirmado (ou `null`) após uma resposta de confirmação perdida |

Os workers utilizam o protocolo autenticado `OmnitronSync` para replicação de logs e métricas; um controlador confirma os dados gravados (consulte [evidências de replicação](./cluster.md)).

As operações de redefinição exigem um controlador PostgreSQL com armazenamento de auditoria habilitado (workers/slaves e daemons somente SQLite as rejeitam). Cada revisão é vinculada a `userId`, `sessionId`, `scope` (`'metrics' | 'logs' | 'both'`) do chamador e à identidade do banco de dados/tabela (`oid` e `pg_relation_filenode`), expira após 120 segundos e é consumida antes do início da execução no banco de dados.

DTOs compartilhados e type guards em tempo de execução são exportados de `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` e `isTelemetryResetResult`. Consulte [`omnitron telemetry reset`](./cli.md#telemetry-reset) e [Redefinindo o histórico de telemetria](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Controladores, workers e daemons autônomos informam sua participação. Um controlador registrado informa adicionalmente seu lease do PostgreSQL.

| Método | Efeito |
| --- | --- |
| `getClusterState()` | Autoridade, motivo, época durável, atualidade do lease, líder observado e contagem de pares |
| `stepDown()` | Rebaixar localmente e liberar a época deste controlador |
| `isLeader()` | Se este nó detém um lease recente confirmado |

Todas as leituras exigem viewer/operator/admin ou uma identidade de serviço do plano de controle. O rebaixamento (`stepDown`) exige um administrador. Os antigos métodos anônimos de voto e heartbeat foram removidos. A observação de um lease não atua como cerca (fence) para efeitos remotos; consulte [coordenação de cluster](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Ingestão + consulta de traces distribuídos.

| Método | Efeito |
| ------ | ------ |
| `ingestSpan(span)` | Enviar um único span |
| `ingestBatch({spans})` | Enviar vários spans |
| `getTrace({traceId})` | Um trace |
| `queryTraces(filter)` | Filtrar por serviço / operação / duração / tags / intervalo de tempo |
| `getServiceMap()` | Topologia derivada de chamadas entre serviços |

## Resumo dos papéis de autenticação {#auth-role-recap}

| Papel | Membros | Capacidade típica |
| ----- | ------- | ----------------- |
| `viewer` | `viewer`, `operator`, `admin` | Inspeção somente leitura |
| `operator` | `operator`, `admin` | Ciclo de vida + escalonamento |
| `admin` | apenas `admin` | Execução arbitrária, automação, SSH, desligamento, segredos, alterações de papel |
| anônimo | qualquer pessoa com acesso ao socket | `ping` e endpoints públicos de login/sessão |

Os métodos no mesmo serviço podem variar em papel:
- `OmnitronAuth.signIn` é anônimo;
  `OmnitronAuth.getActiveSessions` exige qualquer chamador autenticado
  (`@Public({ auth: true })`), operando sobre a própria identidade do chamador
  — sem restrição a administradores.
- `OmnitronProject.listProjects` é `viewer`;
  `OmnitronProject.startStack` é `operator`; `OmnitronProject.deleteStack`
  é `admin`.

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

O mesmo código funciona contra um daemon remoto trocando a URL (`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` também exporta auxiliares compartilhados do plano de controle, incluindo `isLostRpcAcknowledgement` (distinguindo perda ambígua de transporte de rejeição RPC confirmada), `LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` e `projectStarterOptions`.

### Declarações de bootstrap somente para requisições — `defineRequestOnly` {#define-request-only}

Quando um artefato de bootstrap selado precisa aceitar requisições em um deslocamento de porta específico enquanto adia tarefas em segundo plano com efeitos colaterais até uma verificação explícita, exporte sua definição com `defineRequestOnly(input, spec)` de `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Ele filtra módulos exclusivos de segundo plano sem portas de escuta ou topologia exposta, aplica `spec.portOffset` e sela os hooks de ciclo de vida para que leitores de metadados e proprietários comuns de processo não iniciem acidentalmente workers adiados.

## Antipadrões {#anti-patterns}

- **Chamar métodos mutáveis no plano TCP público sem RBAC.** Métodos de nível operator alteram o estado da aplicação — exponha apenas por trás de autenticação adequada.
- **Chamadas de longa duração via RPC.** Alguns métodos (deploy, restauração de backup) podem levar minutos — prefira padrões fire-and-forget (inicie a execução e consulte o status) em vez de manter uma chamada RPC aberta por muito tempo.
- **Enviar telemetria não autenticada para o daemon.** Workers gerenciados retêm entradas de replicação em sua outbox. Monitore a entrega por meio do nó registrado e de seus recibos de persistência.
- **Tratar `OmnitronSync` como uma API pública.** Ele é uma infraestrutura interna de comunicação entre daemons. Seu formato pode mudar entre releases sem aviso prévio.

## Serviços de release e auditoria {#release-and-audit-services}

`OmnitronRelease` fornece `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` e `deployments`. Os operadores podem usar `previewTests` para inspecionar uma seleção de testes na revisão solicitada do projeto antes de iniciar um build. `prune` (somente admin) aceita um escopo `project` opcional, protege as seleções ativas de stack (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` e evidências de worker ou consumidor) junto com o histórico de auditoria, rejeita o legado `apply: true` e exige o digest `review` hexadecimal de 64 caracteres retornado pela sua pré-visualização antes de excluir artefatos. A execução de build e o estado dos artefatos são separados do histórico de deployments. Consulte [Releases e verificação](./releases.md) para o fluxo de trabalho.

`OmnitronAudit` expõe `available` e `list`, ambos restritos a administradores. Verifique a disponibilidade antes de interpretar um resultado vazio como prova de que nenhuma operação ocorreu. A trilha de auditoria registra quem solicitou alterações no plano de controle e seus resultados.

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

| Arquivo | ID do serviço | Métodos | Restrição de papel |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + sessão humana ativa / CLI local confiável |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | identidade de serviço autenticada na malha |

`OmnitronFiles` é a API administrativa exclusiva do master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Cada chamada revalida a autoridade humana; mutações e leituras de conteúdo exigem intenção de auditoria.

`OmnitronFileNode.invoke` é executado em cada nó e aceita o protocolo tipado de arquivos v1 apenas para pares de serviço autenticados do plano de controle. Ele implementa acesso ao sistema operacional, staging privado e recibos de gravação duráveis. Não é um proxy RPC para navegador ou aplicação. Consulte [Workspace de arquivos](./files.md).


As operações de parada, retomada, roteamento e transferência de controle do destinatário em `OmnitronProject` aceitam apenas uma credencial de máquina autenticada. `stopStack` e `resumeInstalledStack` as coordenam em nome de um operador. Os nós verificam a propriedade e a admissão antes de aplicar um efeito. Seus recibos duráveis ficam disponíveis para o controlador após uma interrupção de transporte.

`OmnitronProject` também coordena migrações aditivas revisadas do PostgreSQL por meio de seis métodos (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`), delegando o isolamento (fencing) de escrita e a persistência durável de resultados ao serviço independente em Unix socket local do destinatário `OmnitronPreservedDataOwner` (`serveMigrationDataOwner` de `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` expõe adicionalmente `markNotificationsRead` (e `inboxFor` em `notifications`) junto com `OmnitronAlerts.markNotificationsRead` para sincronizar recibos privados de leitura da caixa de entrada via Netron (`daemon.inbox_changed`). Mutações de contêiner em `OmnitronInfra` aceitam `ManagedContainerTarget` (`expectedContainerId`) para que uma ação obsoleta não possa atuar sobre um contêiner recriado. Consulte [Migrações aditivas revisadas do PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Veja também {#see-also}

- [Daemon](./daemon.md) — o serviço `OmnitronDaemon` + modelo de autenticação
- [Arquitetura](./architecture.md) — onde esses serviços residem
- [CLI](./cli.md) — a maioria dos comandos mapeia diretamente para um método aqui
- [Console](./console.md) — a aplicação web usa os mesmos serviços
